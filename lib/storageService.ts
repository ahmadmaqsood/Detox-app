/**
 * Firebase Storage Service for Profile Avatars & Optional Meal Photos.
 *
 * Security & privacy rules:
 * - Stores ONLY the Storage path (`avatars/{uid}/me.webp`) in Firestore `users/{uid}.photoPath`,
 *   never a public download URL, so nobody can open another user's photo via a leaked link.
 * - Enforces <= 1 MB image uploads (matching `storage.rules`).
 */

import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import {
  deleteObject,
  getDownloadURL,
  getStorage,
  ref,
  uploadBytes,
} from "firebase/storage";

import {
  getCurrentFirebaseUser,
  getFirebaseApp,
  getFirestoreDb,
} from "@/lib/firebase";

const MAX_BYTES = 1024 * 1024; // 1 MB hard limit matching storage.rules

function getFirebaseStorage() {
  const app = getFirebaseApp();
  if (!app) return null;
  try {
    return getStorage(app);
  } catch {
    return null;
  }
}

export async function uploadProfileAvatar(
  localUri: string,
): Promise<{ photoPath: string } | null> {
  const user = getCurrentFirebaseUser();
  const storage = getFirebaseStorage();
  const db = getFirestoreDb();
  if (!user || !storage) return null;

  const response = await fetch(localUri);
  const blob = await response.blob();
  if (blob.size > MAX_BYTES) {
    throw new Error("Photo is larger than 1 MB. Please pick a smaller image.");
  }

  const photoPath = `avatars/${user.uid}/me.webp`;
  const storageRef = ref(storage, photoPath);
  await uploadBytes(storageRef, blob, {
    contentType: blob.type || "image/webp",
  });

  if (db) {
    void setDoc(
      doc(db, "users", user.uid),
      {
        photoPath,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    ).catch(() => {});
  }

  return { photoPath };
}

export async function resolveStoragePhotoUrl(
  photoPath: string | null | undefined,
): Promise<string | null> {
  if (!photoPath) return null;
  const storage = getFirebaseStorage();
  if (!storage) return null;
  try {
    return await getDownloadURL(ref(storage, photoPath));
  } catch {
    return null;
  }
}

export async function deleteProfileAvatar(): Promise<void> {
  const user = getCurrentFirebaseUser();
  const storage = getFirebaseStorage();
  const db = getFirestoreDb();
  if (!user || !storage) return;

  const photoPath = `avatars/${user.uid}/me.webp`;
  await deleteObject(ref(storage, photoPath)).catch(() => {});
  if (db) {
    void setDoc(
      doc(db, "users", user.uid),
      {
        photoPath: null,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    ).catch(() => {});
  }
}
