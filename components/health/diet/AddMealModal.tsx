import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useMemo, useState } from "react";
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

import { sumSlotItems } from "@/lib/health/calculations";
import { resolveDishVisual } from "@/lib/health/dishVisualResolver";
import { searchFoods } from "@/lib/health/foodCatalog";
import { HEALTH_COLORS, HEALTH_RADIUS } from "@/lib/health/healthTheme";
import { getMealPhoto } from "@/lib/health/mealPhoto";
import type { FoodItem, MealSlot } from "@/lib/health/types";
import { DishFigure } from "../figures/DishFigure";
import { ActionButton } from "../HealthPrimitives";
import { OwnFoodForm } from "./OwnFoodForm";

const QUICK_MODS = ["+ 200 g rice", "+ cooked in 1 tsp oil", "+ raita"];

export function AddMealModal({
  visible,
  slots,
  customFoods,
  onClose,
  onReadWithAi,
  onPickFood,
  onSaveOwnFood,
  onQuickSlot,
}: {
  visible: boolean;
  slots: MealSlot[];
  customFoods: FoodItem[];
  onClose: () => void;
  onReadWithAi: (text: string, source: "text" | "photo", photo?: string) => Promise<boolean>;
  onPickFood: (food: FoodItem) => void;
  onSaveOwnFood: (food: FoodItem) => void;
  onQuickSlot: (slot: MealSlot) => void;
}) {
  const insets = useSafeAreaInsets();
  const [textInput, setTextInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [ownOpen, setOwnOpen] = useState(false);

  const results = useMemo(
    () => searchFoods(searchQuery, customFoods, 12),
    [searchQuery, customFoods],
  );
  const usualSlots = slots.filter((s) => !s.isGymMarker && s.items.length > 0).slice(0, 4);
  const previewKind = useMemo(
    () => (textInput.trim().length > 1 ? resolveDishVisual(textInput) : "plate"),
    [textInput],
  );

  const closeSearch = () => {
    setSearchQuery("");
    setShowSearch(false);
    setOwnOpen(false);
  };

  const close = () => {
    closeSearch();
    onClose();
  };

  const handleCameraPress = async (kind: "camera" | "gallery") => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const photo = await getMealPhoto(kind);
      if (photo) await read("photo", photo);
    } catch (e) {
      console.warn("Meal photo failed:", e);
      Alert.alert("That photo didn't work", "Try another one, or type your meal.");
    }
  };

  /** The text stays until it was read, so nothing has to be typed twice. */
  const read = async (source: "text" | "photo", photo?: string) => {
    if (await onReadWithAi(textInput.trim(), source, photo)) setTextInput("");
  };

  const handleModPress = (mod: string) => {
    Haptics.selectionAsync().catch(() => {});
    const clean = mod.replace(/^\+\s*/, "");
    setTextInput((prev) => (prev.trim() ? `${prev.trim()}, ${clean}` : clean));
  };

  const handleMicPress = () => {
    Haptics.selectionAsync().catch(() => {});
    Alert.alert(
      "Voice input",
      "Use your phone keyboard's built-in microphone inside the text box to speak in English, Urdu, or Roman Urdu.",
    );
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <View style={[styles.root, { paddingTop: Math.max(insets.top, 14) }]}>
        {/* Header: X | Add a meal */}
        <View style={styles.header}>
          <Pressable onPress={close} hitSlop={10} style={styles.closeBtn} accessibilityLabel="Close">
            <Ionicons name="close" size={20} color={HEALTH_COLORS.ink} />
          </Pressable>
          <Text style={styles.title}>Add a meal</Text>
          <View style={{ width: 42 }} />
        </View>

        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: Math.max(insets.bottom, 16) + 20 },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* While searching only the search is shown, or the keyboard hides the results */}
          {!showSearch && (
            <>
              {/* Dark Camera Viewfinder Frame w/ Mint Corner Brackets */}
              <View style={styles.viewfinder}>
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />

                <DishFigure kind={previewKind} size={148} darkBg animated />

                <View style={styles.camControls}>
                  <Pressable
                    onPress={() => void handleCameraPress("gallery")}
                    style={styles.galleryBtn}
                    accessibilityLabel="Choose from gallery"
                  >
                    <Ionicons name="image-outline" size={20} color="#FFFFFF" />
                  </Pressable>
                  <Pressable
                    onPress={() => void handleCameraPress("camera")}
                    style={styles.shutterOuter}
                    accessibilityLabel="Take photo"
                  >
                    <View style={styles.shutterInner} />
                  </Pressable>
                  <View style={{ width: 44 }} />
                </View>
              </View>

              {/* Tell me what it is Card */}
              <View style={styles.promptCard}>
                <Text style={styles.promptLabel}>Or tell me what it is</Text>
                <View style={styles.inputRow}>
                  <TextInput
                    value={textInput}
                    onChangeText={setTextInput}
                    multiline
                    placeholder="Boiled rice with 150 g chicken"
                    placeholderTextColor={HEALTH_COLORS.subtle}
                    style={styles.textArea}
                  />
                  <Pressable onPress={handleMicPress} style={styles.micBtn} accessibilityLabel="Voice input">
                    <Ionicons name="mic-outline" size={21} color="#FFFFFF" />
                  </Pressable>
                </View>

                <View style={styles.modsWrap}>
                  {QUICK_MODS.map((mod) => (
                    <Pressable
                      key={mod}
                      onPress={() => handleModPress(mod)}
                      style={styles.modChip}
                    >
                      <Text style={styles.modText}>{mod}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>

            </>
          )}

          {/* Your Usual Meals 4-up Grid (real slots only) or Food Library */}
          <View style={{ gap: 10 }}>
            <View style={styles.usualHeader}>
              <Text style={styles.sectionTitle}>
                {showSearch ? "Search foods" : usualSlots.length > 0 ? "Your usual meals" : "Food library"}
              </Text>
              <Pressable onPress={() => (showSearch ? closeSearch() : setShowSearch(true))} hitSlop={8}>
                <Text style={styles.searchToggle}>
                  {showSearch ? "Back" : "Search foods"}
                </Text>
              </Pressable>
            </View>

            {!showSearch && usualSlots.length > 0 && (
              <View style={styles.usualGrid}>
                {usualSlots.map((slot) => {
                  const kcal = sumSlotItems(slot.items).kcal;
                  const shortTitle = slot.items[0]?.name || slot.name;
                  const visual = slot.dishVisual ?? resolveDishVisual(slot.name, slot.items);
                  return (
                    <Pressable
                      key={slot.id}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        onQuickSlot(slot);
                      }}
                      style={styles.usualCard}
                    >
                      <DishFigure kind={visual} size={52} withTile animated={false} />
                      <Text style={styles.usualName} numberOfLines={2}>
                        {shortTitle}
                      </Text>
                      <Text style={styles.usualKcal}>{kcal} kcal</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>

          {/* Optional Offline Food DB Search (auto-expanded when no usual slots yet) */}
          {ownOpen ? (
            <OwnFoodForm
              initialName={searchQuery.trim()}
              onSave={(food) => {
                closeSearch();
                onSaveOwnFood(food);
              }}
            />
          ) : (showSearch || usualSlots.length === 0) && (
            <View style={{ gap: 8 }}>
              <View style={styles.searchBar}>
                <Ionicons name="search" size={18} color={HEALTH_COLORS.muted} />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  onFocus={() => setShowSearch(true)}
                  autoFocus={showSearch}
                  placeholder="pudding, pasta, biryani, oats, tea, mango..."
                  placeholderTextColor={HEALTH_COLORS.subtle}
                  style={styles.searchInput}
                />
              </View>
              {searchQuery.trim() && results.length === 0 ? (
                <Pressable
                  onPress={() => {
                    setTextInput(searchQuery.trim());
                    closeSearch();
                  }}
                  accessibilityRole="button"
                  style={styles.foodRow}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.foodName}>{`"${searchQuery.trim()}" is not in the list`}</Text>
                    <Text style={styles.foodMeta}>Tap to have it read for you instead</Text>
                  </View>
                  <Ionicons name="arrow-up-circle" size={24} color={HEALTH_COLORS.primary} />
                </Pressable>
              ) : null}
              {results.map((food) => {
                const visual = food.dishVisual ?? resolveDishVisual(food.nameEn);
                return (
                  <Pressable
                    key={food.id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      closeSearch();
                      onPickFood(food);
                    }}
                    style={styles.foodRow}
                  >
                    <DishFigure kind={visual} size={42} withTile animated={false} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.foodName}>{food.nameEn}</Text>
                      <Text style={styles.foodMeta}>
                        {food.nameLocal ? `${food.nameLocal} · ` : ""}
                        {food.kcal} kcal · P {food.protein}g per 100g
                      </Text>
                    </View>
                    <Ionicons name="add-circle" size={24} color={HEALTH_COLORS.primary} />
                  </Pressable>
                );
              })}
              <Pressable
                onPress={() => {
                  setShowSearch(true);
                  setOwnOpen(true);
                }}
                accessibilityRole="button"
                style={styles.foodRow}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.foodName}>Add your own food</Text>
                  <Text style={styles.foodMeta}>Type its calories once, use it every time</Text>
                </View>
                <Ionicons name="create-outline" size={22} color={HEALTH_COLORS.primary} />
              </Pressable>
            </View>
          )}

          {/* Main CTA */}
          {!showSearch && (
            <>
              <ActionButton
                label="Read my meal"
                disabled={textInput.trim().length < 2}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  void read("text");
                }}
                style={{ height: 60, borderRadius: 30, marginTop: 4 }}
              />
              <Text style={styles.privacyNote}>
                Photos are only used to read your meal. They are not saved to your account.
              </Text>
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: HEALTH_COLORS.bg },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 18,
    paddingBottom: 10,
  },
  closeBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: HEALTH_COLORS.card,
    borderWidth: 1,
    borderColor: HEALTH_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  title: { fontSize: 18, fontWeight: "800", color: HEALTH_COLORS.ink },
  scroll: { paddingHorizontal: 18, gap: 14 },

  viewfinder: {
    height: 238,
    borderRadius: 26,
    backgroundColor: HEALTH_COLORS.darkBg,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 42,
    position: "relative",
    overflow: "hidden",
  },
  corner: {
    position: "absolute",
    width: 30,
    height: 30,
    borderColor: HEALTH_COLORS.action,
  },
  cornerTL: { top: 20, left: 20, borderTopWidth: 3.5, borderLeftWidth: 3.5, borderTopLeftRadius: 12 },
  cornerTR: { top: 20, right: 20, borderTopWidth: 3.5, borderRightWidth: 3.5, borderTopRightRadius: 12 },
  cornerBL: { bottom: 64, left: 20, borderBottomWidth: 3.5, borderLeftWidth: 3.5, borderBottomLeftRadius: 12 },
  cornerBR: { bottom: 64, right: 20, borderBottomWidth: 3.5, borderRightWidth: 3.5, borderBottomRightRadius: 12 },
  camControls: {
    position: "absolute",
    bottom: 14,
    left: 24,
    right: 24,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  galleryBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.16)",
    alignItems: "center",
    justifyContent: "center",
  },
  shutterOuter: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  shutterInner: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: "rgba(17,24,39,0.12)",
  },

  promptCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: HEALTH_RADIUS.card,
    padding: 16,
    gap: 11,
  },
  promptLabel: { fontSize: 15, fontWeight: "800", color: HEALTH_COLORS.ink },
  inputRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  textArea: {
    flex: 1,
    minHeight: 54,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#D8DCE8",
    paddingHorizontal: 13,
    paddingVertical: 11,
    fontSize: 15,
    color: HEALTH_COLORS.ink,
  },
  micBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: HEALTH_COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  modsWrap: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  modChip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: HEALTH_COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  modText: { fontSize: 13, fontWeight: "700", color: HEALTH_COLORS.primarySoftInk },

  usualHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  sectionTitle: { fontSize: 15.5, fontWeight: "800", color: HEALTH_COLORS.ink },
  searchToggle: { fontSize: 13, fontWeight: "700", color: HEALTH_COLORS.primary },
  usualGrid: { flexDirection: "row", gap: 8 },
  usualCard: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    paddingVertical: 10,
    paddingHorizontal: 5,
    alignItems: "center",
    gap: 3,
  },
  usualName: { fontSize: 11.5, fontWeight: "800", color: HEALTH_COLORS.ink, textAlign: "center" },
  usualKcal: { fontSize: 10.5, fontWeight: "600", color: HEALTH_COLORS.muted },

  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: HEALTH_COLORS.border,
    paddingHorizontal: 12,
    height: 46,
  },
  searchInput: { flex: 1, fontSize: 15, color: HEALTH_COLORS.ink },
  foodRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    padding: 13,
  },
  foodName: { fontSize: 14.5, fontWeight: "700", color: HEALTH_COLORS.ink },
  foodMeta: { fontSize: 12, color: HEALTH_COLORS.muted },
  privacyNote: { fontSize: 11.5, color: HEALTH_COLORS.subtle, textAlign: "center" },
});
