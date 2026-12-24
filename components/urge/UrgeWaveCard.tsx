import { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  Line,
  LinearGradient,
  Path,
  Stop,
} from "react-native-svg";

import type { UrgePalette } from "./urgeTheme";

const W = 320;
const H = 82;
const BOTTOM_Y = 72;
const PEAK_Y = 16;
const START_Y = 66;
const END_Y = 68;

function waveY(t: number): number {
  const peakT = 0.28;
  if (t <= peakT) {
    const u = t / peakT;
    const ease = 0.5 - 0.5 * Math.cos(u * Math.PI);
    return START_Y - (START_Y - PEAK_Y) * ease;
  }
  const u = (t - peakT) / (1 - peakT);
  const decay = Math.pow(1 - u, 1.85);
  return END_Y - (END_Y - PEAK_Y) * decay;
}

export function UrgeWaveCard({
  startIntensity,
  currentIntensity,
  waveMinutes,
  p,
}: {
  startIntensity: number;
  currentIntensity: number;
  waveMinutes: number;
  p: UrgePalette;
}) {
  const dropped = startIntensity - currentIntensity;

  const dropRatio =
    startIntensity > 1
      ? Math.max(0, Math.min(1, Math.max(0, dropped) / Math.max(1, startIntensity - 1)))
      : 1;
  const dotT = 0.28 + dropRatio * 0.62;

  const { fullPath, dotX, dotY } = useMemo(() => {
    const samples = 48;
    let d = "";
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const x = 6 + t * (W - 12);
      const y = waveY(t);
      d += i === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    return {
      fullPath: d,
      dotX: 6 + dotT * (W - 12),
      dotY: waveY(dotT),
    };
  }, [dotT]);

  const caption =
    dropped > 0
      ? `It already dropped ${dropped} ${dropped === 1 ? "point" : "points"}. Most urges fade in 15 to ${Math.max(20, waveMinutes)} minutes.`
      : startIntensity <= 3
        ? "A small wave. One or two small steps are enough."
        : "This is the peak. Most urges fade in 15 to 20 minutes.";

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: p.card, borderColor: p.cardBorder },
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: p.textPrimary }]}>
          Urge strength
        </Text>
        <View style={styles.statRow}>
          <Text style={[styles.statText, { color: p.coralText }]}>
            {startIntensity} start
          </Text>
          <Text style={[styles.statComma, { color: p.textMuted }]}>, </Text>
          <Text
            style={[
              styles.statText,
              { color: dropped > 0 ? p.mint : p.textSecondary },
            ]}
          >
            {currentIntensity} now
          </Text>
        </View>
      </View>

      <View style={styles.svgWrap}>
        <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
          <Defs>
            <LinearGradient id="waveStrokeGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor="#fd896f" />
              <Stop offset="42%" stopColor="#d9b28c" />
              <Stop offset="100%" stopColor="#7af1c7" />
            </LinearGradient>
          </Defs>

          <Line
            x1={dotX}
            y1={dotY + 4}
            x2={dotX}
            y2={BOTTOM_Y}
            stroke={p.isDark ? "rgba(255,255,255,0.28)" : "#CBD5E1"}
            strokeWidth={1.6}
            strokeDasharray="4,4"
          />

          <Path
            d={fullPath}
            fill="none"
            stroke="url(#waveStrokeGrad)"
            strokeWidth={3.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <Circle cx={dotX} cy={dotY} r={11} fill="#7af1c7" fillOpacity={0.28} />
          <Circle
            cx={dotX}
            cy={dotY}
            r={5.5}
            fill="#FFFFFF"
            stroke="#7af1c7"
            strokeWidth={2.5}
          />
        </Svg>
      </View>

      <Text style={[styles.caption, { color: p.textSecondary }]}>{caption}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 15,
    gap: 8,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontSize: 15.5,
    fontWeight: "700",
  },
  statRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  statText: {
    fontSize: 13.5,
    fontWeight: "700",
  },
  statComma: {
    fontSize: 13.5,
    fontWeight: "600",
  },
  svgWrap: {
    height: H,
    width: "100%",
  },
  caption: {
    fontSize: 13.5,
    lineHeight: 19,
  },
});
