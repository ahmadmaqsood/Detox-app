/**
 * Deterministic First-Day Plan Builder from the 5 Onboarding Questions.
 * Pure TypeScript — zero I/O, instant live preview, easily unit-tested.
 */

import type {
  BuiltFirstDayPlan,
  DailyRoleId,
  HardTimeId,
  OnboardingAnswers,
  StarterHabitPlan,
} from "./types";

export const ROLE_DISPLAY: Record<
  DailyRoleId,
  { label: string; planNoun: string; tip: string }
> = {
  student: {
    label: "Student",
    planNoun: "a student",
    tip: "We can block apps while you study.",
  },
  job: {
    label: "Job",
    planNoun: "a workday",
    tip: "Focus blocks keep your work hours distraction-free.",
  },
  study_and_job: {
    label: "Study and job",
    planNoun: "a busy schedule",
    tip: "Short habits fit cleanly between classes and shifts.",
  },
  business: {
    label: "My own business",
    planNoun: "a founder",
    tip: "Morning planning protects your highest-leverage hours.",
  },
  at_home: {
    label: "At home for now",
    planNoun: "days at home",
    tip: "A steady morning rhythm gives structure to every day.",
  },
};

export const HARD_TIME_CONFIG: Record<
  HardTimeId,
  { label: string; hour: number; minute: number; formatted: string }
> = {
  after_midnight: {
    label: "After midnight",
    hour: 0,
    minute: 45,
    formatted: "12:45 AM",
  },
  evening: {
    label: "Evening",
    hour: 21,
    minute: 30,
    formatted: "9:30 PM",
  },
  afternoon: {
    label: "Afternoon",
    hour: 15,
    minute: 30,
    formatted: "3:30 PM",
  },
  morning: {
    label: "Morning",
    hour: 8,
    minute: 0,
    formatted: "8:00 AM",
  },
  it_changes: {
    label: "It changes",
    hour: 22,
    minute: 0,
    formatted: "10:00 PM",
  },
};

export function buildFirstDayPlan(answers: OnboardingAnswers): BuiltFirstDayPlan {
  const roleMeta = ROLE_DISPLAY[answers.dailyRole] ?? ROLE_DISPLAY.student;
  const hardMeta =
    HARD_TIME_CONFIG[answers.hardTime] ?? HARD_TIME_CONFIG.after_midnight;

  const habits: StarterHabitPlan[] = [];

  // Slot 1: Phone / Sleep / Clean mind habit based on Q1
  if (
    answers.goals.includes("sleep_on_time") ||
    answers.goals.includes("less_phone")
  ) {
    habits.push({
      name: "No phone after 10 PM",
      subtitle: "We remind you at 9:50 PM",
      icon: "phone-portrait-outline",
      lifeArea: "mental",
      targetPerDay: 1,
      timeSlot: "night",
    });
  } else if (answers.goals.includes("quit_explicit")) {
    habits.push({
      name: "No explicit content",
      subtitle: "Protected by Urge Mode",
      icon: "shield-checkmark-outline",
      lifeArea: "mental",
      targetPerDay: 1,
      timeSlot: "anytime",
    });
  } else {
    habits.push({
      name: "Sleep on time",
      subtitle: "Wind down by 10:30 PM",
      icon: "bed-outline",
      lifeArea: "mental",
      targetPerDay: 1,
      timeSlot: "night",
    });
  }

  // Slot 2: Spiritual (if Muslim mode ON or prayer goal) OR Eat better
  if (answers.muslimMode || answers.goals.includes("never_miss_prayer")) {
    habits.push({
      name: "Namaz",
      subtitle: "Five a day, with adhan",
      icon: "moon-outline",
      lifeArea: "spiritual",
      targetPerDay: 5,
      timeSlot: "anytime",
    });
  } else if (answers.goals.includes("eat_better")) {
    habits.push({
      name: "Eat balanced meals",
      subtitle: "Track calories & protein in Diet",
      icon: "restaurant-outline",
      lifeArea: "food",
      targetPerDay: 1,
      timeSlot: "anytime",
    });
  } else {
    habits.push({
      name: "No explicit content",
      subtitle: "One clean day at a time",
      icon: "shield-checkmark-outline",
      lifeArea: "mental",
      targetPerDay: 1,
      timeSlot: "anytime",
    });
  }

  // Slot 3: Physical / Movement habit based on Q3 head clearers & Q1
  if (answers.headClearers.includes("gym")) {
    habits.push({
      name: "Gym",
      subtitle: "45 minutes, any time",
      icon: "barbell-outline",
      lifeArea: "physical",
      targetPerDay: 1,
      timeSlot: "evening",
    });
  } else if (answers.headClearers.includes("walk_or_run")) {
    habits.push({
      name: "Walk",
      subtitle: "20 minutes outdoors",
      icon: "footsteps-outline",
      lifeArea: "walk",
      targetPerDay: 1,
      timeSlot: "evening",
    });
  } else if (answers.goals.includes("eat_better")) {
    habits.push({
      name: "Clean nutrition",
      subtitle: "Log your meals in Diet",
      icon: "restaurant-outline",
      lifeArea: "food",
      targetPerDay: 1,
      timeSlot: "anytime",
    });
  } else {
    habits.push({
      name: "Move every day",
      subtitle: "20 minutes walk or workout",
      icon: "barbell-outline",
      lifeArea: "physical",
      targetPerDay: 1,
      timeSlot: "anytime",
    });
  }

  // Dynamic first urge step from Q3 head clearers
  let urgeStarterLabel = "Starts with pushups";
  if (answers.headClearers.includes("gym") || answers.headClearers.includes("sport")) {
    urgeStarterLabel = "Starts with pushups";
  } else if (answers.headClearers.includes("prayer_or_quran")) {
    urgeStarterLabel = "Starts with wudu & 2 rakat";
  } else if (answers.headClearers.includes("walk_or_run")) {
    urgeStarterLabel = "Starts with a brisk walk";
  } else if (answers.headClearers.includes("breathing")) {
    urgeStarterLabel = "Starts with deep breathing";
  } else if (answers.headClearers.includes("friends")) {
    urgeStarterLabel = "Starts with calling a friend";
  }

  return {
    roleLabel: roleMeta.planNoun,
    habits: habits.slice(0, 3),
    quietReminderHour: hardMeta.hour,
    quietReminderMinute: hardMeta.minute,
    quietReminderLabel: hardMeta.formatted,
    urgeStarterLabel,
  };
}

