/**
 * Onboarding Story & 5-Question Personalization Domain Models.
 * Stored offline-first and synced to Firestore `users/{uid}` under `onboardingProfile`.
 */

import type { LifeArea, Mode, TimeSlot } from "@/lib/types";

export type OnboardingGoalId =
  | "quit_explicit"
  | "less_phone"
  | "sleep_on_time"
  | "never_miss_prayer"
  | "eat_better"
  | "move_every_day";

export type DailyRoleId =
  | "student"
  | "job"
  | "study_and_job"
  | "business"
  | "at_home";

export type HeadClearerId =
  | "gym"
  | "sport"
  | "walk_or_run"
  | "prayer_or_quran"
  | "friends"
  | "breathing";

export type SportId = "cricket" | "football" | "badminton" | "other";

export type HardTimeId =
  | "after_midnight"
  | "evening"
  | "afternoon"
  | "morning"
  | "it_changes";

export type OnboardingPlaceId = "home" | "hostel" | "office" | "travel";

export interface OnboardingAnswers {
  goals: OnboardingGoalId[];
  dailyRole: DailyRoleId;
  headClearers: HeadClearerId[];
  favoriteSport: SportId | null;
  hardTime: HardTimeId;
  primaryPlace: OnboardingPlaceId;
  muslimMode: boolean;
  completedAt: string; // ISO string
}

/** Answers while the questions are still open: nothing is chosen for the user. */
export type OnboardingDraft = Omit<
  OnboardingAnswers,
  "dailyRole" | "hardTime" | "primaryPlace"
> & {
  dailyRole: DailyRoleId | null;
  hardTime: HardTimeId | null;
  primaryPlace: OnboardingPlaceId | null;
};

export interface StarterHabitPlan {
  name: string;
  subtitle: string;
  icon:
    | "barbell-outline"
    | "basketball-outline"
    | "bed-outline"
    | "body-outline"
    | "book-outline"
    | "briefcase-outline"
    | "bulb-outline"
    | "calendar-outline"
    | "call-outline"
    | "exit-outline"
    | "footsteps-outline"
    | "home-outline"
    | "leaf-outline"
    | "list-outline"
    | "moon-outline"
    | "people-outline"
    | "phone-portrait-outline"
    | "restaurant-outline"
    | "school-outline"
    | "shield-checkmark-outline"
    | "timer-outline"
    | "water-outline";
  lifeArea: LifeArea;
  targetPerDay: number;
  timeSlot: TimeSlot;
}

export interface BuiltFirstDayPlan {
  roleLabel: string; // e.g. "a student"
  habits: StarterHabitPlan[];
  quietReminderHour: number;
  quietReminderMinute: number;
  quietReminderLabel: string; // e.g. "12:45 AM"
  urgeStarterLabel: string; // e.g. "Starts with pushups"
}

