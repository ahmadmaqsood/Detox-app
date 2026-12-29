/**
 * Figure 5 — Ramadan Crescent Moon (`DeenRamadan` & `RamadanPlan`)
 * Figure 6 — Ramadan Night Sky, 24 Stars, 2 Swaying Hanging Lanterns & Mosque Silhouette (`RamadanHome`).
 * 100% verbatim SVG paths, star coordinates, and ±4° 4s lantern sway physics from Part 2.
 */

import React, { useEffect, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";

import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

// Figure 5 — Verbatim Crescent Moon
export function CrescentMoonSvg({
  width = 110,
  height = 124,
  compact = false,
}: {
  width?: number;
  height?: number;
  compact?: boolean;
}) {
  return (
    <Svg
      width={width}
      height={height}
      viewBox={compact ? "50 18 90 100" : "0 0 150 170"}
    >
      <Path
        d="M104 26A48 48 0 1 0 136 104A40 40 0 1 1 104 26Z"
        fill={SPIRITUAL_COLORS.gold}
      />
    </Svg>
  );
}

// Verbatim 24 stars from RamadanHome.dc.html
const STARS: Array<[number, number, number]> = [
  [130, 87, 1],
  [212, 132, 1],
  [56, 27, 1],
  [215, 150, 1.4],
  [40, 66, 2],
  [284, 102, 1.4],
  [98, 37, 1.4],
  [119, 16, 2],
  [143, 79, 1],
  [94, 89, 1.4],
  [331, 105, 1],
  [320, 96, 2],
  [208, 139, 1],
  [101, 73, 1.4],
  [153, 32, 2],
  [163, 11, 1.4],
  [303, 89, 2],
  [109, 115, 1.4],
  [316, 83, 1.4],
  [241, 51, 1],
  [166, 76, 1],
  [51, 21, 1.4],
  [330, 81, 2],
  [283, 130, 2],
];

// Figure 6 — Verbatim Ramadan Sky Hero Background
export function RamadanSkyHeroBg() {
  const [angles, setAngles] = useState<[number, number]>([0, 0]);

  useEffect(() => {
    let reduced = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        reduced = v;
      })
      .catch(() => {});

    let rafId: number | null = null;
    const t0 = Date.now();
    const loop = () => {
      if (!reduced) {
        const elapsed = Date.now() - t0;
        const leftRad = ((elapsed % 4000) / 4000) * Math.PI * 2;
        const rightRad = (((elapsed + 1600) % 4000) / 4000) * Math.PI * 2;
        setAngles([
          +(Math.cos(leftRad) * -4).toFixed(2),
          +(Math.cos(rightRad) * -4).toFixed(2),
        ]);
      }
      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 350 330"
        preserveAspectRatio="xMidYMax slice"
      >
        {/* 24 stars (verbatim coordinates & radii) */}
        {STARS.map(([cx, cy, r], idx) => (
          <Circle key={idx} cx={cx} cy={cy} r={r} fill="#FFFFFF" opacity={0.55} />
        ))}

        {/* Left Hanging Gold Lantern (pivots at 40, 0) */}
        <G transform={`rotate(${angles[0]} 40 0)`}>
          <Path d="M40 0V34" stroke={SPIRITUAL_COLORS.darkRingIdle} strokeWidth={2} />
          <Path d="M29 43Q40 26 51 43Z" fill={SPIRITUAL_COLORS.goldWarm} />
          <Path d="M27 45H53L48 74H32Z" fill={SPIRITUAL_COLORS.gold} />
          <Path d="M40 47V72" stroke="#A8650F" strokeWidth={2} strokeLinecap="round" />
        </G>

        {/* Right Hanging Gold Lantern (pivots at 310, 0, phase-offset -1.6s) */}
        <G transform={`rotate(${angles[1]} 310 0)`}>
          <Path d="M310 0V56" stroke={SPIRITUAL_COLORS.darkRingIdle} strokeWidth={2} />
          <Path d="M299 65Q310 48 321 65Z" fill={SPIRITUAL_COLORS.goldWarm} />
          <Path d="M297 67H323L318 96H302Z" fill={SPIRITUAL_COLORS.gold} />
          <Path d="M310 69V94" stroke="#A8650F" strokeWidth={2} strokeLinecap="round" />
        </G>

        {/* Centered Mosque Silhouette (verbatim) */}
        <G transform="translate(91 186)">
          <Path
            d="M0 60V46H22V22L27 12L32 22V46H58V38Q58 14 84 6Q110 14 110 38V46H136V22L141 12L146 22V46H168V60Z"
            fill={SPIRITUAL_COLORS.darkBg}
          />
          <Path
            d="M84 6V-4"
            stroke={SPIRITUAL_COLORS.darkBg}
            strokeWidth={2.5}
            strokeLinecap="round"
          />
        </G>

        {/* Horizon ground (verbatim) */}
        <Path
          d="M0 252Q90 234 180 243T350 238V330H0Z"
          fill={SPIRITUAL_COLORS.darkBg}
        />
      </Svg>
    </View>
  );
}

