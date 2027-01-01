/**
 * Screen 4 — Deen 4 · Quran (`app/deenQuran.tsx`, Light `#F1F3F8`)
 * Exact match to DeenQuran.dc.html:
 * - Emerald Hero Card (#0A6B4D) with Arabic Surah calligraphy, segmented daily bar, Keep reading & Listen
 * - Last 7 days vertical bar chart (real data, clean empty state)
 * - Khatam goal progress card
 * - Memorising + Friday Al-Kahf card
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import React, { useCallback, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  IconTile,
  RoundIconBtn,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
} from "@/components/spiritual/SpiritualPrimitives";
import {
  QuranActionModal,
  type QuranModalMode,
} from "@/components/spiritual/modals/QuranLogModal";
import { todayISO } from "@/lib/dateUtils";
import {
  computeRamadanTiming,
  formatDayMonth,
  getNextWeekdayIso,
} from "@/lib/spiritual/prayerMath";
import {
  buildQuranSevenDayBars,
  computeKhatamEstimate,
} from "@/lib/spiritual/spiritualCalculations";
import { surahForPage } from "@/lib/spiritual/spiritualCatalog";
import { rebuildSpiritualNotifications } from "@/lib/spiritual/spiritualNotifications";
import {
  addQuranBookmark,
  getDeenSettings,
  getQuranState,
  logQuranPages,
  removeQuranBookmark,
  updateQuranState,
} from "@/lib/spiritual/spiritualStorage";
import {
  ARABIC_FONT_FAMILY,
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";
import type { QuranState } from "@/lib/spiritual/types";

export default function DeenQuranScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [quran, setQuran] = useState<QuranState | null>(null);
  const [ramadanIso, setRamadanIso] = useState<string | null>(null);
  const [modalMode, setModalMode] = useState<QuranModalMode>(null);

  const today = todayISO();

  const load = useCallback(async () => {
    const [data, settings] = await Promise.all([getQuranState(), getDeenSettings()]);
    const timing = computeRamadanTiming(today, settings.hijriOffsetDays, settings.ramadanStartIso);
    setRamadanIso(timing.isCurrentlyRamadan ? null : timing.expectedStartIso);
    setQuran(data);
  }, [today]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const sevenDay = useMemo(() => {
    if (!quran) return null;
    return buildQuranSevenDayBars(quran, today);
  }, [quran, today]);

  const khatam = useMemo(() => {
    if (!quran) return null;
    return computeKhatamEstimate(quran, today);
  }, [quran, today]);

  if (!quran || !sevenDay || !khatam) {
    return <SpiritualLoadingView label="Loading Quran progress..." />;
  }

  const todayPages = quran.pagesByDate[today] ?? 0;
  const dailyGoal = Math.max(1, quran.dailyPageGoal || 9);
  const remainingToday = Math.max(0, dailyGoal - todayPages);
  const segmentCount = Math.min(12, Math.max(4, dailyGoal));
  const filledSegments = Math.min(
    segmentCount,
    Math.round((todayPages / dailyGoal) * segmentCount),
  );

  const maxBarPages = Math.max(dailyGoal, ...sevenDay.bars.map((b) => b.pages), 1);
  const nextFridayIso = getNextWeekdayIso(today, 5);
  const isTodayFriday = new Date().getDay() === 5;
  const alKahfDoneToday = quran.alKahfDoneDates.includes(today);

  const finished = quran.currentPage >= 604;
  const startAgain = () => {
    Alert.alert("Start again from page 1?", "The pages you have read stay in your record.", [
      { text: "Not yet", style: "cancel" },
      {
        text: "Start again",
        onPress: () => {
          const first = surahForPage(1);
          void updateQuranState({
            currentPage: 0,
            currentSurahNumber: first.number,
            currentSurahName: first.name,
            currentSurahArabic: first.arabic,
          }).then(setQuran);
        },
      },
    ]);
  };

  const handleListen = async () => {
    Haptics.selectionAsync().catch(() => {});
    const surahNum = Math.max(1, Math.min(114, quran.currentSurahNumber || 1));
    const url = `https://quran.com/${surahNum}`;
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch {
      Alert.alert("Audio recitation", `Open Surah ${quran.currentSurahName} on Quran.com.`);
    }
  };

  const handleAlKahfPress = async () => {
    Haptics.selectionAsync().catch(() => {});
    if (isTodayFriday) {
      const set = new Set(quran.alKahfDoneDates);
      if (set.has(today)) set.delete(today);
      else set.add(today);
      const next = await updateQuranState({ alKahfDoneDates: Array.from(set) });
      setQuran(next);
    } else {
      const next = await updateQuranState({
        alKahfReminderEnabled: !quran.alKahfReminderEnabled,
      });
      setQuran(next);
      void rebuildSpiritualNotifications();
    }
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader
        title="Quran"
        onBack={() => router.back()}
        right={
          <RoundIconBtn
            icon="bookmark-outline"
            onPress={() => setModalMode("bookmarks")}
            accessibilityLabel="Bookmarks"
          />
        }
      />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Emerald Continue Reading Hero Card (#0A6B4D) */}
        <View style={styles.heroCard}>
          <View style={styles.heroTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.heroEyebrow}>
                {quran.currentPage === 0
                  ? "Start from page 1"
                  : `Continue from page ${quran.currentPage}`}
              </Text>
              <Text style={styles.heroSurah}>{quran.currentSurahName}</Text>
              <Text style={styles.heroAyah}>
                Surah {quran.currentSurahNumber} of 114
              </Text>
            </View>
            <Text style={styles.heroArabic}>{quran.currentSurahArabic}</Text>
          </View>

          {/* Segmented Daily Bar */}
          <View style={styles.segRow}>
            {Array.from({ length: segmentCount }, (_, idx) => (
              <View
                key={idx}
                style={[
                  styles.segPip,
                  {
                    backgroundColor:
                      idx < filledSegments
                        ? SPIRITUAL_COLORS.mint
                        : "rgba(255,255,255,0.22)",
                  },
                ]}
              />
            ))}
          </View>

          <View style={styles.heroMetaRow}>
            <Text style={styles.heroMetaBold}>
              {todayPages} of {dailyGoal} pages today
            </Text>
            <Text style={styles.heroMetaLight}>
              {remainingToday === 0 ? "Daily goal met" : `${remainingToday} to go`}
            </Text>
          </View>

          {/* Hero CTA Row */}
          <View style={styles.heroBtnRow}>
            <Pressable
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                if (finished) startAgain();
                else setModalMode("log");
              }}
              style={({ pressed }) => [styles.keepBtn, pressed && { opacity: 0.88 }]}
            >
              <Text style={styles.keepBtnText}>
                {finished ? "Start again" : quran.currentPage === 0 ? "Start reading" : "Keep reading"}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => void handleListen()}
              style={({ pressed }) => [styles.listenBtn, pressed && { opacity: 0.85 }]}
            >
              <Ionicons name="headset-outline" size={18} color="#FFFFFF" />
              <Text style={styles.listenBtnText}>Listen</Text>
            </Pressable>
          </View>
        </View>

        {/* Last 7 Days Bar Chart Card */}
        <SpiritualCard style={styles.chartCard}>
          <View style={styles.cardHeadRow}>
            <Text style={styles.cardHeading}>Last 7 days</Text>
            <Text style={styles.cardHeadRight}>
              {sevenDay.totalPages} page{sevenDay.totalPages === 1 ? "" : "s"}
            </Text>
          </View>

          <View style={styles.barsArea}>
            {sevenDay.bars.map((bar) => {
              const barHeight =
                bar.pages === 0
                  ? 5
                  : Math.max(14, Math.round((bar.pages / maxBarPages) * 82));
              const fill =
                bar.pages === 0
                  ? SPIRITUAL_COLORS.lightToggleOff
                  : bar.metGoal
                    ? SPIRITUAL_COLORS.emerald
                    : SPIRITUAL_COLORS.emeraldPartial;
              return (
                <View key={bar.isoDate} style={styles.barCol}>
                  <Text style={styles.barValue}>{bar.pages}</Text>
                  <View style={styles.barSlot}>
                    <View
                      style={[
                        styles.barRect,
                        { height: barHeight, backgroundColor: fill },
                      ]}
                    />
                  </View>
                  <Text
                    style={[
                      styles.barLabel,
                      bar.label === "Today" && {
                        color: SPIRITUAL_COLORS.lightInk,
                        fontWeight: "700",
                      },
                    ]}
                  >
                    {bar.label}
                  </Text>
                </View>
              );
            })}
          </View>

          {sevenDay.totalPages === 0 ? (
            <Text style={styles.emptyChartHint}>
              Tap "{quran.currentPage === 0 ? "Start reading" : "Keep reading"}" above to log pages and build your 7-day rhythm.
            </Text>
          ) : null}
        </SpiritualCard>

        {/* Khatam Goal Card */}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            if (finished) startAgain();
            else setModalMode("log");
          }}
        >
          <SpiritualCard style={styles.khatamCard}>
            <View style={styles.khatamTop}>
              <IconTile
                icon="flag-outline"
                bg={SPIRITUAL_COLORS.goldTint}
                color={SPIRITUAL_COLORS.goldIcon}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>
                  {finished
                    ? "You finished the Quran"
                    : ramadanIso && khatam.finishIso < ramadanIso
                      ? "You finish before Ramadan"
                      : "Finish the whole Quran"}
                </Text>
                <Text style={styles.rowSub}>
                  {finished
                    ? "Tap to start again from page 1"
                    : `${khatam.dailyGoal} pages a day gets you there by ${khatam.estimatedFinishLabel}`}
                </Text>
              </View>
            </View>

            <View style={styles.khatamTrack}>
              <View
                style={[
                  styles.khatamFill,
                  { width: `${Math.min(100, khatam.pct)}%` },
                ]}
              />
            </View>

            <View style={styles.cardHeadRow}>
              <Text style={styles.rowSub}>{khatam.currentPage} of 604 pages</Text>
              <Text style={styles.rowSub}>{khatam.pagesLeft} left</Text>
            </View>
          </SpiritualCard>
        </Pressable>

        {/* Utility List Card (Memorising & Al-Kahf on Friday) */}
        <SpiritualCard style={styles.utilCard}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setModalMode("memorise");
            }}
            style={styles.utilRow}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Memorising</Text>
              <Text style={styles.rowSub}>
                {quran.memorisingSurah
                  ? `${quran.memorisingSurah}, ${quran.memorisingDoneAyat} of ${quran.memorisingTotalAyat} ayat`
                  : "Tap to choose a surah to memorise"}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={SPIRITUAL_COLORS.lightMuted}
            />
          </Pressable>

          <View style={styles.divider} />

          <Pressable onPress={() => void handleAlKahfPress()} style={styles.utilRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Al-Kahf on Friday</Text>
              <Text style={styles.rowSub}>
                {isTodayFriday
                  ? alKahfDoneToday
                    ? "Completed today — tap to undo"
                    : "It's Friday! Tap to mark Surah Al-Kahf done"
                  : quran.alKahfReminderEnabled
                    ? `Reminder set for ${formatDayMonth(nextFridayIso)}`
                    : "Reminder off — tap to enable"}
              </Text>
            </View>
            {isTodayFriday && alKahfDoneToday ? (
              <Ionicons
                name="checkmark-circle"
                size={22}
                color={SPIRITUAL_COLORS.emerald}
              />
            ) : (
              <Ionicons
                name="chevron-forward"
                size={18}
                color={SPIRITUAL_COLORS.lightMuted}
              />
            )}
          </Pressable>
        </SpiritualCard>
      </ScrollView>

      <QuranActionModal
        mode={modalMode}
        quran={quran}
        onClose={() => setModalMode(null)}
        onLogPages={async (pages) => {
          const next = await logQuranPages(pages, today);
          setQuran(next);
        }}
        onUpdateGoalAndPage={async (goal, page) => {
          const surah = surahForPage(Math.max(1, page));
          const next = await updateQuranState({
            dailyPageGoal: goal,
            currentPage: page,
            currentSurahNumber: surah.number,
            currentSurahName: surah.name,
            currentSurahArabic: surah.arabic,
          });
          setQuran(next);
        }}
        onSaveMemorise={async (surah, done, total) => {
          const next = await updateQuranState({
            memorisingSurah: surah,
            memorisingDoneAyat: done,
            memorisingTotalAyat: total,
          });
          setQuran(next);
        }}
        onAddBookmark={async (page, note) => {
          const s = surahForPage(page);
          const next = await addQuranBookmark({
            surahName: s.name,
            surahNumber: s.number,
            ayahNumber: 1,
            pageNumber: page,
            note,
          });
          setQuran(next);
        }}
        onRemoveBookmark={async (id) => {
          const next = await removeQuranBookmark(id);
          setQuran(next);
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 16,
  },
  heroCard: {
    backgroundColor: SPIRITUAL_COLORS.emeraldHero,
    borderRadius: SPIRITUAL_RADII.hero,
    padding: 22,
    gap: 14,
  },
  heroTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  heroEyebrow: {
    fontSize: 13.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.emeraldHeroSub,
  },
  heroSurah: {
    fontSize: 28,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
    letterSpacing: -0.7,
    marginTop: 2,
  },
  heroAyah: {
    fontSize: 13.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.emeraldHeroSub,
    marginTop: 2,
  },
  heroArabic: {
    fontSize: 44,
    fontFamily: ARABIC_FONT_FAMILY,
    color: SPIRITUAL_COLORS.goldCalligraphy,
    writingDirection: "rtl",
  },
  segRow: {
    flexDirection: "row",
    gap: 5,
    marginTop: 2,
  },
  segPip: {
    flex: 1,
    height: 10,
    borderRadius: 5,
  },
  heroMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: -4,
  },
  heroMetaBold: {
    fontSize: 13.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.white,
  },
  heroMetaLight: {
    fontSize: 13.5,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.emeraldHeroSub,
  },
  heroBtnRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 2,
  },
  keepBtn: {
    flex: 2,
    height: 54,
    borderRadius: 27,
    backgroundColor: SPIRITUAL_COLORS.mint,
    alignItems: "center",
    justifyContent: "center",
  },
  keepBtnText: {
    fontSize: 15,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.mintInk,
  },
  listenBtn: {
    flex: 1,
    height: 54,
    borderRadius: 27,
    backgroundColor: SPIRITUAL_COLORS.darkGlassMid,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  listenBtnText: {
    fontSize: 14.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.white,
  },
  chartCard: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 14,
    gap: 14,
  },
  cardHeadRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  cardHeading: {
    fontSize: 18,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
    letterSpacing: -0.3,
  },
  cardHeadRight: {
    fontSize: 13.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  barsArea: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingTop: 6,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    gap: 6,
  },
  barValue: {
    fontSize: 12.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  barSlot: {
    height: 86,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  barRect: {
    width: 26,
    borderRadius: 8,
  },
  barLabel: {
    fontSize: 12,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  emptyChartHint: {
    fontSize: 12.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    textAlign: "center",
  },
  khatamCard: {
    gap: 12,
  },
  khatamTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  khatamTrack: {
    height: 10,
    borderRadius: 5,
    backgroundColor: SPIRITUAL_COLORS.lightTrack,
    overflow: "hidden",
  },
  khatamFill: {
    height: "100%",
    borderRadius: 5,
    backgroundColor: SPIRITUAL_COLORS.emerald,
  },
  utilCard: {
    paddingVertical: 4,
    paddingHorizontal: 18,
  },
  utilRow: {
    minHeight: 62,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 10,
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  rowSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
});

