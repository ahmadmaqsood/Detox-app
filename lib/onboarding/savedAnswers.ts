/**
 * The onboarding answers saved on this phone. Kept apart from `onboardingStorage` so the
 * database layer can read them without importing itself in a circle.
 */

import Storage from "@/lib/userScopedStorage";
import type { OnboardingAnswers } from "./types";

export const ANSWERS_KEY = "@detox_onboarding_answers_v2";

export async function getSavedOnboardingAnswers(): Promise<OnboardingAnswers | null> {
  try {
    const raw = await Storage.getItem(ANSWERS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as OnboardingAnswers | null;
  } catch {
    return null;
  }
}
