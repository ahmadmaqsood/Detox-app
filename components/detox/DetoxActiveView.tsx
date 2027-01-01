/**
 * Detox 2 · On — Calm Emerald Control Center View.
 * Shows live countdown ring, blocked-app open counter, 3 locked category tiles,
 * "Feeling an urge?" quick card, 2x2 Detox tasks grid, and "Your usual habits" toggle card.
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";

import {
  computeDetoxProgress,
  formatCountdownHMS,
  formatEndTimeLabel,
} from "@/lib/detox/detoxEngine";
import type { ActiveDetoxSession, DetoxTaskId } from "@/lib/detox/types";
import { SPIRITUAL_CARD_SHADOW } from "@/lib/spiritual/spiritualTheme";

export interface DetoxActiveViewProps {
  session: ActiveDetoxSession;
  usualDoneCount: number;
  usualTotalCount: number;
  showUsualHabits: boolean;
  onToggleShowUsualHabits: () => void;
  onToggleTask: (taskId: DetoxTaskId) => void;
  onTapBlockedCategory: () => void;
  onPressUrge: () => void;
}

const DARK_EMERALD = "#0A5A45";
const MINT_RING = "#7CF2C8";

export function DetoxActiveView({
  session,
  usualDoneCount,
  usualTotalCount,
  showUsualHabits,
  onToggleShowUsualHabits,
  onToggleTask,
  onTapBlockedCategory,
  onPressUrge,
}: DetoxActiveViewProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const { remainingMs, ratio } = computeDetoxProgress(
    session.startedAtMs,
    session.endsAtMs,
    nowMs,
  );
  const countdown = formatCountdownHMS(remainingMs);
  const endLabel = formatEndTimeLabel(session.endsAtMs);
  const tasksDone = session.tasks.filter((t) => t.done).length;

  const ringSize = 186;
  const stroke = 11;
  const radius = (ringSize - stroke) / 2;
  const circ = 2 * Math.PI * radius;
  const remainingFraction = Math.max(0.04, 1 - ratio);
  const dashOffset = circ * (1 - remainingFraction);

  const categories = [
    {
      key: "videos",
      label: "Videos",
      icon: "play-circle-outline" as const,
      enabled: session.blockedCategories.videos,
    },
    {
      key: "social",
      label: "Social",
      icon: "people-outline" as const,
      enabled: session.blockedCategories.social,
    },
    {
      key: "games",
      label: "Games",
      icon: "game-controller-outline" as const,
      enabled: session.blockedCategories.games,
    },
  ];

  return (
    <View style={styles.wrap}>
      {/* Hero Emerald Countdown Card */}
      <View style={styles.heroCard}>
        <View style={styles.ringWrap}>
          <Svg width={ringSize} height={ringSize}>
            <Circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              stroke="rgba(255,255,255,0.16)"
              strokeWidth={stroke}
              fill="none"
            />
            <Circle
              cx={ringSize / 2}
              cy={ringSize / 2}
              r={radius}
              stroke={MINT_RING}
              strokeWidth={stroke}
              strokeLinecap="round"
              strokeDasharray={`${circ} ${circ}`}
              strokeDashoffset={dashOffset}
              fill="none"
              transform={`rotate(-90 ${ringSize / 2} ${ringSize / 2})`}
            />
          </Svg>

          <View style={styles.ringCenter}>
            <Ionicons
              name="shield-checkmark-outline"
              size={22}
              color={MINT_RING}
            />
            <Text style={styles.countdownText}>{countdown}</Text>
            <Text style={styles.endsAtText}>{endLabel}</Text>
          </View>
        </View>

        <Text style={styles.heroTitle}>Your phone is quiet now</Text>
        <Text style={styles.heroSub}>
          {session.opensBlocked > 0
            ? `You opened a blocked app ${session.opensBlocked} ${session.opensBlocked === 1 ? "time" : "times"}. We kept them closed.`
            : "Stay present. Distractions are quieted while your timer runs."}
        </Text>

        {/* 3 Locked Category Tiles */}
        <View style={styles.catRow}>
          {categories.map((cat) => (
            <Pressable
              key={cat.key}
              onPress={() => {
                if (!cat.enabled) return;
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                  () => {},
                );
                onTapBlockedCategory();
              }}
              style={[
                styles.catTile,
                !cat.enabled && { opacity: 0.45 },
              ]}
            >
              <View style={styles.catLockRow}>
                <Ionicons
                  name={cat.enabled ? "lock-closed-outline" : "lock-open-outline"}
                  size={12}
                  color="rgba(255,255,255,0.65)"
                />
              </View>
              <Ionicons name={cat.icon} size={22} color="#FFFFFF" />
              <Text style={styles.catLabel}>{cat.label}</Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Feeling an urge? */}
      <Pressable
        onPress={() => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
            () => {},
          );
          onPressUrge();
        }}
        style={({ pressed }) => [
          styles.urgeCard,
          pressed && { opacity: 0.92 },
        ]}
      >
        <View style={styles.urgeIcon}>
          <Ionicons name="warning-outline" size={20} color="#FFFFFF" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.urgeTitle}>Feeling an urge?</Text>
          <Text style={styles.urgeSub}>Open recovery actions and log it</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color="#9A3412" />
      </Pressable>

      {/* Detox Tasks 2x2 Grid */}
      <View style={styles.sectionHeaderRow}>
        <Text style={styles.sectionTitle}>Detox tasks</Text>
        <Text style={styles.sectionCount}>
          {tasksDone} of {session.tasks.length}
        </Text>
      </View>

      <View style={styles.taskGrid}>
        {session.tasks.map((task) => (
          <Pressable
            key={task.id}
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
                () => {},
              );
              onToggleTask(task.id);
            }}
            style={[
              styles.taskCard,
              task.done && styles.taskCardDone,
            ]}
          >
            <View style={styles.taskTopRow}>
              <View style={styles.taskIconBox}>
                <Ionicons name={task.icon} size={18} color={DARK_EMERALD} />
              </View>
              <View
                style={[
                  styles.taskCheckCircle,
                  task.done && styles.taskCheckCircleDone,
                ]}
              >
                {task.done ? (
                  <Ionicons name="checkmark" size={14} color="#FFFFFF" />
                ) : null}
              </View>
            </View>
            <Text style={styles.taskTitle}>{task.title}</Text>
            <Text style={styles.taskSub}>
              {task.done ? task.doneSubtitle : task.subtitle}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Your Usual Habits Banner */}
      <View style={styles.usualCard}>
        <View style={{ flex: 1 }}>
          <Text style={styles.usualTitle}>Your usual habits</Text>
          <Text style={styles.usualSub}>
            {usualDoneCount} of {usualTotalCount} done. They are waiting for
            you.
          </Text>
        </View>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            onToggleShowUsualHabits();
          }}
          style={styles.showBtn}
        >
          <Text style={styles.showBtnText}>
            {showUsualHabits ? "Hide" : "Show"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: 14,
  },
  heroCard: {
    backgroundColor: DARK_EMERALD,
    borderRadius: 28,
    paddingHorizontal: 18,
    paddingVertical: 22,
    alignItems: "center",
    ...SPIRITUAL_CARD_SHADOW,
  },
  ringWrap: {
    width: 186,
    height: 186,
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  ringCenter: {
    position: "absolute",
    alignItems: "center",
    gap: 3,
  },
  countdownText: {
    fontSize: 32,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.6,
  },
  endsAtText: {
    fontSize: 12,
    fontWeight: "600",
    color: "rgba(255,255,255,0.78)",
  },
  heroTitle: {
    marginTop: 14,
    fontSize: 21,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.4,
    textAlign: "center",
  },
  heroSub: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    color: "rgba(255,255,255,0.82)",
    textAlign: "center",
    paddingHorizontal: 12,
  },
  catRow: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
    marginTop: 18,
  },
  catTile: {
    flex: 1,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: "center",
    gap: 5,
    position: "relative",
  },
  catLockRow: {
    position: "absolute",
    top: 8,
    right: 8,
  },
  catLabel: {
    fontSize: 12.5,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  urgeCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FDEAE6",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  urgeIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#E05A47",
    alignItems: "center",
    justifyContent: "center",
  },
  urgeTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#8E281B",
  },
  urgeSub: {
    fontSize: 12.5,
    color: "#A23829",
    marginTop: 1,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0F172A",
  },
  sectionCount: {
    fontSize: 13.5,
    fontWeight: "700",
    color: "#334155",
  },
  taskGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 12,
  },
  taskCard: {
    width: "48.2%",
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    padding: 15,
    gap: 4,
    ...SPIRITUAL_CARD_SHADOW,
  },
  taskCardDone: {
    backgroundColor: "#CFEFE2",
  },
  taskTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  taskIconBox: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "#DCF6EA",
    alignItems: "center",
    justifyContent: "center",
  },
  taskCheckCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: "#94A3B8",
    alignItems: "center",
    justifyContent: "center",
  },
  taskCheckCircleDone: {
    backgroundColor: "#0D7C5F",
    borderColor: "#0D7C5F",
  },
  taskTitle: {
    fontSize: 14.5,
    fontWeight: "800",
    color: "#0F172A",
  },
  taskSub: {
    fontSize: 12.5,
    color: "#475569",
  },
  usualCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: "#FFFFFF",
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 15,
    ...SPIRITUAL_CARD_SHADOW,
  },
  usualTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#0F172A",
  },
  usualSub: {
    fontSize: 12.5,
    color: "#475569",
    marginTop: 2,
  },
  showBtn: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 999,
    backgroundColor: "#DCF6EA",
  },
  showBtnText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: DARK_EMERALD,
  },
});
