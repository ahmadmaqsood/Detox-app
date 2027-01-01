/**
 * Offline-first Onboarding Answers & User Profile Persistence Layer.
 *
 * Saves the 5 onboarding question answers + generated plan:
 * 1. Immediately into local `expo-sqlite/kv-store` (`@detox_onboarding_answers_v2`)
 * 2. Directly into Firestore `users/{uid}` under `onboardingProfile` (merged cleanly, non-blocking)
 * 3. Syncs Place (`ModeContext` + `PlacesPrefs`), Muslim mode (`DeenSettings` + `ModulesPrefs`),
 *    Risky-time quiet reminder (`scheduleUrgeGentleReminder`). The starter habits themselves are
 *    created with the account, by `ensureSeeded` in `firestoreDatabase`.
 */

import Storage from "@/lib/userScopedStorage";
import { doc, setDoc } from "firebase/firestore";

import { getCurrentFirebaseUser, getFirestoreDb } from "@/lib/firebase";
import {
  addHabit,
  getAllHabits,
  setOnboardingComplete,
} from "@/lib/firestoreDatabase";
import { setLocalOnboardingComplete } from "@/lib/onboardingLocal";
import { updatePlacesPrefs } from "@/lib/profile/profileStorage";
import { updateModulesPrefs } from "@/lib/settings/settingsStorage";
import { updateDeenSettings } from "@/lib/spiritual/spiritualStorage";
import { scheduleUrgeGentleReminder } from "@/lib/urgeSupportService";
import type { Mode } from "@/lib/types";
import { buildFirstDayPlan } from "./planBuilder";
import { ANSWERS_KEY, getSavedOnboardingAnswers } from "./savedAnswers";
import { starterHabitAppearance } from "./starterHabits";
import type { OnboardingAnswers } from "./types";

export { getSavedOnboardingAnswers };

/**
 * Syncs locally saved onboarding answers to Firestore `users/{uid}` once user is authenticated.
 * Safe to call multiple times (idempotent merge).
 */
export async function syncOnboardingAnswersToFirestore(): Promise<void> {
  const user = getCurrentFirebaseUser();
  const db = getFirestoreDb();
  if (!user || !db) return;

  const answers = await getSavedOnboardingAnswers();
  if (!answers) return;

  const plan = buildFirstDayPlan(answers);

  try {
    const userRef = doc(db, "users", user.uid);
    void setDoc(
      userRef,
      {
        v: 1,
        onboardingCompleted: true,
        onboarding: {
          goals: answers.goals,
          work: answers.dailyRole,
          hardTime: answers.hardTime,
          checkInAt: `${String(plan.quietReminderHour).padStart(2, "0")}:${String(plan.quietReminderMinute).padStart(2, "0")}`,
        },
        onboardingProfile: {
          goals: answers.goals,
          dailyRole: answers.dailyRole,
          headClearers: answers.headClearers,
          favoriteSport: answers.favoriteSport,
          hardTime: answers.hardTime,
          primaryPlace: answers.primaryPlace,
          muslimMode: answers.muslimMode,
          quietReminderLabel: plan.quietReminderLabel,
          urgeStarterLabel: plan.urgeStarterLabel,
          completedAt: answers.completedAt,
        },
        updatedAt: Date.now(),
      },
      { merge: true },
    ).catch(() => {});
  } catch {
    // offline safe
  }
}

/**
 * Persists all 5 onboarding answers, applies Place/Deen/Reminder settings,
 * adds the starter habits if a signed-in user has none, and marks onboarding complete.
 */
export async function saveOnboardingPlanAndFinish(
  answers: OnboardingAnswers,
  setMode?: (m: Mode) => Promise<void>,
): Promise<void> {
  const plan = buildFirstDayPlan(answers);

  // 1. Local persistence (instant, works before login/signup too)
  await Storage.setItem(ANSWERS_KEY, JSON.stringify(answers)).catch(() => {});
  await setLocalOnboardingComplete();

  // 2. Apply Places, Mode, Deen Muslim mode, and Risky-Time quiet reminder
  const place: Mode = answers.primaryPlace;

  await Promise.all([
    updatePlacesPrefs({ activePlaceId: place }).catch(() => {}),
    setMode ? setMode(place).catch(() => {}) : Promise.resolve(),
    updateDeenSettings({
      muslimModeEnabled: answers.muslimMode,
      travelModeEnabled: place === "travel",
    }).catch(() => {}),
    updateModulesPrefs({ deen: answers.muslimMode }).catch(() => {}),
    scheduleUrgeGentleReminder({
      enabled: true,
      hour: plan.quietReminderHour,
      minute: plan.quietReminderMinute,
    }).catch(() => {}),
  ]);

  // 3. If user is already signed in, sync immediately to Firestore `users/{uid}`
  const user = getCurrentFirebaseUser();
  if (user) {
    await setOnboardingComplete().catch(() => {});
    await syncOnboardingAnswersToFirestore();

    // A new account gets its habits from `ensureSeeded`. This covers an account with none left.
    const existingHabits = await getAllHabits().catch(() => null);
    if (existingHabits?.length === 0) {
      for (const h of plan.habits) {
        await addHabit({
          name: h.name,
          ...starterHabitAppearance(h),
          mode: place,
          lifeArea: h.lifeArea,
          targetPerDay: h.targetPerDay,
          timeSlot: h.timeSlot,
        }).catch(() => {});
      }
    }
  }
}
