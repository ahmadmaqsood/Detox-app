/**
 * Centralized Auth Domain Logic & Session Management.
 * Keeps UI screens thin and testable while coordinating Firebase Auth,
 * Firestore `users/{uid}`, OTP password reset, email verification, and
 * multi-device session revocation ("Log out my other phones").
 */

import Storage from "expo-sqlite/kv-store";
import { doc, setDoc } from "firebase/firestore";

import { generateOtp, sendOtpEmail } from "@/lib/emailService";
import {
  getCurrentFirebaseUser,
  getFirestoreDb,
  sendUserEmailVerification,
  signInWithEmail,
  signInWithGoogleWeb,
  signOutUser,
  signUpWithEmail,
  updateFirebaseDisplayName,
  updateSignedInPassword,
} from "@/lib/firebase";
import {
  createUserProfile,
  getUserProfile,
  savePasswordResetOtp,
  verifyAndResetPassword,
  verifyPasswordResetOtpOnly,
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

export async function performEmailLogin(
  email: string,
  password: string,
): Promise<LoginFlowResult> {
  const cleanEmail = email.trim().toLowerCase();
  const cred = await signInWithEmail(cleanEmail, password);
  const uid = cred.user.uid;
  const profile = await getUserProfile(uid);

  if (profile && (profile.isDeleted === true || profile.isActive === false)) {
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

export async function performEmailSignup(
  firstName: string,
  email: string,
  password: string,
): Promise<{ uid: string; email: string; verificationSent: boolean }> {
  const cleanName = firstName.trim();
  const cleanEmail = email.trim().toLowerCase();

  const cred = await signUpWithEmail(cleanEmail, password);
  const user = cred.user;

  await updateFirebaseDisplayName(user, cleanName);
  await createUserProfile(user.uid, {
    firstName: cleanName,
    email: cleanEmail,
    password,
  });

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

  // Sync any onboarding answers + seed 3 starter habits into Firestore
  await syncOnboardingAnswersToFirestore().catch(() => {});

  return { uid: user.uid, email: cleanEmail, verificationSent };
}

export async function performGoogleSignIn(): Promise<{
  status: "ok" | "needs_native_setup";
  email?: string;
}> {
  try {
    const user = await signInWithGoogleWeb();
    if (!user) return { status: "needs_native_setup" };
    const existing = await getUserProfile(user.uid);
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
    await syncOnboardingAnswersToFirestore().catch(() => {});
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

export async function requestDiscreetResetCode(
  email: string,
): Promise<{ otp: string; provider: string }> {
  const cleanEmail = email.trim().toLowerCase();
  const otp = generateOtp();
  await savePasswordResetOtp(cleanEmail, otp);
  const res = await sendOtpEmail(cleanEmail, otp);
  return { otp, provider: res.provider };
}

export async function verifyResetCodeStep(
  email: string,
  code: string,
): Promise<{ success: boolean; message: string }> {
  return verifyPasswordResetOtpOnly(email.trim().toLowerCase(), code.trim());
}

export async function saveNewPasswordStep(
  email: string,
  code: string,
  newPassword: string,
  logoutOtherPhones: boolean,
): Promise<{ success: boolean; message: string }> {
  const res = await verifyAndResetPassword(
    email.trim().toLowerCase(),
    code.trim(),
    newPassword,
    { logoutOtherDevices: logoutOtherPhones },
  );
  if (!res.success) return res;

  // If currently authenticated, update Firebase Auth password immediately too
  try {
    await updateSignedInPassword(newPassword);
  } catch {
    // Signed-out users already received the Firebase Auth reset link via sendOtpEmail
  }

  return res;
}

