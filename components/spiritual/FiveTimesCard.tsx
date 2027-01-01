import { StyleSheet, Text, View } from "react-native";

import { SpiritualCard } from "@/components/spiritual/SpiritualPrimitives";
import { PRAYERS_META } from "@/lib/spiritual/spiritualCatalog";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";
import type { PrayerName, PrayerSchedule } from "@/lib/spiritual/types";

/** The day's five prayer times in one row; changed ones are violet. */
export function FiveTimesCard({
  title,
  note,
  schedule,
  changed = [],
}: {
  title: string;
  note: string;
  schedule: PrayerSchedule;
  changed?: PrayerName[];
}) {
  return (
    <SpiritualCard style={styles.card}>
      <View style={styles.head}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <Text style={styles.note}>{note}</Text>
      </View>
      <View style={styles.row}>
        {PRAYERS_META.map((p) => {
          const color = changed.includes(p.key) ? { color: SPIRITUAL_COLORS.violet } : null;
          return (
            <View key={p.key} style={styles.col}>
              <Text style={[styles.name, color]} numberOfLines={1} adjustsFontSizeToFit>
                {p.label}
              </Text>
              <Text style={[styles.time, color]} numberOfLines={1} adjustsFontSizeToFit>
                {schedule.formattedShort[p.key]}
              </Text>
            </View>
          );
        })}
      </View>
    </SpiritualCard>
  );
}

const styles = StyleSheet.create({
  card: { paddingVertical: 16, paddingHorizontal: 14, gap: 14 },
  head: { flexDirection: "row", alignItems: "baseline", gap: 10, paddingHorizontal: 4 },
  title: { flex: 1, fontSize: 18, fontWeight: "800", color: SPIRITUAL_COLORS.lightInk },
  note: { fontSize: 13, fontWeight: "700", color: SPIRITUAL_COLORS.lightMuted },
  row: { flexDirection: "row" },
  col: { flex: 1, alignItems: "center", gap: 3 },
  name: { fontSize: 13, fontWeight: "600", color: SPIRITUAL_COLORS.lightMuted },
  time: {
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.4,
    color: SPIRITUAL_COLORS.lightInk,
    fontVariant: ["tabular-nums"],
  },
});
