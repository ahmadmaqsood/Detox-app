/**
 * Starter habits for each place, chosen from the onboarding answers.
 * Pure TypeScript: what a student in a hostel gets differs from an employee at the office.
 *
 * Order of priority: every goal the user ticked, then Namaz and Quran (Muslim mode), then
 * what fits their role and place, then what clears their head.
 */

import type { Mode, TimeSlot } from "@/lib/types";
import type {
  DailyRoleId,
  OnboardingAnswers,
  OnboardingGoalId,
  SportId,
  StarterHabitPlan,
} from "./types";

export const STARTER_PLACES: Mode[] = ["home", "hostel", "office", "travel"];

const MAX_HABITS_PER_PLACE = 8;

type HabitKey =
  | "clean"
  | "phone"
  | "sleep"
  | "namaz"
  | "quran"
  | "meals"
  | "move"
  | "gym"
  | "walk"
  | "sport"
  | "friends"
  | "breathing"
  | "study"
  | "revision"
  | "officeWork"
  | "focusWork"
  | "topThree"
  | "learnSkill"
  | "planTomorrow"
  | "finishOnTime"
  | "lunchWalk"
  | "familyTime"
  | "callFamily"
  | "houseHelp"
  | "tidyRoom"
  | "water";

const HABITS: Record<HabitKey, StarterHabitPlan> = {
  clean: { name: "No Explicit Content", subtitle: "One clean day at a time", icon: "shield-checkmark-outline", lifeArea: "mental", targetPerDay: 1, timeSlot: "anytime" },
  phone: { name: "No phone after 10 PM", subtitle: "Put it away for the night", icon: "phone-portrait-outline", lifeArea: "mental", targetPerDay: 1, timeSlot: "night" },
  sleep: { name: "Sleep on time", subtitle: "Lights off by 11 PM", icon: "bed-outline", lifeArea: "mental", targetPerDay: 1, timeSlot: "night" },
  namaz: { name: "Namaz", subtitle: "Five a day", icon: "moon-outline", lifeArea: "spiritual", targetPerDay: 5, timeSlot: "anytime" },
  quran: { name: "Quran", subtitle: "One page is enough", icon: "book-outline", lifeArea: "spiritual", targetPerDay: 1, timeSlot: "morning" },
  meals: { name: "Eat balanced meals", subtitle: "Track them in Diet", icon: "restaurant-outline", lifeArea: "food", targetPerDay: 1, timeSlot: "anytime" },
  move: { name: "Move every day", subtitle: "20 minutes, any way you like", icon: "body-outline", lifeArea: "physical", targetPerDay: 1, timeSlot: "evening" },
  gym: { name: "Gym", subtitle: "45 minutes", icon: "barbell-outline", lifeArea: "physical", targetPerDay: 1, timeSlot: "evening" },
  walk: { name: "Walk", subtitle: "20 minutes outdoors", icon: "footsteps-outline", lifeArea: "walk", targetPerDay: 1, timeSlot: "evening" },
  sport: { name: "Play a sport", subtitle: "A game with friends", icon: "basketball-outline", lifeArea: "physical", targetPerDay: 1, timeSlot: "evening" },
  friends: { name: "Time with friends", subtitle: "In person or a call", icon: "people-outline", lifeArea: "mental", targetPerDay: 1, timeSlot: "evening" },
  breathing: { name: "Quiet breathing", subtitle: "5 minutes, phone away", icon: "leaf-outline", lifeArea: "meditation", targetPerDay: 1, timeSlot: "anytime" },
  study: { name: "Study blocks", subtitle: "Three focused sessions", icon: "school-outline", lifeArea: "work", targetPerDay: 3, timeSlot: "afternoon" },
  revision: { name: "Light revision", subtitle: "20 minutes of notes", icon: "school-outline", lifeArea: "learning", targetPerDay: 1, timeSlot: "anytime" },
  officeWork: { name: "Office work", subtitle: "Finish today's main task", icon: "briefcase-outline", lifeArea: "work", targetPerDay: 1, timeSlot: "morning" },
  focusWork: { name: "Focused work", subtitle: "Two blocks without your phone", icon: "timer-outline", lifeArea: "work", targetPerDay: 2, timeSlot: "morning" },
  topThree: { name: "Top 3 tasks", subtitle: "The ones that move your business", icon: "list-outline", lifeArea: "work", targetPerDay: 1, timeSlot: "morning" },
  learnSkill: { name: "Learn a skill", subtitle: "30 minutes of practice", icon: "bulb-outline", lifeArea: "learning", targetPerDay: 1, timeSlot: "morning" },
  planTomorrow: { name: "Plan tomorrow", subtitle: "Two minutes before you stop", icon: "calendar-outline", lifeArea: "work", targetPerDay: 1, timeSlot: "evening" },
  finishOnTime: { name: "Leave work on time", subtitle: "Keep your evening free", icon: "exit-outline", lifeArea: "work", targetPerDay: 1, timeSlot: "evening" },
  lunchWalk: { name: "Walk after lunch", subtitle: "10 minutes away from the desk", icon: "footsteps-outline", lifeArea: "walk", targetPerDay: 1, timeSlot: "afternoon" },
  familyTime: { name: "Family time", subtitle: "Sit together, phones away", icon: "people-outline", lifeArea: "mental", targetPerDay: 1, timeSlot: "evening" },
  callFamily: { name: "Call family", subtitle: "A few minutes is enough", icon: "call-outline", lifeArea: "mental", targetPerDay: 1, timeSlot: "evening" },
  houseHelp: { name: "Help at home", subtitle: "One small job", icon: "home-outline", lifeArea: "mental", targetPerDay: 1, timeSlot: "anytime" },
  tidyRoom: { name: "Tidy my room", subtitle: "Five minutes", icon: "bed-outline", lifeArea: "mental", targetPerDay: 1, timeSlot: "morning" },
  water: { name: "Drink water", subtitle: "Eight glasses", icon: "water-outline", lifeArea: "food", targetPerDay: 8, timeSlot: "anytime" },
};

const GOAL_HABIT: Record<OnboardingGoalId, HabitKey> = {
  quit_explicit: "clean",
  less_phone: "phone",
  sleep_on_time: "sleep",
  never_miss_prayer: "namaz",
  eat_better: "meals",
  move_every_day: "move",
};

/** Most important first, because the list is cut at MAX_HABITS_PER_PLACE. */
const ROLE_HABITS: Record<DailyRoleId, Record<Mode, HabitKey[]>> = {
  student: {
    home: ["study", "familyTime", "houseHelp"],
    hostel: ["study", "callFamily", "tidyRoom"],
    office: ["study", "planTomorrow", "water"],
    travel: ["revision", "callFamily", "water"],
  },
  job: {
    home: ["planTomorrow", "familyTime", "houseHelp"],
    hostel: ["officeWork", "callFamily", "tidyRoom"],
    office: ["focusWork", "finishOnTime", "lunchWalk", "water"],
    travel: ["callFamily", "planTomorrow", "water"],
  },
  study_and_job: {
    home: ["study", "familyTime", "planTomorrow"],
    hostel: ["study", "officeWork", "callFamily"],
    office: ["focusWork", "finishOnTime", "water"],
    travel: ["revision", "callFamily", "water"],
  },
  business: {
    home: ["topThree", "familyTime", "planTomorrow"],
    hostel: ["topThree", "callFamily", "planTomorrow"],
    office: ["topThree", "focusWork", "finishOnTime", "water"],
    travel: ["topThree", "callFamily", "water"],
  },
  at_home: {
    home: ["learnSkill", "familyTime", "houseHelp"],
    hostel: ["learnSkill", "callFamily", "tidyRoom"],
    office: ["focusWork", "planTomorrow", "water"],
    travel: ["callFamily", "water", "breathing"],
  },
};

const SPORT_NAME: Record<SportId, string> = {
  cricket: "Play cricket",
  football: "Play football",
  badminton: "Play badminton",
  other: HABITS.sport.name,
};

const SLOT_ORDER: Record<TimeSlot, number> = {
  morning: 0,
  anytime: 1,
  afternoon: 2,
  evening: 3,
  night: 4,
};

export function starterHabitsForPlace(
  answers: OnboardingAnswers,
  place: Mode,
): StarterHabitPlan[] {
  const goals = answers.goals ?? [];
  const clearers = answers.headClearers ?? [];

  // Gyms and team sports are rarely at hand on the road or at work.
  const settled = place === "home" || place === "hostel";
  const movement: HabitKey[] = [];
  if (settled && clearers.includes("gym")) movement.push("gym");
  if (settled && clearers.includes("sport")) movement.push("sport");
  if (clearers.includes("walk_or_run")) movement.push("walk");

  const keys: HabitKey[] = [];
  for (const goal of goals) {
    // The activity they enjoy is how they "move every day"
    if (goal === "move_every_day") keys.push(movement[0] ?? "move");
    else if (GOAL_HABIT[goal]) keys.push(GOAL_HABIT[goal]);
  }

  if (answers.muslimMode) keys.push("namaz", "quran");
  else if (clearers.includes("prayer_or_quran")) keys.push("quran");

  const [main, ...rest] = (ROLE_HABITS[answers.dailyRole] ?? ROLE_HABITS.student)[place];
  keys.push(main);
  // Everyone gets some movement each day; at work the walk after lunch covers it.
  if (movement.length > 0) keys.push(movement[0]);
  else if (!goals.includes("move_every_day") && !rest.includes("lunchWalk")) keys.push("walk");
  keys.push(...rest, ...movement);
  if (clearers.includes("friends") && settled) keys.push("friends");
  if (clearers.includes("breathing")) keys.push("breathing");

  return [...new Set(keys)]
    .slice(0, MAX_HABITS_PER_PLACE)
    .map((key) =>
      key === "sport"
        ? { ...HABITS.sport, name: SPORT_NAME[answers.favoriteSport ?? "other"] }
        : HABITS[key],
    )
    .sort((a, b) => SLOT_ORDER[a.timeSlot] - SLOT_ORDER[b.timeSlot]);
}

/** Icon and colour in the form habits are stored in. */
export function starterHabitAppearance(habit: StarterHabitPlan): {
  icon: string;
  color: string;
} {
  return {
    icon: JSON.stringify({
      ios: "checkmark.circle.fill",
      android: habit.icon,
      web: habit.icon,
      library: "Ionicons",
    }),
    color: habit.lifeArea === "spiritual" ? "#0B8F66" : "#4F3FF0",
  };
}
