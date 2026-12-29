/**
 * Figure 4 — Qibla Compass + Golden Kaaba Needle.
 * Verbatim SVG paths from DeenQibla.dc.html (`viewBox="-20 -52 340 372"`).
 * Supports real live Magnetometer heading when available, with gentle ±2deg 4s ambient sway fallback.
 */

import React, { useEffect, useMemo, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Svg, { Circle, G, Path, Rect, Text as SvgText } from "react-native-svg";

import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

export function QiblaCompassSvg({
  headingDeg,
  qiblaBearingDeg,
  hasLiveSensor,
  size = 320,
}: {
  headingDeg: number; // phone compass heading 0..360
  qiblaBearingDeg: number; // true Qibla bearing 0..360 (e.g. 268 for Karachi)
  hasLiveSensor: boolean;
  size?: number;
}) {
  const [swayDeg, setSwayDeg] = useState(0);

  // Subtle ±2° 4s sway (matches .dial keyframes when sensor is not moving / simulator)
  useEffect(() => {
    let reduced = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        reduced = v;
      })
      .catch(() => {});

    if (hasLiveSensor) {
      setSwayDeg(0);
      return;
    }

    let rafId: number | null = null;
    const t0 = Date.now();
    const loop = () => {
      if (!reduced) {
        const elapsed = (Date.now() - t0) % 4000;
        const rad = (elapsed / 4000) * Math.PI * 2;
        setSwayDeg(+(Math.sin(rad) * 2).toFixed(2));
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, [hasLiveSensor]);

  const ticks = useMemo(() => {
    return Array.from({ length: 36 }, (_, idx) => {
      const deg = idx * 10;
      const major = deg % 30 === 0;
      return { deg, major };
    });
  }, []);

  // Relative angle from phone facing direction to Qibla (-180..+180)
  const relDelta = ((qiblaBearingDeg - headingDeg + 540) % 360) - 180;
  const roseRot = -headingDeg + swayDeg;
  const needleRot = relDelta + swayDeg;
  const isAligned = Math.abs(relDelta) <= 5;
  const svgHeight = Math.round(size * (372 / 340));

  return (
    <View style={styles.wrap}>
      <Svg width={size} height={svgHeight} viewBox="-20 -52 340 372">
        {/* Fixed phone-facing mint pointer triangle at top (verbatim) */}
        <Path
          d="M150 -44L162 -24H138Z"
          fill={isAligned ? SPIRITUAL_COLORS.gold : SPIRITUAL_COLORS.mint}
        />

        {/* Concentric dark indigo discs (verbatim) */}
        <Circle cx={150} cy={150} r={149} fill={SPIRITUAL_COLORS.darkPanel} />
        <Circle cx={150} cy={150} r={104} fill={SPIRITUAL_COLORS.darkPanelBright} />

        {/* Compass rose ticks & cardinal markers */}
        <G transform={`rotate(${roseRot.toFixed(1)} 150 150)`}>
          {ticks.map((t) => (
            <Path
              key={t.deg}
              d={t.major ? "M150 10V26" : "M150 14V22"}
              transform={`rotate(${t.deg} 150 150)`}
              stroke={t.major ? "#FFFFFF" : SPIRITUAL_COLORS.darkRingIdle}
              strokeWidth={t.major ? 2.6 : 1.6}
              strokeLinecap="round"
            />
          ))}
          <SvgText
            x={150}
            y={52}
            transform="rotate(0 150 150)"
            textAnchor="middle"
            fontSize={17}
            fontWeight="800"
            fill={SPIRITUAL_COLORS.gold}
          >
            N
          </SvgText>
          <SvgText
            x={150}
            y={52}
            transform="rotate(90 150 150)"
            textAnchor="middle"
            fontSize={17}
            fontWeight="800"
            fill="#FFFFFF"
          >
            E
          </SvgText>
          <SvgText
            x={150}
            y={52}
            transform="rotate(180 150 150)"
            textAnchor="middle"
            fontSize={17}
            fontWeight="800"
            fill="#FFFFFF"
          >
            S
          </SvgText>
          <SvgText
            x={150}
            y={52}
            transform="rotate(270 150 150)"
            textAnchor="middle"
            fontSize={17}
            fontWeight="800"
            fill="#FFFFFF"
          >
            W
          </SvgText>
        </G>

        {/* Golden Qibla needle + Kaaba icon (verbatim) */}
        <G transform={`rotate(${needleRot.toFixed(1)} 150 150)`}>
          <Path
            d="M150 150V66"
            stroke={isAligned ? SPIRITUAL_COLORS.mint : SPIRITUAL_COLORS.gold}
            strokeWidth={6}
            strokeLinecap="round"
          />
          <G transform="translate(150 40)">
            <Rect
              x={-19}
              y={-19}
              width={38}
              height={38}
              rx={5}
              fill="#0B0A22"
              stroke={isAligned ? SPIRITUAL_COLORS.mint : SPIRITUAL_COLORS.gold}
              strokeWidth={2.5}
            />
            <Path
              d="M-18 -7H18"
              stroke={isAligned ? SPIRITUAL_COLORS.mint : SPIRITUAL_COLORS.gold}
              strokeWidth={4}
            />
            <Rect
              x={3}
              y={3}
              width={8}
              height={15}
              rx={1.5}
              fill={isAligned ? SPIRITUAL_COLORS.mint : SPIRITUAL_COLORS.gold}
            />
          </G>
        </G>

        {/* Center hub (verbatim) */}
        <Circle cx={150} cy={150} r={14} fill="#FFFFFF" />
        <Circle cx={150} cy={150} r={6} fill={SPIRITUAL_COLORS.violet} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: "center",
    justifyContent: "center",
  },
});

