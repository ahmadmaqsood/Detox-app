import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { rebuildHealthNotifications } from "@/lib/health/healthNotifications";
import {
  DEFAULT_HEALTH_REMINDERS,
  getGoalsOrDefaults,
  getHealthReminders,
  getMealSlots,
  saveHealthReminders,
  saveMealSlot,
} from "@/lib/health/healthStorage";
import type { HealthReminderSettings, MealSlot } from "@/lib/health/types";

function format12Hour(hhmm: string): string {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr) || 0;
  const m = Number(mStr) || 0;
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
}

function formatHourShort(h: number): string {
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12} ${suffix}`;
}

function formatMealRowLabel(slot: MealSlot): string {
  const n = slot.name.toLowerCase();
  if (n.includes("before gym")) return "Coffee before gym";
  if (n.includes("after gym")) return "Banana after gym";
  return slot.name;
}

/**
 * 1:1 port of the Reminders screen opened from Fitness/Diet header bell:
 * - Card 1: Meals (per-slot switches saved live to MealSlot + auto-rebuilt schedule)
 * - Card 2: Water (Hourly alert 9 AM to 9 PM, stops at goal)
 * - Card 3: Sleep and weight (Get ready for bed, Weigh in, Weekly report — dimmed when OFF)
 * - Card 4: Water alert every (45 / 60 / 90 min cadence) + quiet hours & alarm previews
 */
export default function HealthRemindersScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [settings, setSettings] = useState<HealthReminderSettings>(
    DEFAULT_HEALTH_REMINDERS,
  );
  const [mealSlots, setMealSlots] = useState<MealSlot[]>([]);
  const [waterGoalMl, setWaterGoalMl] = useState(2500);

  const load = useCallback(async () => {
    const [s, slots, goals] = await Promise.all([
      getHealthReminders(),
      getMealSlots(),
      getGoalsOrDefaults(),
    ]);
    setSettings(s);
    setMealSlots(slots.filter((sl) => !sl.isGymMarker));
    setWaterGoalMl(goals.waterGoalMl);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const updateSetting = async (patch: Partial<HealthReminderSettings>) => {
    Haptics.selectionAsync().catch(() => {});
    const next = { ...settings, ...patch };
    setSettings(next);
    await saveHealthReminders(next);
    void rebuildHealthNotifications();
  };

  const toggleMealSlotAlarm = async (slot: MealSlot, val: boolean) => {
    Haptics.selectionAsync().catch(() => {});
    const updated: MealSlot = { ...slot, alarm: val };
    setMealSlots((prev) => prev.map((s) => (s.id === slot.id ? updated : s)));
    await saveMealSlot(updated);
    void rebuildHealthNotifications();
  };

  return (
    <View style={[styles.root, { paddingTop: insets.top + 8 }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.backBtn}
        >
          <Ionicons name="chevron-back" size={20} color="#111827" />
        </Pressable>
        <Text style={styles.headerTitle}>Reminders</Text>
        <View style={{ width: 46 }} />
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: Math.max(insets.bottom, 22) + 18 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Card 1: Meals */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.badgeIcon, { backgroundColor: "#eae6fd" }]}>
              <Ionicons name="restaurant-outline" size={20} color="#3a2fd0" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Meals</Text>
              <Text style={styles.cardSub}>Rings at meal time, again each hour</Text>
            </View>
          </View>

          <View style={styles.headerDivider} />

          {mealSlots.length === 0 ? (
            <Pressable
              onPress={() => router.push("/dietPlan" as any)}
              style={styles.row}
            >
              <Text style={[styles.rowTitle, { color: "#5c6475" }]}>
                No meal times set yet — add in Meal plan
              </Text>
              <Ionicons name="chevron-forward" size={18} color="#5c6475" />
            </Pressable>
          ) : (
            mealSlots.map((slot, idx) => (
              <View
                key={slot.id}
                style={[
                  styles.row,
                  idx < mealSlots.length - 1 && styles.rowDivider,
                ]}
              >
                <Text
                  style={[styles.rowTitle, !slot.alarm && styles.rowDim]}
                  numberOfLines={1}
                >
                  {formatMealRowLabel(slot)}
                </Text>
                <Text style={styles.rowTime}>{format12Hour(slot.localTime)}</Text>
                <Switch
                  value={slot.alarm}
                  onValueChange={(v) => void toggleMealSlotAlarm(slot, v)}
                  trackColor={{ false: "#b4bac9", true: "#069166" }}
                  thumbColor="#ffffff"
                />
              </View>
            ))
          )}
        </View>

        {/* Card 2: Water */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.badgeIcon, { backgroundColor: "#dcebfd" }]}>
              <Ionicons name="water-outline" size={20} color="#1d5fae" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Water</Text>
              <Text style={styles.cardSub}>
                Stops when you reach {waterGoalMl.toLocaleString()} ml
              </Text>
            </View>
          </View>

          <View style={styles.headerDivider} />

          <View style={styles.row}>
            <Text
              style={[styles.rowTitle, !settings.waterEnabled && styles.rowDim]}
            >
              Hourly alert
            </Text>
            <Text style={styles.rowTime}>
              {formatHourShort(settings.waterStartHour)} to{" "}
              {formatHourShort(settings.waterEndHour)}
            </Text>
            <Switch
              value={settings.waterEnabled}
              onValueChange={(v) => void updateSetting({ waterEnabled: v })}
              trackColor={{ false: "#b4bac9", true: "#069166" }}
              thumbColor="#ffffff"
            />
          </View>
        </View>

        {/* Card 3: Sleep and weight */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.badgeIcon, { backgroundColor: "#eae6fd" }]}>
              <Ionicons name="moon-outline" size={20} color="#3a2f8f" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Sleep and weight</Text>
              <Text style={styles.cardSub}>Quiet, no sound</Text>
            </View>
          </View>

          <View style={styles.headerDivider} />

          <View style={[styles.row, styles.rowDivider]}>
            <Text
              style={[
                styles.rowTitle,
                !settings.bedtimeEnabled && styles.rowDim,
              ]}
            >
              Get ready for bed
            </Text>
            <Text style={styles.rowTime}>
              {format12Hour(
                `${settings.bedtimeHour}:${String(settings.bedtimeMinute).padStart(2, "0")}`,
              )}
            </Text>
            <Switch
              value={settings.bedtimeEnabled}
              onValueChange={(v) => void updateSetting({ bedtimeEnabled: v })}
              trackColor={{ false: "#b4bac9", true: "#069166" }}
              thumbColor="#ffffff"
            />
          </View>

          <View style={[styles.row, styles.rowDivider]}>
            <Text
              style={[
                styles.rowTitle,
                !settings.weighInEnabled && styles.rowDim,
              ]}
            >
              Weigh in
            </Text>
            <Text style={styles.rowTime}>
              Fri, {format12Hour(`${settings.weighInHour}:00`)}
            </Text>
            <Switch
              value={settings.weighInEnabled}
              onValueChange={(v) => void updateSetting({ weighInEnabled: v })}
              trackColor={{ false: "#b4bac9", true: "#069166" }}
              thumbColor="#ffffff"
            />
          </View>

          <View style={styles.row}>
            <Text
              style={[
                styles.rowTitle,
                !settings.weeklyReportEnabled && styles.rowDim,
              ]}
            >
              Weekly report
            </Text>
            <Text style={styles.rowTime}>
              Sun, {format12Hour(`${settings.weeklyReportHour}:00`)}
            </Text>
            <Switch
              value={settings.weeklyReportEnabled}
              onValueChange={(v) =>
                void updateSetting({ weeklyReportEnabled: v })
              }
              trackColor={{ false: "#b4bac9", true: "#069166" }}
              thumbColor="#ffffff"
            />
          </View>
        </View>

        {/* Card 4: Water alert every (exact 1 hour / 90 min / 2 hours segmented track) */}
        <View style={[styles.card, { gap: 10 }]}>
          <Text style={styles.cardTitle}>Water alert every</Text>
          <View style={styles.intervalTrack}>
            {[
              { mins: 60, label: "1 hour" },
              { mins: 90, label: "90 min" },
              { mins: 120, label: "2 hours" },
            ].map((opt) => {
              const active = settings.waterIntervalMin === opt.mins;
              return (
                <Pressable
                  key={opt.mins}
                  onPress={() => void updateSetting({ waterIntervalMin: opt.mins })}
                  style={[
                    styles.intervalPill,
                    active && styles.intervalPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.intervalText,
                      active && styles.intervalTextActive,
                    ]}
                  >
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Card 5: Dedicated Dark Quiet Hours Card (#1d1d42 + golden #ffd08a moon) */}
        <View style={styles.quietCard}>
          <Ionicons name="moon" size={24} color="#ffd08a" />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.quietTitle}>
              Quiet from {formatHourShort(settings.quietStartHour)} to{" "}
              {formatHourShort(settings.quietEndHour)}
            </Text>
            <Text style={styles.quietSub}>
              Nothing rings while you sleep, except your wake-up alarm.
            </Text>
          </View>
        </View>

        {/* Quick Previews */}
        <View style={styles.previewRow}>
          <Pressable
            onPress={() => router.push("/mealAlarm" as any)}
            style={styles.previewBtn}
          >
            <Text style={styles.previewText}>Preview Meal Alarm</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push("/dietNudgesPreview" as any)}
            style={styles.previewBtn}
          >
            <Text style={styles.previewText}>Lock-screen alerts</Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#f1f2f7" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  backBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: { fontSize: 17, fontWeight: "700", color: "#111827" },
  scroll: { paddingHorizontal: 18, gap: 14 },

  card: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 16,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  badgeIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: { fontSize: 16.5, fontWeight: "800", color: "#111827" },
  cardSub: { fontSize: 13, fontWeight: "500", color: "#5c6475", lineHeight: 18 },
  headerDivider: {
    height: 1,
    backgroundColor: "#f1f2f7",
    marginTop: 14,
    marginBottom: 2,
  },

  row: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: "#f1f2f7",
  },
  rowTitle: { flex: 1, fontSize: 15, fontWeight: "700", color: "#111827" },
  rowDim: { color: "#7b8294" },
  rowTime: {
    fontSize: 14.5,
    fontWeight: "600",
    color: "#5c6475",
    fontVariant: ["tabular-nums"],
  },

  intervalTrack: {
    flexDirection: "row",
    backgroundColor: "#e3e7f0",
    borderRadius: 999,
    padding: 4,
    gap: 4,
  },
  intervalPill: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    backgroundColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
  },
  intervalPillActive: { backgroundColor: "#ffffff" },
  intervalText: { fontSize: 14.5, fontWeight: "700", color: "#4a5168" },
  intervalTextActive: { color: "#111827" },

  quietCard: {
    backgroundColor: "#1d1d42",
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 15,
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  quietTitle: { fontSize: 15.5, fontWeight: "700", color: "#ffffff" },
  quietSub: { fontSize: 13, lineHeight: 18, fontWeight: "600", color: "#cfcde8" },

  previewRow: { flexDirection: "row", gap: 10 },
  previewBtn: {
    flex: 1,
    height: 46,
    borderRadius: 999,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
  },
  previewText: { fontSize: 13.5, fontWeight: "700", color: "#3a2fd0" },
});
