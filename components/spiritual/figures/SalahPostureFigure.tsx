/**
 * Figure 2 — Two Rakat Animated Prayer Posture Figure.
 * 100% verbatim SVG paths, mihrab arch, prayer mat, 5 pose coordinate arrays,
 * and 900ms quadratic ease-in-out morphing physics from DeenSalah.dc.html.
 */

import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

import type { SalahPoseKey } from "@/lib/spiritual/spiritualCatalog";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

// Verbatim pose vectors:
// [0:headX, 1:headY, 2:headRotDeg, 3:shoulderX, 4:shoulderY, 5:hipX, 6:hipY,
//  7:kneeX, 8:kneeY, 9:ankleX, 10:ankleY, 11:toeX, 12:toeY,
//  13:elbowX, 14:elbowY, 15:handX, 16:handY]
const POSES: Record<SalahPoseKey, number[]> = {
  stand: [150, 62, 0, 150, 86, 148, 142, 149, 178, 147, 210, 163, 213, 161, 114, 172, 106],
  bow: [216, 130, 90, 192, 133, 142, 136, 147, 175, 146, 210, 162, 213, 176, 158, 153, 172],
  rise: [150, 62, 0, 150, 86, 148, 142, 149, 178, 147, 210, 163, 213, 149, 118, 152, 146],
  sujud: [201, 201, 140, 180, 190, 134, 168, 146, 206, 108, 208, 98, 212, 178, 206, 204, 214],
  sit: [141, 106, 0, 140, 130, 136, 186, 172, 202, 132, 207, 120, 211, 150, 164, 168, 188],
};

function easeInOutQuad(k: number): number {
  return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
}

export function SalahPostureFigure({
  pose,
}: {
  pose: SalahPoseKey;
}) {
  const [coords, setCoords] = useState<number[]>(POSES[pose]);
  const currentRef = useRef<number[]>(POSES[pose]);
  const rafRef = useRef<number | null>(null);
  const reducedMotionRef = useRef(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        reducedMotionRef.current = enabled;
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const target = POSES[pose];
    const start = [...currentRef.current];

    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    if (reducedMotionRef.current) {
      currentRef.current = target;
      setCoords(target);
      return;
    }

    const durationMs = 900;
    const t0 = Date.now();

    const tick = () => {
      const elapsed = Date.now() - t0;
      const k = Math.min(1, elapsed / durationMs);
      const e = easeInOutQuad(k);
      const next = target.map((v, j) => +(start[j] + (v - start[j]) * e).toFixed(1));
      currentRef.current = next;
      setCoords(next);
      if (k < 1) {
        rafRef.current = requestAnimationFrame(tick);
      } else {
        rafRef.current = null;
      }
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [pose]);

  const p = coords;
  const linePath = (...indices: number[]) =>
    "M" + indices.map((j) => `${p[j]} ${p[j + 1]}`).join("L");

  const shin = linePath(7, 9);
  const foot = linePath(9, 11);
  const thigh = linePath(5, 7);
  const torso = linePath(3, 5);
  const arm = `M${p[3]} ${p[4] + 4}L${p[13]} ${p[14]}L${p[15]} ${p[16]}`;

  return (
    <View style={styles.stage}>
      <Svg width="100%" height={316} viewBox="0 0 280 253">
        {/* Mihrab arch + gold outline (verbatim) */}
        <Path
          d="M66 253V104Q66 40 140 22Q214 40 214 104V253Z"
          fill={SPIRITUAL_COLORS.darkPanelBright}
        />
        <Path
          d="M66 253V104Q66 40 140 22Q214 40 214 104V253"
          fill="none"
          stroke={SPIRITUAL_COLORS.gold}
          strokeWidth={2}
          opacity={0.55}
        />

        {/* Emerald prayer mat + dashed gold stripe (verbatim) */}
        <Rect
          x={58}
          y={219}
          width={172}
          height={10}
          rx={5}
          fill={SPIRITUAL_COLORS.emerald}
        />
        <Path
          d="M72 224H216"
          fill="none"
          stroke={SPIRITUAL_COLORS.gold}
          strokeWidth={1.6}
          strokeDasharray="6 5"
          strokeLinecap="round"
        />

        {/* Articulated limbs (verbatim stroke widths & colors) */}
        <Path
          d={shin}
          fill="none"
          stroke="#C9C6EC"
          strokeWidth={17}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d={foot}
          fill="none"
          stroke="#D9A27A"
          strokeWidth={9}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d={thigh}
          fill="none"
          stroke="#E6E4FA"
          strokeWidth={25}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d={torso}
          fill="none"
          stroke="#FFFFFF"
          strokeWidth={31}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Head: skin circle, mint kufi cap, beard (verbatim) */}
        <G transform={`translate(${p[0]} ${p[1]}) rotate(${p[2]})`}>
          <Circle cx={0} cy={0} r={14} fill="#D9A27A" />
          <Path d="M-14.5 -2A14.5 14.5 0 0 1 14.5 -2Z" fill={SPIRITUAL_COLORS.mint} />
          <Path d="M14 0Q15 13 4 15Q-2 14 -3 9Q8 9 14 0Z" fill="#2A1A14" />
        </G>

        {/* Arm & hand */}
        <Path
          d={arm}
          fill="none"
          stroke="#CFCBF2"
          strokeWidth={12}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Circle cx={p[15]} cy={p[16]} r={6.5} fill="#D9A27A" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    width: "100%",
    height: 316,
    borderRadius: 32,
    backgroundColor: SPIRITUAL_COLORS.darkPanel,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
});

