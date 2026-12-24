import { useAppearance } from "@/store/AppearanceContext";
import { radius, spacing } from "@/theme/spacing";
import { typography } from "@/theme/typography";
import { Platform, StyleSheet } from "react-native";

export interface CoachPalette {
  isDark: boolean;
  screenBg: string;
  surface: string;
  surfaceBorder: string;
  datePillBg: string;
  brand: string;
  brandSoft: string;
  brandTextOnSoft: string;
  onlineDot: string;
  onlineText: string;
  todayBadgeBg: string;
  todayBadgeText: string;
  calloutBg: string;
  calloutText: string;
  urgentPillBg: string;
  urgentPillText: string;
  urgentPillBorder: string;
  pillBg: string;
  pillBorder: string;
  pillText: string;
  inputBg: string;
  inputBorder: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  userText: string;
  userTime: string;
}

const LIGHT_PALETTE: CoachPalette = {
  isDark: false,
  screenBg: "#F3F5F9",
  surface: "#FFFFFF",
  surfaceBorder: "#E8ECF3",
  datePillBg: "#E6EAF2",
  brand: "#5243F0",
  brandSoft: "#EAE9FE",
  brandTextOnSoft: "#4F46E5",
  onlineDot: "#10B981",
  onlineText: "#059669",
  todayBadgeBg: "#E2F7EC",
  todayBadgeText: "#047857",
  calloutBg: "#DEF5EA",
  calloutText: "#0B5D38",
  urgentPillBg: "#FDECE8",
  urgentPillText: "#8C2512",
  urgentPillBorder: "#FAD6CE",
  pillBg: "#FFFFFF",
  pillBorder: "#E8ECF3",
  pillText: "#111827",
  inputBg: "#FFFFFF",
  inputBorder: "#DCE2EC",
  textPrimary: "#111827",
  textSecondary: "#4B5563",
  textMuted: "#6B7280",
  userText: "#FFFFFF",
  userTime: "rgba(255, 255, 255, 0.78)",
};

const DARK_PALETTE: CoachPalette = {
  isDark: true,
  screenBg: "#0B0F14",
  surface: "#141B26",
  surfaceBorder: "#1F2937",
  datePillBg: "#1A2230",
  brand: "#6366F1",
  brandSoft: "rgba(99, 102, 241, 0.22)",
  brandTextOnSoft: "#A5B4FC",
  onlineDot: "#34D399",
  onlineText: "#34D399",
  todayBadgeBg: "rgba(16, 185, 129, 0.16)",
  todayBadgeText: "#34D399",
  calloutBg: "rgba(16, 185, 129, 0.14)",
  calloutText: "#A7F3D0",
  urgentPillBg: "rgba(239, 68, 68, 0.18)",
  urgentPillText: "#FCA5A5",
  urgentPillBorder: "rgba(239, 68, 68, 0.28)",
  pillBg: "#141B26",
  pillBorder: "#233044",
  pillText: "#E5E7EB",
  inputBg: "#141B26",
  inputBorder: "#253345",
  textPrimary: "#F3F4F6",
  textSecondary: "#9CA3AF",
  textMuted: "#6B7280",
  userText: "#FFFFFF",
  userTime: "rgba(255, 255, 255, 0.75)",
};

export function useCoachPalette(): CoachPalette {
  const { scheme } = useAppearance();
  return scheme === "light" ? LIGHT_PALETTE : DARK_PALETTE;
}

const softShadow = Platform.select({
  ios: {
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
  },
  android: {
    elevation: 2,
  },
  default: {},
});

const brandShadow = Platform.select({
  ios: {
    shadowColor: "#5243F0",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.24,
    shadowRadius: 12,
  },
  android: {
    elevation: 4,
  },
  default: {},
});

export const coachStyles = StyleSheet.create({
  screenHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  headerTitleBlock: {
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  headerOnlineRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  headerIconBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    ...softShadow,
  },

  dateNavContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
    paddingBottom: spacing.md,
    gap: spacing.sm,
  },
  dateNavPill: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
    paddingVertical: 8,
    paddingHorizontal: spacing.md,
    borderRadius: radius.full,
  },
  dateNavCenter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dateNavArrow: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: "center",
    justifyContent: "center",
    ...softShadow,
  },
  dateBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.full,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },

  list: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xs,
  },

  chatHeader: {
    alignItems: "center",
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  coachAvatarOuter: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xs,
  },
  coachAvatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  onlineBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.full,
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
  },
  headerDivider: {
    width: 40,
    height: 2,
    borderRadius: 1,
    marginTop: spacing.xs,
  },

  quickGrid: {
    marginTop: spacing.md,
    gap: spacing.md,
  },
  quickLabel: {
    textAlign: "center",
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  quickRow: {
    flexDirection: "row",
    gap: spacing.sm,
    flexWrap: "wrap",
  },
  quickCard: {
    alignItems: "center",
    gap: spacing.sm,
    paddingVertical: spacing.lg,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    ...softShadow,
  },
  quickIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },

  pillScroll: {
    paddingTop: spacing.xs,
  },
  pillRow: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.full,
    borderWidth: 1,
    ...softShadow,
  },

  bubbleRow: {
    flexDirection: "row",
    marginBottom: spacing.md,
    alignItems: "flex-end",
  },
  bubbleRowUser: {
    justifyContent: "flex-end",
  },
  bubbleRowCoach: {
    justifyContent: "flex-start",
  },
  bubbleAvatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.xxs,
  },
  bubble: {
    gap: spacing.xs,
  },
  bubbleUser: {
    maxWidth: "84%",
    paddingHorizontal: 18,
    paddingVertical: 13,
    borderRadius: 22,
    borderBottomRightRadius: 6,
    ...brandShadow,
  },
  bubbleCoach: {
    maxWidth: "94%",
    minWidth: "72%",
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 12,
    borderRadius: 24,
    borderBottomLeftRadius: 8,
    borderWidth: 1,
    ...softShadow,
  },
  bubbleTime: {
    alignSelf: "flex-end",
    marginTop: 4,
    fontSize: 11,
  },

  // Rich Coach Card blocks
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginTop: 4,
  },
  stepBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  stepBadgeText: {
    fontSize: 13,
    fontWeight: "700",
  },
  stepContent: {
    flex: 1,
    gap: 2,
  },
  calloutBox: {
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginTop: 8,
  },

  typingDots: {
    flexDirection: "row",
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
    alignItems: "center",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },

  inputBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 26,
    paddingHorizontal: 18,
    paddingVertical: Platform.OS === "ios" ? 13 : 11,
    maxHeight: 120,
    ...typography.callout,
    ...softShadow,
  },
  sendBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    ...brandShadow,
  },

  archiveBanner: {
    marginHorizontal: spacing.lg,
    marginTop: spacing.xs,
    marginBottom: spacing.xs,
    borderRadius: radius.lg,
    padding: spacing.md,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
  },
  archiveBannerContent: {
    flex: 1,
    gap: 2,
  },
  archiveActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
  },
  emptyDayContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: spacing["3xl"],
    gap: spacing.sm,
  },
  pastDayBanner: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.xs,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  jumpTodayBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.full,
  },
});
