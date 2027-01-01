import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Pressable, StyleSheet, Text, View } from "react-native";

/** A label with − value +, for goals and times that are changed in small steps. */
export function GoalStepper({
  label,
  value,
  onStep,
}: {
  label: string;
  value: string;
  onStep: (direction: -1 | 1) => void;
}) {
  const button = (direction: -1 | 1) => (
    <Pressable
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onStep(direction);
      }}
      hitSlop={6}
      style={({ pressed }) => [styles.button, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${direction < 0 ? "less" : "more"}`}
    >
      <Ionicons name={direction < 0 ? "remove" : "add"} size={19} color="#3a2fd0" />
    </Pressable>
  );
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      {button(-1)}
      <Text style={styles.value}>{value}</Text>
      {button(1)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 52 },
  label: { flex: 1, fontSize: 15, fontWeight: "700", color: "#111827" },
  button: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "#eae6fd",
    alignItems: "center",
    justifyContent: "center",
  },
  value: {
    minWidth: 76,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "800",
    color: "#111827",
    fontVariant: ["tabular-nums"],
  },
});
