/**
 * Screen 6 — Support Contact (`app/supportContact.tsx`)
 * Exact match to the Support Contact design:
 * - Primary contact card (mint circle avatar, name, relation + phone, Test call + Edit buttons)
 * - In Urge Mode toggles ("Show a call button" & "Offer 'I made it'")
 * - Privacy reassurance green card
 * - Add a second person (backup contact) card + editor modal
 * - Emergency safety coral banner
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  IconTile,
  SectionTitleRow,
  SpiritualButton,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualToggle,
} from "@/components/spiritual/SpiritualPrimitives";
import {
  getSupportContactPrefs,
  updateSupportContactPrefs,
} from "@/lib/profile/profileStorage";
import type { SupportContactPrefs } from "@/lib/profile/types";
import {
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";
import { callSupportContact } from "@/lib/urgeSupportService";

export default function SupportContactScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [prefs, setPrefs] = useState<SupportContactPrefs | null>(null);

  const [editTarget, setEditTarget] = useState<"primary" | "secondary" | null>(null);
  const [draftName, setDraftName] = useState("");
  const [draftRelation, setDraftRelation] = useState("");
  const [draftPhone, setDraftPhone] = useState("");

  const load = useCallback(async () => {
    const data = await getSupportContactPrefs();
    setPrefs(data);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!prefs) {
    return <SpiritualLoadingView label="Loading support contact..." />;
  }

  const primaryName = prefs.primaryName.trim() || "Support contact";
  const initial = primaryName.charAt(0).toUpperCase() || "S";
  const hasSecondary = Boolean(prefs.secondaryName.trim() && prefs.secondaryPhone.trim());

  const openEditor = (target: "primary" | "secondary") => {
    Haptics.selectionAsync().catch(() => {});
    setEditTarget(target);
    if (target === "primary") {
      setDraftName(prefs.primaryName);
      setDraftRelation(prefs.primaryRelation || "Friend");
      setDraftPhone(prefs.primaryPhone);
    } else {
      setDraftName(prefs.secondaryName);
      setDraftRelation(prefs.secondaryRelation || "Friend");
      setDraftPhone(prefs.secondaryPhone);
    }
  };

  const handleSaveContact = async () => {
    if (!editTarget) return;
    if (!draftName.trim() || !draftPhone.trim()) {
      Alert.alert("Missing details", "Please enter both a name and phone number.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const patch =
      editTarget === "primary"
        ? {
            primaryName: draftName.trim(),
            primaryRelation: draftRelation.trim() || "Friend",
            primaryPhone: draftPhone.trim(),
          }
        : {
            secondaryName: draftName.trim(),
            secondaryRelation: draftRelation.trim() || "Friend",
            secondaryPhone: draftPhone.trim(),
          };
    const next = await updateSupportContactPrefs(patch);
    setPrefs(next);
    setEditTarget(null);
  };

  const handleTestCall = async (name: string, phone: string) => {
    if (!phone.trim()) {
      openEditor("primary");
      return;
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    await callSupportContact({ name, phone });
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Support contact" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Primary Contact Card */}
        <SpiritualCard style={styles.heroCard}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarLetter}>{initial}</Text>
          </View>
          <Text style={styles.contactName}>{primaryName}</Text>
          <Text style={styles.contactMeta}>
            {prefs.primaryPhone.trim()
              ? `${prefs.primaryRelation || "Friend"}, ${prefs.primaryPhone}`
              : "Add a trusted person's number"}
          </Text>

          <View style={styles.actionRow}>
            <Pressable
              onPress={() => void handleTestCall(primaryName, prefs.primaryPhone)}
              style={({ pressed }) => [styles.callBtn, pressed && { opacity: 0.88 }]}
            >
              <Ionicons
                name="call-outline"
                size={18}
                color={SPIRITUAL_COLORS.mintInk}
              />
              <Text style={styles.callBtnText}>Test call</Text>
            </Pressable>

            <Pressable
              onPress={() => openEditor("primary")}
              style={({ pressed }) => [styles.editBtn, pressed && { opacity: 0.86 }]}
            >
              <Text style={styles.editBtnText}>Edit</Text>
            </Pressable>
          </View>
        </SpiritualCard>

        {/* In Urge Mode Toggles */}
        <SectionTitleRow title="In Urge Mode" />
        <SpiritualCard style={styles.toggleCard}>
          <View style={styles.toggleRow}>
            <IconTile
              icon="call-outline"
              bg={SPIRITUAL_COLORS.emeraldTint}
              color={SPIRITUAL_COLORS.emeraldIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Show a call button</Text>
              <Text style={styles.rowSub}>One tap, no searching</Text>
            </View>
            <SpiritualToggle
              value={prefs.showCallInUrgeMode}
              onValueChange={async (val) => {
                const next = await updateSupportContactPrefs({
                  showCallInUrgeMode: val,
                });
                setPrefs(next);
              }}
              accessibilityLabel="Show a call button in Urge Mode"
            />
          </View>

          <View style={styles.divider} />

          <View style={styles.toggleRow}>
            <IconTile
              icon="chatbubble-outline"
              bg={SPIRITUAL_COLORS.blueTint}
              color={SPIRITUAL_COLORS.blueIcon}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Offer "I made it"</Text>
              <Text style={styles.rowSub}>You press send every time</Text>
            </View>
            <SpiritualToggle
              value={prefs.offerIMadeItInUrgeMode}
              onValueChange={async (val) => {
                const next = await updateSupportContactPrefs({
                  offerIMadeItInUrgeMode: val,
                });
                setPrefs(next);
              }}
              accessibilityLabel="Offer I made it message in Urge Mode"
            />
          </View>
        </SpiritualCard>

        {/* Privacy Reassurance Card (#E1F6EC) */}
        <View style={styles.privacyCard}>
          <Text style={styles.privacyText}>
            {primaryName} never sees your urges, slips or habits. They only get what you send.
          </Text>
        </View>

        {/* Backup / Second Person Card */}
        <Pressable
          onPress={() => openEditor("secondary")}
          style={({ pressed }) => [pressed && { opacity: 0.9 }]}
        >
          <SpiritualCard style={styles.secondRow}>
            <IconTile
              icon={hasSecondary ? "person-outline" : "person-add-outline"}
              bg={SPIRITUAL_COLORS.violetTint}
              color={SPIRITUAL_COLORS.violet}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>
                {hasSecondary ? prefs.secondaryName : "Add a second person"}
              </Text>
              <Text style={styles.rowSub}>
                {hasSecondary
                  ? `${prefs.secondaryRelation || "Friend"}, ${prefs.secondaryPhone}`
                  : `For when ${primaryName} can't pick up`}
              </Text>
            </View>
            {hasSecondary ? (
              <Pressable
                onPress={() =>
                  void handleTestCall(prefs.secondaryName, prefs.secondaryPhone)
                }
                hitSlop={10}
                style={styles.miniCallBtn}
              >
                <Ionicons
                  name="call"
                  size={16}
                  color={SPIRITUAL_COLORS.emeraldIcon}
                />
              </Pressable>
            ) : (
              <Ionicons
                name="chevron-forward"
                size={18}
                color={SPIRITUAL_COLORS.lightMuted}
              />
            )}
          </SpiritualCard>
        </Pressable>

        {/* Emergency Safety Banner (#FFE9E3) */}
        <View style={styles.safetyCard}>
          <Text style={styles.safetyText}>
            If you might hurt yourself or someone else, call emergency services or go to someone near you now.
          </Text>
        </View>
      </ScrollView>

      {/* Edit Contact Sheet Modal */}
      <Modal
        visible={editTarget !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setEditTarget(null)}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>
              {editTarget === "primary"
                ? "Edit support contact"
                : "Backup support person"}
            </Text>

            <TextInput
              value={draftName}
              onChangeText={setDraftName}
              placeholder="Name (e.g. Ramzan)"
              placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
              style={styles.input}
            />
            <TextInput
              value={draftRelation}
              onChangeText={setDraftRelation}
              placeholder="Relation (e.g. Friend, Brother)"
              placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
              style={styles.input}
            />
            <TextInput
              value={draftPhone}
              onChangeText={setDraftPhone}
              keyboardType="phone-pad"
              placeholder="Phone number"
              placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
              style={styles.input}
            />

            <View style={styles.modalBtnRow}>
              <SpiritualButton
                label="Cancel"
                variant="softViolet"
                onPress={() => setEditTarget(null)}
                style={{ flex: 1 }}
              />
              <SpiritualButton
                label="Save"
                variant="violet"
                onPress={() => void handleSaveContact()}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>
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
    alignItems: "center",
    paddingVertical: 22,
    paddingHorizontal: 18,
    gap: 6,
  },
  avatarCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: SPIRITUAL_COLORS.emeraldTint,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  avatarLetter: {
    fontSize: 28,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.emeraldDeepText,
  },
  contactName: {
    fontSize: 22,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
    letterSpacing: -0.4,
  },
  contactMeta: {
    fontSize: 13.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginBottom: 10,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
  },
  callBtn: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    backgroundColor: SPIRITUAL_COLORS.mint,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  callBtnText: {
    fontSize: 15,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.mintInk,
  },
  editBtn: {
    flex: 1,
    height: 50,
    borderRadius: 25,
    backgroundColor: "#EEF0F7",
    alignItems: "center",
    justifyContent: "center",
  },
  editBtnText: {
    fontSize: 15,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  toggleCard: {
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 14,
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
  },
  rowTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  rowSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
  privacyCard: {
    backgroundColor: SPIRITUAL_COLORS.emeraldTint,
    borderRadius: SPIRITUAL_RADII.callout,
    padding: 16,
  },
  privacyText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.emeraldDeepText,
  },
  secondRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 15,
    paddingHorizontal: 16,
  },
  miniCallBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: SPIRITUAL_COLORS.emeraldTint,
    alignItems: "center",
    justifyContent: "center",
  },
  safetyCard: {
    backgroundColor: SPIRITUAL_COLORS.coralTint,
    borderRadius: SPIRITUAL_RADII.callout,
    padding: 16,
  },
  safetyText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: "600",
    color: "#8C2312",
  },
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(18,24,38,0.52)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 34,
    gap: 12,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  input: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: SPIRITUAL_COLORS.lightInputBorder,
    backgroundColor: SPIRITUAL_COLORS.lightInputBg,
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightInk,
  },
  modalBtnRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
});

