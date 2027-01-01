import { StyleSheet, Text, View } from "react-native";

import type { FastingDua } from "@/lib/spiritual/spiritualCatalog";
import {
  ARABIC_FONT_FAMILY,
  SPIRITUAL_COLORS,
  SPIRITUAL_RADII,
} from "@/lib/spiritual/spiritualTheme";

/** A sehri or iftar dua: Arabic, how to say it, what it means and where it is from. */
export function FastingDuaCard({ dua }: { dua: FastingDua }) {
  return (
    <View style={styles.card}>
      <Text style={styles.label}>{dua.label}</Text>
      <Text style={styles.arabic}>{dua.arabic}</Text>
      <Text style={styles.roman}>{dua.roman}</Text>
      <Text style={styles.english}>{dua.english}</Text>
      <Text style={styles.ref}>{dua.ref}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: SPIRITUAL_COLORS.goldTint,
    borderRadius: SPIRITUAL_RADII.card,
    padding: 18,
    gap: 7,
  },
  label: { fontSize: 13, fontWeight: "800", color: SPIRITUAL_COLORS.goldIcon },
  arabic: {
    fontFamily: ARABIC_FONT_FAMILY,
    fontSize: 23,
    lineHeight: 42,
    textAlign: "right",
    writingDirection: "rtl",
    color: SPIRITUAL_COLORS.goldDeepText,
  },
  roman: { fontSize: 14, fontWeight: "700", lineHeight: 20, color: SPIRITUAL_COLORS.goldText },
  english: { fontSize: 14, lineHeight: 20, color: SPIRITUAL_COLORS.goldTintSub },
  ref: { fontSize: 12.5, fontWeight: "600", color: SPIRITUAL_COLORS.goldTintRef },
});
