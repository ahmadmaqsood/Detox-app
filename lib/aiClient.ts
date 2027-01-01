/**
 * Single entry point for AI chat completions.
 *
 * With EXPO_PUBLIC_AI_PROXY_URL set, requests go to the Cloud Function in `functions/`,
 * which holds the Groq key on the server and checks the user's Firebase sign-in.
 *
 * Without it the app falls back to EXPO_PUBLIC_GROQ_API_KEY. Anything named EXPO_PUBLIC_*
 * is readable inside the installed app, so use that for local development only.
 */

import { getCurrentFirebaseUser } from "@/lib/firebase";

const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

const proxyUrl = () => (process.env.EXPO_PUBLIC_AI_PROXY_URL ?? "").trim();
const directKey = () => (process.env.EXPO_PUBLIC_GROQ_API_KEY ?? "").trim();

export function isAiConfigured(): boolean {
  return Boolean(proxyUrl() || directKey());
}

export async function postChatCompletion(
  body: Record<string, unknown>,
  signal: AbortSignal,
): Promise<Response> {
  const proxy = proxyUrl();
  const token = proxy
    ? await getCurrentFirebaseUser()?.getIdToken()
    : directKey();
  if (!token) throw new Error(proxy ? "AUTH_REQUIRED" : "GROQ_API_KEY_MISSING");

  return fetch(proxy || GROQ_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
    signal,
  });
}
