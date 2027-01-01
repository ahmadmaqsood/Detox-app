import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User
} from "firebase/auth";
import { getFirestore, initializeFirestore, type Firestore } from "firebase/firestore";
import { Platform } from "react-native";

type FirebaseWebConfig = {
  apiKey: string;
  authDomain?: string;
  projectId: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId: string;
  measurementId?: string;
};

function getFirebaseConfig(): FirebaseWebConfig | null {
  const extra: any =
    (Constants.expoConfig as any)?.extra ??
    (Constants.manifest as any)?.extra ??
    {};
  const cfg = extra?.firebase?.webConfig;
  if (!cfg?.apiKey || !cfg?.projectId || !cfg?.appId) return null;
  return cfg as FirebaseWebConfig;
}

let _app: FirebaseApp | null = null;
let _auth: Auth | null = null;
let _db: Firestore | null = null;

export function isFirebaseConfigured(): boolean {
  return Boolean(getFirebaseConfig());
}

export function getFirebaseApp(): FirebaseApp | null {
  if (_app) return _app;
  const cfg = getFirebaseConfig();
  if (!cfg) return null;
  _app = getApps().length ? getApps()[0] : initializeApp(cfg);
  return _app;
}

function initAuth(app: FirebaseApp): Auth | null {
  if (Platform.OS === "web") {
    try {
      return getAuth(app);
    } catch (e) {
      console.warn("Failed to get web auth", e);
      return null;
    }
  }
  try {
    const nativeMod = require("firebase/auth") as any;
    if (typeof nativeMod?.getReactNativePersistence === "function") {
      return nativeMod.initializeAuth(app, {
        persistence: nativeMod.getReactNativePersistence(AsyncStorage),
      });
    }
    return getAuth(app);
  } catch (e: unknown) {
    try {
      return getAuth(app);
    } catch (err) {
      console.warn("Failed to initialize Firebase Auth:", err ?? e);
      return null;
    }
  }
}

export function getFirebaseAuth(): Auth | null {
  if (_auth) return _auth;
  const app = getFirebaseApp();
  if (!app) return null;
  try {
    _auth = initAuth(app);
  } catch (e) {
    console.warn("Unexpected getFirebaseAuth error:", e);
    _auth = null;
  }
  return _auth;
}

export function getFirestoreDb(): Firestore | null {
  if (_db) return _db;
  const app = getFirebaseApp();
  if (!app) return null;
  try {
    _db = initializeFirestore(app, {
      ignoreUndefinedProperties: true,
      experimentalAutoDetectLongPolling: true,
    });
  } catch {
    _db = getFirestore(app);
  }
  return _db;
}

export function getCurrentFirebaseUser(): User | null {
  return getFirebaseAuth()?.currentUser ?? null;
}

let authHolds = 0;
const heldAuthListeners = new Set<() => void>();

/** On disk while a login is being checked, so a check cut short by closing the app is noticed. */
const UNFINISHED_LOGIN_KEY = "@detox_auth_unfinished_login_v1";
let startupCheck: Promise<void> | null = null;

/** Once per launch: signs out a session whose login was never confirmed. */
function discardUnfinishedLogin(auth: Auth): Promise<void> {
  startupCheck ??= (async () => {
    if ((await AsyncStorage.getItem(UNFINISHED_LOGIN_KEY)) === null) return;
    await auth.authStateReady();
    await signOut(auth);
    await AsyncStorage.removeItem(UNFINISHED_LOGIN_KEY);
  })().catch((e) => console.warn("Startup login check failed:", e));
  return startupCheck;
}

/**
 * Hides sign-in changes from the app until `task` is done. Firebase reports a user as soon as
 * the password is accepted, before we know the account is active or its profile is saved.
 */
export async function holdAuthUpdates<T>(task: () => Promise<T>): Promise<T> {
  const auth = getFirebaseAuth();
  if (auth) await discardUnfinishedLogin(auth);
  authHolds += 1;
  try {
    if (authHolds === 1) {
      await AsyncStorage.setItem(UNFINISHED_LOGIN_KEY, "1").catch(() => {});
    }
    return await task();
  } finally {
    if (authHolds === 1) {
      await AsyncStorage.removeItem(UNFINISHED_LOGIN_KEY).catch(() => {});
    }
    authHolds -= 1;
    if (authHolds === 0) {
      const waiting = [...heldAuthListeners];
      heldAuthListeners.clear();
      waiting.forEach((notify) => notify());
    }
  }
}

export function subscribeAuth(
  callback: (user: User | null) => void,
): () => void {
  const auth = getFirebaseAuth();
  if (!auth) {
    callback(null);
    return () => { };
  }
  let active = true;
  let unsubscribe = () => { };
  const notifyLatest = () => callback(auth.currentUser);
  void discardUnfinishedLogin(auth).then(() => {
    if (!active) return;
    unsubscribe = onAuthStateChanged(auth, (user) => {
      if (authHolds > 0) heldAuthListeners.add(notifyLatest);
      else callback(user);
    });
  });
  return () => {
    active = false;
    heldAuthListeners.delete(notifyLatest);
    unsubscribe();
  };
}

export async function signInWithEmail(email: string, password: string) {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error("Firebase Auth unavailable.");
  return signInWithEmailAndPassword(auth, email.trim(), password);
}

export async function signUpWithEmail(email: string, password: string) {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error("Firebase Auth unavailable.");
  return createUserWithEmailAndPassword(auth, email.trim(), password);
}

export async function signOutUser(): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) return;
  await signOut(auth);
}

export async function sendPasswordReset(email: string): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error("Firebase Auth unavailable.");
  await sendPasswordResetEmail(auth, email.trim());
}

export async function updateFirebaseDisplayName(
  user: User,
  displayName: string,
): Promise<void> {
  await updateProfile(user, { displayName: displayName.trim() }).catch(() => {});
}

export async function sendUserEmailVerification(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function confirmPasswordResetWithCode(
  resetCode: string,
  newPassword: string,
): Promise<void> {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error("Firebase Auth unavailable.");
  await confirmPasswordReset(auth, resetCode, newPassword);
}

export async function signInWithGoogleWeb(): Promise<User | null> {
  const auth = getFirebaseAuth();
  if (!auth) throw new Error("Firebase Auth unavailable.");
  if (Platform.OS !== "web") {
    throw new Error("NATIVE_GOOGLE_OAUTH_REQUIRED");
  }
  const provider = new GoogleAuthProvider();
  const cred = await signInWithPopup(auth, provider);
  return cred.user;
}
