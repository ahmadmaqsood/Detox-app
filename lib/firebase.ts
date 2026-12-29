import AsyncStorage from "@react-native-async-storage/async-storage";
import Constants from "expo-constants";
import { getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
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

export function subscribeAuth(
  callback: (user: User | null) => void,
): () => void {
  const auth = getFirebaseAuth();
  if (!auth) {
    callback(null);
    return () => { };
  }
  return onAuthStateChanged(auth, callback);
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
  await sendEmailVerification(user).catch(() => {});
}

export async function updateSignedInPassword(newPassword: string): Promise<boolean> {
  const user = getCurrentFirebaseUser();
  if (!user) return false;
  await updatePassword(user, newPassword);
  return true;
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
