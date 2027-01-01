/**
 * Five Questions Personalization Views (Q1 to Q5).
 * Matches the exact visual design of the 5-step onboarding questionnaire:
 * - Circular white Back button + 5-segment violet progress bar + "X of 5"
 * - Q1: What should get easier? (2x3 multi-select grid)
 * - Q2: What fills your day? (5 single-select rows + dynamic mint tip banner)
 * - Q3: What clears your head? (2x3 multi-select grid + conditional "Which sport?" chips)
 * - Q4: When is it hardest? (5 single-select rows + live dark lock-screen preview)
 * - Q5: Where are you most days? (2x2 grid + Muslim mode toggle + "Build my first day")
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { SpiritualToggle } from "@/components/spiritual/SpiritualPrimitives";
import {
  HARD_TIME_CONFIG,
  ROLE_DISPLAY,
} from "@/lib/onboarding/planBuilder";
import type {
  DailyRoleId,
  HardTimeId,
  HeadClearerId,
  OnboardingDraft,
  OnboardingGoalId,
  OnboardingPlaceId,
  SportId,
} from "@/lib/onboarding/types";
import {
  SPIRITUAL_CARD_SHADOW,
  SPIRITUAL_COLORS,
} from "@/lib/spiritual/spiritualTheme";

const VIOLET = "#4F3FF0";
const VIOLET_TINT = "#EAE7FF";
const VIOLET_SOFT_BG = "#EEEBFF";
const MINT = "#7CF2C8";
const MINT_INK = "#06261B";
const MINT_BANNER_BG = "#DCF6EA";
const MINT_BANNER_TEXT = "#0B3D2B";

type IoniconName = keyof typeof Ionicons.glyphMap;

const GOAL_ITEMS: Array<{
  id: OnboardingGoalId;
  label: string;
  icon: IoniconName;
}> = [
  { id: "quit_explicit", label: "Quit explicit\ncontent", icon: "eye-off-outline" },
  { id: "less_phone", label: "Less phone, less\nreels", icon: "phone-portrait-outline" },
  { id: "sleep_on_time", label: "Sleep on time", icon: "moon-outline" },
  { id: "never_miss_prayer", label: "Never miss a\nprayer", icon: "sparkles-outline" },
  { id: "eat_better", label: "Eat better", icon: "restaurant-outline" },
  { id: "move_every_day", label: "Move every day", icon: "footsteps-outline" },
];

const ROLE_ITEMS: Array<{
  id: DailyRoleId;
  label: string;
  icon: IoniconName;
}> = [
  { id: "student", label: "Student", icon: "school-outline" },
  { id: "job", label: "Job", icon: "briefcase-outline" },
  { id: "study_and_job", label: "Study and job", icon: "swap-horizontal-outline" },
  { id: "business", label: "My own business", icon: "storefront-outline" },
  { id: "at_home", label: "At home for now", icon: "home-outline" },
];

const HEAD_CLEARER_ITEMS: Array<{
  id: HeadClearerId;
  label: string;
  icon: IoniconName;
}> = [
  { id: "gym", label: "Gym", icon: "barbell-outline" },
  { id: "sport", label: "Playing a sport", icon: "basketball-outline" },
  { id: "walk_or_run", label: "A walk or run", icon: "footsteps-outline" },
  { id: "prayer_or_quran", label: "Prayer or Quran", icon: "moon-outline" },
  { id: "friends", label: "Time with friends", icon: "people-outline" },
  { id: "breathing", label: "Quiet and\nbreathing", icon: "leaf-outline" },
];

const SPORT_CHIPS: Array<{ id: SportId; label: string }> = [
  { id: "cricket", label: "Cricket" },
  { id: "football", label: "Football" },
  { id: "badminton", label: "Badminton" },
  { id: "other", label: "Other" },
];

const HARD_TIME_ITEMS: Array<{
  id: HardTimeId;
  label: string;
  icon: IoniconName;
}> = [
  { id: "after_midnight", label: "After midnight", icon: "moon-outline" },
  { id: "evening", label: "Evening", icon: "partly-sunny-outline" },
  { id: "afternoon", label: "Afternoon", icon: "sunny-outline" },
  { id: "morning", label: "Morning", icon: "alarm-outline" },
  { id: "it_changes", label: "It changes", icon: "swap-horizontal-outline" },
];

const PLACE_ITEMS: Array<{
  id: OnboardingPlaceId;
  label: string;
  icon: IoniconName;
}> = [
  { id: "home", label: "Home", icon: "home-outline" },
  { id: "hostel", label: "Hostel", icon: "business-outline" },
  { id: "office", label: "Office", icon: "briefcase-outline" },
  { id: "travel", label: "Travel", icon: "paper-plane-outline" },
];

export interface OnboardingQuestionsProps {
  questionIndex: 1 | 2 | 3 | 4 | 5;
  answers: OnboardingDraft;
  onChange: (patch: Partial<OnboardingDraft>) => void;
  onBack: () => void;
  onNext: () => void;
  topInset: number;
  bottomInset: number;
}

export function OnboardingQuestions({
  questionIndex,
  answers,
  onChange,
  onBack,
  onNext,
  topInset,
  bottomInset,
}: OnboardingQuestionsProps) {
  const tapHaptic = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const toggleGoal = (id: OnboardingGoalId) => {
    tapHaptic();
    const exists = answers.goals.includes(id);
    const next = exists
      ? answers.goals.filter((g) => g !== id)
      : [...answers.goals, id];
    onChange({ goals: next });
  };

  const toggleHeadClearer = (id: HeadClearerId) => {
    tapHaptic();
    const exists = answers.headClearers.includes(id);
    const next = exists
      ? answers.headClearers.filter((h) => h !== id)
      : [...answers.headClearers, id];
    const sportSelected = next.includes("sport");
    onChange({
      headClearers: next,
      favoriteSport: sportSelected ? answers.favoriteSport ?? "cricket" : null,
    });
  };

  const answered = [
    answers.goals.length > 0,
    answers.dailyRole !== null,
    answers.headClearers.length > 0,
    answers.hardTime !== null,
    answers.primaryPlace !== null,
  ][questionIndex - 1];

  const renderCheckCircle = (selected: boolean) => (
    <View style={[styles.checkCircle, selected && styles.checkCircleSelected]}>
      {selected ? (
        <Ionicons name="checkmark" size={14} color="#FFFFFF" />
      ) : null}
    </View>
  );

  const renderHeader = () => (
    <View style={[styles.topBar, { paddingTop: Math.max(topInset, 12) + 6 }]}>
      <Pressable
        onPress={() => {
          tapHaptic();
          onBack();
        }}
        style={styles.backBtn}
        hitSlop={10}
      >
        <Ionicons name="chevron-back" size={20} color="#111827" />
      </Pressable>

      <View style={styles.progressTrack}>
        {[1, 2, 3, 4, 5].map((step) => (
          <View
            key={step}
            style={[
              styles.progressSeg,
              step <= questionIndex
                ? styles.progressSegActive
                : styles.progressSegIdle,
            ]}
          />
        ))}
      </View>

      <Text style={styles.stepCounter}>{questionIndex} of 5</Text>
    </View>
  );

  const renderQuestionBody = () => {
    if (questionIndex === 1) {
      return (
        <>
          <Text style={styles.title}>What should get easier?</Text>
          <Text style={styles.subtitle}>Pick as many as you like.</Text>

          <View style={styles.grid2}>
            {GOAL_ITEMS.map((item) => {
              const selected = answers.goals.includes(item.id);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => toggleGoal(item.id)}
                  style={[styles.gridCard, selected && styles.cardSelected]}
                >
                  <View style={styles.gridCardTop}>
                    <View
                      style={[
                        styles.iconBox,
                        selected && styles.iconBoxSelected,
                      ]}
                    >
                      <Ionicons
                        name={item.icon}
                        size={20}
                        color={selected ? "#FFFFFF" : VIOLET}
                      />
                    </View>
                    {renderCheckCircle(selected)}
                  </View>
                  <Text style={styles.gridLabel}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </>
      );
    }

    if (questionIndex === 2) {
      const roleTip = answers.dailyRole
        ? ROLE_DISPLAY[answers.dailyRole].tip
        : null;
      return (
        <>
          <Text style={styles.title}>What fills your day?</Text>
          <Text style={styles.subtitle}>So your habits fit around it.</Text>

          <View style={styles.listCol}>
            {ROLE_ITEMS.map((item) => {
              const selected = answers.dailyRole === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    tapHaptic();
                    onChange({ dailyRole: item.id });
                  }}
                  style={[styles.rowCard, selected && styles.cardSelected]}
                >
                  <View
                    style={[
                      styles.iconBox,
                      selected && styles.iconBoxSelected,
                    ]}
                  >
                    <Ionicons
                      name={item.icon}
                      size={20}
                      color={selected ? "#FFFFFF" : VIOLET}
                    />
                  </View>
                  <Text style={styles.rowLabel}>{item.label}</Text>
                  {renderCheckCircle(selected)}
                </Pressable>
              );
            })}
          </View>

          {roleTip ? (
            <View style={styles.mintTipBanner}>
              <Ionicons name="timer-outline" size={18} color={MINT_BANNER_TEXT} />
              <Text style={styles.mintTipText}>{roleTip}</Text>
            </View>
          ) : null}
        </>
      );
    }

    if (questionIndex === 3) {
      const showSportChips = answers.headClearers.includes("sport");
      return (
        <>
          <Text style={styles.title}>What clears your head?</Text>
          <Text style={styles.subtitle}>
            We use these first when an urge comes.
          </Text>

          <View style={styles.grid2}>
            {HEAD_CLEARER_ITEMS.map((item) => {
              const selected = answers.headClearers.includes(item.id);
              return (
                <Pressable
                  key={item.id}
                  onPress={() => toggleHeadClearer(item.id)}
                  style={[styles.gridCard, selected && styles.cardSelected]}
                >
                  <View style={styles.gridCardTop}>
                    <View
                      style={[
                        styles.iconBox,
                        selected && styles.iconBoxSelected,
                      ]}
                    >
                      <Ionicons
                        name={item.icon}
                        size={20}
                        color={selected ? "#FFFFFF" : VIOLET}
                      />
                    </View>
                    {renderCheckCircle(selected)}
                  </View>
                  <Text style={styles.gridLabel}>{item.label}</Text>
                </Pressable>
              );
            })}
          </View>

          {showSportChips ? (
            <View style={styles.sportSection}>
              <Text style={styles.sportHeading}>Which sport?</Text>
              <View style={styles.chipRow}>
                {SPORT_CHIPS.map((chip) => {
                  const active = (answers.favoriteSport ?? "cricket") === chip.id;
                  return (
                    <Pressable
                      key={chip.id}
                      onPress={() => {
                        tapHaptic();
                        onChange({ favoriteSport: chip.id });
                      }}
                      style={[
                        styles.sportChip,
                        active && styles.sportChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.sportChipText,
                          active && styles.sportChipTextActive,
                        ]}
                      >
                        {chip.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
        </>
      );
    }

    if (questionIndex === 4) {
      const hardMeta =
        HARD_TIME_CONFIG[answers.hardTime ?? "after_midnight"];
      return (
        <>
          <Text style={styles.title}>When is it hardest?</Text>
          <Text style={styles.subtitle}>
            We'll send a quiet message just before.
          </Text>

          <View style={styles.listCol}>
            {HARD_TIME_ITEMS.map((item) => {
              const selected = answers.hardTime === item.id;
              return (
                <Pressable
                  key={item.id}
                  onPress={() => {
                    tapHaptic();
                    onChange({ hardTime: item.id });
                  }}
                  style={[styles.rowCard, selected && styles.cardSelected]}
                >
                  <View
                    style={[
                      styles.iconBox,
                      selected && styles.iconBoxSelected,
                    ]}
                  >
                    <Ionicons
                      name={item.icon}
                      size={20}
                      color={selected ? "#FFFFFF" : VIOLET}
                    />
                  </View>
                  <Text style={styles.rowLabel}>{item.label}</Text>
                  {renderCheckCircle(selected)}
                </Pressable>
              );
            })}
          </View>

          <View style={styles.lockPreviewCard}>
            <View style={styles.lockPreviewIcon}>
              <Ionicons name="sync-circle-outline" size={22} color="#FFFFFF" />
            </View>
            <View style={styles.lockPreviewTextCol}>
              <View style={styles.lockPreviewTopRow}>
                <Text style={styles.lockPreviewTitle}>Time for a check-in</Text>
                <Text style={styles.lockPreviewTime}>{hardMeta.formatted}</Text>
              </View>
              <Text style={styles.lockPreviewSub}>
                That is all your lock screen shows.
              </Text>
            </View>
          </View>
        </>
      );
    }

    // Question 5: Place + Muslim mode
    return (
      <>
        <Text style={styles.title}>Where are you most days?</Text>
        <Text style={styles.subtitle}>Each place gets its own habits.</Text>

        <View style={styles.grid2}>
          {PLACE_ITEMS.map((item) => {
            const selected = answers.primaryPlace === item.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => {
                  tapHaptic();
                  onChange({ primaryPlace: item.id });
                }}
                style={[styles.gridCard, selected && styles.cardSelected]}
              >
                <View style={styles.gridCardTop}>
                  <View
                    style={[
                      styles.iconBox,
                      selected && styles.iconBoxSelected,
                    ]}
                  >
                    <Ionicons
                      name={item.icon}
                      size={20}
                      color={selected ? "#FFFFFF" : VIOLET}
                    />
                  </View>
                  {renderCheckCircle(selected)}
                </View>
                <Text style={styles.gridLabel}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.muslimCard}>
          <View style={styles.muslimIconBox}>
            <Ionicons name="moon-outline" size={20} color="#0B7A57" />
          </View>
          <View style={styles.muslimTextCol}>
            <Text style={styles.muslimTitle}>Muslim mode</Text>
            <Text style={styles.muslimSub}>
              Prayer times, Quran and Ramadan
            </Text>
          </View>
          <SpiritualToggle
            value={answers.muslimMode}
            onValueChange={(v) => {
              tapHaptic();
              onChange({ muslimMode: v });
            }}
          />
        </View>
      </>
    );
  };

  return (
    <View style={styles.root}>
      {renderHeader()}

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {renderQuestionBody()}
      </ScrollView>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(bottomInset, 16) + 8 },
        ]}
      >
        <Pressable
          onPress={() => {
            tapHaptic();
            onNext();
          }}
          disabled={!answered}
          accessibilityState={{ disabled: !answered }}
          style={({ pressed }) => [
            styles.mintBtn,
            !answered && { opacity: 0.45 },
            pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
          ]}
        >
          <Text style={styles.mintBtnText}>
            {!answered
              ? questionIndex === 1 || questionIndex === 3
                ? "Pick at least one"
                : "Pick one"
              : questionIndex === 5
                ? "Build my first day"
                : "Next"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 14,
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    ...SPIRITUAL_CARD_SHADOW,
  },
  progressTrack: {
    flex: 1,
    flexDirection: "row",
    gap: 6,
  },
  progressSeg: {
    flex: 1,
    height: 4,
    borderRadius: 99,
  },
  progressSegActive: {
    backgroundColor: VIOLET,
  },
  progressSegIdle: {
    backgroundColor: "#DCE1EC",
  },
  stepCounter: {
    fontSize: 13,
    fontWeight: "600",
    color: "#334155",
    minWidth: 34,
    textAlign: "right",
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.6,
    lineHeight: 34,
  },
  subtitle: {
    marginTop: 6,
    marginBottom: 20,
    fontSize: 14.5,
    color: "#475569",
    fontWeight: "500",
  },
  grid2: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
  },
  gridCard: {
    width: "48.2%",
    minHeight: 128,
    borderRadius: 22,
    backgroundColor: "#FFFFFF",
    padding: 16,
    justifyContent: "space-between",
    borderWidth: 1.5,
    borderColor: "transparent",
    ...SPIRITUAL_CARD_SHADOW,
  },
  cardSelected: {
    backgroundColor: VIOLET_TINT,
    borderColor: VIOLET,
  },
  gridCardTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: VIOLET_SOFT_BG,
    alignItems: "center",
    justifyContent: "center",
  },
  iconBoxSelected: {
    backgroundColor: VIOLET,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#94A3B8",
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  checkCircleSelected: {
    backgroundColor: VIOLET,
    borderColor: VIOLET,
  },
  gridLabel: {
    marginTop: 14,
    fontSize: 15,
    fontWeight: "700",
    color: "#0F172A",
    lineHeight: 20,
  },
  listCol: {
    gap: 11,
  },
  rowCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 14,
    borderWidth: 1.5,
    borderColor: "transparent",
    ...SPIRITUAL_CARD_SHADOW,
  },
  rowLabel: {
    flex: 1,
    fontSize: 15.5,
    fontWeight: "700",
    color: "#0F172A",
  },
  mintTipBanner: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: MINT_BANNER_BG,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  mintTipText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "600",
    color: MINT_BANNER_TEXT,
  },
  sportSection: {
    marginTop: 18,
  },
  sportHeading: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
    marginBottom: 10,
  },
  chipRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  sportChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: "#FFFFFF",
    ...SPIRITUAL_CARD_SHADOW,
  },
  sportChipActive: {
    backgroundColor: VIOLET,
  },
  sportChipText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#0F172A",
  },
  sportChipTextActive: {
    color: "#FFFFFF",
  },
  lockPreviewCard: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#141926",
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  lockPreviewIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: VIOLET,
    alignItems: "center",
    justifyContent: "center",
  },
  lockPreviewTextCol: {
    flex: 1,
  },
  lockPreviewTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  lockPreviewTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  lockPreviewTime: {
    fontSize: 12,
    fontWeight: "600",
    color: "#94A3B8",
  },
  lockPreviewSub: {
    marginTop: 2,
    fontSize: 12.5,
    color: "#CBD5E1",
  },
  muslimCard: {
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 16,
    gap: 14,
    ...SPIRITUAL_CARD_SHADOW,
  },
  muslimIconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: "#DCF6EA",
    alignItems: "center",
    justifyContent: "center",
  },
  muslimTextCol: {
    flex: 1,
  },
  muslimTitle: {
    fontSize: 15.5,
    fontWeight: "700",
    color: "#0F172A",
  },
  muslimSub: {
    marginTop: 2,
    fontSize: 13,
    color: "#64748B",
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 10,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
  mintBtn: {
    height: 56,
    borderRadius: 28,
    backgroundColor: MINT,
    alignItems: "center",
    justifyContent: "center",
  },
  mintBtnText: {
    fontSize: 16,
    fontWeight: "800",
    color: MINT_INK,
  },
});

