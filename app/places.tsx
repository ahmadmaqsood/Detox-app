/**
 * Screen 7 — Places (`app/places.tsx`)
 * Exact match to the Places design (with Office removed per user request):
 * - Home, Hostel, Travel (+ any custom places user adds)
 * - Selecting Travel automatically enables Qasr shortened prayers in Deen Settings
 * - "Switch by itself" toggle card
 * - "+ Add a place" pill button with creation modal
 */

import { rememberPlaceSpot, requestPlaceLocation } from "@/lib/placeAutoSwitch";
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
  SpiritualButton,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
  SpiritualToggle,
} from "@/components/spiritual/SpiritualPrimitives";
import { getAllHabits } from "@/lib/firestoreDatabase";
import {
  addCustomPlace,
  getPlacesPrefs,
  removeCustomPlace,
  updatePlacesPrefs,
} from "@/lib/profile/profileStorage";
import type { CustomPlace, PlacesPrefs } from "@/lib/profile/types";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";
import type { Habit, Mode } from "@/lib/types";
import { useMode } from "@/store/ModeContext";

const PLACE_ICON_OPTIONS: Array<{
  icon: CustomPlace["icon"];
  label: string;
}> = [
  { icon: "location-outline", label: "Pin" },
  { icon: "school-outline", label: "Campus" },
  { icon: "cafe-outline", label: "Study" },
  { icon: "home-outline", label: "Family" },
];

export default function PlacesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { mode, setMode } = useMode();

  const [prefs, setPrefs] = useState<PlacesPrefs | null>(null);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newIcon, setNewIcon] = useState<CustomPlace["icon"]>("location-outline");

  const load = useCallback(async () => {
    const [p, h] = await Promise.all([
      getPlacesPrefs(mode),
      getAllHabits().catch(() => [] as Habit[]),
    ]);
    setPrefs(p);
    setHabits(h);
  }, [mode]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (!prefs) {
    return <SpiritualLoadingView label="Loading your places..." />;
  }

  const countForMode = (m: Mode) =>
    habits.filter((h) => !h.archived && h.mode === m).length;

  const builtInPlaces: Array<{
    id: Mode;
    label: string;
    subtitle: string;
    icon: keyof typeof Ionicons.glyphMap;
    bg: string;
    color: string;
  }> = [
    {
      id: "home",
      label: "Home",
      subtitle: `${countForMode("home")} habits`,
      icon: "home-outline",
      bg: SPIRITUAL_COLORS.goldTint,
      color: SPIRITUAL_COLORS.goldIcon,
    },
    {
      id: "hostel",
      label: "Hostel",
      subtitle: `${countForMode("hostel")} habits`,
      icon: "business-outline",
      bg: SPIRITUAL_COLORS.blueTint,
      color: SPIRITUAL_COLORS.blueIcon,
    },
    {
      id: "office",
      label: "Office",
      subtitle: `${countForMode("office")} habits`,
      icon: "briefcase-outline",
      bg: SPIRITUAL_COLORS.violetTint,
      color: SPIRITUAL_COLORS.violet,
    },
    {
      id: "travel",
      label: "Travel",
      subtitle: `${countForMode("travel")} habits, prayers shortened`,
      icon: "airplane-outline",
      bg: SPIRITUAL_COLORS.emeraldTint,
      color: SPIRITUAL_COLORS.emeraldIcon,
    },
  ];

  const handleSelectPlace = async (placeId: string, mappedMode: Mode) => {
    Haptics.selectionAsync().catch(() => {});
    const updated = await updatePlacesPrefs({ activePlaceId: placeId });
    setPrefs(updated);
    // Not awaited: offline it only settles once the internet is back
    void setMode(mappedMode);
    if (updated.autoSwitchEnabled) await rememberPlaceSpot(placeId);
  };

  const handleAddPlace = async () => {
    if (!newName.trim()) {
      Alert.alert("Place name", "Please enter a name for your place.");
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    const updated = await addCustomPlace(newName.trim(), newIcon);
    setPrefs(updated);
    setNewName("");
    setAddOpen(false);
  };

  const handleDeleteCustom = (p: CustomPlace) => {
    Alert.alert("Remove place?", `Remove "${p.name}" from your places list?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          const updated = await removeCustomPlace(p.id);
          setPrefs(updated);
        },
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Places" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.helperText}>
          Each place has its own habits and streak. Where are you most days?
        </Text>

        {/* Places Radio Card (Home, Hostel, Office, Travel + custom places) */}
        <SpiritualCard style={styles.listCard}>
          {builtInPlaces.map((place, idx) => {
            const selected = prefs.activePlaceId === place.id;
            return (
              <View key={place.id}>
                {idx > 0 ? <View style={styles.divider} /> : null}
                <Pressable
                  onPress={() => void handleSelectPlace(place.id, place.id)}
                  style={styles.placeRow}
                >
                  <View
                    style={[
                      styles.radioRing,
                      selected && styles.radioRingSelected,
                    ]}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{place.label}</Text>
                    <Text style={styles.rowSub}>{place.subtitle}</Text>
                  </View>
                  <IconTile
                    icon={place.icon}
                    bg={place.bg}
                    color={place.color}
                  />
                </Pressable>
              </View>
            );
          })}

          {prefs.customPlaces.map((cp) => {
            const selected = prefs.activePlaceId === cp.id;
            return (
              <View key={cp.id}>
                <View style={styles.divider} />
                <Pressable
                  onPress={() => void handleSelectPlace(cp.id, cp.mappedMode)}
                  onLongPress={() => handleDeleteCustom(cp)}
                  style={styles.placeRow}
                >
                  <View
                    style={[
                      styles.radioRing,
                      selected && styles.radioRingSelected,
                    ]}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{cp.name}</Text>
                    <Text style={styles.rowSub}>
                      {countForMode(cp.mappedMode)} habits · Hold to remove
                    </Text>
                  </View>
                  <IconTile
                    icon={cp.icon}
                    bg={SPIRITUAL_COLORS.violetTint}
                    color={SPIRITUAL_COLORS.violet}
                  />
                </Pressable>
              </View>
            );
          })}
        </SpiritualCard>

        {/* Switch by itself Toggle Card */}
        <SpiritualCard style={styles.autoCard}>
          <IconTile
            icon="navigate-outline"
            bg="#EEF0F7"
            color={SPIRITUAL_COLORS.lightInk}
          />
          <View style={{ flex: 1 }}>
            <Text style={styles.rowTitle}>Switch by itself</Text>
            <Text style={styles.rowSub}>
              Uses your location, only on this phone
            </Text>
          </View>
          <SpiritualToggle
            value={prefs.autoSwitchEnabled}
            onValueChange={async (val) => {
              if (val) {
                if (!(await requestPlaceLocation())) {
                  Alert.alert(
                    "Location is off",
                    "Allow location for this app in your phone's settings to switch places automatically.",
                  );
                  return;
                }
                const remembered = await rememberPlaceSpot(prefs.activePlaceId);
                Alert.alert(
                  remembered ? "Spot remembered" : "Switching is on",
                  remembered
                    ? "Pick each of your other places once while you are there. After that, opening the app nearby selects it."
                    : "Pick each of your places once while you are there. After that, opening the app nearby selects it.",
                );
              }
              const updated = await updatePlacesPrefs({ autoSwitchEnabled: val });
              setPrefs(updated);
            }}
            accessibilityLabel="Switch places automatically"
          />
        </SpiritualCard>

        {/* + Add a place Pill */}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync().catch(() => {});
            setAddOpen(true);
          }}
          style={({ pressed }) => [styles.addPill, pressed && { opacity: 0.86 }]}
        >
          <Ionicons name="add" size={20} color={SPIRITUAL_COLORS.lightInk} />
          <Text style={styles.addPillText}>Add a place</Text>
        </Pressable>
      </ScrollView>

      {/* Add a Place Modal */}
      <Modal
        visible={addOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setAddOpen(false)}
      >
        <View style={styles.backdrop}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Add a place</Text>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="e.g. University, Parents' house"
              placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
              style={styles.input}
            />
            <View style={styles.iconRow}>
              {PLACE_ICON_OPTIONS.map((opt) => {
                const active = opt.icon === newIcon;
                return (
                  <Pressable
                    key={opt.icon}
                    onPress={() => setNewIcon(opt.icon)}
                    style={[styles.iconChip, active && styles.iconChipActive]}
                  >
                    <Ionicons
                      name={opt.icon}
                      size={18}
                      color={active ? "#FFFFFF" : SPIRITUAL_COLORS.lightInk}
                    />
                    <Text
                      style={[
                        styles.iconChipText,
                        active && { color: "#FFFFFF" },
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={styles.modalBtnRow}>
              <SpiritualButton
                label="Cancel"
                variant="softViolet"
                onPress={() => setAddOpen(false)}
                style={{ flex: 1 }}
              />
              <SpiritualButton
                label="Add"
                variant="violet"
                onPress={() => void handleAddPlace()}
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
  helperText: {
    fontSize: 13.5,
    lineHeight: 20,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  listCard: {
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  placeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 15,
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
  },
  radioRing: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.lightRingIdle,
    backgroundColor: "#FFFFFF",
  },
  radioRingSelected: {
    borderWidth: 7,
    borderColor: SPIRITUAL_COLORS.violet,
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
  autoCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 15,
    paddingHorizontal: 16,
  },
  addPill: {
    height: 54,
    borderRadius: 27,
    backgroundColor: "#E7EAF2",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  addPillText: {
    fontSize: 15.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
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
    gap: 14,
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
  iconRow: {
    flexDirection: "row",
    gap: 8,
  },
  iconChip: {
    flex: 1,
    height: 42,
    borderRadius: 14,
    backgroundColor: "#EEF0F7",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  iconChipActive: {
    backgroundColor: SPIRITUAL_COLORS.violet,
  },
  iconChipText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightInk,
  },
  modalBtnRow: {
    flexDirection: "row",
    gap: 10,
  },
});

