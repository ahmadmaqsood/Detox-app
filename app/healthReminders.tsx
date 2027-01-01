import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GoalStepper } from "@/components/health/GoalStepper";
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

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const clock = (hour: number, minute = 0) =>
  format12Hour(`${hour}:${String(minute).padStart(2, "0")}`);
const wrap = (n: number, size: number) => ((n % size) + size) % size;

type EditKey = "water" | "bedtime" | "wake" | "weighIn" | "report" | "quiet";

function formatMealRowLabel(slot: MealSlot): string {
  const n = slot.name.toLowerCase();
  if (n.includes("before gym")) return `${slot.items[0]?.name ?? "Meal"} before gym`;
  if (n.includes("after gym")) return `${slot.items[0]?.name ?? "Meal"} after gym`;
  return slot.name;
}

/**
 * 1:1 port of the Reminders screen opened from Fitness/Diet header bell:
 * - Card 1: Meals (per-slot switches saved live to MealSlot + auto-rebuilt schedule)
 * - Card 2: Water (Hourly alert 9 AM to 9 PM, stops at goal)
 * - Card 3: Sleep and weight (bedtime, wake up, weigh in, weekly report; tap a time to change it)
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

  const [editing, setEditing] = useState<EditKey | null>(null);

  // Changing a time takes several taps; the alerts are set once, after the last one
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useCallback(() => {
    if (!pending.current) return;
    clearTimeout(pending.current);
    pending.current = null;
    void rebuildHealthNotifications();
  }, []);
  useEffect(() => flush, [flush]);

  const change = (patch: Partial<HealthReminderSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    void saveHealthReminders(next);
    if (pending.current) clearTimeout(pending.current);
    pending.current = setTimeout(flush, 900);
  };

  const timeButton = (key: EditKey, label: string, text: string) => (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        setEditing((e) => (e === key ? null : key));
      }}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${text}. Change`}
      style={styles.timeBtn}
    >
      <Text style={styles.rowTime}>{text}</Text>
      <Ionicons name={editing === key ? "chevron-up" : "chevron-down"} size={15} color="#5c6475" />
    </Pressable>
  );

  const quarter = (hour: number, minute: number, d: number) => {
    const m = wrap(hour * 60 + minute + d * 15, 1440);
    return [Math.floor(m / 60), m % 60] as const;
  };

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
                <Pressable
                  onPress={() => router.push("/dietPlan" as any)}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityHint="Opens your meal plan to change the time"
                >
                  <Text style={styles.rowTime}>{format12Hour(slot.localTime)}</Text>
                </Pressable>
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
              Water alert
            </Text>
            {timeButton(
              "water",
              "Water alert",
              `${formatHourShort(settings.waterStartHour)} to ${formatHourShort(settings.waterEndHour)}`,
            )}
            <Switch
              value={settings.waterEnabled}
              onValueChange={(v) => void updateSetting({ waterEnabled: v })}
              trackColor={{ false: "#b4bac9", true: "#069166" }}
              thumbColor="#ffffff"
            />
          </View>
          {editing === "water" && (
            <>
              <GoalStepper
                label="First alert"
                value={formatHourShort(settings.waterStartHour)}
                onStep={(d) =>
                  change({
                    waterStartHour: Math.max(4, Math.min(settings.waterEndHour - 1, settings.waterStartHour + d)),
                  })
                }
              />
              <GoalStepper
                label="Last alert"
                value={formatHourShort(settings.waterEndHour)}
                onStep={(d) =>
                  change({
                    waterEndHour: Math.max(settings.waterStartHour + 1, Math.min(23, settings.waterEndHour + d)),
                  })
                }
              />
            </>
          )}
        </View>

        {/* Card 3: Sleep and weight */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={[styles.badgeIcon, { backgroundColor: "#eae6fd" }]}>
              <Ionicons name="moon-outline" size={20} color="#3a2f8f" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>Sleep and weight</Text>
              <Text style={styles.cardSub}>Tap a time to change it</Text>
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
            {timeButton("bedtime", "Get ready for bed", clock(settings.bedtimeHour, settings.bedtimeMinute))}
            <Switch
              value={settings.bedtimeEnabled}
              onValueChange={(v) => void updateSetting({ bedtimeEnabled: v })}
              trackColor={{ false: "#b4bac9", true: "#069166" }}
              thumbColor="#ffffff"
            />
          </View>

          {editing === "bedtime" && (
            <GoalStepper
              label="Bedtime reminder"
              value={clock(settings.bedtimeHour, settings.bedtimeMinute)}
              onStep={(d) => {
                const [bedtimeHour, bedtimeMinute] = quarter(settings.bedtimeHour, settings.bedtimeMinute, d);
                change({ bedtimeHour, bedtimeMinute });
              }}
            />
          )}

          <View style={[styles.row, styles.rowDivider]}>
            <Text style={[styles.rowTitle, !settings.wakeEnabled && styles.rowDim]}>Wake up</Text>
            {timeButton("wake", "Wake up", clock(settings.wakeHour, settings.wakeMinute))}
            <Switch
              value={settings.wakeEnabled}
              onValueChange={(v) => void updateSetting({ wakeEnabled: v })}
              trackColor={{ false: "#b4bac9", true: "#069166" }}
              thumbColor="#ffffff"
            />
          </View>
          {editing === "wake" && (
            <GoalStepper
              label="Wake-up time"
              value={clock(settings.wakeHour, settings.wakeMinute)}
              onStep={(d) => {
                const [wakeHour, wakeMinute] = quarter(settings.wakeHour, settings.wakeMinute, d);
                change({ wakeHour, wakeMinute });
              }}
            />
          )}

          <View style={[styles.row, styles.rowDivider]}>
            <Text
              style={[
                styles.rowTitle,
                !settings.weighInEnabled && styles.rowDim,
              ]}
            >
              Weigh in
            </Text>
            {timeButton(
              "weighIn",
              "Weigh in",
              `${DAYS[settings.weighInWeekday]}, ${clock(settings.weighInHour)}`,
            )}
            <Switch
              value={settings.weighInEnabled}
              onValueChange={(v) => void updateSetting({ weighInEnabled: v })}
              trackColor={{ false: "#b4bac9", true: "#069166" }}
              thumbColor="#ffffff"
            />
          </View>

          {editing === "weighIn" && (
            <>
              <GoalStepper
                label="Day"
                value={DAYS[settings.weighInWeekday]}
                onStep={(d) => change({ weighInWeekday: wrap(settings.weighInWeekday + d, 7) })}
              />
              <GoalStepper
                label="Time"
                value={clock(settings.weighInHour)}
                onStep={(d) => change({ weighInHour: wrap(settings.weighInHour + d, 24) })}
              />
            </>
          )}

          <View style={styles.row}>
            <Text
              style={[
                styles.rowTitle,
                !settings.weeklyReportEnabled && styles.rowDim,
              ]}
            >
              Weekly report
            </Text>
            {timeButton(
              "report",
              "Weekly report",
              `${DAYS[settings.weeklyReportWeekday]}, ${clock(settings.weeklyReportHour)}`,
            )}
            <Switch
              value={settings.weeklyReportEnabled}
              onValueChange={(v) =>
                void updateSetting({ weeklyReportEnabled: v })
              }
              trackColor={{ false: "#b4bac9", true: "#069166" }}
              thumbColor="#ffffff"
            />
          </View>
          {editing === "report" && (
            <>
              <GoalStepper
                label="Day"
                value={DAYS[settings.weeklyReportWeekday]}
                onStep={(d) => change({ weeklyReportWeekday: wrap(settings.weeklyReportWeekday + d, 7) })}
              />
              <GoalStepper
                label="Time"
                value={clock(settings.weeklyReportHour)}
                onStep={(d) => change({ weeklyReportHour: wrap(settings.weeklyReportHour + d, 24) })}
              />
            </>
          )}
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
        <Pressable
          onPress={() => setEditing((e) => (e === "quiet" ? null : "quiet"))}
          accessibilityRole="button"
          accessibilityHint="Changes the quiet hours"
          style={styles.quietCard}
        >
          <Ionicons name="moon" size={24} color="#ffd08a" />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={styles.quietTitle}>
              Quiet from {formatHourShort(settings.quietStartHour)} to{" "}
              {formatHourShort(settings.quietEndHour)}
            </Text>
            <Text style={styles.quietSub}>
              No meal or water alerts in these hours. Bedtime and wake-up still ring.
            </Text>
          </View>
          <Ionicons name={editing === "quiet" ? "chevron-up" : "chevron-down"} size={18} color="#cfcde8" />
        </Pressable>
        {editing === "quiet" && (
          <View style={styles.card}>
            <GoalStepper
              label="Quiet from"
              value={formatHourShort(settings.quietStartHour)}
              onStep={(d) => change({ quietStartHour: wrap(settings.quietStartHour + d, 24) })}
            />
            <GoalStepper
              label="Quiet until"
              value={formatHourShort(settings.quietEndHour)}
              onStep={(d) => change({ quietEndHour: wrap(settings.quietEndHour + d, 24) })}
            />
          </View>
        )}

        {/* Quick Previews */}
        <View style={styles.previewRow}>
          <Pressable
            onPress={() => router.push("/mealAlarm?preview=1" as any)}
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
  timeBtn: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44 },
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
