import { isSharingAllowed } from "@/lib/sharing";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  View,
} from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HabitLoader } from "@/components/HabitLoader";
import { ShareCard } from "@/components/urge/ShareCard";
import { UrgeBackdrop, useUrgePalette } from "@/components/urge/urgeTheme";
import { getCurrentFirebaseUser } from "@/lib/firebase";
import { getUrgeSessions, saveUrgeSession } from "@/lib/firestoreDatabase";
import {
  buildShareVictoryText,
  DEFAULT_SHARE_PREFS,
  DEFAULT_SUPPORT_CONTACT,
  getLocalUrgeSessions,
  getSupportContact,
  getUrgeSharePrefs,
  mergeUrgeSessions,
  saveLocalUrgeSession,
  saveUrgeSharePrefs,
} from "@/lib/urgeSupportService";
import type {
  UrgeSessionRecord,
  UrgeSharePrefs,
  UrgeSupportContact,
} from "@/lib/types";

const TOGGLES: Array<{
  key: keyof UrgeSharePrefs;
  title: string;
  sub: string;
}> = [
  {
    key: "steps",
    title: "Steps I did",
    sub: "Folded on the card until they tap",
  },
  {
    key: "strength",
    title: "Urge strength",
    sub: "From start to end",
  },
  {
    key: "time",
    title: "Date and time",
    sub: "Hidden unless you turn it on",
  },
  {
    key: "why",
    title: "What pulled me",
    sub: "Hidden unless you turn it on",
  },
];

export default function UrgeShareScreen() {
  const p = useUrgePalette();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{ sessionId?: string }>();

  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<UrgeSessionRecord | null>(null);
  const [supportContact, setSupportContact] = useState<UrgeSupportContact>(
    DEFAULT_SUPPORT_CONTACT,
  );
  const [prefs, setPrefs] = useState<UrgeSharePrefs>(DEFAULT_SHARE_PREFS);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        // Resolve local cache immediately so Share screen never stalls offline
        const [savedPrefs, local] = await Promise.all([
          getUrgeSharePrefs().catch(() => DEFAULT_SHARE_PREFS),
          getLocalUrgeSessions(),
        ]);
        if (!active) return;
        const targetId = params.sessionId ? Number(params.sessionId) : NaN;
        const findTarget = (list: UrgeSessionRecord[]) =>
          !Number.isNaN(targetId)
            ? list.find((s) => s.id === targetId)
            : list.find((s) => s.status === "resisted") ?? list[0];

        const localFound = findTarget(local);
        if (localFound) {
          setPrefs(localFound.sharePrefs ?? savedPrefs);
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
          const found = findTarget(merged);
          setPrefs(found?.sharePrefs ?? savedPrefs);
          setSession(found ?? null);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [params.sessionId]);

  const togglePref = (key: keyof UrgeSharePrefs) => {
    Haptics.selectionAsync().catch(() => {});
    setPrefs((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      saveUrgeSharePrefs(next).catch(() => {});
      return next;
    });
  };

  const handleShare = async () => {
    if (!session) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (!(await isSharingAllowed())) return;
    const updated: UrgeSessionRecord = {
      ...session,
      sharePrefs: prefs,
      supportContactNotified: true,
    };
    setSession(updated);
    await saveLocalUrgeSession(updated);
    if (getCurrentFirebaseUser()) {
      saveUrgeSession(updated).catch(() => {});
    }

    const message = buildShareVictoryText(updated, prefs);
    try {
      await Share.share({ message });
    } catch {
      // user dismissed share sheet
    }
  };

  const handlePreviewFriend = () => {
    if (!session) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.push({
      pathname: "/urgeSharedPreview",
      params: {
        sessionId: String(session.id),
        steps: prefs.steps ? "1" : "0",
        strength: prefs.strength ? "1" : "0",
        time: prefs.time ? "1" : "0",
        why: prefs.why ? "1" : "0",
      },
    } as any);
  };

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <UrgeBackdrop p={p} />

      {/* Header */}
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
          Share your win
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
            No resisted urge found yet to share.
          </Text>
        </View>
      ) : (
        <Animated.View entering={FadeIn.duration(220)} style={styles.flex}>
          <ScrollView
            contentContainerStyle={[
              styles.scrollContent,
              { paddingBottom: Math.max(insets.bottom, 18) + 14 },
            ]}
            showsVerticalScrollIndicator={false}
          >
            {/* Live ShareCard Preview */}
            <ShareCard
              session={session}
              prefs={prefs}
              supportContact={supportContact}
              defaultExpanded
            />

            {/* 4 Privacy Switches */}
            <View style={styles.section}>
              <Text style={[styles.sectionTitle, { color: p.textPrimary }]}>
                What should people see?
              </Text>

              <View style={styles.togglesList}>
                {TOGGLES.map((row) => (
                  <View
                    key={row.key}
                    style={[
                      styles.toggleRow,
                      { borderBottomColor: p.cardBorder },
                    ]}
                  >
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text
                        style={[styles.toggleTitle, { color: p.textPrimary }]}
                      >
                        {row.title}
                      </Text>
                      <Text style={[styles.toggleSub, { color: p.textMuted }]}>
                        {row.sub}
                      </Text>
                    </View>
                    <Switch
                      value={prefs[row.key]}
                      onValueChange={() => togglePref(row.key)}
                      trackColor={{
                        false: p.switchTrackOff,
                        true: p.switchTrackOn,
                      }}
                      thumbColor={p.switchThumb}
                    />
                  </View>
                ))}
              </View>
            </View>

            {/* Primary Share CTA + Preview link */}
            <View style={styles.footer}>
              <Pressable
                onPress={handleShare}
                style={({ pressed }) => [
                  styles.shareBtn,
                  { backgroundColor: p.mintSolid, opacity: pressed ? 0.9 : 1 },
                ]}
              >
                <Text
                  style={[styles.shareBtnText, { color: p.mintTextOnSolid }]}
                >
                  Share
                </Text>
              </Pressable>

              <Pressable
                onPress={handlePreviewFriend}
                style={styles.previewLink}
                hitSlop={8}
              >
                <Text
                  style={[styles.previewLinkText, { color: p.textSecondary }]}
                >
                  Preview what a friend sees
                </Text>
              </Pressable>
            </View>
          </ScrollView>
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
    paddingTop: 10,
    gap: 22,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 17.5,
    fontWeight: "800",
  },
  togglesList: {
    gap: 0,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  toggleTitle: {
    fontSize: 15.5,
    fontWeight: "700",
  },
  toggleSub: {
    fontSize: 13,
    fontWeight: "500",
  },
  footer: {
    gap: 8,
    marginTop: 4,
  },
  shareBtn: {
    height: 60,
    borderRadius: 30,
    alignItems: "center",
    justifyContent: "center",
  },
  shareBtnText: {
    fontSize: 17,
    fontWeight: "800",
  },
  previewLink: {
    alignItems: "center",
    paddingVertical: 10,
  },
  previewLinkText: {
    fontSize: 14.5,
    fontWeight: "600",
  },
});

