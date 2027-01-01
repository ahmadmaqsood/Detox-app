import { StyleSheet, Text, View } from "react-native";

import { todayISO } from "@/lib/dateUtils";
import { balanceText, dietBalance } from "@/lib/health/dietBalance";
import type { DietDay } from "@/lib/health/types";

const TONE = {
  over: { bg: "#fdeccb", ink: "#8a5200", bar: "#f0a020" },
  under: { bg: "#eae6fd", ink: "#3a2fd0", bar: "#4f3eef" },
  ok: { bg: "#dff5ec", ink: "#066b4c", bar: "#069166" },
};

/** One day's food against its targets: how much over or short for each. */
export function DietDayCard({ day, title }: { day: DietDay; title: string }) {
  const isToday = day.localDate === todayISO();
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      {dietBalance(day).map((row) => {
        const tone = TONE[row.state];
        const text = balanceText(row, isToday);
        return (
          <View
            key={row.key}
            style={styles.row}
            accessible
            accessibilityLabel={`${row.label}: ${row.eaten} of ${row.target} ${row.unit}, ${text}`}
          >
            <View style={{ flex: 1, gap: 6 }}>
              <Text style={styles.label}>
                {row.label}{" "}
                <Text style={styles.amount}>
                  {row.eaten.toLocaleString()} of {row.target.toLocaleString()} {row.unit}
                </Text>
              </Text>
              <View style={styles.track}>
                <View
                  style={[
                    styles.fill,
                    {
                      backgroundColor: tone.bar,
                      width: `${Math.min(100, (row.eaten / Math.max(1, row.target)) * 100)}%`,
                    },
                  ]}
                />
              </View>
            </View>
            <View style={[styles.pill, { backgroundColor: tone.bg }]}>
              <Text style={[styles.pillText, { color: tone.ink }]}>{text}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: "#ffffff", borderRadius: 24, padding: 18, gap: 14 },
  title: { fontSize: 16.5, fontWeight: "800", letterSpacing: -0.3, color: "#111827" },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  label: { fontSize: 14.5, fontWeight: "700", color: "#111827" },
  amount: { fontSize: 13, fontWeight: "600", color: "#5c6475" },
  track: { height: 7, borderRadius: 4, backgroundColor: "#e3e7f0", overflow: "hidden" },
  fill: { height: 7, borderRadius: 4 },
  pill: { minWidth: 104, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, alignItems: "center" },
  pillText: { fontSize: 13, fontWeight: "800", fontVariant: ["tabular-nums"] },
});
