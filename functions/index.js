/**
 * Detox App Firebase Cloud Functions (Blaze Plan, maxInstances: 20).
 *
 * Server-only responsibilities (never run on the phone):
 * 1. `aiChat` / `coachSend` — AI proxy (Gemini Flash-Lite or Groq), daily usage limit (`users/{uid}/server/usage`),
 *    `config/app.ai.off` kill switch, 120-word `users/{uid}/server/coach` memory, and crisis `urgent: true` detection.
 * 2. `coachForget` — Clears `users/{uid}/server/coach` memory.
 * 3. `requestDelete` / `cancelDelete` / `purgeDeleted` — 30-day account deletion workflow + token revocation + nightly purge.
 * 4. `createShare` / `replyToShare` — 30-day public share cards (strips private urge notes) + friend encouragement reply.
 * 5. `setRole` — Admin-only Firebase Auth custom claim role assignment (`user` | `support` | `admin`).
 */

const { initializeApp } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { FieldValue, getFirestore } = require("firebase-admin/firestore");
const { getStorage } = require("firebase-admin/storage");
const { onRequest } = require("firebase-functions/v2/https");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { defineSecret } = require("firebase-functions/params");

initializeApp();

const GROQ_API_KEY = defineSecret("GROQ_API_KEY");
const GEMINI_API_KEY = defineSecret("GEMINI_API_KEY");

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";
const ALLOWED_GROQ_MODELS = [
  "openai/gpt-oss-20b",
  "openai/gpt-oss-120b",
  "qwen/qwen3.8-27b",
];
const MAX_TOKENS = 1500;
const DEFAULT_DAILY_COACH_LIMIT = 10; // Controlled via config/app.ai.dailyLimit
const CRISIS_REGEX =
  /\b(kill myself|suicide|end my life|self[- ]?harm|hurt myself|want to die)\b/i;

async function verifyBearerUser(req, res) {
  const token = (req.get("Authorization") ?? "").replace(/^Bearer /, "");
  if (!token) {
    res.status(401).json({ error: "Sign in required" });
    return null;
  }
  try {
    return await getAuth().verifyIdToken(token);
  } catch {
    res.status(401).json({ error: "Invalid or expired auth token" });
    return null;
  }
}

async function getAppAiConfig() {
  const db = getFirestore();
  try {
    const snap = await db.doc("config/app").get();
    const ai = snap.exists ? snap.data()?.ai ?? {} : {};
    return {
      off: Boolean(ai.off),
      dailyLimit: Number(ai.dailyLimit) > 0 ? Number(ai.dailyLimit) : DEFAULT_DAILY_COACH_LIMIT,
      geminiModel: typeof ai.model === "string" && ai.model ? ai.model : "gemini-2.5-flash-lite",
    };
  } catch {
    return { off: false, dailyLimit: DEFAULT_DAILY_COACH_LIMIT, geminiModel: "gemini-2.5-flash-lite" };
  }
}

/** Counts today's AI usage in `users/{uid}/server/usage` and enforces daily limit. */
async function takeDailyQuota(uid, bucket, limit) {
  const db = getFirestore();
  const day = new Date().toISOString().slice(0, 10);
  const ref = db.doc(`users/${uid}/server/usage`);
  return db.runTransaction(async (tx) => {
    const data = (await tx.get(ref)).data() ?? {};
    const sameDay = data.day === day;
    const current = sameDay ? Number(data[bucket] ?? 0) : 0;
    if (current >= limit) return false;
    tx.set(
      ref,
      {
        v: 1,
        day,
        coach: sameDay ? Number(data.coach ?? 0) + (bucket === "coach" ? 1 : 0) : bucket === "coach" ? 1 : 0,
        scan: sameDay ? Number(data.scan ?? 0) + (bucket === "scan" ? 1 : 0) : bucket === "scan" ? 1 : 0,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    return true;
  });
}

async function refundDailyQuota(uid, bucket) {
  const db = getFirestore();
  const ref = db.doc(`users/${uid}/server/usage`);
  await ref.set({ [bucket]: FieldValue.increment(-1) }, { merge: true }).catch(() => {});
}

// ─── 1. AI Proxy (`aiChat` — Groq or Gemini Flash-Lite, server-side keys & limits) ──

exports.aiChat = onRequest(
  { secrets: [GROQ_API_KEY, GEMINI_API_KEY], maxInstances: 20, timeoutSeconds: 60 },
  async (req, res) => {
    if (req.method !== "POST") return res.status(405).json({ error: "POST only" });

    const decoded = await verifyBearerUser(req, res);
    if (!decoded) return;
    const uid = decoded.uid;

    const aiCfg = await getAppAiConfig();
    if (aiCfg.off) {
      return res.status(503).json({ error: "AI coach is temporarily paused." });
    }

    const body = req.body ?? {};
    if (!Array.isArray(body.messages)) {
      return res.status(400).json({ error: "Invalid request" });
    }

    const lastUserMsg = [...body.messages].reverse().find((m) => m.role === "user");
    const isUrgent = CRISIS_REGEX.test(String(lastUserMsg?.content ?? ""));
    const bucket = body.kind === "scan" ? "scan" : "coach";

    if (!(await takeDailyQuota(uid, bucket, aiCfg.dailyLimit))) {
      return res.status(429).json({ error: "Daily AI limit reached" });
    }

    const useGemini = body.provider === "gemini" && GEMINI_API_KEY.value();

    try {
      if (useGemini) {
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          aiCfg.geminiModel,
        )}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY.value())}`;
        const contents = body.messages
          .filter((m) => m.role !== "system")
          .slice(-6)
          .map((m) => ({
            role: m.role === "assistant" ? "model" : "user",
            parts: [{ text: String(m.content ?? "").slice(0, 500) }],
          }));
        const systemMsg = body.messages.find((m) => m.role === "system");
        const upstream = await fetch(geminiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: systemMsg ? { parts: [{ text: String(systemMsg.content) }] } : undefined,
            contents,
            generationConfig: { maxOutputTokens: Math.min(Number(body.max_tokens) || 350, MAX_TOKENS) },
          }),
        });
        const data = await upstream.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
        return res.status(upstream.status).json({
          choices: [{ message: { role: "assistant", content: text } }],
          urgent: isUrgent,
        });
      }

      if (!ALLOWED_GROQ_MODELS.includes(body.model)) {
        await refundDailyQuota(uid, bucket);
        return res.status(400).json({ error: "Model not allowed" });
      }

      const upstream = await fetch(GROQ_API_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${GROQ_API_KEY.value()}`,
        },
        body: JSON.stringify({
          model: body.model,
          messages: body.messages.slice(-8),
          temperature: body.temperature,
          top_p: body.top_p,
          reasoning_effort: body.reasoning_effort,
          response_format: body.response_format,
          max_tokens: Math.min(Number(body.max_tokens) || 700, MAX_TOKENS),
        }),
      });
      const retryAfter = upstream.headers.get("retry-after");
      if (retryAfter) res.set("retry-after", retryAfter);
      const payload = await upstream.json();
      if (!upstream.ok) await refundDailyQuota(uid, bucket);
      return res.status(upstream.status).json({ ...payload, urgent: isUrgent });
    } catch (err) {
      await refundDailyQuota(uid, bucket);
      console.error("AI request failed", err);
      return res.status(502).json({ error: "AI service unavailable" });
    }
  },
);

// ─── 2. Structured AI Coach (`coachSend`) & Memory Clear (`coachForget`) ──

exports.coachSend = onRequest(
  { secrets: [GEMINI_API_KEY, GROQ_API_KEY], maxInstances: 20, timeoutSeconds: 60 },
  async (req, res) => {
    if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
    const decoded = await verifyBearerUser(req, res);
    if (!decoded) return;
    const uid = decoded.uid;

    const aiCfg = await getAppAiConfig();
    if (aiCfg.off) return res.status(503).json({ error: "AI coach is paused." });

    const { message, history = [] } = req.body ?? {};
    const cleanMessage = String(message ?? "").trim().slice(0, 500);
    if (!cleanMessage) return res.status(400).json({ error: "Message required" });

    const isUrgent = CRISIS_REGEX.test(cleanMessage);
    if (!(await takeDailyQuota(uid, "coach", aiCfg.dailyLimit))) {
      return res.status(429).json({ error: "Daily coach limit reached" });
    }

    const db = getFirestore();
    const [userSnap, memSnap] = await Promise.all([
      db.doc(`users/${uid}`).get(),
      db.doc(`users/${uid}/server/coach`).get(),
    ]);
    const userDoc = userSnap.exists ? userSnap.data() ?? {} : {};
    const access = userDoc.coachAccess ?? { habits: true, urges: true, prayers: false, food: true };
    const existingMemory = memSnap.exists ? String(memSnap.data()?.memory ?? "") : "";

    const contextBits = [`User name: ${userDoc.name ?? userDoc.firstName ?? "Friend"}`];
    if (access.habits && userDoc.live) {
      contextBits.push(`Streak: ${userDoc.live.streak ?? 0}d (best ${userDoc.live.best ?? 0}d)`);
    }
    if (access.urges && userDoc.live) {
      contextBits.push(`Urges resisted: ${userDoc.live.urgesResisted ?? 0}`);
    }
    if (existingMemory) contextBits.push(`Memory: ${existingMemory}`);

    const systemPrompt =
      `You are a calm, concise Detox habit coach. Reply in <= 90 words in the user's language. ` +
      `Return JSON: {"reply":"...","memory":"<=120 word updated summary or empty","habitSuggestion":null|{"name":"...","when":"evening"}}. ` +
      contextBits.join(" | ");

    const recentMsgs = Array.isArray(history)
      ? history.slice(-6).map((m) => ({
          role: m.role === "assistant" ? "assistant" : "user",
          content: String(m.content ?? "").slice(0, 500),
        }))
      : [];

    try {
      let rawText = "";
      if (GEMINI_API_KEY.value()) {
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          aiCfg.geminiModel,
        )}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY.value())}`;
        const upstream = await fetch(geminiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents: [
              ...recentMsgs.map((m) => ({
                role: m.role === "assistant" ? "model" : "user",
                parts: [{ text: m.content }],
              })),
              { role: "user", parts: [{ text: cleanMessage }] },
            ],
            generationConfig: { maxOutputTokens: 350, responseMimeType: "application/json" },
          }),
        });
        const data = await upstream.json();
        rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
      } else if (GROQ_API_KEY.value()) {
        const upstream = await fetch(GROQ_API_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${GROQ_API_KEY.value()}`,
          },
          body: JSON.stringify({
            model: "openai/gpt-oss-20b",
            messages: [
              { role: "system", content: systemPrompt },
              ...recentMsgs,
              { role: "user", content: cleanMessage },
            ],
            response_format: { type: "json_object" },
            max_tokens: 350,
          }),
        });
        const data = await upstream.json();
        rawText = data?.choices?.[0]?.message?.content ?? "";
      }

      let parsed = { reply: rawText || "Stay steady — one small step right now.", memory: "", habitSuggestion: null };
      try {
        const obj = JSON.parse(rawText);
        if (obj && typeof obj.reply === "string") parsed = obj;
      } catch {
        // plain text fallback
      }

      if (parsed.memory && typeof parsed.memory === "string") {
        const trimmedMem = parsed.memory.split(/\s+/).slice(0, 120).join(" ");
        await db.doc(`users/${uid}/server/coach`).set(
          { v: 1, memory: trimmedMem, updatedAt: FieldValue.serverTimestamp() },
          { merge: true },
        );
      }

      return res.json({
        reply: parsed.reply,
        habitSuggestion: parsed.habitSuggestion ?? null,
        urgent: isUrgent,
      });
    } catch (err) {
      await refundDailyQuota(uid, "coach");
      console.error("coachSend failed", err);
      return res.status(502).json({ error: "Coach unavailable" });
    }
  },
);

exports.coachForget = onRequest({ maxInstances: 10 }, async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const decoded = await verifyBearerUser(req, res);
  if (!decoded) return;
  await getFirestore().doc(`users/${decoded.uid}/server/coach`).delete().catch(() => {});
  return res.json({ ok: true });
});

// ─── 2b. Meal Scanner (`scanMeal` — photo stays in memory, never saved unless user chooses) ──

exports.scanMeal = onRequest(
  { secrets: [GEMINI_API_KEY, GROQ_API_KEY], maxInstances: 20, timeoutSeconds: 60 },
  async (req, res) => {
    if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
    const decoded = await verifyBearerUser(req, res);
    if (!decoded) return;
    const aiCfg = await getAppAiConfig();
    if (aiCfg.off) return res.status(503).json({ error: "AI scan is paused." });

    if (!(await takeDailyQuota(decoded.uid, "scan", Math.max(5, aiCfg.dailyLimit)))) {
      return res.status(429).json({ error: "Daily meal scan limit reached" });
    }

    const { text, imageBase64, mimeType = "image/jpeg" } = req.body ?? {};
    if (!text && !imageBase64) {
      await refundDailyQuota(decoded.uid, "scan");
      return res.status(400).json({ error: "Provide meal text or imageBase64" });
    }

    try {
      if (GEMINI_API_KEY.value()) {
        const parts = [
          {
            text:
              `Identify this meal and return strict JSON: {"name":"...","kcal":0,"p":0,"c":0,"f":0,"items":[{"n":"...","g":100}]}. ` +
              (text ? `User description: ${String(text).slice(0, 300)}` : ""),
          },
        ];
        if (imageBase64) {
          parts.push({ inlineData: { mimeType, data: String(imageBase64) } });
        }
        const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          aiCfg.geminiModel,
        )}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY.value())}`;
        const upstream = await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ role: "user", parts }],
            generationConfig: { maxOutputTokens: 350, responseMimeType: "application/json" },
          }),
        });
        const data = await upstream.json();
        const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? "{}";
        return res.json(JSON.parse(raw));
      }

      return res.status(501).json({ error: "Set GEMINI_API_KEY secret for server meal scan" });
    } catch (err) {
      await refundDailyQuota(decoded.uid, "scan");
      console.error("scanMeal failed", err);
      return res.status(502).json({ error: "Meal scan failed" });
    }
  },
);

// ─── 2c. Rebuild Progress & Reset Data (`rebuildProgress`, `resetData`) ──

exports.rebuildProgress = onRequest({ maxInstances: 10 }, async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const decoded = await verifyBearerUser(req, res);
  if (!decoded) return;
  const uid = decoded.uid;
  const db = getFirestore();

  const daysSnap = await db.collection(`users/${uid}/days`).orderBy("date", "desc").limit(90).get();
  let goodDays = 0;
  let perfectDays = 0;
  let streakNow = 0;
  let streakBroken = false;
  let lastGood = "";

  for (const d of daysSnap.docs) {
    const sum = d.data()?.sum ?? {};
    const done = Number(sum.done ?? 0);
    const total = Number(sum.total ?? 0);
    const isGood = total > 0 && done / total >= 0.5;
    if (isGood) {
      goodDays += 1;
      if (done >= total) perfectDays += 1;
      if (!lastGood) lastGood = d.id;
      if (!streakBroken) streakNow += 1;
    } else {
      streakBroken = true;
    }
  }

  const progRef = db.doc(`users/${uid}/data/progress`);
  const prev = (await progRef.get()).data() ?? {};
  const best = Math.max(Number(prev?.streak?.best ?? 0), streakNow);

  await progRef.set(
    {
      v: 1,
      streak: { now: streakNow, best, last: lastGood },
      totals: { ...(prev.totals ?? {}), goodDays, perfectDays },
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  await db.doc(`users/${uid}`).set(
    { live: { streak: streakNow, best }, updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  );

  return res.json({ ok: true, streakNow, best, goodDays, perfectDays });
});

exports.resetData = onRequest({ maxInstances: 10 }, async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const decoded = await verifyBearerUser(req, res);
  if (!decoded) return;
  const uid = decoded.uid;
  const scope = req.body?.scope ?? "streaks"; // "streaks" | "history" | "all"
  const db = getFirestore();
  const today = new Date().toISOString().slice(0, 10);

  if (scope === "streaks") {
    await db.doc(`users/${uid}/data/progress`).set(
      {
        v: 1,
        from: today,
        streak: { now: 0, best: 0, last: "" },
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    await db.doc(`users/${uid}`).set(
      { live: { streak: 0 }, updatedAt: FieldValue.serverTimestamp() },
      { merge: true },
    );
  } else if (scope === "history" || scope === "all") {
    const colNames = scope === "all" ? ["days", "months", "urges", "workouts", "data"] : ["days", "months"];
    for (const c of colNames) {
      const snap = await db.collection(`users/${uid}/${c}`).limit(500).get();
      const batch = db.batch();
      snap.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
    }
  }

  return res.json({ ok: true, scope });
});

// ─── 3. Account Deletion (`requestDelete`, `cancelDelete`, `purgeDeleted`) ──

exports.requestDelete = onRequest({ maxInstances: 10 }, async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const decoded = await verifyBearerUser(req, res);
  if (!decoded) return;

  const uid = decoded.uid;
  const nowFlag = Boolean(req.body?.now);
  const db = getFirestore();
  const purgeAt = nowFlag ? Date.now() : Date.now() + 30 * 24 * 60 * 60 * 1000;

  await db.doc(`users/${uid}`).set(
    {
      status: "deleting",
      isDeleted: true,
      isActive: false,
      deletedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );

  await db.doc(`deletions/${uid}`).set({
    uid,
    purgeAt,
    now: nowFlag,
    requestedAt: FieldValue.serverTimestamp(),
  });

  // Revoke refresh tokens so all other phones are logged out immediately
  await getAuth().setCustomUserClaims(uid, { ...(decoded.role ? { role: decoded.role } : {}), disabled: true });
  await getAuth().revokeRefreshTokens(uid).catch(() => {});

  return res.json({ ok: true, purgeAt });
});

exports.cancelDelete = onRequest({ maxInstances: 10 }, async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const decoded = await verifyBearerUser(req, res);
  if (!decoded) return;

  const uid = decoded.uid;
  const db = getFirestore();
  await db.doc(`deletions/${uid}`).delete().catch(() => {});
  await db.doc(`users/${uid}`).set(
    {
      status: "active",
      isDeleted: false,
      isActive: true,
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  await getAuth().setCustomUserClaims(uid, { ...(decoded.role ? { role: decoded.role } : {}), disabled: false });
  return res.json({ ok: true });
});

exports.purgeDeleted = onSchedule(
  { schedule: "20 3 * * *", timeZone: "Asia/Karachi", maxInstances: 1 },
  async () => {
    const db = getFirestore();
    const snap = await db.collection("deletions").where("purgeAt", "<=", Date.now()).limit(50).get();
    for (const docSnap of snap.docs) {
      const uid = docSnap.id;
      try {
        await db.recursiveDelete(db.doc(`users/${uid}`));
        const bucket = getStorage().bucket();
        await bucket.deleteFiles({ prefix: `avatars/${uid}/` }).catch(() => {});
        await bucket.deleteFiles({ prefix: `meals/${uid}/` }).catch(() => {});
        await getAuth().deleteUser(uid).catch(() => {});
        await docSnap.ref.delete();
      } catch (err) {
        console.error("purgeDeleted failed for", uid, err);
      }
    }
  },
);

// ─── 4. Public 30-Day Share Cards (`createShare` & `replyToShare`) ──

exports.createShare = onRequest({ maxInstances: 10 }, async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const decoded = await verifyBearerUser(req, res);
  if (!decoded) return;

  const { title, subtitle, stats } = req.body ?? {};
  const db = getFirestore();
  const shareRef = db.collection("shares").doc();
  const expiresAt = Date.now() + 30 * 24 * 60 * 60 * 1000;

  // Never include private urge notes in public share cards
  await shareRef.set({
    v: 1,
    title: String(title ?? "Milestone").slice(0, 80),
    subtitle: String(subtitle ?? "").slice(0, 140),
    stats: Array.isArray(stats) ? stats.slice(0, 4) : [],
    reply: null,
    expiresAt,
    createdAt: FieldValue.serverTimestamp(),
  });
  await db.doc(`shareOwners/${shareRef.id}`).set({ uid: decoded.uid, expiresAt });

  return res.json({ ok: true, id: shareRef.id, expiresAt });
});

exports.replyToShare = onRequest({ maxInstances: 10 }, async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const ALLOWED_REPLIES = ["proud", "keep_going", "dua"];
  const { shareId, choice } = req.body ?? {};
  if (!shareId || !ALLOWED_REPLIES.includes(choice)) {
    return res.status(400).json({ error: "Invalid reply" });
  }
  const ref = getFirestore().doc(`shares/${String(shareId)}`);
  const snap = await ref.get();
  if (!snap.exists || snap.data()?.reply) {
    return res.status(409).json({ error: "Share not found or already replied" });
  }
  await ref.update({ reply: choice, repliedAt: FieldValue.serverTimestamp() });
  return res.json({ ok: true });
});

// ─── 5. Admin Custom Claims Role Assignment (`setRole`) ──────

exports.setRole = onRequest({ maxInstances: 5 }, async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const decoded = await verifyBearerUser(req, res);
  if (!decoded || decoded.role !== "admin") {
    return res.status(403).json({ error: "Admin only" });
  }
  const { targetUid, role } = req.body ?? {};
  if (!targetUid || !["user", "support", "admin"].includes(role)) {
    return res.status(400).json({ error: "Invalid role" });
  }
  await getAuth().setCustomUserClaims(String(targetUid), { role });
  await getFirestore().collection("adminLogs").add({
    by: decoded.uid,
    action: "setRole",
    targetUid,
    role,
    at: FieldValue.serverTimestamp(),
  });
  return res.json({ ok: true });
});

// ─── 6. Admin Broadcast (`announce`), Store Billing (`billingWebhook`), Nightly Stats (`dailyStats`) ──

exports.announce = onRequest({ maxInstances: 5 }, async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const decoded = await verifyBearerUser(req, res);
  if (!decoded || decoded.role !== "admin") {
    return res.status(403).json({ error: "Admin only" });
  }
  const { title, body } = req.body ?? {};
  if (!title || !body) return res.status(400).json({ error: "title and body required" });

  await getFirestore().collection("adminLogs").add({
    by: decoded.uid,
    action: "announce",
    title: String(title).slice(0, 120),
    body: String(body).slice(0, 400),
    at: FieldValue.serverTimestamp(),
  });
  return res.json({ ok: true });
});

exports.billingWebhook = onRequest({ maxInstances: 10 }, async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const { eventHash, uid, tier = "pro", until = null, store = "play" } = req.body ?? {};
  if (!eventHash || !uid) return res.status(400).json({ error: "Invalid webhook payload" });

  const db = getFirestore();
  await db.doc(`purchases/${String(eventHash)}`).set(
    { uid, tier, until, store, receivedAt: FieldValue.serverTimestamp() },
    { merge: true },
  );
  await db.doc(`users/${String(uid)}`).set(
    {
      plan: { tier, until, store },
      updatedAt: FieldValue.serverTimestamp(),
    },
    { merge: true },
  );
  return res.json({ ok: true });
});

exports.dailyStats = onSchedule(
  { schedule: "40 3 * * *", timeZone: "Asia/Karachi", maxInstances: 1 },
  async () => {
    const db = getFirestore();
    const today = new Date().toISOString().slice(0, 10);
    const totalSnap = await db.collection("users").count().get();
    await db.doc(`stats/${today}`).set(
      {
        v: 1,
        date: today,
        totalUsers: totalSnap.data().count,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
  },
);
