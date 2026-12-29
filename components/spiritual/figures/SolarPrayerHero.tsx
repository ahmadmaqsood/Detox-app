/**
 * Figure 1 — Deen Home Solar Arc + Sun Glow + Mosque Silhouette.
 * Verbatim SVG paths from DeenHome.dc.html (`viewBox="0 0 350 318"`),
 * with dynamic sun orb position along the ellipse (rx=150, ry=128, center 175, 164).
 */

import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";

import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

export function SolarPrayerHeroBg({
  sunProgress = 0.85,
  isNight = false,
}: {
  sunProgress?: number; // 0.06 .. 0.94 across sky arc
  isNight?: boolean;
}) {
  // Parametric point on the exact ellipse from (25, 164) to (325, 164):
  // center (175, 164), rx=150, ry=128, angle pi -> 0
  const p = Math.max(0.06, Math.min(0.94, sunProgress));
  const angle = Math.PI * (1 - p);
  const sunX = +(175 + 150 * Math.cos(angle)).toFixed(1);
  const sunY = +(164 - 128 * Math.sin(angle)).toFixed(1);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 350 318"
        preserveAspectRatio="xMidYMax slice"
      >
        {/* Ambient solar halo centered behind orb */}
        <Circle
          cx={sunX}
          cy={sunY + 6}
          r={92}
          fill={isNight ? "#4C3BB5" : SPIRITUAL_COLORS.solarGlow}
        />
        <Circle
          cx={sunX}
          cy={sunY + 6}
          r={56}
          fill={isNight ? "#6D54CE" : SPIRITUAL_COLORS.solarGlowWarm}
        />

        {/* Dotted full day arc */}
        <Path
          d="M25 164A150 128 0 0 1 325 164"
          fill="none"
          stroke="rgba(255,255,255,0.3)"
          strokeWidth={3}
          strokeDasharray="1 9"
          strokeLinecap="round"
        />

        {/* Active elapsed gold arc up to current sun orb */}
        <Path
          d={`M25 164A150 128 0 0 1 ${sunX} ${sunY}`}
          fill="none"
          stroke={SPIRITUAL_COLORS.gold}
          strokeWidth={3.5}
          strokeLinecap="round"
        />

        {/* Glowing sun / moon orb */}
        <Circle cx={sunX} cy={sunY} r={15} fill={SPIRITUAL_COLORS.gold} />

        {/* Back indigo hill (verbatim) */}
        <Path
          d="M0 236Q80 214 175 226T350 218V318H0Z"
          fill={SPIRITUAL_COLORS.solarHill}
        />

        {/* Mosque silhouette (verbatim) */}
        <G transform="translate(168 168)">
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

        {/* Foreground dark horizon hill (verbatim) */}
        <Path
          d="M0 240Q90 222 180 230T350 226V318H0Z"
          fill={SPIRITUAL_COLORS.darkBg}
        />
      </Svg>
    </View>
  );
}

