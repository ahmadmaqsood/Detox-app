/**
 * Monthly Habit Calendar Card (Monday-first) matching the redesigned Habit Detail screen:
 * - Month & year title + "X done, Y missed" subtitle + < > navigation arrows
 * - Green rounded squares for Done
 * - Dark burgundy (or soft rose) squares with diagonal slash for Missed
 * - Dashed violet border for Today (when still open)
 * - Legend: Done, Missed, Day off
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { todayISO } from "@/lib/dateUtils";
import { SPIRITUAL_CARD_SHADOW } from "@/lib/spiritual/spiritualTheme";

export interface HabitHistoryPoint {
  date: string; // YYYY-MM-DD
  completed: number;
  excused?: boolean;
}

export interface HabitMonthCalendarProps {
  year: number;
  month: number; // 0-indexed (0..11)
  history: HabitHistoryPoint[];
  createdAtISO?: string;
  isDark: boolean;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  canGoNext: boolean;
}

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

export function HabitMonthCalendar({
  year,
  month,
  history,
  createdAtISO,
  isDark,
  onPrevMonth,
  onNextMonth,
  canGoNext,
}: HabitMonthCalendarProps) {
  const today = todayISO();

  const historyMap = useMemo(() => {
    const m = new Map<string, HabitHistoryPoint>();
    for (const h of history) {
      m.set(h.date, h);
    }
    return m;
  }, [history]);

  const monthLabel = useMemo(() => {
    const d = new Date(year, month, 1);
    return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
  }, [year, month]);

  const { cells, doneCount, missedCount } = useMemo(() => {
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Monday-first offset: Sun (0) -> 6, Mon (1) -> 0, ...
    const startOffset = (firstDay.getDay() + 6) % 7;

    type DayCell =
      | { empty: true; key: string }
      | {
          empty: false;
          key: string;
          day: number;
          iso: string;
          status: "done" | "missed" | "today_open" | "day_off" | "future";
        };

    const list: DayCell[] = [];
    for (let i = 0; i < startOffset; i++) {
      list.push({ empty: true, key: `e-${i}` });
    }

    let done = 0;
    let missed = 0;
    const createdDay = (createdAtISO ?? "").slice(0, 10);

    for (let day = 1; day <= daysInMonth; day++) {
      const iso = `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const rec = historyMap.get(iso);
      let status: "done" | "missed" | "today_open" | "day_off" | "future" =
        "future";

      if (rec?.completed) {
        status = "done";
        done += 1;
      } else if (rec?.excused) {
        status = "day_off";
      } else if (iso === today) {
        status = "today_open";
      } else if (iso < today) {
        if (createdDay && iso < createdDay) {
          status = "day_off";
        } else if (rec) {
          status = "missed";
          missed += 1;
        } else {
          status = "day_off";
        }
      }

      list.push({ empty: false, key: iso, day, iso, status });
    }

    // Pad trailing cells to complete the last 7-day row
    while (list.length % 7 !== 0) {
      list.push({ empty: true, key: `t-${list.length}` });
    }

    return { cells: list, doneCount: done, missedCount: missed };
  }, [year, month, historyMap, today, createdAtISO]);

  const cardBg = isDark ? "#171A2B" : "#FFFFFF";
  const arrowBg = isDark ? "#23273E" : "#EEF1F7";
  const textPrimary = isDark ? "#F8FAFC" : "#0F172A";
  const textMuted = isDark ? "#94A3B8" : "#64748B";
  const doneBg = isDark ? "#469E74" : "#3D8B66";
  const missedBg = isDark ? "#43222A" : "#FCE2DC";
  const missedInk = isDark ? "#F59E8E" : "#9E2A1F";
  const todayBorder = isDark ? "#6A62F6" : "#4F3FF0";

  // Group into weeks of 7
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) {
    weeks.push(cells.slice(i, i + 7));
  }

  return (
    <View style={[styles.card, { backgroundColor: cardBg }, !isDark && SPIRITUAL_CARD_SHADOW]}>
      {/* Month Header */}
      <View style={styles.headerRow}>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onPrevMonth();
          }}
          style={[styles.arrowBtn, { backgroundColor: arrowBg }]}
          hitSlop={10}
        >
          <Ionicons name="chevron-back" size={18} color={textPrimary} />
        </Pressable>

        <View style={styles.monthCenter}>
          <Text style={[styles.monthTitle, { color: textPrimary }]}>
            {monthLabel}
          </Text>
          <Text style={[styles.monthSub, { color: textMuted }]}>
            {doneCount} done, {missedCount} missed
          </Text>
        </View>

        <Pressable
          onPress={() => {
            if (!canGoNext) return;
            Haptics.selectionAsync().catch(() => {});
            onNextMonth();
          }}
          disabled={!canGoNext}
          style={[
            styles.arrowBtn,
            { backgroundColor: arrowBg, opacity: canGoNext ? 1 : 0.35 },
          ]}
          hitSlop={10}
        >
          <Ionicons name="chevron-forward" size={18} color={textPrimary} />
        </Pressable>
      </View>

      {/* Weekday Labels */}
      <View style={styles.weekRow}>
        {WEEKDAYS.map((w, idx) => (
          <View key={idx} style={styles.dayCellWrap}>
            <Text style={[styles.weekdayText, { color: textMuted }]}>{w}</Text>
          </View>
        ))}
      </View>

      {/* Calendar Rows */}
      <View style={styles.gridWrap}>
        {weeks.map((week, wIdx) => (
          <View key={wIdx} style={styles.weekRow}>
            {week.map((cell) => {
              if (cell.empty) {
                return <View key={cell.key} style={styles.dayCellWrap} />;
              }

              const isDone = cell.status === "done";
              const isMissed = cell.status === "missed";
              const isTodayOpen = cell.status === "today_open";

              return (
                <View key={cell.key} style={styles.dayCellWrap}>
                  <View
                    style={[
                      styles.dayCell,
                      isDone && { backgroundColor: doneBg },
                      isMissed && { backgroundColor: missedBg },
                      isTodayOpen && [styles.dayCellToday, { borderColor: todayBorder }],
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayNum,
                        { color: textMuted },
                        isDone && { color: "#FFFFFF", fontWeight: "800" },
                        isMissed && { color: missedInk, fontWeight: "700" },
                        isTodayOpen && { color: textPrimary, fontWeight: "800" },
                      ]}
                    >
                      {cell.day}
                    </Text>
                    {isMissed ? (
                      <View
                        style={[
                          styles.missedSlash,
                          { backgroundColor: missedInk },
                        ]}
                      />
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        ))}
      </View>

      {/* Legend */}
      <View style={styles.legendRow}>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: doneBg }]} />
          <Text style={[styles.legendText, { color: textMuted }]}>Done</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: missedInk }]} />
          <Text style={[styles.legendText, { color: textMuted }]}>Missed</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.legendDot, { backgroundColor: "#64748B" }]} />
          <Text style={[styles.legendText, { color: textMuted }]}>Day off</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 24,
    padding: 18,
    gap: 14,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  arrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  monthCenter: {
    alignItems: "center",
  },
  monthTitle: {
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: -0.3,
  },
  monthSub: {
    marginTop: 2,
    fontSize: 12.5,
    fontWeight: "600",
  },
  weekRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  dayCellWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  weekdayText: {
    fontSize: 12,
    fontWeight: "700",
  },
  gridWrap: {
    gap: 8,
  },
  dayCell: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  dayCellDone: {
    backgroundColor: "#469E74",
  },
  dayCellToday: {
    borderWidth: 1.8,
    borderStyle: "dashed",
    borderColor: "#6A62F6",
  },
  dayNum: {
    fontSize: 14,
    fontWeight: "600",
  },
  missedSlash: {
    position: "absolute",
    width: 20,
    height: 1.8,
    borderRadius: 1,
    transform: [{ rotate: "-26deg" }],
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    paddingTop: 4,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 10,
    height: 10,
    borderRadius: 3,
  },
  legendText: {
    fontSize: 12,
    fontWeight: "600",
  },
});
