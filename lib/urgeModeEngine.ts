import type {
  Mode,
  UrgeLog,
  UrgePlanTier,
  UrgeSessionRecord,
  UrgeStepKind,
  UrgeSupportContact,
  UrgeTriggerKey,
} from "@/lib/types";

// ─── Triggers Catalog ──────────────────────────────────────────

export interface UrgeTriggerDef {
  key: UrgeTriggerKey;
  label: string;
}

export const URGE_TRIGGERS: UrgeTriggerDef[] = [
  { key: "bored", label: "Bored" },
  { key: "lonely", label: "Lonely" },
  { key: "stressed", label: "Stressed" },
  { key: "tired", label: "Tired" },
  { key: "late_night", label: "Late night" },
  { key: "anxious", label: "Anxious" },
  { key: "angry", label: "Angry" },
  { key: "idle_scrolling", label: "Idle scrolling" },
];

export const TRIGGER_LABEL_MAP: Record<UrgeTriggerKey, string> =
  URGE_TRIGGERS.reduce(
    (acc, t) => {
      acc[t.key] = t.label;
      return acc;
    },
    {} as Record<UrgeTriggerKey, string>,
  );

export const HELPED_MOST_OPTIONS = [
  { key: "breathing", label: "Breathing" },
  { key: "pushups", label: "Pushups" },
  { key: "squats", label: "Squats" },
  { key: "call", label: "Call" },
  { key: "walk", label: "Walk" },
  { key: "namaz", label: "Namaz" },
] as const;

export function detectDefaultTriggers(date = new Date()): UrgeTriggerKey[] {
  const hour = date.getHours();
  if (hour >= 22 || hour < 5) {
    return ["bored", "late_night"];
  }
  if (hour >= 13 && hour < 17) {
    return ["bored"];
  }
  return ["idle_scrolling"];
}

// ─── Intensity Classification & Exact Severity Colors ──────────

export type SeverityBucket = "mild" | "strong" | "peak";

export interface IntensityMeta {
  value: number;
  label: string;
  tier: "mild" | "moderate" | "strong" | "overwhelming";
  planTier: UrgePlanTier;
  planTitle: string;
  planStepCount: number;
  waveMinutes: number;
  baseXp: number;
  recommendFocusLock: boolean;
}

export function getIntensityMeta(value: number): IntensityMeta {
  const v = Math.min(10, Math.max(1, Math.round(value)));
  if (v <= 3) {
    return {
      value: v,
      label: "Mild",
      tier: "mild",
      planTier: "quick",
      planTitle: "Quick reset",
      planStepCount: 1,
      waveMinutes: 6,
      baseXp: 10,
      recommendFocusLock: false,
    };
  }
  if (v <= 6) {
    return {
      value: v,
      label: v <= 4 ? "Noticeable" : "Steady",
      tier: "moderate",
      planTier: "steady",
      planTitle: "Steady plan",
      planStepCount: 3,
      waveMinutes: 12,
      baseXp: 18,
      recommendFocusLock: false,
    };
  }
  if (v <= 8) {
    return {
      value: v,
      label: "Very strong",
      tier: "strong",
      planTier: "strong",
      planTitle: "Strong plan",
      planStepCount: 6,
      waveMinutes: 20,
      baseXp: 25,
      recommendFocusLock: true,
    };
  }
  return {
    value: v,
    label: "Overwhelming",
    tier: "overwhelming",
    planTier: "strong",
    planTitle: "Strong plan",
    planStepCount: 6,
    waveMinutes: 22,
    baseXp: 35,
    recommendFocusLock: true,
  };
}

export function getSeverityBucket(strength: number): SeverityBucket {
  if (strength <= 4) return "mild";
  if (strength <= 8) return "strong";
  return "peak";
}

export function getUrgeColor(strength: number, isDark = true): string {
  if (strength <= 4) return isDark ? "#7af1c7" : "#059669";
  if (strength <= 6) return isDark ? "#ffc061" : "#D97706";
  return isDark ? "#fd896f" : "#DC2626";
}

// ─── Exact 9-Step Catalog, Boost Matrix & Place Rules ──────────

export interface UrgePlanStep {
  id: string;
  kind: UrgeStepKind;
  reflectionKey: string;
  title: string;
  pastLabel: string;
  shortSubtitle: string;
  expandedDescription: string;
  durationLabel: string;
  durationMinutes: number;
  durationSeconds: number;
  iconIos: string;
  iconIon: string;
  iconFamily?: "ion" | "mci";
  /** Order priority base score */
  baseScore: number;
  /** Breathing params */
  inhaleSec?: number;
  holdSec?: number;
  exhaleSec?: number;
  cycles?: number;
  /** Reps params (pushups / squats) */
  targetReps?: number;
  downCue?: string;
  upCue?: string;
  hintText?: string;
  /** Timer step coaching tips */
  timerTip?: string;
}

const BOOST_MAP: Record<UrgeTriggerKey, Partial<Record<string, number>>> = {
  bored: { pushups: 2, squats: 2, walk: 2 },
  lonely: { call: 5, namaz: 1 },
  stressed: { breathe: 2, walk: 2, namaz: 2 },
  tired: { wudu: 4, breathe: 1, pushups: -3, squats: -1 },
  late_night: { namaz: 2, wudu: 1, pushups: 1 },
  anxious: { breathe: 2, ground: 4, namaz: 2 },
  angry: { wudu: 4, pushups: 2, squats: 1 },
  idle_scrolling: { walk: 3, squats: 2 },
};

const PLACE_DISALLOWED: Record<Mode, string[]> = {
  home: [],
  hostel: [],
  office: ["pushups"],
  travel: ["pushups", "squats"],
};

const CANONICAL_ORDER = [
  "breathe",
  "ground",
  "pushups",
  "squats",
  "wudu",
  "call",
  "walk",
  "dhikr",
  "namaz",
] as const;

export function createUrgeStepCatalog(
  location: Mode,
  supportContact: UrgeSupportContact,
): Record<string, UrgePlanStep> {
  const firstName = supportContact.name.split(" ")[0] || "Ramzan";
  const isHostel = location === "hostel";
  const isOffice = location === "office";
  const isTravel = location === "travel";

  return {
    breathe: {
      id: "breathe",
      kind: "breathing",
      reflectionKey: "breathing",
      title: "Deep breathing",
      pastLabel: "Deep breathing",
      shortSubtitle: "Calm your body first",
      expandedDescription: "Calm your body first",
      durationLabel: "2 min",
      durationMinutes: 2,
      durationSeconds: 84, // 6 * (4+4+6)
      iconIos: "wind",
      iconIon: "weather-windy",
      iconFamily: "mci",
      baseScore: 5,
      inhaleSec: 4,
      holdSec: 4,
      exhaleSec: 6,
      cycles: 6,
    },
    ground: {
      id: "ground",
      kind: "ground",
      reflectionKey: "breathing",
      title: "Name 5 things you see",
      pastLabel: "5-things reset",
      shortSubtitle: "Bring your mind back to the room",
      expandedDescription: "Bring your mind back to the room",
      durationLabel: "1 min",
      durationMinutes: 1,
      durationSeconds: 60,
      iconIos: "eye",
      iconIon: "eye-outline",
      baseScore: 1,
      timerTip:
        "Look slowly around the room. Name 5 things you can see, out loud or quietly.",
    },
    pushups: {
      id: "pushups",
      kind: "pushups",
      reflectionKey: "pushups",
      title: "Do 10 pushups",
      pastLabel: "10 pushups",
      shortSubtitle: "Move the energy into your body",
      expandedDescription: "Move the energy into your body",
      durationLabel: "2 min",
      durationMinutes: 2,
      durationSeconds: 120,
      iconIos: "figure.strengthtraining.traditional",
      iconIon: "arm-flex-outline",
      iconFamily: "mci",
      baseScore: 4,
      targetReps: 10,
      downCue: "Down, breathe in",
      upCue: "Up, breathe out",
      hintText: "Chest low, back straight. Knees on the floor is fine too.",
    },
    squats: {
      id: "squats",
      kind: "squats",
      reflectionKey: "squats",
      title: "Do 15 squats",
      pastLabel: "15 squats",
      shortSubtitle: "Big muscles burn the restlessness",
      expandedDescription: "Big muscles burn the restlessness",
      durationLabel: "2 min",
      durationMinutes: 2,
      durationSeconds: 120,
      iconIos: "figure.strengthtraining.functional",
      iconIon: "human-handsup",
      iconFamily: "mci",
      baseScore: 3,
      targetReps: 15,
      downCue: "Down, sit back",
      upCue: "Up, breathe out",
      hintText: "Sit back like into a chair. Heels stay on the floor.",
    },
    wudu: {
      id: "wudu",
      kind: "wudu",
      reflectionKey: "namaz",
      title: "Make wudu",
      pastLabel: "Made wudu",
      shortSubtitle: "Cool water resets you",
      expandedDescription: "Cool water resets you",
      durationLabel: "2 min",
      durationMinutes: 2,
      durationSeconds: 120,
      iconIos: "drop",
      iconIon: "water-outline",
      baseScore: 2,
      timerTip:
        "Use cool water on your face, arms, and feet. Move slowly and unhurried.",
    },
    call: {
      id: "call",
      kind: "call",
      reflectionKey: "call",
      title: "Call a friend",
      pastLabel: `Called ${firstName}`,
      shortSubtitle: `${firstName} is your support contact`,
      expandedDescription: `${firstName} is your support contact`,
      durationLabel: "4 min",
      durationMinutes: 4,
      durationSeconds: 240,
      iconIos: "phone",
      iconIon: "call-outline",
      baseScore: 1,
      timerTip:
        `Even a 2-minute chat with ${firstName} breaks isolation. You don't have to explain everything.`,
    },
    walk: {
      id: "walk",
      kind: "walk",
      reflectionKey: "walk",
      title: isHostel
        ? "Walk the corridor"
        : isOffice
          ? "Step away & walk"
          : isTravel
            ? "Walk a little"
            : "Walk outside",
      pastLabel: "Walk",
      shortSubtitle: isHostel
        ? "Leave the phone in your room"
        : isOffice
          ? "Step away, no phone"
          : "Fresh air, no phone",
      expandedDescription: isHostel
        ? "Leave the phone in your room"
        : "Fresh air, no phone",
      durationLabel: "5 min",
      durationMinutes: 5,
      durationSeconds: 300,
      iconIos: "figure.walk",
      iconIon: "footsteps-outline",
      baseScore: 2.5,
      timerTip: "Look far ahead, not down. Let your arms swing.",
    },
    dhikr: {
      id: "dhikr",
      kind: "dhikr",
      reflectionKey: "namaz",
      title: "Dhikr, 33 times",
      pastLabel: "Dhikr 33x",
      shortSubtitle: "Slow, one breath at a time",
      expandedDescription: "Slow, one breath at a time",
      durationLabel: "2 min",
      durationMinutes: 2,
      durationSeconds: 120,
      iconIos: "circle.dotted",
      iconIon: "dots-circle",
      iconFamily: "mci",
      baseScore: 1,
      timerTip:
        "SubhanAllah, Alhamdulillah, Allahu Akbar — let each word slow your pulse.",
    },
    namaz: {
      id: "namaz",
      kind: "prayer",
      reflectionKey: "namaz",
      title: "Pray 2 rakat nafl",
      pastLabel: "2 rakat nafl",
      shortSubtitle: "Quiet your heart",
      expandedDescription: "Quiet your heart",
      durationLabel: "5 min",
      durationMinutes: 5,
      durationSeconds: 300,
      iconIos: "moon.stars",
      iconIon: "mosque-outline",
      iconFamily: "mci",
      baseScore: 3,
      hintText:
        "Put the phone down and pray at your own pace. This loop is only a guide.",
    },
  };
}

export function getStepById(
  id: string,
  location: Mode,
  supportContact: UrgeSupportContact,
): UrgePlanStep | null {
  const catalog = createUrgeStepCatalog(location, supportContact);
  return catalog[id] ?? null;
}

export interface SmartUrgePlan {
  tier: UrgePlanTier;
  tierTitle: string;
  steps: UrgePlanStep[];
  spare: UrgePlanStep[];
  totalMinutes: number;
  tuningSummary: string;
  waveMinutes: number;
  recommendFocusLock: boolean;
  xpReward: number;
  intensityMeta: IntensityMeta;
}

function formatTriggerHeadline(triggers: UrgeTriggerKey[]): string {
  if (triggers.length === 0) return "Right now";
  if (triggers.length === 1) return TRIGGER_LABEL_MAP[triggers[0]];
  if (triggers.length === 2) {
    return `${TRIGGER_LABEL_MAP[triggers[0]]} and ${TRIGGER_LABEL_MAP[triggers[1]]}`;
  }
  return `${TRIGGER_LABEL_MAP[triggers[0]]}, ${TRIGGER_LABEL_MAP[triggers[1]]} +${triggers.length - 2}`;
}

function capitalizePlace(loc: Mode): string {
  return loc.charAt(0).toUpperCase() + loc.slice(1);
}

function countHistoricalWins(
  sessions: UrgeSessionRecord[],
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const s of sessions) {
    if (s.status !== "resisted") continue;
    for (const key of s.helpedMost ?? []) {
      counts[key] = (counts[key] ?? 0) + 1;
    }
  }
  return counts;
}

/**
 * Dynamic adaptive 9-step planner (exact spec):
 * - Strength 1–3 -> Quick reset (1 step)
 * - Strength 4–6 -> Steady plan (3 steps)
 * - Strength 7–10 -> Strong plan (6 steps + Focus lock ON by default)
 * Returns unused eligible steps inside `spare` for mid-plan Re-check escalation.
 */
export function buildSmartUrgePlan(params: {
  triggers: UrgeTriggerKey[];
  intensity: number;
  location: Mode;
  supportContact: UrgeSupportContact;
  pastSessions?: UrgeSessionRecord[];
}): SmartUrgePlan {
  const {
    triggers,
    intensity,
    location,
    supportContact,
    pastSessions = [],
  } = params;
  const meta = getIntensityMeta(intensity);
  const catalog = createUrgeStepCatalog(location, supportContact);
  const disallowed = new Set(PLACE_DISALLOWED[location] ?? []);
  const historyWins = countHistoricalWins(pastSessions);

  // Score every eligible step
  const scored = CANONICAL_ORDER.filter((id) => !disallowed.has(id)).map(
    (id, orderIdx) => {
      const step = catalog[id];
      let score = step.baseScore;
      for (const trig of triggers) {
        score += BOOST_MAP[trig]?.[id] ?? 0;
      }
      // Subtle personal boost if user marked this kind as "helped most" twice+
      if ((historyWins[step.reflectionKey] ?? 0) >= 2) {
        score += 1.25;
      }
      return { step, score, orderIdx };
    },
  );

  // Select top N by score (keeping breathing first when near top or score tied)
  scored.sort((a, b) => b.score - a.score || a.orderIdx - b.orderIdx);
  const desiredCount = Math.min(meta.planStepCount, scored.length);
  const chosenIds = new Set(scored.slice(0, desiredCount).map((x) => x.step.id));

  // Ensure breathing is included for strength >= 4 or single step if eligible
  if (!chosenIds.has("breathe") && !disallowed.has("breathe")) {
    const first = scored[0]?.step.id;
    if (desiredCount === 1) {
      chosenIds.clear();
      chosenIds.add("breathe");
    } else if (first) {
      const lastChosen = scored[desiredCount - 1]?.step.id;
      if (lastChosen) chosenIds.delete(lastChosen);
      chosenIds.add("breathe");
    }
  }

  // Order chosen steps naturally along the calming -> physical -> social -> spiritual arc
  const steps = CANONICAL_ORDER.filter((id) => chosenIds.has(id)).map(
    (id) => catalog[id],
  );
  const spare = scored
    .filter((x) => !chosenIds.has(x.step.id))
    .map((x) => x.step);

  const totalMinutes = steps.reduce((sum, s) => sum + s.durationMinutes, 0);

  // Concise natural explanation matching screenshots
  const trigStr = formatTriggerHeadline(triggers);
  const placeStr = capitalizePlace(location);
  let tuningSummary: string;
  if (steps.length === 1) {
    tuningSummary = `${trigStr}, at ${placeStr}: just ${steps[0].id === "breathe" ? "breathing" : steps[0].title.toLowerCase()}, that's enough.`;
  } else {
    const firstWord =
      steps[0].id === "breathe" ? "breathing" : steps[0].title.toLowerCase();
    const secondWord =
      steps[1].id === "pushups"
        ? "pushups"
        : steps[1].id === "squats"
          ? "squats"
          : steps[1].id === "call"
            ? `call ${supportContact.name.split(" ")[0] || "Ramzan"}`
            : steps[1].id === "wudu"
              ? "wudu"
              : steps[1].title.toLowerCase();
    tuningSummary = `${trigStr}, at ${placeStr}: ${firstWord} first, then ${secondWord}.`;
  }

  return {
    tier: meta.planTier,
    tierTitle: meta.planTitle,
    steps,
    spare,
    totalMinutes,
    tuningSummary,
    waveMinutes: Math.max(meta.waveMinutes, totalMinutes),
    recommendFocusLock: meta.recommendFocusLock,
    xpReward: meta.baseXp,
    intensityMeta: meta,
  };
}

// ─── Re-check Adaptive Branching Engine (8 exact states) ───────

export interface RecheckDecision {
  deltaText: string;
  deltaColorKind: "mint" | "neutral" | "coral";
  message: string;
  primaryLabel: string;
  primaryAction: "next" | "finish" | "add_two" | "see_result";
  secondaryLabel: string | null;
  secondaryAction: "finish_early" | "keep_going" | null;
  autoAddOneStep: boolean;
}

export function evaluateRecheck(params: {
  value: number;
  startIntensity: number;
  prevIntensity: number;
  remainingSteps: number;
  spareCount: number;
  supportName: string;
}): RecheckDecision {
  const {
    value,
    startIntensity,
    prevIntensity,
    remainingSteps,
    spareCount,
    supportName,
  } = params;
  const isLast = remainingSteps <= 0;
  const diffFromStart = startIntensity - value;
  const droppedFromPrev = prevIntensity - value;
  const firstName = supportName.split(" ")[0] || "Ramzan";

  const deltaText =
    diffFromStart > 0
      ? `Down ${diffFromStart} from ${startIntensity}`
      : diffFromStart === 0
        ? "Same as the start"
        : `Up ${Math.abs(diffFromStart)} from ${startIntensity}`;
  const deltaColorKind: RecheckDecision["deltaColorKind"] =
    diffFromStart > 0 ? "mint" : diffFromStart === 0 ? "neutral" : "coral";

  // State 1: Not last & value <= 2
  if (!isLast && value <= 2) {
    return {
      deltaText,
      deltaColorKind,
      message:
        "You rode it out. You can stop here and lock in the win, or finish the remaining steps.",
      primaryLabel: "I'm okay, finish here",
      primaryAction: "finish",
      secondaryLabel: `Keep going, ${remainingSteps} ${remainingSteps === 1 ? "step" : "steps"} left`,
      secondaryAction: "keep_going",
      autoAddOneStep: false,
    };
  }

  // State 2: Not last & urge increased above previous reading & spare available
  if (!isLast && value > prevIntensity && spareCount > 0) {
    return {
      deltaText,
      deltaColorKind,
      message:
        "It jumped up, and that happens. I added 1 extra step to your plan so you stay supported.",
      primaryLabel: "Next step",
      primaryAction: "next",
      secondaryLabel: "Finish early",
      secondaryAction: "finish_early",
      autoAddOneStep: true,
    };
  }

  // State 3: Not last & fading from previous
  if (!isLast && droppedFromPrev > 0) {
    return {
      deltaText,
      deltaColorKind,
      message: `It's fading. ${remainingSteps} ${remainingSteps === 1 ? "step" : "steps"} left, and you can stop as soon as it drops to 2.`,
      primaryLabel: "Next step",
      primaryAction: "next",
      secondaryLabel: "Finish early",
      secondaryAction: "finish_early",
      autoAddOneStep: false,
    };
  }

  // State 4: Not last & flat / still high
  if (!isLast) {
    return {
      deltaText,
      deltaColorKind,
      message:
        "Still holding steady. Give the next step a shot — most urges break after the second physical shift.",
      primaryLabel: "Next step",
      primaryAction: "next",
      secondaryLabel: "Finish early",
      secondaryAction: "finish_early",
      autoAddOneStep: false,
    };
  }

  // State 5: Last step & value <= 2
  if (value <= 2) {
    return {
      deltaText,
      deltaColorKind,
      message:
        "You stayed with it until the wave passed. Ready to celebrate this win?",
      primaryLabel: "See my result",
      primaryAction: "see_result",
      secondaryLabel: null,
      secondaryAction: null,
      autoAddOneStep: false,
    };
  }

  // State 6: Last step & value >= 5 & spare available
  if (value >= 5 && spareCount > 0) {
    return {
      deltaText,
      deltaColorKind,
      message:
        "It's still strong, and you did great getting here. Want 2 more calming steps to bring it down?",
      primaryLabel: `Add ${Math.min(2, spareCount)} more ${Math.min(2, spareCount) === 1 ? "step" : "steps"}`,
      primaryAction: "add_two",
      secondaryLabel: "Finish here",
      secondaryAction: "finish_early",
      autoAddOneStep: false,
    };
  }

  // State 7: Last step & value >= 5 & no spare left
  if (value >= 5) {
    return {
      deltaText,
      deltaColorKind,
      message: `You completed every step. If it's still heavy, call ${firstName} again or step away from your phone for 10 minutes.`,
      primaryLabel: "See my result",
      primaryAction: "see_result",
      secondaryLabel: null,
      secondaryAction: null,
      autoAddOneStep: false,
    };
  }

  // State 8: Last step & 3 <= value <= 4
  return {
    deltaText,
    deltaColorKind,
    message:
      "It's low enough to carry on safely. Keep your phone away for a few more minutes.",
    primaryLabel: "See my result",
    primaryAction: "see_result",
    secondaryLabel: null,
    secondaryAction: null,
    autoAddOneStep: false,
  };
}

// ─── Live Urge Strength Decay & Helpers ────────────────────────

export function estimateUrgeStrength(params: {
  startIntensity: number;
  elapsedSeconds: number;
  completedCount: number;
  totalSteps: number;
  waveMinutes: number;
}): number {
  const {
    startIntensity,
    elapsedSeconds,
    completedCount,
    totalSteps,
    waveMinutes,
  } = params;
  const waveSec = Math.max(120, waveMinutes * 60);
  const timeRatio = Math.min(1, elapsedSeconds / waveSec);
  const stepRatio = totalSteps > 0 ? completedCount / totalSteps : 0;

  if (completedCount >= totalSteps && totalSteps > 0) {
    return Math.max(1, Math.min(3, Math.round(startIntensity * 0.25)));
  }

  const combinedProgress = Math.min(1, stepRatio * 0.72 + timeRatio * 0.35);
  const targetFloor = Math.max(1, Math.round(startIntensity * 0.22));
  const current =
    startIntensity - (startIntensity - targetFloor) * combinedProgress;
  return Math.max(targetFloor, Math.min(startIntensity, Math.round(current)));
}

export function estimateRemainingMinutes(params: {
  steps: UrgePlanStep[];
  completedIds: string[];
}): number {
  let min = 0;
  for (const s of params.steps) {
    if (!params.completedIds.includes(s.id)) min += s.durationMinutes;
  }
  return Math.max(1, min);
}

export function computeDynamicXp(params: {
  startIntensity: number;
  completedCount: number;
  totalSteps: number;
  elapsedSeconds: number;
}): number {
  const meta = getIntensityMeta(params.startIntensity);
  const stepRatio =
    params.totalSteps > 0 ? params.completedCount / params.totalSteps : 0;
  const completionBonus = stepRatio >= 1 ? 5 : 0;
  const enduranceBonus = params.elapsedSeconds >= 600 ? 5 : 0;
  return Math.max(
    10,
    Math.round(meta.baseXp * Math.max(0.55, stepRatio)) +
      completionBonus +
      enduranceBonus,
  );
}

export function formatTimerMMSS(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatTimerPaddedMMSS(totalSeconds: number): string {
  const sec = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function formatHourLabel(hour: number, minute = 0): string {
  const h = ((hour % 24) + 24) % 24;
  const period = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  if (minute === 0) return `${h12} ${period}`;
  return `${h12}:${String(minute).padStart(2, "0")} ${period}`;
}

// ─── Real Pattern Insight Engine ───────────────────────────────

export interface UrgeInsightResult {
  headline: string;
  reminderHour: number;
  reminderMinute: number;
  reminderLabel: string;
  sampleSize: number;
}

export function analyzeUrgePattern(
  logs: UrgeLog[],
  sessions: UrgeSessionRecord[],
  fallbackTime = new Date(),
): UrgeInsightResult {
  const allDates: Date[] = [];
  for (const s of sessions) {
    const d = new Date(s.startedAt);
    if (!Number.isNaN(d.getTime())) allDates.push(d);
  }
  for (const l of logs) {
    const d = new Date(l.loggedAt);
    if (!Number.isNaN(d.getTime())) allDates.push(d);
  }

  const afterMidnightCount = allDates.filter((d) => {
    const h = d.getHours();
    return h >= 0 && h < 5;
  }).length;

  const hourCounts = new Map<number, number>();
  for (const d of allDates) {
    const h = d.getHours();
    hourCounts.set(h, (hourCounts.get(h) ?? 0) + 1);
  }

  const total = allDates.length;
  let peakHour = fallbackTime.getHours();
  let peakCount = 0;
  for (const [h, c] of hourCounts.entries()) {
    if (c > peakCount) {
      peakCount = c;
      peakHour = h;
    }
  }

  // Reminder 15 min before peak (if mostly after midnight, default to 11:45 PM)
  const useMidnightWindow = total >= 2 && afterMidnightCount >= total / 2;
  const reminderHour = useMidnightWindow
    ? 23
    : Math.floor((((peakHour * 60 - 15) + 1440) % 1440) / 60);
  const reminderMinute = useMidnightWindow
    ? 45
    : (((peakHour * 60 - 15) + 1440) % 1440) % 60;
  const reminderLabel = formatHourLabel(reminderHour, reminderMinute);

  let headline: string;
  if (useMidnightWindow) {
    headline = `${afterMidnightCount} of your ${total} urges came after midnight.`;
  } else if (total >= 2) {
    headline = `Most of your urges come around ${formatHourLabel(peakHour)}.`;
  } else if (peakHour >= 22 || peakHour < 5) {
    headline = `Late hours like ${formatHourLabel(peakHour)} are often your toughest window.`;
  } else if (peakHour >= 17) {
    headline = `Evenings around ${formatHourLabel(peakHour)} can be a tough window.`;
  } else if (peakHour >= 12) {
    headline = `Afternoons around ${formatHourLabel(peakHour)} can be a tough window.`;
  } else {
    headline = `Mornings around ${formatHourLabel(peakHour)} can be a tough window.`;
  }

  return {
    headline,
    reminderHour,
    reminderMinute,
    reminderLabel,
    sampleSize: total,
  };
}
