/**
 * Exact Design Tokens verified from Diet and Fitness canvas (Properties -> Code).
 * Daily screens are light (#F1F2F7 / #FFFFFF).
 * Full-focus screens (MealScan, MealLogged, MealAlarm, Workout, SleepNight) are dark (#1D1D42).
 */
export const HEALTH_COLORS = {
  // Light daily surface
  bg: "#F1F2F7",
  card: "#FFFFFF",
  cardMuted: "#F6F7FB",
  border: "#E5E7F0",
  ink: "#111827",
  muted: "#5C6475",
  subtle: "#8B93A6",

  // Brand & Hero
  primary: "#4F3EEF",
  primarySoft: "#EAE6FD",
  primarySoftInk: "#3A2FD0",
  primaryDeep: "#3C2FD4",
  action: "#7AF1C7",
  actionInk: "#0C1F1A",

  // Dark focus stage & dark highlight cards
  darkBg: "#1D1D42",
  darkBgDeep: "#0E1024",
  darkCard: "rgba(255, 255, 255, 0.08)",
  darkBorder: "rgba(255, 255, 255, 0.14)",
  darkInk: "#F5F5FF",
  darkMuted: "#C6C6E0",
  navDark: "#111725",

  // Macros & Metrics
  protein: "#7AF1C7",
  proteinInk: "#065F46",
  carbs: "#FFC061",
  carbsInk: "#92400E",
  fat: "#FF9F8A",
  fatInk: "#9A3412",
  water: "#1D5FAE",
  waterFill: "#2F7FE0",
  waterSoft: "#DCEBFD",
  steps: "#069166",
  stepsSoft: "#E6F7F1",
  over: "#F0A020",
  overSoft: "#FEF3DC",
  danger: "#EF4444",
  dangerSoft: "#FEE2E2",
} as const;

export const HEALTH_RADIUS = {
  hero: 28,
  card: 24,
  md: 16,
  sm: 12,
  pill: 999,
} as const;

export const TOUCH_MIN = 44;
