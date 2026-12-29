import type { User } from "firebase/auth";
import type { Href } from "expo-router";

export type AuthNavigationResult =
  | { action: "allow" }
  | { action: "replace"; href: Href };

const TODAY: Href = "/(drawer)/(tabs)/today";

/**
 * Single place for “who may see what”.
 * - Onboarding is always allowed (and is shown on every app open).
 * - Not logged in: only `/onboarding`, `/login`, `/signup` are allowed.
 * - Logged in: full app; `/` goes to Today.
 */
export function resolveAuthNavigation(args: {
  pathname: string;
  segments: string[];
  user: User | null;
  onboardingDone: boolean;
}): AuthNavigationResult {
  const { pathname, segments, user, onboardingDone } = args;
  const path = pathname || "/";
  const isRoot = path === "/" || path === "/index";

  const onOnboarding =
    path.startsWith("/onboarding") || segments.includes("onboarding");

  const onAccountCreated =
    path === "/account-created" || path.endsWith("/account-created");

  const onAuth =
    path === "/login" ||
    path === "/signup" ||
    path === "/forgot-password" ||
    path === "/verify-code" ||
    path === "/reset-password" ||
    path === "/password-changed" ||
    onAccountCreated ||
    segments[0] === "(auth)" ||
    path.endsWith("/login") ||
    path.endsWith("/signup") ||
    path.endsWith("/forgot-password") ||
    path.endsWith("/verify-code") ||
    path.endsWith("/reset-password") ||
    path.endsWith("/password-changed");

  // Onboarding is always accessible.
  if (onOnboarding) return { action: "allow" };

  // Guest: allow login/signup/reset screens.
  if (!user) {
    if (onAuth) return { action: "allow" };
    if (!onboardingDone) return { action: "replace", href: "/onboarding" };
    return { action: "replace", href: "/login" };
  }

  // ── Signed in
  // Allow the "You're in" celebration screen right after sign-up until user taps "Start my first day"
  if (onAccountCreated) return { action: "allow" };
  if (onAuth) return { action: "replace", href: TODAY };
  if (isRoot) {
    return { action: "replace", href: TODAY };
  }

  return { action: "allow" };
}
