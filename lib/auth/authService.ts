/**
 * Centralized Auth Domain Logic & Session Management.
 * Keeps UI screens thin and testable while coordinating Firebase Auth,
 * Firestore `users/{uid}`, password reset by email link, and email verification.
 */

import Storage from "expo-sqlite/kv-store";
import { doc, setDoc } from "firebase/firestore";

import {
  confirmPasswordResetWithCode,
  getCurrentFirebaseUser,
  getFirestoreDb,
  holdAuthUpdates,
  sendPasswordReset,
  sendUserEmailVerification,
  signInWithEmail,
  signInWithGoogleWeb,
  signOutUser,
  signUpWithEmail,
  updateFirebaseDisplayName,
} from "@/lib/firebase";
import {
  createUserProfile,
  getAllHabits,
  getUserProfileFromServer,
  isProfileDeactivated,
  repairUserProfile,
  requestAccountReactivation,
} from "@/lib/firestoreDatabase";
import { syncOnboardingAnswersToFirestore } from "@/lib/onboarding/onboardingStorage";

const SESSION_VERSION_KEY = "@detox_auth_session_version_v1";
const LAST_EMAIL_KEY = "@detox_auth_last_email_v1";

export interface PasswordValidation {
  hasMinLength: boolean; // >= 8 characters
  hasNumber: boolean; // at least 1 digit
  isValid: boolean;
}

export function validatePasswordRules(password: string): PasswordValidation {
  const hasMinLength = password.length >= 8;
  const hasNumber = /\d/.test(password);
  return {
    hasMinLength,
    hasNumber,
    isValid: hasMinLength && hasNumber,
  };
}

export function mapLoginError(e: unknown): {
  message: string;
  isPasswordMismatch: boolean;
} {
  const code = (e as { code?: string })?.code;
  switch (code) {
    case "auth/invalid-email":
      return {
        message: "That email doesn't look valid.",
        isPasswordMismatch: false,
      };
    case "auth/user-disabled":
      return {
        message: "This account is disabled.",
        isPasswordMismatch: false,
      };
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return {
        message: "That password doesn't match. Try again, or reset it.",
        isPasswordMismatch: true,
      };
    case "auth/user-not-found":
      return {
        message: "No account found with that email.",
        isPasswordMismatch: false,
      };
    case "auth/too-many-requests":
      return {
        message: "Too many attempts. Please wait a minute and try again.",
        isPasswordMismatch: false,
      };
    default:
      return {
        message: "Couldn't log in. Check your connection and try again.",
        isPasswordMismatch: false,
      };
  }
}

export function mapSignupError(e: unknown): string {
  const code = (e as { code?: string })?.code;
  switch (code) {
    case "auth/invalid-email":
      return "That email doesn't look valid.";
    case "auth/email-already-in-use":
      return "An account already exists for this email. Log in instead.";
    case "auth/weak-password":
      return "Choose a stronger password (at least 8 characters with 1 number).";
    case "auth/operation-not-allowed":
      return "Email sign-up is not enabled in Firebase Console.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a minute and try again.";
    default:
      return "Couldn't create your account. Check your connection and try again.";
  }
}

export async function getLastSignedInEmail(): Promise<string> {
  try {
    return (await Storage.getItem(LAST_EMAIL_KEY)) ?? "";
  } catch {
    return "";
  }
}

export async function saveLocalSessionVersion(
  uid: string,
  version: number,
): Promise<void> {
  await Storage.setItem(`${SESSION_VERSION_KEY}:${uid}`, String(version)).catch(
    () => {},
  );
}

/**
 * Checks if another phone triggered "Log out my other phones" (bumping sessionVersion).
 * Returns false if this device's session has been revoked.
 */
export async function isLocalSessionStillValid(
  uid: string,
  remoteSessionVersion?: number,
): Promise<boolean> {
  if (!remoteSessionVersion || remoteSessionVersion <= 1) return true;
  try {
    const raw = await Storage.getItem(`${SESSION_VERSION_KEY}:${uid}`);
    if (!raw) {
      await saveLocalSessionVersion(uid, remoteSessionVersion);
      return true;
    }
    const localVer = Number(raw);
    return Number.isFinite(localVer) && localVer >= remoteSessionVersion;
  } catch {
    return true;
  }
}

export type LoginFlowResult =
  | { status: "ok"; uid: string }
  | {
      status: "deactivated";
      uid: string;
      email: string;
      firstName?: string;
    };

/** Gives up waiting after `ms`. Firestore keeps the write queued and sends it later. */
async function waitAtMost(work: Promise<unknown>, ms: number): Promise<void> {
  await Promise.race([
    work.then(
      () => {},
      (e) => console.warn("Account setup step failed:", e),
    ),
    new Promise<void>((resolve) => setTimeout(resolve, ms)),
  ]);
}

/** Profile of the user who just signed in. Without it we can't let them in, so sign out again. */
async function loadProfileOrSignOut(uid: string) {
  try {
    return await getUserProfileFromServer(uid);
  } catch (e) {
    await signOutUser();
    throw e;
  }
}

/** The rest of the app only sees the user once the account is known to be active. */
export function performEmailLogin(
  email: string,
  password: string,
): Promise<LoginFlowResult> {
  return holdAuthUpdates(() => emailLogin(email, password));
}

async function emailLogin(
  email: string,
  password: string,
): Promise<LoginFlowResult> {
  const cleanEmail = email.trim().toLowerCase();
  const cred = await signInWithEmail(cleanEmail, password);
  const uid = cred.user.uid;
  const profile = await loadProfileOrSignOut(uid);

  if (profile && isProfileDeactivated(profile)) {
    await signOutUser();
    return {
      status: "deactivated",
      uid,
      email: cleanEmail,
      firstName: profile.firstName,
    };
  }

  const remoteVer = Number((profile as any)?.sessionVersion ?? 1);
  await saveLocalSessionVersion(uid, remoteVer);
  await Storage.setItem(LAST_EMAIL_KEY, cleanEmail).catch(() => {});
  if (!profile?.email || !profile.firstName) {
    await waitAtMost(repairUserProfile(uid, cred.user), 8000);
  }

  // Keep Firestore emailVerified flag synced
  const db = getFirestoreDb();
  if (db) {
    void setDoc(
      doc(db, "users", uid),
      {
        emailVerified: Boolean(cred.user.emailVerified),
        lastLoginAt: Date.now(),
      },
      { merge: true },
    ).catch(() => {});
  }

  return { status: "ok", uid };
}

/**
 * For a deactivated user who asks to come back. Signs in just long enough to save the
 * request, since only the owner may write it, and the app never sees the session.
 */
export function saveReactivationRequest(
  email: string,
  password: string,
  firstName?: string,
): Promise<void> {
  return holdAuthUpdates(async () => {
    const cred = await signInWithEmail(email, password);
    try {
      await waitAtMost(
        requestAccountReactivation(cred.user.uid, email, firstName),
        8000,
      );
    } finally {
      await signOutUser();
    }
  });
}

export type SignupResult = { uid: string; email: string; verificationSent: boolean };

/** The app sees the new user only after the profile and first habits are saved. */
export function performEmailSignup(
  firstName: string,
  email: string,
  password: string,
): Promise<SignupResult> {
  return holdAuthUpdates(() => emailSignup(firstName, email, password));
}

async function emailSignup(
  firstName: string,
  email: string,
  password: string,
): Promise<SignupResult> {
  const cleanName = firstName.trim();
  const cleanEmail = email.trim().toLowerCase();

  const cred = await signUpWithEmail(cleanEmail, password);
  const user = cred.user;

  // The account exists from here on, so nothing below may fail the signup. Anything that
  // doesn't get saved is repaired the next time the app starts.
  await updateFirebaseDisplayName(user, cleanName);
  await waitAtMost(
    createUserProfile(user.uid, { firstName: cleanName, email: cleanEmail }),
    8000,
  );

  // Record sessionVersion + emailVerified on root user doc
  const db = getFirestoreDb();
  if (db) {
    void setDoc(
      doc(db, "users", user.uid),
      {
        sessionVersion: 1,
        emailVerified: false,
        authProvider: "email",
      },
      { merge: true },
    ).catch(() => {});
  }

  await saveLocalSessionVersion(user.uid, 1);
  await Storage.setItem(LAST_EMAIL_KEY, cleanEmail).catch(() => {});

  // Send Firebase email verification link
  let verificationSent = false;
  try {
    await sendUserEmailVerification(user);
    verificationSent = true;
  } catch {
    verificationSent = false;
  }

  // Save the onboarding answers and create the first habits and place from them
  await waitAtMost(prepareNewAccount(), 10000);

  return { uid: user.uid, email: cleanEmail, verificationSent };
}

async function prepareNewAccount(): Promise<void> {
  await syncOnboardingAnswersToFirestore();
  await getAllHabits();
}

export type GoogleSignInResult = {
  status: "ok" | "deactivated" | "needs_native_setup";
  uid?: string;
  email?: string;
  firstName?: string;
};

export function performGoogleSignIn(): Promise<GoogleSignInResult> {
  return holdAuthUpdates(googleSignIn);
}

async function googleSignIn(): Promise<GoogleSignInResult> {
  try {
    const user = await signInWithGoogleWeb();
    if (!user) return { status: "needs_native_setup" };
    const existing = await loadProfileOrSignOut(user.uid);
    if (existing && isProfileDeactivated(existing)) {
      await signOutUser();
      return {
        status: "deactivated",
        uid: user.uid,
        email: existing.email,
        firstName: existing.firstName,
      };
    }
    if (!existing) {
      await createUserProfile(user.uid, {
        firstName: user.displayName?.split(" ")[0] || "Friend",
        email: (user.email ?? "").toLowerCase(),
      });
    }
    await saveLocalSessionVersion(
      user.uid,
      Number((existing as any)?.sessionVersion ?? 1),
    );
    await waitAtMost(prepareNewAccount(), 10000);
    return { status: "ok", email: user.email ?? undefined };
  } catch (e: any) {
    if (String(e?.message) === "NATIVE_GOOGLE_OAUTH_REQUIRED") {
      return { status: "needs_native_setup" };
    }
    throw e;
  }
}

export async function resendCurrentUserVerificationEmail(): Promise<boolean> {
  const user = getCurrentFirebaseUser();
  if (!user) return false;
  await sendUserEmailVerification(user);
  return true;
}

export type EmailStatus = { email: string; verified: boolean };

/**
 * Asks Firebase whether the emailed link was opened, and copies the answer to the profile.
 * Firebase doesn't tell the app by itself, so call this at startup and on Edit profile.
 */
export async function refreshEmailStatus(): Promise<EmailStatus | null> {
  const user = getCurrentFirebaseUser();
  if (!user?.email) return null;
  if (!user.emailVerified) {
    await user.reload().catch(() => {}); // offline: keep the last known answer
    const db = getFirestoreDb();
    if (user.emailVerified && db) {
      void setDoc(
        doc(db, "users", user.uid),
        { emailVerified: true },
        { merge: true },
      ).catch(() => {});
    }
  }
  return { email: user.email, verified: user.emailVerified };
}

/**
 * Emails a Firebase reset link. An unknown address is treated as success, so this
 * screen can't be used to find out who has an account.
 */
export async function requestPasswordReset(email: string): Promise<void> {
  try {
    await sendPasswordReset(email.trim().toLowerCase());
  } catch (e) {
    if ((e as { code?: string })?.code === "auth/user-not-found") return;
    throw e;
  }
}

/**
 * Saves the new password in Firebase Auth using the code from the emailed link.
 * Firebase also signs the account out on other devices.
 */
export async function saveNewPassword(
  resetCode: string,
  newPassword: string,
): Promise<{ success: boolean; message: string }> {
  try {
    await confirmPasswordResetWithCode(resetCode, newPassword);
    return { success: true, message: "Password updated." };
  } catch (e) {
    switch ((e as { code?: string })?.code) {
      case "auth/expired-action-code":
      case "auth/invalid-action-code":
        return {
          success: false,
          message: "This link has expired or was already used. Ask for a new one.",
        };
      case "auth/weak-password":
        return { success: false, message: "Choose a stronger password." };
      case "auth/user-disabled":
        return { success: false, message: "This account is disabled." };
      default:
        throw e;
    }
  }
}
