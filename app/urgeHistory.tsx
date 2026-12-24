import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Animated, { FadeIn, FadeInDown } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, G, Line, Rect, Text as SvgText } from "react-native-svg";

import { HabitLoader } from "@/components/HabitLoader";
import { UrgeStepIcon } from "@/components/urge/UrgeSteps";
import { UrgeBackdrop, useUrgePalette } from "@/components/urge/urgeTheme";
import { getCurrentFirebaseUser } from "@/lib/firebase";
import {
  deleteUrgeSession,
  getUrgeSessions,
} from "@/lib/firestoreDatabase";
import {
  getSeverityBucket,
  getStepById,
  TRIGGER_LABEL_MAP,
  type SeverityBucket,
} from "@/lib/urgeModeEngine";
import {
  DEFAULT_SUPPORT_CONTACT,
  deleteLocalUrgeSession,
  formatSessionShareDate,
  getLocalUrgeSessions,
  getSupportContact,
  mergeUrgeSessions,
} from "@/lib/urgeSupportService";
import type { UrgeSessionRecord, UrgeSupportContact } from "@/lib/types";

type FilterKey = "all" | SeverityBucket;

function severityTint(strength: number, isDark: boolean) {
  if (strength <= 4) {
    return {
      fg: isDark ? "#7af1c7" : "#059669",
      bg: isDark ? "rgba(122,241,199,0.14)" : "#DCFCE7",
      border: isDark ? "rgba(122,241,199,0.24)" : "#A7F3D0",
    };
  }
  if (strength <= 6) {
    return {
      fg: isDark ? "#ffc061" : "#D97706",
      bg: isDark ? "rgba(255,192,97,0.14)" : "#FEF3C7",
      border: isDark ? "rgba(255,192,97,0.22)" : "#FDE68A",
    };
  }
  return {
    fg: isDark ? "#ff9a82" : "#DC2626",
    bg: isDark ? "rgba(253,137,111,0.14)" : "#FEE2E2",
    border: isDark ? "rgba(253,137,111,0.22)" : "#FECACA",
  };
}

export default function UrgeHistoryScreen() {
  const p = useUrgePalette();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<UrgeSessionRecord[]>([]);
  const [supportContact, setSupportContact] = useState<UrgeSupportContact>(
    DEFAULT_SUPPORT_CONTACT,
  );
  const [filter, setFilter] = useState<FilterKey>("all");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [selectedChartId, setSelectedChartId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      // Render local cache immediately so offline devices never stall on the loader
      const [localSessions, localContact] = await Promise.all([
        getLocalUrgeSessions(),
        getSupportContact().catch(() => DEFAULT_SUPPORT_CONTACT),
      ]);
      setSupportContact(localContact);
      if (localSessions.length > 0) {
        setSessions(localSessions);
        setLoading(false);
        setSelectedChartId((prev) => {
          if (prev != null) return prev;
          const firstResisted =
            localSessions.find((s) => s.status === "resisted") ?? localSessions[0];
          setExpandedId((cur) => cur ?? firstResisted.id);
          return firstResisted.id;
        });
      }

      if (getCurrentFirebaseUser()) {
        const remoteSessions = await Promise.race([
          getUrgeSessions(120).catch(() => []),
          new Promise<UrgeSessionRecord[]>((resolve) =>
            setTimeout(() => resolve([]), 2500),
          ),
        ]);
        if (remoteSessions.length > 0) {
          const merged = mergeUrgeSessions(remoteSessions, localSessions);
          setSessions(merged);
          setSelectedChartId((prev) => {
            if (prev != null) return prev;
            const firstResisted =
              merged.find((s) => s.status === "resisted") ?? merged[0];
            setExpandedId((cur) => cur ?? firstResisted.id);
            return firstResisted.id;
          });
        }
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []),
  );

  // Only show resisted & recorded sessions nicely (fallback to all if none resisted yet)
  const resistedSessions = useMemo(
    () => sessions.filter((s) => s.status === "resisted"),
    [sessions],
  );
  const displayBase =
    resistedSessions.length > 0 ? resistedSessions : sessions;

  const stats = useMemo(() => {
    const count = resistedSessions.length;
    const avgStrength =
      count > 0
        ? (
            resistedSessions.reduce((a, s) => a + s.startIntensity, 0) / count
          ).toFixed(1)
        : "0.0";
    const avgDrop =
      count > 0
        ? (
            resistedSessions.reduce(
              (a, s) => a + Math.max(0, s.startIntensity - s.endIntensity),
              0,
            ) / count
          ).toFixed(1)
        : "0.0";
    const totalMin = Math.round(
      resistedSessions.reduce((a, s) => a + s.durationSeconds, 0) / 60,
    );
    return { count, avgStrength, avgDrop, totalMin };
  }, [resistedSessions]);

  const filtered = useMemo(() => {
    if (filter === "all") return displayBase;
    return displayBase.filter((s) => getSeverityBucket(s.startIntensity) === filter);
  }, [displayBase, filter]);

  // Dumbbell chart shows oldest -> newest up to 10 entries
  const chartData = useMemo(() => {
    return [...displayBase].slice(0, 10).reverse();
  }, [displayBase]);

  const activeChartItem =
    chartData.find((c) => c.id === selectedChartId) ??
    chartData[chartData.length - 1] ??
    null;

  const chartMonthLabel = useMemo(() => {
    const ref = activeChartItem ?? displayBase[0];
    if (!ref) return new Date().toLocaleDateString("en-US", { month: "long" });
    const d = new Date(ref.startedAt);
    return Number.isNaN(d.getTime())
      ? "History"
      : d.toLocaleDateString("en-US", { month: "long" });
  }, [activeChartItem, displayBase]);

  const handleDelete = (id: number) => {
    Alert.alert("Delete win", "Remove this urge record from your history?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          setSessions((prev) => prev.filter((s) => s.id !== id));
          await deleteLocalUrgeSession(id);
          if (getCurrentFirebaseUser()) {
            deleteUrgeSession(id).catch(() => {});
          }
        },
      },
    ]);
  };

  const filterChips: { key: FilterKey; label: string }[] = [
    { key: "all", label: "All" },
    { key: "mild", label: "Mild 1-4" },
    { key: "strong", label: "Strong 5-8" },
    { key: "peak", label: "Peak 9-10" },
  ];

  // SVG Dumbbell Chart Dimensions
  const chartW = 312;
  const chartH = 148;
  const padL = 26;
  const padR = 14;
  const padT = 22;
  const padB = 26;
  const innerW = chartW - padL - padR;
  const innerH = chartH - padT - padB;
  const yFor = (val: number) =>
    padT + innerH - (Math.max(0, Math.min(10, val)) / 10) * innerH;

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <UrgeBackdrop p={p} />

      {/* Top Header: <- | Your wins */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.back();
          }}
          hitSlop={12}
          style={[
            styles.circleBtn,
            { backgroundColor: p.iconBtnBg, borderColor: p.iconBtnBorder },
          ]}
        >
          <Ionicons name="chevron-back" size={20} color={p.textPrimary} />
        </Pressable>

        <Text style={[styles.headerTitle, { color: p.textPrimary }]}>
          Your wins
        </Text>

        <View style={{ width: 44 }} />
      </View>

      {loading && sessions.length === 0 ? (
        <View style={styles.loaderWrap}>
          <HabitLoader size={120} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: Math.max(insets.bottom, 22) + 24 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Hero Summary Row */}
          <Animated.View entering={FadeIn.duration(240)} style={styles.heroRow}>
            <View style={{ gap: 2 }}>
              <Text style={[styles.heroCount, { color: p.textPrimary }]}>
                {stats.count}
              </Text>
              <Text style={[styles.heroSub, { color: p.textSecondary }]}>
                {stats.count === 1 ? "urge resisted" : "urges resisted"}
              </Text>
            </View>

            <View style={styles.heroMetricsCol}>
              <View style={styles.heroMetricLine}>
                <Text style={[styles.heroMetricLbl, { color: p.textMuted }]}>
                  Average strength
                </Text>
                <Text style={[styles.heroMetricVal, { color: p.textPrimary }]}>
                  {stats.avgStrength}
                </Text>
              </View>
              <View style={styles.heroMetricLine}>
                <Text style={[styles.heroMetricLbl, { color: p.textMuted }]}>
                  Average drop
                </Text>
                <Text style={[styles.heroMetricVal, { color: p.textPrimary }]}>
                  {stats.avgDrop}
                </Text>
              </View>
              <View style={styles.heroMetricLine}>
                <Text style={[styles.heroMetricLbl, { color: p.textMuted }]}>
                  Time ridden out
                </Text>
                <Text style={[styles.heroMetricVal, { color: p.textPrimary }]}>
                  {stats.totalMin} min
                </Text>
              </View>
            </View>
          </Animated.View>

          {/* Interactive Dumbbell / Lollipop Chart Card */}
          {chartData.length > 0 && (
            <Animated.View
              entering={FadeInDown.delay(60).duration(240)}
              style={[
                styles.chartCard,
                { backgroundColor: p.card, borderColor: p.cardBorder },
              ]}
            >
              <Text style={[styles.chartTitle, { color: p.textPrimary }]}>
                How strong each urge was, {chartMonthLabel}
              </Text>

              <View style={styles.legendRow}>
                <View style={styles.legendItem}>
                  <View
                    style={[styles.legendDot, { backgroundColor: "#fd896f" }]}
                  />
                  <Text style={[styles.legendText, { color: p.textSecondary }]}>
                    At the start
                  </Text>
                </View>
                <View style={styles.legendItem}>
                  <View
                    style={[styles.legendDot, { backgroundColor: "#7af1c7" }]}
                  />
                  <Text style={[styles.legendText, { color: p.textSecondary }]}>
                    At the end
                  </Text>
                </View>
              </View>

              <View style={{ width: "100%" }}>
                <Svg
                  width="100%"
                  height={chartH}
                  viewBox={`0 0 ${chartW} ${chartH}`}
                >
                  {[0, 5, 10].map((tick) => {
                    const y = yFor(tick);
                    return (
                      <Line
                        key={`grid-${tick}`}
                        x1={padL}
                        y1={y}
                        x2={chartW - padR}
                        y2={y}
                        stroke={
                          p.isDark
                            ? "rgba(255,255,255,0.10)"
                            : "rgba(15,23,42,0.10)"
                        }
                        strokeDasharray="3,4"
                        strokeWidth={1}
                      />
                    );
                  })}
                  {[0, 5, 10].map((tick) => (
                    <SvgText
                      key={`lbl-${tick}`}
                      x={padL - 8}
                      y={yFor(tick) + 4}
                      fontSize={10.5}
                      fill={p.textMuted}
                      textAnchor="end"
                    >
                      {tick}
                    </SvgText>
                  ))}

                  {chartData.map((item, idx) => {
                    const n = chartData.length;
                    const x =
                      n === 1
                        ? padL + innerW / 2
                        : padL + 14 + (idx / (n - 1)) * (innerW - 28);
                    const yStart = yFor(item.startIntensity);
                    const yEnd = yFor(item.endIntensity);
                    const isSel = activeChartItem?.id === item.id;
                    const d = new Date(item.startedAt);
                    const dayNum = Number.isNaN(d.getTime())
                      ? String(idx + 1)
                      : String(d.getDate());

                    return (
                      <G key={item.id}>
                        {isSel && (
                          <Rect
                            x={x - 14}
                            y={padT - 16}
                            width={28}
                            height={innerH + 38}
                            rx={10}
                            fill={
                              p.isDark
                                ? "rgba(255,255,255,0.08)"
                                : "rgba(82,67,240,0.08)"
                            }
                            stroke={
                              p.isDark
                                ? "rgba(255,255,255,0.12)"
                                : "rgba(82,67,240,0.16)"
                            }
                            strokeWidth={1}
                          />
                        )}
                        <Line
                          x1={x}
                          y1={yStart}
                          x2={x}
                          y2={yEnd}
                          stroke={
                            p.isDark
                              ? "rgba(255,255,255,0.34)"
                              : "rgba(15,23,42,0.28)"
                          }
                          strokeWidth={2.5}
                          strokeLinecap="round"
                        />
                        <Circle
                          cx={x}
                          cy={yStart}
                          r={isSel ? 5.5 : 4.2}
                          fill="#fd896f"
                        />
                        <Circle
                          cx={x}
                          cy={yEnd}
                          r={isSel ? 5.5 : 4.2}
                          fill="#7af1c7"
                        />
                        <SvgText
                          x={x}
                          y={yStart - 9}
                          fontSize={10.5}
                          fontWeight="700"
                          fill={isSel ? p.textPrimary : p.textMuted}
                          textAnchor="middle"
                        >
                          {item.startIntensity}
                        </SvgText>
                        <SvgText
                          x={x}
                          y={chartH - 7}
                          fontSize={10.5}
                          fontWeight={isSel ? "800" : "600"}
                          fill={isSel ? p.textPrimary : p.textMuted}
                          textAnchor="middle"
                        >
                          {dayNum}
                        </SvgText>
                        <Rect
                          x={x - 16}
                          y={0}
                          width={32}
                          height={chartH}
                          fill="transparent"
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            setSelectedChartId(item.id);
                          }}
                        />
                      </G>
                    );
                  })}
                </Svg>
              </View>

              {activeChartItem && (
                <Text style={[styles.chartReadout, { color: p.textPrimary }]}>
                  {formatSessionShareDate(activeChartItem.startedAt)}:{" "}
                  {activeChartItem.startIntensity} to{" "}
                  {activeChartItem.endIntensity} in{" "}
                  {Math.max(1, Math.round(activeChartItem.durationSeconds / 60))}{" "}
                  min
                </Text>
              )}
            </Animated.View>
          )}

          {/* Severity Filter Chips */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterRow}
          >
            {filterChips.map((chip) => {
              const active = filter === chip.key;
              return (
                <Pressable
                  key={chip.key}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setFilter(chip.key);
                  }}
                    style={[
                      styles.filterChip,
                      {
                        backgroundColor: active
                          ? p.mintSolid
                          : p.isDark
                            ? "rgba(255,255,255,0.05)"
                            : p.card,
                        borderColor: active
                          ? p.mintSolid
                          : p.isDark
                            ? "rgba(255,255,255,0.16)"
                            : "#CBD5E1",
                      },
                    ]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      { color: active ? p.mintTextOnSolid : p.textPrimary },
                    ]}
                  >
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Session Cards */}
          <View style={styles.listWrap}>
            {filtered.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  { backgroundColor: p.card, borderColor: p.cardBorder },
                ]}
              >
                <Ionicons name="shield-outline" size={34} color={p.textMuted} />
                <Text style={[styles.emptyTitle, { color: p.textPrimary }]}>
                  No wins here yet
                </Text>
                <Text style={[styles.emptySub, { color: p.textSecondary }]}>
                  Every urge you ride out in Urge Mode will appear here with
                  your full step breakdown.
                </Text>
              </View>
            ) : (
              filtered.map((item, idx) => {
                const tint = severityTint(item.startIntensity, p.isDark);
                const expanded = expandedId === item.id;
                const minutes = Math.max(
                  1,
                  Math.round(item.durationSeconds / 60),
                );
                const trigs = item.triggers
                  .map((t) => TRIGGER_LABEL_MAP[t] ?? t.replace(/_/g, " "))
                  .join(", ");
                const place = item.location
                  ? item.location.charAt(0).toUpperCase() +
                    item.location.slice(1)
                  : "";
                const subline = [trigs, place].filter(Boolean).join(", ");

                const stepRows =
                  item.stepLogs && item.stepLogs.length > 0
                    ? item.stepLogs
                        .filter((l) => l.status === "done")
                        .map((l) => ({
                          title:
                            l.kind === "call"
                              ? `Called ${supportContact.name.split(" ")[0] || "Ramzan"}`
                              : l.title,
                          dur: l.durationLabel,
                          stepObj: getStepById(
                            l.stepId,
                            item.location,
                            supportContact,
                          ),
                        }))
                    : item.completedSteps.map((title) => ({
                        title,
                        dur: "",
                        stepObj: null,
                      }));

                return (
                  <Animated.View
                    key={item.id}
                    entering={FadeInDown.delay(Math.min(idx * 35, 220)).duration(
                      220,
                    )}
                    style={[
                      styles.recordCard,
                      {
                        backgroundColor: expanded ? p.activeStepBg : p.card,
                        borderColor: expanded
                          ? p.isDark
                            ? "rgba(122, 241, 199, 0.45)"
                            : "#10B981"
                          : p.cardBorder,
                      },
                    ]}
                  >
                    <View style={styles.recordTopRow}>
                      {/* Severity-tinted Score Badge */}
                      <View
                        style={[
                          styles.scoreBadge,
                          {
                            backgroundColor: tint.bg,
                            borderColor: tint.border,
                            borderWidth: 1,
                          },
                        ]}
                      >
                        <Text style={[styles.scoreNum, { color: tint.fg }]}>
                          {item.startIntensity}
                        </Text>
                        <Text style={[styles.scoreOf, { color: tint.fg }]}>
                          of 10
                        </Text>
                      </View>

                      <View style={{ flex: 1, gap: 2 }}>
                        <Text
                          style={[
                            styles.recordDate,
                            { color: p.textPrimary },
                          ]}
                        >
                          {formatSessionShareDate(item.startedAt)}
                        </Text>
                        {!!subline && (
                          <Text
                            style={[
                              styles.recordSub,
                              { color: p.textMuted },
                            ]}
                            numberOfLines={1}
                          >
                            {subline}
                          </Text>
                        )}
                      </View>

                      <View style={styles.recordRightCol}>
                        <Text style={[styles.downToText, { color: p.mint }]}>
                          Down to {item.endIntensity}
                        </Text>
                        <Text
                          style={[styles.durText, { color: p.textMuted }]}
                        >
                          {minutes} min
                        </Text>
                      </View>
                    </View>

                    {/* Collapsible Trigger */}
                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setExpandedId((cur) =>
                          cur === item.id ? null : item.id,
                        );
                      }}
                      style={styles.expandToggleRow}
                    >
                      <Text style={[styles.expandLabel, { color: p.mint }]}>
                        {expanded
                          ? "Hide steps"
                          : `Show ${stepRows.length} ${stepRows.length === 1 ? "step" : "steps"}`}
                      </Text>
                      <Ionicons
                        name={expanded ? "chevron-up" : "chevron-down"}
                        size={16}
                        color={p.textTertiary}
                      />
                    </Pressable>

                    {expanded && (
                      <View style={styles.expandedContent}>
                        {stepRows.map((st, sIdx) => (
                          <View
                            key={`${st.title}-${sIdx}`}
                            style={styles.stepLine}
                          >
                            <View
                              style={[
                                styles.stepMiniIcon,
                                {
                                  backgroundColor: p.isDark
                                    ? "rgba(255,255,255,0.09)"
                                    : "#F1F5F9",
                                },
                              ]}
                            >
                              {st.stepObj ? (
                                <UrgeStepIcon
                                  step={st.stepObj}
                                  size={16}
                                  color={p.textPrimary}
                                />
                              ) : (
                                <Ionicons
                                  name="checkmark"
                                  size={14}
                                  color={p.mint}
                                />
                              )}
                            </View>
                            <Text
                              style={[
                                styles.stepLineTitle,
                                { color: p.textPrimary },
                              ]}
                            >
                              {st.title}
                            </Text>
                            {!!st.dur && (
                              <Text
                                style={[
                                  styles.stepLineDur,
                                  { color: p.textMuted },
                                ]}
                              >
                                {st.dur}
                              </Text>
                            )}
                          </View>
                        ))}

                        <View style={styles.cardActionRow}>
                          <Pressable
                            onPress={() => {
                              Haptics.impactAsync(
                                Haptics.ImpactFeedbackStyle.Light,
                              );
                              router.push({
                                pathname: "/urgeShare",
                                params: { sessionId: String(item.id) },
                              } as any);
                            }}
                            style={({ pressed }) => [
                              styles.shareWinBtn,
                              {
                                backgroundColor: p.isDark
                                  ? "rgba(255,255,255,0.11)"
                                  : "#F1F5F9",
                                borderColor: p.isDark
                                  ? "rgba(255,255,255,0.10)"
                                  : "#E2E8F0",
                                opacity: pressed ? 0.85 : 1,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                styles.shareWinText,
                                { color: p.textPrimary },
                              ]}
                            >
                              Share this win
                            </Text>
                          </Pressable>

                          <Pressable
                            onPress={() => handleDelete(item.id)}
                            hitSlop={8}
                            style={[
                              styles.trashBtn,
                              {
                                backgroundColor: p.isDark
                                  ? "rgba(255,255,255,0.11)"
                                  : "#F1F5F9",
                                borderColor: p.isDark
                                  ? "rgba(255,255,255,0.10)"
                                  : "#E2E8F0",
                              },
                            ]}
                          >
                            <Ionicons
                              name="trash-outline"
                              size={16}
                              color={p.textMuted}
                            />
                          </Pressable>
                        </View>
                      </View>
                    )}
                  </Animated.View>
                );
              })
            )}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 10,
  },
  circleBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  loaderWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 80,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 16,
  },

  // Hero Summary Row
  heroRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 18,
    paddingVertical: 4,
  },
  heroCount: {
    fontSize: 52,
    fontWeight: "800",
    lineHeight: 54,
    letterSpacing: -1.5,
    fontVariant: ["tabular-nums"],
  },
  heroSub: {
    fontSize: 14,
    fontWeight: "600",
  },
  heroMetricsCol: {
    flex: 1,
    gap: 6,
  },
  heroMetricLine: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 14,
  },
  heroMetricLbl: {
    fontSize: 13,
    fontWeight: "500",
  },
  heroMetricVal: {
    fontSize: 14,
    fontWeight: "800",
    fontVariant: ["tabular-nums"],
    minWidth: 48,
    textAlign: "right",
  },

  // Dumbbell Chart Card
  chartCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  chartTitle: {
    fontSize: 15,
    fontWeight: "700",
  },
  legendRow: {
    flexDirection: "row",
    gap: 16,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 12.5,
    fontWeight: "600",
  },
  chartReadout: {
    fontSize: 13,
    fontWeight: "500",
    fontVariant: ["tabular-nums"],
  },

  // Filters
  filterRow: {
    gap: 8,
  },
  filterChip: {
    height: 40,
    paddingHorizontal: 16,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  filterChipText: {
    fontSize: 13.5,
    fontWeight: "700",
  },

  // Cards
  listWrap: {
    gap: 12,
  },
  emptyCard: {
    borderRadius: 22,
    borderWidth: 1,
    padding: 32,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "700",
  },
  emptySub: {
    fontSize: 13.5,
    textAlign: "center",
    lineHeight: 19,
  },
  recordCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 15,
    gap: 11,
  },
  recordTopRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  scoreBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  scoreNum: {
    fontSize: 18,
    fontWeight: "800",
    lineHeight: 20,
    fontVariant: ["tabular-nums"],
  },
  scoreOf: {
    fontSize: 9.5,
    fontWeight: "700",
    opacity: 0.85,
  },
  recordDate: {
    fontSize: 14.5,
    fontWeight: "700",
  },
  recordSub: {
    fontSize: 12.5,
    fontWeight: "500",
  },
  recordRightCol: {
    alignItems: "flex-end",
    gap: 2,
  },
  downToText: {
    fontSize: 12.5,
    fontWeight: "700",
  },
  durText: {
    fontSize: 12,
    fontWeight: "500",
    fontVariant: ["tabular-nums"],
  },
  expandToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 2,
  },
  expandLabel: {
    fontSize: 13.5,
    fontWeight: "600",
  },
  expandedContent: {
    gap: 11,
    paddingTop: 2,
  },
  stepLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
  },
  stepMiniIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  stepLineTitle: {
    flex: 1,
    fontSize: 14,
    fontWeight: "600",
  },
  stepLineDur: {
    fontSize: 12.5,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  cardActionRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  shareWinBtn: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  shareWinText: {
    fontSize: 14,
    fontWeight: "700",
  },
  trashBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
