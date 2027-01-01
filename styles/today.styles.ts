import { StyleSheet } from "react-native";

export const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 20,
    gap: 16,
  },

  /* 1. Header */
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  headerTitleWrap: {
    gap: 2,
  },
  headerDateLabel: {
    fontSize: 14,
    fontWeight: "500",
    color: "#64748B",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.5,
  },
  detoxCapsule: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingLeft: 12,
    paddingRight: 6,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  detoxCapsuleText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#0F172A",
  },

  /* 2. Calendar Strip */
  calendarStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  calendarDayCol: {
    alignItems: "center",
    gap: 6,
    minWidth: 40,
  },
  calendarDayName: {
    fontSize: 13,
    fontWeight: "500",
    color: "#8E95A5",
  },
  calendarNumWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  calendarNumWrapSelected: {
    backgroundColor: "#0F172A",
  },
  calendarDayNum: {
    fontSize: 16,
    fontWeight: "600",
    color: "#0F172A",
  },
  calendarDayNumSelected: {
    color: "#FFFFFF",
    fontWeight: "700",
  },

  /* 3. Mode Pills */
  modeSelectorBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#ECEFF4",
    borderRadius: 24,
    padding: 4,
  },
  modePill: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    borderRadius: 20,
  },
  modePillSelected: {
    backgroundColor: "#FFFFFF",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  modePillText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#64748B",
  },
  modePillTextSelected: {
    color: "#0F172A",
    fontWeight: "700",
  },

  /* 4. Hero Card */
  heroCard: {
    borderRadius: 28,
    overflow: "hidden",
    shadowColor: "#4338CA",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 6,
  },
  heroContent: {
    padding: 22,
  },
  heroLabel: {
    fontSize: 15,
    fontWeight: "600",
    color: "rgba(255, 255, 255, 0.9)",
  },
  heroStatRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginTop: 8,
  },
  heroNumberGroup: {
    flexDirection: "row",
    alignItems: "flex-end",
  },
  heroLargeNumber: {
    fontSize: 52,
    fontWeight: "800",
    color: "#FFFFFF",
    lineHeight: 56,
  },
  heroTotalFraction: {
    fontSize: 26,
    fontWeight: "600",
    color: "rgba(255, 255, 255, 0.8)",
    marginBottom: 6,
  },
  heroPctBadge: {
    backgroundColor: "rgba(255, 255, 255, 0.18)",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
    marginBottom: 8,
  },
  heroPctText: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  heroProgressRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    marginVertical: 18,
  },
  heroProgressSegment: {
    flex: 1,
    height: 7,
    borderRadius: 4,
  },
  streaksRow: {
    flexDirection: "row",
    gap: 12,
  },
  streakBox: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.12)",
    borderRadius: 16,
    padding: 14,
  },
  streakLabel: {
    fontSize: 12,
    fontWeight: "500",
    color: "rgba(255, 255, 255, 0.75)",
  },
  streakValue: {
    fontSize: 18,
    fontWeight: "800",
    color: "#FFFFFF",
    marginTop: 4,
  },
  challengeHeroRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.14)",
  },
  challengeLeft: {
    flexDirection: "row",
    alignItems: "center",
  },
  challengeIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
  },
  challengeTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  challengeSubtitle: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.8)",
    marginTop: 2,
  },
  challengeRightText: {
    fontSize: 12,
    fontWeight: "500",
    color: "rgba(255, 255, 255, 0.8)",
    textAlign: "right",
    lineHeight: 16,
  },

  /* 5. Urge Alert Card */
  urgeCard: {
    backgroundColor: "#FEECEB",
    borderRadius: 20,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
  },
  urgeIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: "#EF4444",
    alignItems: "center",
    justifyContent: "center",
  },
  urgeTextBox: {
    flex: 1,
    marginLeft: 14,
  },
  urgeTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
  },
  urgeSubtitle: {
    fontSize: 13,
    color: "#78716C",
    marginTop: 2,
  },

  /* 6. Habits Section */
  habitsHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 8,
  },
  habitsSectionTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.4,
  },
  habitsCountText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#64748B",
  },
  gridContainer: {
    gap: 12,
  },
  gridRow: {
    flexDirection: "row",
    gap: 12,
  },
  gridCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 16,
    minHeight: 148,
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: "#F1F5F9",
    shadowColor: "#0F172A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 10,
    elevation: 2,
  },
  gridCardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
  },
  gridIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  checkCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  checkCircleDone: {
    backgroundColor: "#059669",
  },
  checkCircleTodo: {
    borderWidth: 1.5,
    borderColor: "#CBD5E1",
    backgroundColor: "transparent",
  },
  gridCardBottom: {
    marginTop: 16,
  },
  gridCardTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    lineHeight: 20,
  },
  gridCardStatus: {
    fontSize: 13,
    color: "#64748B",
    marginTop: 4,
    fontWeight: "500",
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 22,
  },
  miniBarRow: {
    flexDirection: "row",
    gap: 3,
    marginTop: 6,
  },
  miniBar: {
    flex: 1,
    height: 3,
    borderRadius: 2,
  },

  /* Empty state */
  emptyStateCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 24,
    padding: 32,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "#F1F5F9",
  },
  emptyStateTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0F172A",
  },
  emptyStateSubtitle: {
    fontSize: 13,
    color: "#64748B",
    textAlign: "center",
  },

  /* Urge Recovery Panel */
  urgePanel: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 2,
  },
  urgePanelTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 12,
  },
  actionList: {
    gap: 8,
  },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: 14,
    gap: 12,
  },
  actionIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  actionLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
  },
  actionCheck: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },

  /* Focus banner */
  focusBanner: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  focusBannerTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  focusBannerSubtitle: {
    fontSize: 12,
    marginTop: 2,
  },
  focusBannerBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  focusBannerBtnText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 12,
  },
});

export default styles;
