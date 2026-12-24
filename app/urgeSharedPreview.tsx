import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HabitLoader } from "@/components/HabitLoader";
import { ShareCard } from "@/components/urge/ShareCard";
import { UrgeBackdrop, useUrgePalette } from "@/components/urge/urgeTheme";
import { getCurrentFirebaseUser } from "@/lib/firebase";
import { getUrgeSessions } from "@/lib/firestoreDatabase";
import {
  DEFAULT_SUPPORT_CONTACT,
  getLocalUrgeSessions,
  getSupportContact,
  mergeUrgeSessions,
  sendFriendReplyMessage,
} from "@/lib/urgeSupportService";
import type {
  UrgeSessionRecord,
  UrgeSharePrefs,
  UrgeSupportContact,
} from "@/lib/types";

const REPLY_OPTIONS = ["Proud of you", "Call me anytime", "Keep going"] as const;

export default function UrgeSharedPreviewScreen() {
  const p = useUrgePalette();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    sessionId?: string;
    steps?: string;
    strength?: string;
    time?: string;
    why?: string;
  }>();

  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<UrgeSessionRecord | null>(null);
  const [supportContact, setSupportContact] = useState<UrgeSupportContact>(
    DEFAULT_SUPPORT_CONTACT,
  );
  const [selectedReply, setSelectedReply] = useState<string>(REPLY_OPTIONS[0]);

  const prefs: UrgeSharePrefs = {
    steps: params.steps !== "0",
    strength: params.strength !== "0",
    time: params.time === "1",
    why: params.why === "1",
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const local = await getLocalUrgeSessions();
        if (!active) return;
        const targetId = params.sessionId ? Number(params.sessionId) : NaN;
        const findTarget = (list: UrgeSessionRecord[]) =>
          !Number.isNaN(targetId)
            ? list.find((s) => s.id === targetId)
            : list.find((s) => s.status === "resisted") ?? list[0];

        const localFound = findTarget(local);
        if (localFound) {
          setSession(localFound);
          setLoading(false);
        }

        const contact = await Promise.race([
          getSupportContact().catch(() => DEFAULT_SUPPORT_CONTACT),
          new Promise<UrgeSupportContact>((resolve) =>
            setTimeout(() => resolve(DEFAULT_SUPPORT_CONTACT), 1500),
          ),
        ]);
        if (!active) return;
        setSupportContact(contact);

        if (getCurrentFirebaseUser() && !localFound) {
          const remote = await Promise.race([
            getUrgeSessions(60).catch(() => []),
            new Promise<UrgeSessionRecord[]>((resolve) =>
              setTimeout(() => resolve([]), 2500),
            ),
          ]);
          if (!active) return;
          const merged = mergeUrgeSessions(remote, local);
          setSession(findTarget(merged) ?? null);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [params.sessionId]);

  const handleSendReply = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await sendFriendReplyMessage(supportContact, selectedReply);
  };

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <UrgeBackdrop p={p} />

      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={12}
          style={[
            styles.circleBtn,
            { backgroundColor: p.iconBtnBg, borderColor: p.iconBtnBorder },
          ]}
        >
          <Ionicons name="chevron-back" size={20} color={p.textPrimary} />
        </Pressable>

        <Text style={[styles.headerTitle, { color: p.textPrimary }]}>
          Shared with you
        </Text>

        <View style={{ width: 44 }} />
      </View>

      {loading ? (
        <View style={styles.loaderWrap}>
          <HabitLoader size={110} />
        </View>
      ) : !session ? (
        <View style={styles.loaderWrap}>
          <Text style={[styles.emptyText, { color: p.textSecondary }]}>
            No urge card available to preview.
          </Text>
        </View>
      ) : (
        <Animated.View entering={FadeIn.duration(220)} style={styles.flex}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={{ gap: 6 }}>
              <Text style={[styles.heroTitle, { color: p.textPrimary }]}>
                Your friend rode{"\n"}out an urge.
              </Text>
              <Text style={[styles.heroSub, { color: p.textSecondary }]}>
                They wanted you to know. One line back helps.
              </Text>
            </View>

            {/* Collapsed ShareCard preview */}
            <ShareCard
              session={session}
              prefs={prefs}
              supportContact={supportContact}
              defaultExpanded={false}
            />

            {/* Reply Pills */}
            <View style={styles.replySection}>
              <Text style={[styles.replyHeading, { color: p.textPrimary }]}>
                Send a reply
              </Text>
              <View style={styles.chipWrap}>
                {REPLY_OPTIONS.map((opt) => {
                  const active = selectedReply === opt;
                  return (
                    <Pressable
                      key={opt}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setSelectedReply(opt);
                      }}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? p.mintSolid : p.card,
                          borderColor: active ? p.mintSolid : p.cardBorder,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          {
                            color: active ? p.mintTextOnSolid : p.textPrimary,
                          },
                        ]}
                      >
                        {opt}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          </ScrollView>

          <View
            style={[
              styles.footer,
              { paddingBottom: Math.max(insets.bottom, 20) + 12 },
            ]}
          >
            <Pressable
              onPress={handleSendReply}
              style={({ pressed }) => [
                styles.sendBtn,
                { backgroundColor: p.mintSolid, opacity: pressed ? 0.9 : 1 },
              ]}
            >
              <Text style={[styles.sendBtnText, { color: p.mintTextOnSolid }]}>
                Send &ldquo;{selectedReply}&rdquo;
              </Text>
            </Pressable>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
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
    paddingHorizontal: 24,
  },
  emptyText: {
    fontSize: 15,
    textAlign: "center",
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 24,
    gap: 22,
  },
  heroTitle: {
    fontSize: 30,
    fontWeight: "800",
    lineHeight: 36,
    letterSpacing: -0.6,
  },
  heroSub: {
    fontSize: 15.5,
    lineHeight: 22,
  },
  replySection: {
    gap: 11,
  },
  replyHeading: {
    fontSize: 16,
    fontWeight: "800",
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 9,
  },
  chip: {
    height: 44,
    paddingHorizontal: 18,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  chipText: {
    fontSize: 14.5,
    fontWeight: "700",
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  sendBtn: {
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnText: {
    fontSize: 16.5,
    fontWeight: "800",
  },
});

