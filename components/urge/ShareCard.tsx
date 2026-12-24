import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";

import {
  getStepById,
  TRIGGER_LABEL_MAP,
  type UrgePlanStep,
} from "@/lib/urgeModeEngine";
import { formatSessionShareDate } from "@/lib/urgeSupportService";
import type {
  UrgeSessionRecord,
  UrgeSharePrefs,
  UrgeSupportContact,
} from "@/lib/types";
import { UrgeStepIcon } from "./UrgeSteps";

export function ShareCard({
  session,
  prefs,
  supportContact,
  defaultExpanded = true,
}: {
  session: UrgeSessionRecord;
  prefs: UrgeSharePrefs;
  supportContact: UrgeSupportContact;
  defaultExpanded?: boolean;
}) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const minutes = Math.max(1, Math.round(session.durationSeconds / 60));

  const stepItems: Array<{ title: string; dur: string; stepObj: UrgePlanStep | null }> =
    session.stepLogs && session.stepLogs.length > 0
      ? session.stepLogs
          .filter((l) => l.status === "done")
          .map((l) => ({
            title:
              l.kind === "call"
                ? `Called ${supportContact.name.split(" ")[0] || "Ramzan"}`
                : l.title,
            dur: l.durationLabel,
            stepObj: getStepById(l.stepId, session.location, supportContact),
          }))
      : session.completedSteps.map((title) => ({
          title,
          dur: "",
          stepObj: null,
        }));

  const triggerLabels = session.triggers.map(
    (k) => TRIGGER_LABEL_MAP[k] ?? k.replace(/_/g, " "),
  );
  const placeLabel = session.location
    ? session.location.charAt(0).toUpperCase() + session.location.slice(1)
    : "";

  return (
    <View style={styles.card}>
      {/* Top Shield + Title */}
      <View style={styles.topRow}>
        <View style={styles.shieldCircle}>
          <Ionicons name="shield-checkmark-outline" size={28} color="#0c1f1a" />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.title}>Urge resisted</Text>
          <Text style={styles.subtitle}>
            I rode it out in {minutes} {minutes === 1 ? "minute" : "minutes"}.
          </Text>
        </View>
      </View>

      {/* Optional Date & Time / Triggers chips */}
      {(prefs.time || (prefs.why && (triggerLabels.length > 0 || placeLabel))) && (
        <View style={styles.metaChipsRow}>
          {prefs.time && (
            <View style={styles.metaChip}>
              <Ionicons name="time-outline" size={13} color="#e6e3ff" />
              <Text style={styles.metaChipText}>
                {formatSessionShareDate(session.startedAt)}
              </Text>
            </View>
          )}
          {prefs.why &&
            triggerLabels.map((t) => (
              <View key={t} style={styles.metaChip}>
                <Text style={styles.metaChipText}>{t}</Text>
              </View>
            ))}
          {prefs.why && !!placeLabel && (
            <View style={styles.metaChip}>
              <Text style={styles.metaChipText}>{placeLabel}</Text>
            </View>
          )}
        </View>
      )}

      {/* Optional Strength Start -> End with Curved Mint Arrow */}
      {prefs.strength && (
        <View style={styles.strengthRow}>
          <View style={styles.strengthSide}>
            <Text style={styles.startNum}>{session.startIntensity}</Text>
            <Text style={styles.strengthLbl}>at the start</Text>
          </View>

          <Svg width={96} height={38} viewBox="0 0 96 38">
            <Path
              d="M 6 6 C 32 6, 48 30, 84 30"
              stroke="#8ff7d5"
              strokeWidth={3.5}
              strokeLinecap="round"
              fill="none"
            />
            <Path
              d="M 76 23 L 86 30 L 76 35"
              stroke="#8ff7d5"
              strokeWidth={3.5}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </Svg>

          <View style={styles.strengthSide}>
            <Text style={styles.endNum}>{session.endIntensity}</Text>
            <Text style={styles.strengthLbl}>at the end</Text>
          </View>
        </View>
      )}

      {/* Optional Collapsible Steps List */}
      {prefs.steps && stepItems.length > 0 && (
        <>
          <View style={styles.divider} />
          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setExpanded((v) => !v);
            }}
            style={styles.toggleRow}
          >
            <Text style={styles.toggleText}>
              {expanded
                ? "Hide what I did"
                : `See the ${stepItems.length} ${stepItems.length === 1 ? "thing" : "things"} I did`}
            </Text>
            <Ionicons
              name={expanded ? "chevron-up" : "chevron-down"}
              size={18}
              color="#FFFFFF"
            />
          </Pressable>

          {expanded && (
            <View style={styles.stepsList}>
              {stepItems.map((it, idx) => (
                <View key={`${it.title}-${idx}`} style={styles.stepRow}>
                  <View style={styles.stepIconWrap}>
                    {it.stepObj ? (
                      <UrgeStepIcon step={it.stepObj} size={16} color="#FFFFFF" />
                    ) : (
                      <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                    )}
                  </View>
                  <Text style={styles.stepTitle} numberOfLines={1}>
                    {it.title}
                  </Text>
                  {!!it.dur && <Text style={styles.stepDur}>{it.dur}</Text>}
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#4a3dee",
    borderRadius: 28,
    paddingHorizontal: 22,
    paddingVertical: 22,
    gap: 16,
    shadowColor: "#4a3dee",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.35,
    shadowRadius: 24,
    elevation: 10,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  shieldCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#8ff7d5",
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 14.5,
    color: "#e6e3ff",
    fontWeight: "500",
  },
  metaChipsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  metaChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.16)",
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
  },
  metaChipText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  strengthRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  strengthSide: {
    alignItems: "center",
    gap: 2,
    minWidth: 74,
  },
  startNum: {
    fontSize: 48,
    fontWeight: "800",
    color: "#FFFFFF",
    lineHeight: 52,
    fontVariant: ["tabular-nums"],
  },
  endNum: {
    fontSize: 48,
    fontWeight: "800",
    color: "#8ff7d5",
    lineHeight: 52,
    fontVariant: ["tabular-nums"],
  },
  strengthLbl: {
    fontSize: 12.5,
    color: "#e6e3ff",
    fontWeight: "600",
  },
  divider: {
    height: 1,
    backgroundColor: "rgba(255,255,255,0.26)",
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 2,
  },
  toggleText: {
    fontSize: 14.5,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  stepsList: {
    gap: 11,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  stepIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  stepTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  stepDur: {
    fontSize: 13.5,
    fontWeight: "600",
    color: "#e6e3ff",
    fontVariant: ["tabular-nums"],
  },
});

