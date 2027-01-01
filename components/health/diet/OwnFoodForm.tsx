import * as Haptics from "expo-haptics";
import { useState } from "react";
import { StyleSheet, Text, TextInput, View } from "react-native";

import { resolveDishVisual } from "@/lib/health/dishVisualResolver";
import { HEALTH_COLORS } from "@/lib/health/healthTheme";
import { ownFood } from "@/lib/health/ownFood";
import type { FoodItem } from "@/lib/health/types";
import { ActionButton } from "../HealthPrimitives";

const FIELDS = [
  { key: "grams", label: "Weight", unit: "g" },
  { key: "kcal", label: "Calories", unit: "kcal" },
  { key: "protein", label: "Protein", unit: "g" },
  { key: "carbs", label: "Carbs", unit: "g" },
  { key: "fat", label: "Fat", unit: "g" },
] as const;

/** A food that isn't in the list, typed in for one serving. It stays in the user's list. */
export function OwnFoodForm({
  initialName,
  onSave,
}: {
  initialName: string;
  onSave: (food: FoodItem) => void;
}) {
  const [name, setName] = useState(initialName);
  const [values, setValues] = useState({ grams: "100", kcal: "", protein: "", carbs: "", fat: "" });
  const [error, setError] = useState("");

  const save = () => {
    const made = ownFood(name, values);
    if (typeof made === "string") {
      setError(made);
      return;
    }
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onSave({ ...made, dishVisual: resolveDishVisual(made.nameEn) });
  };

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Add your own food</Text>
      <Text style={styles.sub}>Fill in what one serving has. You find it on the pack.</Text>
      <TextInput
        value={name}
        onChangeText={setName}
        placeholder="Name, e.g. Ammi's haleem"
        placeholderTextColor={HEALTH_COLORS.subtle}
        maxLength={60}
        style={styles.name}
        accessibilityLabel="Food name"
      />
      <View style={styles.grid}>
        {FIELDS.map((f) => (
          <View key={f.key} style={styles.field}>
            <Text style={styles.label}>
              {f.label} ({f.unit})
            </Text>
            <TextInput
              value={values[f.key]}
              onChangeText={(t) => {
                setError("");
                setValues((v) => ({ ...v, [f.key]: t.replace(",", ".").replace(/[^0-9.]/g, "") }));
              }}
              keyboardType="decimal-pad"
              placeholder="0"
              placeholderTextColor={HEALTH_COLORS.subtle}
              maxLength={6}
              style={styles.input}
              accessibilityLabel={`${f.label} in ${f.unit === "g" ? "grams" : "calories"}`}
            />
          </View>
        ))}
      </View>
      {error ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <ActionButton label="Save and use" onPress={save} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: "#FFFFFF", borderRadius: 20, padding: 16, gap: 12 },
  title: { fontSize: 16, fontWeight: "800", color: HEALTH_COLORS.ink },
  sub: { fontSize: 13.5, lineHeight: 19, color: HEALTH_COLORS.muted },
  name: {
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: HEALTH_COLORS.border,
    paddingHorizontal: 14,
    fontSize: 15,
    color: HEALTH_COLORS.ink,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  field: { flexGrow: 1, flexBasis: "30%", gap: 5 },
  label: { fontSize: 12.5, fontWeight: "600", color: HEALTH_COLORS.muted },
  input: {
    height: 46,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: HEALTH_COLORS.border,
    paddingHorizontal: 12,
    fontSize: 15.5,
    fontWeight: "700",
    color: HEALTH_COLORS.ink,
  },
  error: { fontSize: 13.5, fontWeight: "600", color: "#b3261e" },
});
