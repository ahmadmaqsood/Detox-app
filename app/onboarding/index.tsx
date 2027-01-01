/**
 * Complete 12-Step Onboarding Flow:
 * 1. Welcome ("Take back control")
 * 2. Story 1 · 2:07 AM ("One more video?")
 * 3. Story 2 · 15 min later ("Every urge passes")
 * 4. Story 3 · 5:54 AM ("A new kind of morning")
 * 5. Story 4 · 1:00 PM ("One app for all of it")
 * 6. Story 5 · Day 30 ("This is you, in control")
 * 7–11. Five Personalization Questions (Goals, Day, Head Clearers, Hard Time, Place + Muslim Mode)
 * 12. First Day Ready ("Your first day is ready" → saves to User Profile DB & routes forward)
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import React, { useMemo, useState } from "react";
import {
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FirstDayReadyView } from "@/components/onboarding/FirstDayReadyView";
import { OnboardingQuestions } from "@/components/onboarding/OnboardingQuestions";
import {
  Story1NightScene,
  Story2WaveScene,
  Story3MorningScene,
  Story4HelpersScene,
  Story5Day30Scene,
  WelcomeDawnScene,
} from "@/components/onboarding/OnboardingScenes";
import { saveOnboardingPlanAndFinish } from "@/lib/onboarding/onboardingStorage";
import { buildFirstDayPlan } from "@/lib/onboarding/planBuilder";
import type { OnboardingAnswers, OnboardingDraft } from "@/lib/onboarding/types";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";
import { useAuth } from "@/store/AuthContext";
import { useMode } from "@/store/ModeContext";

type StepId =
  | "welcome"
  | "story_1"
  | "story_2"
  | "story_3"
  | "story_4"
  | "story_5"
  | "q1"
  | "q2"
  | "q3"
  | "q4"
  | "q5"
  | "ready";

const STORY_META: Record<
  "story_1" | "story_2" | "story_3" | "story_4" | "story_5",
  {
    index: number;
    timeLabel: string;
    title: string;
    body: string;
    cta: string;
    lightHeader: boolean;
    sceneBg: string;
  }
> = {
  story_1: {
    index: 1,
    timeLabel: "2:07 AM",
    title: "One more video?",
    body: "You meant to sleep hours ago. Then one more video. Then an urge. Many of us know this night.",
    cta: "Next",
    lightHeader: true,
    sceneBg: "#131738",
  },
  story_2: {
    index: 2,
    timeLabel: "15 min later",
    title: "Every urge passes",
    body: 'It rises like a wave, then it falls. Press "I feel an urge" and we stay with you until it does.',
    cta: "Next",
    lightHeader: true,
    sceneBg: "#1B2358",
  },
  story_3: {
    index: 3,
    timeLabel: "5:54 AM",
    title: "A new kind of morning",
    body: "Small habits fill the space the phone took. Do one, tick it, and feel the day change.",
    cta: "Next",
    lightHeader: true,
    sceneBg: "#5B3B8C",
  },
  story_4: {
    index: 4,
    timeLabel: "1:00 PM",
    title: "One app for all of it",
    body: "Six helpers in one place. Tap one to see what it does. Turn off any you don't need.",
    cta: "Next",
    lightHeader: false,
    sceneBg: "#DFDAFC",
  },
  story_5: {
    index: 5,
    timeLabel: "Day 30",
    title: "This is you, in control",
    body: "Slipped one day? You don't lose everything. Your best streak stays, and you carry on.",
    cta: "Make it mine",
    lightHeader: false,
    sceneBg: "#AED9FA",
  },
};

const MINT = "#7CF2C8";
const MINT_INK = "#06261B";

/** Nothing is ticked for the user, except Muslim mode, whose switch is visible on the last question. */
const INITIAL_ANSWERS: OnboardingDraft = {
  goals: [],
  dailyRole: null,
  headClearers: [],
  favoriteSport: null,
  hardTime: null,
  primaryPlace: null,
  muslimMode: true,
  completedAt: "",
};

/** Next is disabled until each question is answered, so the last screen always has everything. */
function completeAnswers(draft: OnboardingDraft): OnboardingAnswers | null {
  const { dailyRole, hardTime, primaryPlace } = draft;
  if (!dailyRole || !hardTime || !primaryPlace) return null;
  return { ...draft, dailyRole, hardTime, primaryPlace };
}

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { setMode } = useMode();

  const [step, setStep] = useState<StepId>("welcome");
  const [answers, setAnswers] = useState<OnboardingDraft>(INITIAL_ANSWERS);
  const [saving, setSaving] = useState(false);

  const finalAnswers = useMemo(() => completeAnswers(answers), [answers]);
  const builtPlan = useMemo(
    () => (finalAnswers ? buildFirstDayPlan(finalAnswers) : null),
    [finalAnswers],
  );

  const patchAnswers = (patch: Partial<OnboardingDraft>) => {
    setAnswers((prev) => ({ ...prev, ...patch }));
  };

  const hapticLight = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  };

  const handleSavePlan = async () => {
    if (saving || !finalAnswers) return;
    setSaving(true);
    try {
      const finalized: OnboardingAnswers = {
        ...finalAnswers,
        completedAt: new Date().toISOString(),
      };
      await saveOnboardingPlanAndFinish(finalized, setMode);
      if (user) {
        router.replace("/(drawer)/(tabs)/today" as any);
      } else {
        router.replace("/(auth)/signup" as any);
      }
    } finally {
      setSaving(false);
    }
  };

  // ── 1. Welcome Screen ──
  if (step === "welcome") {
    return (
      <View style={styles.root}>
        <StatusBar barStyle="light-content" />
        <View style={styles.welcomeSceneWrap}>
          <WelcomeDawnScene />
        </View>

        <View
          style={[
            styles.welcomeSheet,
            { paddingBottom: Math.max(insets.bottom, 16) + 12 },
          ]}
        >
          <View style={styles.welcomeTextBlock}>
            <Text style={styles.welcomeTitle}>Take back control</Text>
            <Text style={styles.welcomeSub}>
              Beat the urge. Build good habits.{"\n"}One small day at a time.
            </Text>
          </View>

          <View style={styles.welcomeActions}>
            <Pressable
              onPress={() => {
                hapticLight();
                setStep("story_1");
              }}
              style={({ pressed }) => [
                styles.mintBtn,
                pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
              ]}
            >
              <Text style={styles.mintBtnText}>Show me how</Text>
            </Pressable>

            <Pressable
              onPress={() => {
                hapticLight();
                router.replace("/login" as any);
              }}
              style={styles.alreadyBtn}
              hitSlop={8}
            >
              <Text style={styles.alreadyBtnText}>
                I already have an account
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  // ── 2–6. Story Screens 1..5 ──
  if (step.startsWith("story_")) {
    const storyKey = step as keyof typeof STORY_META;
    const meta = STORY_META[storyKey];

    const goBack = () => {
      hapticLight();
      if (storyKey === "story_1") setStep("welcome");
      else if (storyKey === "story_2") setStep("story_1");
      else if (storyKey === "story_3") setStep("story_2");
      else if (storyKey === "story_4") setStep("story_3");
      else setStep("story_4");
    };

    const goNext = () => {
      hapticLight();
      if (storyKey === "story_1") setStep("story_2");
      else if (storyKey === "story_2") setStep("story_3");
      else if (storyKey === "story_3") setStep("story_4");
      else if (storyKey === "story_4") setStep("story_5");
      else setStep("q1");
    };

    return (
      <View style={[styles.root, { backgroundColor: meta.sceneBg }]}>
        <StatusBar
          barStyle={meta.lightHeader ? "light-content" : "dark-content"}
        />

        {/* Top story artwork with overlaid 5-segment progress + timestamp + Skip */}
        <View style={styles.storyHeroWrap}>
          {storyKey === "story_1" ? <Story1NightScene /> : null}
          {storyKey === "story_2" ? <Story2WaveScene /> : null}
          {storyKey === "story_3" ? <Story3MorningScene /> : null}
          {storyKey === "story_4" ? <Story4HelpersScene /> : null}
          {storyKey === "story_5" ? <Story5Day30Scene /> : null}

          <View
            style={[
              styles.storyOverlayHeader,
              { paddingTop: Math.max(insets.top, 12) + 8 },
            ]}
          >
            <View style={styles.storyProgressRow}>
              {[1, 2, 3, 4, 5].map((idx) => (
                <View
                  key={idx}
                  style={[
                    styles.storyProgressSeg,
                    {
                      backgroundColor:
                        idx <= meta.index
                          ? meta.lightHeader
                            ? "#FFFFFF"
                            : "#0F172A"
                          : meta.lightHeader
                            ? "rgba(255,255,255,0.3)"
                            : "rgba(15,23,42,0.18)",
                    },
                  ]}
                />
              ))}
            </View>

            <View style={styles.storyTopRow}>
              <Text
                style={[
                  styles.storyTimeLabel,
                  { color: meta.lightHeader ? "#FFFFFF" : "#0F172A" },
                ]}
              >
                {meta.timeLabel}
              </Text>
              <Pressable
                onPress={() => {
                  hapticLight();
                  setStep("q1");
                }}
                hitSlop={10}
              >
                <Text
                  style={[
                    styles.skipLabel,
                    { color: meta.lightHeader ? "#E2E8F0" : "#1E293B" },
                  ]}
                >
                  Skip
                </Text>
              </Pressable>
            </View>
          </View>
        </View>

        {/* Bottom story card */}
        <View
          style={[
            styles.storyBottomSheet,
            { paddingBottom: Math.max(insets.bottom, 16) + 10 },
          ]}
        >
          <View>
            <Text style={styles.storyTitle}>{meta.title}</Text>
            <Text style={styles.storyBody}>{meta.body}</Text>
          </View>

          <View style={styles.storyFooterRow}>
            <Pressable onPress={goBack} style={styles.storyBackCircle} hitSlop={8}>
              <Ionicons name="chevron-back" size={20} color="#0F172A" />
            </Pressable>

            <Pressable
              onPress={goNext}
              style={({ pressed }) => [
                styles.storyNextBtn,
                pressed && { opacity: 0.9, transform: [{ scale: 0.99 }] },
              ]}
            >
              <Text style={styles.mintBtnText}>{meta.cta}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }

  // ── 7–11. Five Personalization Questions ──
  if (step.startsWith("q")) {
    const qNum = Number(step.slice(1)) as 1 | 2 | 3 | 4 | 5;
    return (
      <>
        <StatusBar barStyle="dark-content" />
        <OnboardingQuestions
          questionIndex={qNum}
          answers={answers}
          onChange={patchAnswers}
          onBack={() => {
            if (qNum === 1) setStep("story_5");
            else setStep(`q${qNum - 1}` as StepId);
          }}
          onNext={() => {
            if (qNum === 5) setStep("ready");
            else setStep(`q${qNum + 1}` as StepId);
          }}
          topInset={insets.top}
          bottomInset={insets.bottom}
        />
      </>
    );
  }

  // ── 12. First Day Ready ──
  if (!builtPlan) return null;
  return (
    <>
      <StatusBar barStyle="light-content" />
      <FirstDayReadyView
        plan={builtPlan}
        saving={saving}
        onBack={() => setStep("q5")}
        onSave={handleSavePlan}
        topInset={insets.top}
        bottomInset={insets.bottom}
      />
    </>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
  welcomeSceneWrap: {
    flex: 1.38,
    width: "100%",
    overflow: "hidden",
  },
  welcomeSheet: {
    flex: 0.92,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
    paddingHorizontal: 24,
    paddingTop: 12,
    justifyContent: "space-between",
  },
  welcomeTextBlock: {
    alignItems: "center",
  },
  welcomeTitle: {
    fontSize: 32,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.7,
    textAlign: "center",
  },
  welcomeSub: {
    marginTop: 10,
    fontSize: 15.5,
    lineHeight: 23,
    color: "#475569",
    textAlign: "center",
    fontWeight: "500",
  },
  welcomeActions: {
    gap: 14,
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
  alreadyBtn: {
    paddingVertical: 6,
    alignItems: "center",
  },
  alreadyBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: "#0F172A",
  },
  storyHeroWrap: {
    flex: 1.35,
    width: "100%",
    position: "relative",
    overflow: "hidden",
  },
  storyOverlayHeader: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 20,
    gap: 12,
  },
  storyProgressRow: {
    flexDirection: "row",
    gap: 6,
  },
  storyProgressSeg: {
    flex: 1,
    height: 3.5,
    borderRadius: 99,
  },
  storyTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  storyTimeLabel: {
    fontSize: 28,
    fontWeight: "800",
    letterSpacing: -0.6,
  },
  skipLabel: {
    fontSize: 14.5,
    fontWeight: "700",
  },
  storyBottomSheet: {
    flex: 0.9,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
    paddingHorizontal: 24,
    paddingTop: 18,
    justifyContent: "space-between",
  },
  storyTitle: {
    fontSize: 28,
    fontWeight: "800",
    color: "#0F172A",
    letterSpacing: -0.6,
  },
  storyBody: {
    marginTop: 10,
    fontSize: 15,
    lineHeight: 22.5,
    color: "#475569",
    fontWeight: "500",
  },
  storyFooterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  storyBackCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: "#E4E8F2",
    alignItems: "center",
    justifyContent: "center",
  },
  storyNextBtn: {
    flex: 1,
    height: 54,
    borderRadius: 27,
    backgroundColor: MINT,
    alignItems: "center",
    justifyContent: "center",
  },
});
