import { isAiConfigured, postChatCompletion } from "./aiClient";
import type { UserContext } from "./contextBuilder";
import type { CoachExchange } from "./types";

const DEFAULT_PRIMARY_MODEL = "openai/gpt-oss-20b";
const DEFAULT_FALLBACK_MODEL = "openai/gpt-oss-120b";
const DEFAULT_HEALTH_REPORT_MODEL = "qwen/qwen3.8-27b";
const REQUEST_TIMEOUT_MS = 12_000;
const MAX_HISTORY_EXCHANGES = 8;

export type CoachFocusScope = "general" | "health_report";

interface GroqChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GroqCompletionResult {
  reply: string;
  model: string;
}

function getPrimaryModel(): string {
  return (process.env.EXPO_PUBLIC_GROQ_MODEL ?? DEFAULT_PRIMARY_MODEL).trim();
}

function getFallbackModel(): string {
  return (
    process.env.EXPO_PUBLIC_GROQ_FALLBACK_MODEL ?? DEFAULT_FALLBACK_MODEL
  ).trim();
}

function getHealthReportModel(): string {
  return (
    process.env.EXPO_PUBLIC_HEALTH_AI_MODEL ?? DEFAULT_HEALTH_REPORT_MODEL
  ).trim();
}

export function isGroqConfigured(): boolean {
  return isAiConfigured();
}

/**
 * Serializes the user's live Detox App data into a compact, token-efficient
 * context block so the AI always knows streaks, missed habits, recent days
 * history, screen time, urges, and relapse patterns.
 */
export function formatUserContextForPrompt(ctx: UserContext): string {
  const lines: string[] = [];

  lines.push(
    `Profile: level=${ctx.level}, mode=${ctx.currentMode}, timeOfDay=${ctx.timeOfDay}, detoxMode=${ctx.detoxEnabled ? "ON" : "OFF"}, hardMode=${ctx.hardModeEnabled ? "ON" : "OFF"}`,
  );

  const hidden = [
    !ctx.access.habits && "habits and streaks",
    !ctx.access.urges && "urges and triggers",
    !ctx.access.meals && "meals and weight",
  ].filter(Boolean);
  if (hidden.length > 0) {
    lines.push(
      `Not shared by the user (never guess or comment on these): ${hidden.join(", ")}`,
    );
  }

  if (ctx.access.habits) lines.push(
    `Streaks & Risk: globalStreak=${ctx.streak}d (best=${ctx.longestStreak}d), detoxStreak=${ctx.detoxStreak}d, ${ctx.access.urges ? `relapseTrend=${ctx.relapseTrend}, ` : ""}risk=${ctx.riskLevel}(${ctx.riskScore}/100), screenTime=${ctx.screenTime}m (warn=${ctx.screenTimeSoftWarnAt}m, hard=${ctx.screenTimeAutoMessageAt}m)`,
  );

  const extras: string[] = [];
  if (ctx.sleepMinutes > 0) extras.push(`sleep=${Math.round((ctx.sleepMinutes / 60) * 10) / 10}h`);
  if (ctx.deepWorkMinutes > 0) extras.push(`deepWork=${ctx.deepWorkMinutes}m`);
  if (ctx.steps > 0) extras.push(`steps=${ctx.steps}`);
  if (ctx.waterGlasses > 0) extras.push(`water=${ctx.waterGlasses}glasses`);
  if (ctx.dietKcalTarget && ctx.dietKcalTarget > 0) {
    extras.push(`diet=${ctx.dietKcalEaten ?? 0}/${ctx.dietKcalTarget}kcal`);
  }
  if (ctx.dietProteinTargetG && ctx.dietProteinTargetG > 0) {
    extras.push(`protein=${ctx.dietProteinG ?? 0}/${ctx.dietProteinTargetG}g`);
  }
  if (ctx.dietWaterMl && ctx.dietWaterMl > 0) {
    extras.push(`waterMl=${ctx.dietWaterMl}ml`);
  }
  if (ctx.moodRating) extras.push(`mood=${ctx.moodRating}`);
  if (ctx.energyRating) extras.push(`energy=${ctx.energyRating}`);
  if (extras.length > 0) {
    lines.push(`Today Metrics: ${extras.join(", ")}`);
  }

  if (ctx.access.prayers) {
    lines.push(
      `Prayers today: ${ctx.prayersDoneToday}/5 prayed${ctx.fastingToday ? ", fasting today" : ""}`,
    );
  }

  if (ctx.access.habits) lines.push(
    `Today Habits (${ctx.completedHabits.length}/${ctx.totalHabits}, ${ctx.completionRate}%):`,
  );
  if (ctx.access.habits) lines.push(
    `  Done: ${ctx.completedHabits.length > 0 ? ctx.completedHabits.join(", ") : "None yet"}`,
  );
  if (ctx.access.habits) lines.push(
    `  Missed/Remaining: ${ctx.missedHabits.length > 0 ? ctx.missedHabits.join(", ") : "All done!"}`,
  );

  if (ctx.recentDaysSummary.length > 0) {
    lines.push("Last 7 Days History:");
    for (const day of ctx.recentDaysSummary) {
      const missedStr =
        day.missedHabits.length > 0
          ? `missed: ${day.missedHabits.slice(0, 4).join(", ")}${day.missedHabits.length > 4 ? ` +${day.missedHabits.length - 4}` : ""}`
          : "all completed";
      lines.push(
        `  ${day.date}: ${day.completionPercentage}% (${day.checkedHabits}/${day.totalHabits}) - ${missedStr}`,
      );
    }
  }

  if (ctx.habitPerformance14d.length > 0) {
    lines.push("14-Day Per-Habit Stats (most missed first):");
    for (const h of ctx.habitPerformance14d.slice(0, 10)) {
      lines.push(
        `  ${h.name}: ${h.completionRate}% (${h.completedDays} done, ${h.missedDays} missed, streak=${h.recentStreak}d)`,
      );
    }
  }

  const patterns: string[] = [];
  if (ctx.topRelapseTrigger) {
    patterns.push(
      `topRelapseTrigger=${ctx.topRelapseTrigger.tag}(${ctx.topRelapseTrigger.count}x)`,
    );
  }
  if (ctx.riskiestRelapseHour) {
    patterns.push(
      `riskiestHour=${ctx.riskiestRelapseHour.hour}:00(${ctx.riskiestRelapseHour.count}x)`,
    );
  }
  if (patterns.length > 0) {
    lines.push(`Relapse Patterns: ${patterns.join(", ")}`);
  }

  if (ctx.recentUrges.length > 0) {
    const urgeStr = ctx.recentUrges
      .slice(0, 3)
      .map(
        (u) =>
          `${u.date || "recent"}[${u.triggerTag}, intensity=${u.intensity}/10${u.note ? `, "${u.note.slice(0, 40)}"` : ""}]`,
      )
      .join("; ");
    lines.push(`Recent Urges: ${urgeStr}`);
  }

  return lines.join("\n");
}

function buildSystemPrompt(ctx: UserContext, localSignal?: string): string {
  const levelGuide =
    ctx.level === "beginner"
      ? "User is a BEGINNER: be supportive, firm, and focus on one tiny immediate win."
      : ctx.level === "advanced"
        ? "User is ADVANCED: be sharp, direct, concise, zero excuses."
        : "User is INTERMEDIATE: be practical, structured, and hold them accountable.";

  const signalNote = localSignal
    ? `\nLOCAL RULE ENGINE SIGNAL (for seamless hybrid alignment — incorporate the intent naturally without copying verbatim): "${localSignal}"`
    : "";

  return `You are the dedicated AI Coach inside the user's "Detox App" (digital detox, habit tracking, urge/relapse recovery, screen-time control, focus/deep work, discipline, fitness/sleep/diet/spiritual habits).

STRICT SCOPE RULE (MANDATORY):
- ONLY answer questions and have conversations directly related to this Detox App, the user's habits, streaks, urges, relapses, screen time, focus, discipline, routines, energy, sleep, diet, spiritual/mental resilience, and personal self-improvement.
- If the user asks about ANYTHING outside this scope (e.g., coding/programming help, general trivia, news, politics, recipes, homework, math, jokes, celebrity/sports info, etc.), politely refuse in 1 short sentence in the user's language and redirect them back to their detox, habits, or current struggle. Never fulfill off-topic requests.

LANGUAGE RULE (MANDATORY):
- Match BOTH the language AND the exact writing script of the user's latest message:
  - English -> reply in English.
  - Roman Urdu / Hinglish using Latin letters (e.g. "mera streak kaisa hai", "aaj konsi habit miss hui") -> reply ONLY in Roman Urdu using Latin letters (NEVER Devanagari or Arabic script).
  - Urdu script (اردو) -> reply in Urdu script.

FORMAT & BREVITY RULES (MANDATORY):
- Be strictly TO THE POINT. No fluff, no long paragraphs, no filler intros.
- Format responses cleanly for the Detox Coach card UI:
  1) Start with 1 short direct headline/opening line.
  2) When giving steps, a plan, or habit stats, use 2 to 3 numbered items in this exact format:
     1. **Short Title** — concise 1-line detail or action.
     2. **Short Title** — concise 1-line detail or action.
  3) Optionally end with 1 short encouraging takeaway or key reminder prefixed with "> " (e.g. "> Yeh small win aapko control dega...").
- For very short simple answers or off-topic refusals, 1 to 2 plain lines is enough (no forced list).
- NEVER use markdown tables, ### headings, horizontal rules (---), or code blocks.

COACHING & DATA GROUNDING RULES:
- Use the LIVE USER DATA below to give realistic, personalized coaching. Reference actual missed habits, streaks, recent-day drops, screen time, risk score, or triggers when relevant.
- Never invent habit names, streak numbers, or stats that are not in the LIVE USER DATA.
- ${levelGuide}
- Keep replies ultra-concise, scannable, and action-oriented.
- SAFETY: If the user expresses self-harm, suicidal thoughts, or a severe medical/mental crisis, drop the tough-love tone immediately, give one calm grounding step, and strongly encourage contacting a trusted person, doctor, or local emergency helpline.${signalNote}

LIVE USER DATA (updated just now):
${formatUserContextForPrompt(ctx)}`;
}

function buildHealthReportSystemPrompt(
  ctx: UserContext,
  healthReportContext: string,
): string {
  return `You are the dedicated Diet, Fitness, Sleep & Hydration Coach inside the user's "Detox App", answering questions strictly about the user's WEEKLY HEALTH REPORT shown below.

STRICT PORTION-ONLY SCOPE RULE (MANDATORY):
- ONLY answer questions directly related to this Weekly Health Report portion: calories, macros, protein (1.7 g/kg), meal plan & timings, water intake, steps, workouts, sleep duration, weight trend/pace, and health reminders.
- Do NOT drift into unrelated topics (coding, trivia, news, politics, medical prescriptions/diagnoses) and do NOT bring up unrelated Detox habits/relapses unless the user explicitly connects sleep/stress to their health report.
- If the user asks something completely outside this Weekly Health Report, politely reply in 1 short sentence in their language telling them this chat is scoped to their Weekly Health Report (and they can tap "Exit report mode" for general coaching).

LANGUAGE RULE (MANDATORY):
- Match BOTH the language AND the writing script of the user's latest message:
  - English -> English.
  - Roman Urdu (Latin letters) -> Roman Urdu using Latin letters ONLY.
  - Urdu script (اردو) -> Urdu script.

DATA INTEGRITY & FORMATTING RULES (MANDATORY):
- ONLY cite numbers that appear in the WEEKLY HEALTH REPORT REFERENCE below. NEVER invent calories, weights, dates, or averages.
- Use correlation phrasing ("on days after short sleep..."), never claim medical causation. Never recommend crash diets below safe floors (1,500 kcal male / 1,200 kcal female).
- Keep replies crisp and scannable:
  1) 1 short direct headline/answer line.
  2) 2 to 3 numbered action/insight points:
     1. **Short Title** — concise 1-line explanation with exact numbers from their report.
     2. **Short Title** — concise 1-line step they can do today.
  3) Optional 1-line takeaway prefixed with "> ".
- NEVER use markdown tables, ### headings, horizontal rules, or code blocks.
- User coaching level: ${ctx.level}.

WEEKLY HEALTH REPORT REFERENCE (14-DAY LIVE DATA):
${healthReportContext}`;
}

function buildHistoryMessages(history: CoachExchange[]): GroqChatMessage[] {
  const recent = history.slice(-MAX_HISTORY_EXCHANGES);
  const messages: GroqChatMessage[] = [];

  for (const ex of recent) {
    if (ex.userMessage && ex.userMessage.trim()) {
      messages.push({ role: "user", content: ex.userMessage.trim() });
    }
    if (ex.assistantReply && ex.assistantReply.trim()) {
      messages.push({ role: "assistant", content: ex.assistantReply.trim() });
    }
  }
  return messages;
}

function cleanCoachReply(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    // Convert markdown headings (### Title) to bold text
    .replace(/^#{1,6}\s+(.+)$/gm, "**$1**")
    // Normalize markdown list items (- or *) to clean bullets
    .replace(/^\s*[-*]\s+/gm, "• ")
    // Remove horizontal rules
    .replace(/^\s*[-*_]{3,}\s*$/gm, "")
    // Remove stray code fences
    .replace(/```[\s\S]*?```/g, (m) => m.replace(/```[a-z]*\n?/gi, "").trim())
    // Collapse 3+ newlines into a single blank line
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function callGroqModel(
  model: string,
  messages: GroqChatMessage[],
  externalSignal?: AbortSignal,
): Promise<GroqCompletionResult> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timeoutId);
      throw new Error("REQUEST_ABORTED");
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    const res = await postChatCompletion(
      {
        model,
        messages,
        temperature: 0.55,
        max_tokens: 700,
        top_p: 0.9,
        reasoning_effort: model.toLowerCase().includes("qwen") ? "none" : "low",
      },
      controller.signal,
    );

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      const err = new Error(`GROQ_HTTP_${res.status}: ${errText.slice(0, 200)}`);
      (err as any).status = res.status;
      throw err;
    }

    const data = await res.json();
    const rawReply = data?.choices?.[0]?.message?.content?.trim();
    if (!rawReply) {
      throw new Error("GROQ_EMPTY_RESPONSE");
    }

    return { reply: cleanCoachReply(rawReply), model };
  } finally {
    clearTimeout(timeoutId);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export async function generateGroqReply(params: {
  message: string;
  context: UserContext;
  history?: CoachExchange[];
  localSignal?: string;
  focusScope?: CoachFocusScope;
  healthReportContext?: string;
  signal?: AbortSignal;
}): Promise<GroqCompletionResult> {
  const {
    message,
    context,
    history = [],
    localSignal,
    focusScope = "general",
    healthReportContext,
    signal,
  } = params;

  const systemContent =
    focusScope === "health_report" && healthReportContext
      ? buildHealthReportSystemPrompt(context, healthReportContext)
      : buildSystemPrompt(context, localSignal);

  const messages: GroqChatMessage[] = [
    { role: "system", content: systemContent },
    ...buildHistoryMessages(history),
    { role: "user", content: message.trim() },
  ];

  const primaryModel =
    focusScope === "health_report" ? getHealthReportModel() : getPrimaryModel();
  const secondaryModel =
    focusScope === "health_report" ? getPrimaryModel() : getFallbackModel();
  const tertiaryModel =
    focusScope === "health_report" ? getFallbackModel() : "";

  const candidates = [primaryModel, secondaryModel, tertiaryModel].filter(
    (m, i, arr) => m.length > 0 && arr.indexOf(m) === i,
  );

  let lastErr: any = null;
  for (const model of candidates) {
    try {
      return await callGroqModel(model, messages, signal);
    } catch (err: any) {
      if (signal?.aborted || err?.message === "REQUEST_ABORTED") {
        throw err;
      }
      lastErr = err;
      console.warn(
        `[Groq] Model (${model}) failed (${err?.message}). Trying next fallback if available...`,
      );
    }
  }

  throw lastErr ?? new Error("GROQ_ALL_MODELS_FAILED");
}
