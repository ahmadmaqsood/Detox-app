import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Polyline, Text as SvgText } from "react-native-svg";

import type { WeightLog } from "@/lib/health/types";

export type HistoryMetricKey =
  | "all"
  | "calories"
  | "water"
  | "steps"
  | "sleep"
  | "weight";

export interface MatrixCell {
  ok: boolean;
  over?: boolean;
  ratio: number; // 0..1 partial ring fill when not ok
}

export interface MatrixRowSpec {
  key: HistoryMetricKey;
  label: string;
  color: string;
  cells: MatrixCell[];
}

function partialArcPath(r: number, ratio: number): string {
  const q = Math.max(0.04, Math.min(0.99, ratio));
  const endAng = -Math.PI / 2 + q * Math.PI * 2;
  const ex = Math.cos(endAng) * r;
  const ey = Math.sin(endAng) * r;
  const large = q > 0.5 ? 1 : 0;
  return `M 0 ${-r} A ${r} ${r} 0 ${large} 1 ${ex.toFixed(2)} ${ey.toFixed(2)}`;
}

/**
 * 7-day Goals Matrix Card (`Everything` tab):
 * - Hit days: solid colored disc w/ white checkmark
 * - Over target (Calories): orange ring #f0a020
 * - Partial miss: SVG partial progress arc showing exact fraction reached
 * - Clicking any row switches directly to that metric tab
 */
export function GoalsMatrixCard({
  rangeLabel,
  dayLetters,
  rows,
  onSelectRow,
}: {
  rangeLabel: string;
  dayLetters: string[];
  rows: MatrixRowSpec[];
  onSelectRow: (key: HistoryMetricKey) => void;
}) {
  return (
    <View style={styles.card}>
      <Text style={styles.cardTitle}>Goals hit, {rangeLabel}</Text>

      <View style={styles.matrixHead}>
        <View style={{ width: 74 }} />
        {dayLetters.map((lbl, idx) => (
          <Text key={idx} style={styles.dayHdr}>
            {lbl}
          </Text>
        ))}
      </View>

      {rows.map((row, rIdx) => {
        const hits = row.cells.filter((c) => c.ok).length;
        return (
          <Pressable
            key={row.key}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onSelectRow(row.key);
            }}
            style={({ pressed }) => [
              styles.matrixRow,
              rIdx < rows.length - 1 && styles.rowDivider,
              pressed && { opacity: 0.78 },
            ]}
          >
            <View style={{ width: 74 }}>
              <Text style={styles.matrixName}>{row.label}</Text>
              <Text style={styles.matrixCount}>
                {hits} of {row.cells.length}
              </Text>
            </View>

            {row.cells.map((c, idx) => {
              if (c.ok) {
                return (
                  <View
                    key={idx}
                    style={[styles.cellCircle, { backgroundColor: row.color }]}
                  >
                    <Ionicons name="checkmark" size={14} color="#ffffff" />
                  </View>
                );
              }
              if (c.over) {
                return (
                  <View
                    key={idx}
                    style={[
                      styles.cellCircle,
                      { borderWidth: 2.8, borderColor: "#f0a020", backgroundColor: "#ffffff" },
                    ]}
                  />
                );
              }
              return (
                <View key={idx} style={styles.cellCircle}>
                  <Svg width={28} height={28} viewBox="-14 -14 28 28">
                    <Circle
                      cx={0}
                      cy={0}
                      r={11}
                      fill="none"
                      stroke="#e3e7f0"
                      strokeWidth={2.8}
                    />
                    {c.ratio > 0.03 && (
                      <Path
                        d={partialArcPath(11, c.ratio)}
                        fill="none"
                        stroke={row.color}
                        strokeWidth={2.8}
                        strokeLinecap="round"
                      />
                    )}
                  </Svg>
                </View>
              );
            })}
          </Pressable>
        );
      })}

      <Text style={styles.matrixLegend}>An orange ring means you went over.</Text>
    </View>
  );
}

export interface BarDatum {
  date: string;
  weekdayLetter: string;
  shortDate: string; // e.g. "Wed 23 Dec"
  value: number;
  displayValue: string;
  onTarget: boolean;
}

/**
 * 13-day interactive bar chart card used by Calories, Water, Steps & Sleep tabs:
 * - Tapping any bar selects it and highlights in the metric's solid accent color
 * - Unselected hit bars use `softColor`; unselected missed bars use amber `#f0a020`
 * - Dashed `#8a92a6` goal line + footer readout & legend
 */
export function MetricBarChartCard({
  avgDisplay,
  avgLabel,
  hitCount,
  totalCount,
  goalValue,
  goalLegend,
  accentColor,
  softColor,
  bars,
  selectedIdx,
  onSelectBar,
}: {
  avgDisplay: string;
  avgLabel: string;
  hitCount: number;
  totalCount: number;
  goalValue: number;
  goalLegend: string;
  accentColor: string;
  softColor: string;
  bars: BarDatum[];
  selectedIdx: number;
  onSelectBar: (idx: number) => void;
}) {
  const maxVal = Math.max(goalValue * 1.25, ...bars.map((b) => b.value), 1);
  const chartH = 168;
  const goalBottom = Math.max(12, Math.min(chartH - 12, (goalValue / maxVal) * chartH));
  const selected = bars[selectedIdx] ?? bars[bars.length - 1];

  return (
    <View style={styles.card}>
      <View style={styles.heroStats}>
        <View style={{ flex: 1 }}>
          <Text style={styles.heroAvg}>{avgDisplay}</Text>
          <Text style={styles.heroSub}>{avgLabel}</Text>
        </View>
        <View style={{ alignItems: "flex-end" }}>
          <Text style={styles.hitCount}>
            {hitCount} of {totalCount}
          </Text>
          <Text style={styles.heroSub}>on target</Text>
        </View>
      </View>

      {/* 13-Bar Stage w/ Dashed Goal Line */}
      <View style={[styles.barStage, { height: chartH }]}>
        <View
          pointerEvents="none"
          style={[styles.goalLine, { bottom: goalBottom }]}
        />

        <View style={styles.barsRow}>
          {bars.map((b, idx) => {
            const isSel = idx === selectedIdx;
            const h = b.value > 0 ? Math.max(8, Math.round((b.value / maxVal) * chartH)) : 4;
            const bg = isSel
              ? accentColor
              : b.value === 0
                ? "#e3e7f0"
                : b.onTarget
                  ? softColor
                  : "#f0a020";
            return (
              <Pressable
                key={b.date}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onSelectBar(idx);
                }}
                style={styles.barPress}
              >
                <View style={[styles.barFill, { height: h, backgroundColor: bg }]} />
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Weekday Axis */}
      <View style={styles.xAxisRow}>
        {bars.map((b, idx) => (
          <Text
            key={b.date}
            style={[
              styles.xLbl,
              idx === selectedIdx && { color: "#111827", fontWeight: "800" },
            ]}
          >
            {b.weekdayLetter}
          </Text>
        ))}
      </View>

      {/* Footer Readout + Dashed Goal Legend */}
      <View style={styles.barFooter}>
        <Text style={styles.readoutText} numberOfLines={1}>
          {selected ? `${selected.shortDate}: ${selected.displayValue}` : "—"}
        </Text>
        <View style={styles.legendRow}>
          <View style={styles.legendDash} />
          <Text style={styles.legendText}>{goalLegend}</Text>
        </View>
      </View>
    </View>
  );
}

/**
 * 7-point Weight history line chart card (`Weight` tab in History — distinct from WeightTrend):
 * - 3 horizontal #e9eaf2 gridlines (y=30, 75, 120)
 * - Green #069166 polyline + dots (r=6, white 2.5px stroke)
 * - Inline numeric kg labels above each dot + dd/MM x-axis
 */
export function WeightHistoryChartCard({
  latestKg,
  subtitle,
  logs,
}: {
  latestKg: number;
  subtitle: string;
  logs: WeightLog[];
}) {
  const recent = logs.slice(-7);
  const kgs = recent.length > 0 ? recent.map((l) => l.kg) : [latestKg];
  const minW = Math.min(...kgs) - 0.5;
  const maxW = Math.max(...kgs) + 0.5;
  const span = Math.max(1, maxW - minW);

  const dots = recent.map((l, i) => {
    const x = recent.length === 1 ? 157 : 22 + (i / (recent.length - 1)) * 270;
    const y = 122 - ((l.kg - minW) / span) * 86;
    const [, m, d] = l.localDate.split("-");
    return {
      id: l.id,
      x,
      y,
      kg: l.kg,
      ddmm: `${Number(d)}/${Number(m)}`,
    };
  });
  const pts = dots.map((d) => `${d.x.toFixed(1)},${d.y.toFixed(1)}`).join(" ");

  return (
    <View style={styles.card}>
      <Text style={styles.heroAvg}>{latestKg.toFixed(1)} kg</Text>
      <Text style={styles.heroSub}>{subtitle}</Text>

      <Svg width="100%" height={168} viewBox="0 0 314 168" style={{ marginTop: 10 }}>
        {[30, 75, 120].map((y) => (
          <Line
            key={y}
            x1={8}
            y1={y}
            x2={306}
            y2={y}
            stroke="#e9eaf2"
            strokeWidth={1.5}
          />
        ))}

        {dots.length >= 2 && (
          <Polyline
            points={pts}
            fill="none"
            stroke="#069166"
            strokeWidth={4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {dots.map((d) => (
          <Circle
            key={d.id}
            cx={d.x}
            cy={d.y}
            r={6}
            fill="#069166"
            stroke="#ffffff"
            strokeWidth={2.5}
          />
        ))}

        {dots.map((d) => (
          <SvgText
            key={`v_${d.id}`}
            x={d.x}
            y={Math.max(16, d.y - 12)}
            textAnchor="middle"
            fontSize="12.5"
            fontWeight="800"
            fill="#111827"
          >
            {d.kg.toFixed(1)}
          </SvgText>
        ))}

        {dots.map((d) => (
          <SvgText
            key={`d_${d.id}`}
            x={d.x}
            y={158}
            textAnchor="middle"
            fontSize="11.5"
            fontWeight="700"
            fill="#5c6475"
          >
            {d.ddmm}
          </SvgText>
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 16,
    gap: 10,
  },
  cardTitle: {
    fontSize: 16.5,
    fontWeight: "800",
    letterSpacing: -0.3,
    color: "#111827",
  },
  matrixHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  dayHdr: {
    width: 28,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    color: "#5c6475",
  },
  matrixRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 9,
  },
  rowDivider: {
    borderBottomWidth: 1,
    borderBottomColor: "#f1f2f7",
  },
  matrixName: { fontSize: 14, fontWeight: "800", color: "#111827" },
  matrixCount: { fontSize: 12, fontWeight: "600", color: "#5c6475" },
  cellCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  matrixLegend: {
    fontSize: 12.5,
    fontWeight: "500",
    color: "#5c6475",
  },

  heroStats: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 10,
  },
  heroAvg: {
    fontSize: 40,
    lineHeight: 44,
    fontWeight: "800",
    letterSpacing: -1.8,
    color: "#111827",
    fontVariant: ["tabular-nums"],
  },
  heroSub: {
    fontSize: 14,
    fontWeight: "600",
    color: "#5c6475",
  },
  hitCount: {
    fontSize: 20,
    fontWeight: "800",
    color: "#111827",
    fontVariant: ["tabular-nums"],
  },

  barStage: {
    position: "relative",
    marginTop: 6,
  },
  goalLine: {
    position: "absolute",
    left: 0,
    right: 0,
    borderTopWidth: 2,
    borderStyle: "dashed",
    borderColor: "#8a92a6",
  },
  barsRow: {
    flex: 1,
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 5,
  },
  barPress: {
    flex: 1,
    height: "100%",
    justifyContent: "flex-end",
  },
  barFill: {
    width: "100%",
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  xAxisRow: {
    flexDirection: "row",
    gap: 5,
  },
  xLbl: {
    flex: 1,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    color: "#5c6475",
  },
  barFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#e9eaf2",
    gap: 8,
  },
  readoutText: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: "700",
    color: "#111827",
  },
  legendRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  legendDash: {
    width: 14,
    borderTopWidth: 2,
    borderStyle: "dashed",
    borderColor: "#8a92a6",
  },
  legendText: {
    fontSize: 12.5,
    fontWeight: "600",
    color: "#5c6475",
  },
});

