/**
 * Screen 4 — Edit Profile (`app/editProfile.tsx`)
 * Exact match to the Edit Profile design:
 * - Centered mint rounded-square avatar + "Change photo" color/emoji picker
 * - Name field
 * - Body details (Weight, Goal weight, Height, Age, Sex) synced directly with Diet & Fitness (`healthStorage`)
 * - Language segmented control (English | Roman Urdu | اردو)
 * - Sticky violet Save button
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { EmailStatusField } from "@/components/auth/EmailStatusField";
import {
  SectionTitleRow,
  SpiritualButton,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualSegmentedControl,
} from "@/components/spiritual/SpiritualPrimitives";
import { todayISO } from "@/lib/dateUtils";
import {
  getHealthProfile,
  saveHealthProfile,
} from "@/lib/health/healthStorage";
import type { BiologicalSex, HealthProfile } from "@/lib/health/types";
import {
  getUserProfilePrefs,
  updateUserProfilePrefs,
} from "@/lib/profile/profileStorage";
import type { AppLanguage } from "@/lib/profile/types";
import {
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";

const AVATAR_SWATCHES = [
  "#7CF2C8",
  "#EAE7FF",
  "#FFC76B",
  "#AEE1FA",
  "#FFD2C2",
  "#D4F4DD",
];

export default function EditProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [displayName, setDisplayName] = useState("");
  const [avatarColor, setAvatarColor] = useState("#7CF2C8");
  const [language, setLanguage] = useState<AppLanguage>("en");

  const [weightKg, setWeightKg] = useState("");
  const [goalKg, setGoalKg] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [age, setAge] = useState("");
  const [sex, setSex] = useState<BiologicalSex>("male");
  const [existingHealth, setExistingHealth] = useState<HealthProfile | null>(null);

  const [avatarModalOpen, setAvatarModalOpen] = useState(false);

  const load = useCallback(async () => {
    const [prefs, hp] = await Promise.all([
      getUserProfilePrefs(),
      getHealthProfile().catch(() => null),
    ]);
    setDisplayName(prefs.displayName);
    setAvatarColor(prefs.avatarColor || "#7CF2C8");
    setLanguage(prefs.language || "en");

    setExistingHealth(hp);
    if (hp) {
      setWeightKg(hp.currentWeightKg ? String(hp.currentWeightKg) : "");
      setGoalKg(hp.goalKg ? String(hp.goalKg) : "");
      setHeightCm(hp.heightCm ? String(hp.heightCm) : "");
      setAge(hp.age ? String(hp.age) : "");
      setSex(hp.sex || "male");
    }
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (loading) {
    return <SpiritualLoadingView label="Loading profile details..." />;
  }

  const initial = displayName.trim().charAt(0).toUpperCase() || "U";
  const cleanNum = (s: string) => s.replace(/[^0-9.]/g, "");

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    await updateUserProfilePrefs({
      displayName: displayName.trim(),
      avatarColor,
      language,
    });

    // If user entered body details, sync directly into Diet & Fitness HealthProfile
    const w = parseFloat(weightKg);
    const g = parseFloat(goalKg);
    const h = parseFloat(heightCm);
    const a = parseInt(age, 10);

    if (
      Number.isFinite(w) &&
      w > 20 &&
      Number.isFinite(h) &&
      h > 90 &&
      Number.isFinite(a) &&
      a >= 10
    ) {
      const targetWeight = Number.isFinite(g) && g > 20 ? g : w;
      const goalType =
        targetWeight < w - 0.4
          ? "lose"
          : targetWeight > w + 0.4
            ? "gain"
            : "maintain";
      const birthYear = new Date().getFullYear() - a;

      const nextHealth: HealthProfile = {
        sex,
        birthDate: existingHealth?.birthDate || `${birthYear}-01-01`,
        age: a,
        heightCm: Math.round(h),
        currentWeightKg: Math.round(w * 10) / 10,
        activity: existingHealth?.activity || "light",
        goalType,
        pace: existingHealth?.pace || "steady",
        goalKg: Math.round(targetWeight * 10) / 10,
        timezone: existingHealth?.timezone || "Asia/Karachi",
        waterGoalMl: existingHealth?.waterGoalMl || 2500,
        stepsGoal: existingHealth?.stepsGoal || 10000,
        sleepGoalMin: existingHealth?.sleepGoalMin || 450,
        hasMedicalNoticeAck: existingHealth?.hasMedicalNoticeAck ?? true,
        setupCompleted: true,
        aiPhotoConsentGiven: existingHealth?.aiPhotoConsentGiven,
        updatedAt: todayISO(),
      };
      await saveHealthProfile(nextHealth).catch(() => {});
    }

    setSaving(false);
    router.back();
  };

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <SpiritualScreenHeader title="Edit profile" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 104 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Centered Avatar + Change Photo */}
        <View style={styles.avatarBlock}>
          <View style={[styles.avatar, { backgroundColor: avatarColor }]}>
            <Text style={styles.avatarLetter}>{initial}</Text>
          </View>

          <Pressable
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setAvatarModalOpen(true);
            }}
            style={({ pressed }) => [styles.photoBtn, pressed && { opacity: 0.84 }]}
          >
            <Ionicons
              name="camera-outline"
              size={17}
              color={SPIRITUAL_COLORS.lightInk}
            />
            <Text style={styles.photoBtnText}>Change photo</Text>
          </Pressable>
        </View>

        {/* Name Field */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Name</Text>
          <TextInput
            value={displayName}
            onChangeText={setDisplayName}
            placeholder="Your name"
            placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
            style={styles.textInput}
          />
        </View>

        <EmailStatusField />

        {/* Body Details Section */}
        <View style={styles.bodyHeader}>
          <SectionTitleRow title="Body details" />
          <Text style={styles.bodySub}>
            Diet uses these for calories and Fitness for your workouts. Enter them once, here.
          </Text>
        </View>

        <View style={styles.twoColRow}>
          <View style={styles.halfCol}>
            <Text style={styles.fieldLabel}>Weight, kg</Text>
            <TextInput
              value={weightKg}
              onChangeText={(t) => setWeightKg(cleanNum(t))}
              keyboardType="decimal-pad"
              placeholder="e.g. 72"
              placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
              style={styles.textInput}
            />
          </View>
          <View style={styles.halfCol}>
            <Text style={styles.fieldLabel}>Goal weight, kg</Text>
            <TextInput
              value={goalKg}
              onChangeText={(t) => setGoalKg(cleanNum(t))}
              keyboardType="decimal-pad"
              placeholder="e.g. 68"
              placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
              style={styles.textInput}
            />
          </View>
        </View>

        <View style={styles.twoColRow}>
          <View style={styles.halfCol}>
            <Text style={styles.fieldLabel}>Height, cm</Text>
            <TextInput
              value={heightCm}
              onChangeText={(t) => setHeightCm(cleanNum(t))}
              keyboardType="number-pad"
              placeholder="e.g. 175"
              placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
              style={styles.textInput}
            />
          </View>
          <View style={styles.halfCol}>
            <Text style={styles.fieldLabel}>Age</Text>
            <TextInput
              value={age}
              onChangeText={(t) => setAge(cleanNum(t))}
              keyboardType="number-pad"
              placeholder="e.g. 24"
              placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
              style={styles.textInput}
            />
          </View>
        </View>

        {/* Sex Segmented Control */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Sex, for the calorie formula</Text>
          <SpiritualSegmentedControl<BiologicalSex>
            value={sex}
            onChange={setSex}
            options={[
              { value: "male", label: "Male" },
              { value: "female", label: "Female" },
            ]}
          />
        </View>

        {/* Language Segmented Control */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Language</Text>
          <SpiritualSegmentedControl<AppLanguage>
            value={language}
            onChange={setLanguage}
            options={[
              { value: "en", label: "English" },
              { value: "roman_ur", label: "Roman Urdu" },
              { value: "ur", label: "اردو" },
            ]}
          />
        </View>
      </ScrollView>

      {/* Sticky Violet Save Button */}
      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, 16) + 8 },
        ]}
      >
        <SpiritualButton
          label={saving ? "Saving..." : "Save"}
          variant="violet"
          onPress={() => void handleSave()}
          disabled={saving}
        />
      </View>

      {/* Avatar Color Picker Sheet */}
      <Modal
        visible={avatarModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setAvatarModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <Text style={styles.modalTitle}>Choose avatar color</Text>
            <View style={styles.swatchRow}>
              {AVATAR_SWATCHES.map((hex) => {
                const active = hex === avatarColor;
                return (
                  <Pressable
                    key={hex}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setAvatarColor(hex);
                      setAvatarModalOpen(false);
                    }}
                    style={[
                      styles.swatch,
                      { backgroundColor: hex },
                      active && styles.swatchActive,
                    ]}
                  >
                    <Text style={styles.swatchLetter}>{initial}</Text>
                  </Pressable>
                );
              })}
            </View>
            <SpiritualButton
              label="Done"
              variant="violet"
              onPress={() => setAvatarModalOpen(false)}
            />
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 6,
    gap: 16,
  },
  avatarBlock: {
    alignItems: "center",
    gap: 12,
    marginBottom: 4,
  },
  avatar: {
    width: 88,
    height: 88,
    borderRadius: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarLetter: {
    fontSize: 38,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.mintInk,
  },
  photoBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#E6E9F2",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  photoBtnText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 13.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  textInput: {
    height: 52,
    borderRadius: 18,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.5,
    borderColor: SPIRITUAL_COLORS.lightInputBorder,
    paddingHorizontal: 16,
    fontSize: 15.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightInk,
  },
  bodyHeader: {
    gap: 4,
    marginTop: 4,
  },
  bodySub: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  twoColRow: {
    flexDirection: "row",
    gap: 12,
  },
  halfCol: {
    flex: 1,
    gap: 8,
  },
  footer: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 20,
    paddingTop: 12,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(18,24,38,0.52)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: "#FFFFFF",
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 20,
    paddingBottom: 34,
    gap: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  swatchRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
    justifyContent: "space-between",
  },
  swatch: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 3,
    borderColor: "transparent",
  },
  swatchActive: {
    borderColor: SPIRITUAL_COLORS.violet,
  },
  swatchLetter: {
    fontSize: 22,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
});

