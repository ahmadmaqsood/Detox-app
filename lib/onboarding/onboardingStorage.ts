/**
 * Offline-first Onboarding Answers & User Profile Persistence Layer.
 *
 * Saves the 5 onboarding question answers + generated plan:
 * 1. Immediately into local `expo-sqlite/kv-store` (`@detox_onboarding_answers_v2`)
 * 2. Directly into Firestore `users/{uid}` under `onboardingProfile` (merged cleanly, non-blocking)
 * 3. Syncs Place (`ModeContext` + `PlacesPrefs`), Muslim mode (`DeenSettings` + `ModulesPrefs`),
 *    Risky-time quiet reminder (`scheduleUrgeGentleReminder`), and creates the 3 starter habits
 *    if the user doesn't have habits yet.
 */

import Storage from "expo-sqlite/kv-store";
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
import type { OnboardingAnswers } from "./types";

const ANSWERS_KEY = "@detox_onboarding_answers_v2";

export async function getSavedOnboardingAnswers(): Promise<OnboardingAnswers | null> {
  try {
    const raw = await Storage.getItem(ANSWERS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as OnboardingAnswers;
  } catch {
    return null;
  }
}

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
  const mappedMode: Mode =
    answers.primaryPlace === "office" ? "hostel" : answers.primaryPlace;

  try {
    const userRef = doc(db, "users", user.uid);
    void setDoc(
      userRef,
      {
        onboardingCompleted: true,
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

    // Seed the 3 starter habits on first login if the user has 0 habits yet
    const existingHabits = await getAllHabits().catch(() => []);
    if (existingHabits.length === 0) {
      for (const h of plan.habits) {
        const iconJson = JSON.stringify({
          ios: "checkmark.circle.fill",
          android: h.icon,
          web: h.icon,
          library: "Ionicons",
        });
        await addHabit({
          name: h.name,
          icon: iconJson,
          color: h.lifeArea === "spiritual" ? "#0B8F66" : "#4F3FF0",
          mode: mappedMode,
          lifeArea: h.lifeArea,
          targetPerDay: h.targetPerDay,
          timeSlot: h.timeSlot,
        }).catch(() => {});
      }
    }
  } catch {
    // offline safe
  }
}

/**
 * Persists all 5 onboarding answers, applies Place/Deen/Reminder settings,
 * seeds the 3 tailored starter habits if user has none yet, and marks onboarding complete.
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
  const mappedMode: Mode =
    answers.primaryPlace === "office" ? "hostel" : answers.primaryPlace;

  await Promise.all([
    updatePlacesPrefs({ activePlaceId: mappedMode }).catch(() => {}),
    setMode ? setMode(mappedMode).catch(() => {}) : Promise.resolve(),
    updateDeenSettings({
      muslimModeEnabled: answers.muslimMode,
      travelModeEnabled: mappedMode === "travel",
    }).catch(() => {}),
    updateModulesPrefs({ deen: answers.muslimMode }).catch(() => {}),
    scheduleUrgeGentleReminder({
      enabled: true,
      hour: plan.quietReminderHour,
      minute: plan.quietReminderMinute,
    }).catch(() => {}),
  ]);

  // 3. If user is already signed in, sync immediately to Firestore `users/{uid}` + create starter habits
  const user = getCurrentFirebaseUser();
  if (user) {
    await setOnboardingComplete().catch(() => {});
    await syncOnboardingAnswersToFirestore();

    const existingHabits = await getAllHabits().catch(() => []);
    if (existingHabits.length === 0) {
      for (const h of plan.habits) {
        const iconJson = JSON.stringify({
          ios: "checkmark.circle.fill",
          android: h.icon,
          web: h.icon,
          library: "Ionicons",
        });
        await addHabit({
          name: h.name,
          icon: iconJson,
          color: h.lifeArea === "spiritual" ? "#0B8F66" : "#4F3FF0",
          mode: mappedMode,
          lifeArea: h.lifeArea,
          targetPerDay: h.targetPerDay,
          timeSlot: h.timeSlot,
        }).catch(() => {});
      }
    }
  }
}
