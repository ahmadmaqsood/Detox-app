/**
 * Auth Module Illustrated SVG Components:
 * - AuthAvatar: Circular violet (#4F3FF0) badge with smiling, worried (wrong password),
 *   or celebrating (bursting rays + laughing eyes) character.
 * - EmailEnvelopeIllustration: Animated floating purple envelope with mint/white letter
 *   for the "Check your email" OTP screen.
 */

import React, { useEffect, useState } from "react";
import { AccessibilityInfo, View } from "react-native";
import Svg, { Circle, G, Line, Path, Rect } from "react-native-svg";

function useGentlePulse(periodMs: number = 3200): number {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    let reduced = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => {
        reduced = v;
      })
      .catch(() => {});

    const t0 = Date.now();
    const id = setInterval(() => {
      if (!reduced) {
        setPhase(((Date.now() - t0) % periodMs) / periodMs);
      }
    }, 65);
    return () => clearInterval(id);
  }, [periodMs]);

  return phase;
}

export type AuthAvatarMood = "happy" | "worried" | "celebrate";

export function AuthAvatar({
  mood = "happy",
  size = 104,
}: {
  mood?: AuthAvatarMood;
  size?: number;
}) {
  const phase = useGentlePulse(3600);
  const celebrate = mood === "celebrate";
  const boxSize = celebrate ? size + 58 : size;
  const center = boxSize / 2;
  const r = size / 2;
  const scale = size / 104;

  // Gentle ray rotation & scale pulse for celebrate mode
  const rayPulse = 1 + Math.sin(phase * Math.PI * 2) * 0.05;
  const rayColors = ["#7CF2C8", "#F9B84A", "#F47D6A", "#7CF2C8", "#F9B84A", "#F47D6A"];

  return (
    <View style={{ width: boxSize, height: boxSize, alignItems: "center", justifyContent: "center" }}>
      <Svg width={boxSize} height={boxSize} viewBox={`0 0 ${boxSize} ${boxSize}`}>
        {/* Celebratory radial confetti rays */}
        {celebrate ? (
          <G>
            {Array.from({ length: 16 }).map((_, i) => {
              const angle = (i / 16) * Math.PI * 2 + phase * 0.35;
              const innerR = r + 11 * rayPulse;
              const outerR = r + (i % 2 === 0 ? 22 : 17) * rayPulse;
              const x1 = center + Math.cos(angle) * innerR;
              const y1 = center + Math.sin(angle) * innerR;
              const x2 = center + Math.cos(angle) * outerR;
              const y2 = center + Math.sin(angle) * outerR;
              return (
                <Line
                  key={i}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={rayColors[i % rayColors.length]}
                  strokeWidth={4}
                  strokeLinecap="round"
                />
              );
            })}
          </G>
        ) : null}

        {/* Outer violet circle */}
        <Circle cx={center} cy={center} r={r} fill="#4F3FF0" />

        {/* Subtle inner shoulder shadow */}
        <G transform={`translate(${center - 52 * scale}, ${center - 52 * scale}) scale(${scale})`}>
          {/* Mint shirt / shoulders */}
          <Path
            d="M 24 94 C 28 77, 40 72, 52 72 C 64 72, 76 77, 80 94 C 72 100, 62 104, 52 104 C 42 104, 32 100, 24 94 Z"
            fill="#56E3B2"
          />

          {/* Neck */}
          <Rect x="45" y="61" width="14" height="15" rx="6" fill="#E9B08A" />

          {/* Ears */}
          <Circle cx="34" cy="48" r="5" fill="#F2BE9A" />
          <Circle cx="70" cy="48" r="5" fill="#F2BE9A" />

          {/* Head */}
          <Rect x="36" y="25" width="32" height="41" rx="16" fill="#F5C4A1" />

          {/* Hair */}
          <Path
            d="M 35 41 C 34 25, 44 19, 53 20 C 64 21, 70 28, 69 41 C 66 34, 60 32, 52 32 C 44 32, 38 35, 35 41 Z"
            fill="#2B245C"
          />

          {/* Cheeks */}
          <Circle cx="42" cy="52" r="3.2" fill="#F29E8E" opacity={0.45} />
          <Circle cx="62" cy="52" r="3.2" fill="#F29E8E" opacity={0.45} />

          {/* Nose */}
          <Path
            d="M 52 46 L 51 51 L 53.5 51.5"
            stroke="#D1956E"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />

          {mood === "happy" ? (
            <G>
              {/* Relaxed brows */}
              <Path d="M 41 39 Q 45 37.5 48 39" stroke="#2B245C" strokeWidth="1.8" strokeLinecap="round" fill="none" />
              <Path d="M 56 39 Q 59 37.5 63 39" stroke="#2B245C" strokeWidth="1.8" strokeLinecap="round" fill="none" />
              {/* Eyes */}
              <Circle cx="45" cy="44" r="2.2" fill="#1E1B4B" />
              <Circle cx="59" cy="44" r="2.2" fill="#1E1B4B" />
              {/* Warm smile */}
              <Path
                d="M 46.5 54.5 Q 52 59.5 57.5 54.5"
                stroke="#7A3E36"
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
              />
            </G>
          ) : null}

          {mood === "worried" ? (
            <G>
              {/* Worried angled eyebrows */}
              <Path d="M 41 40.5 L 48 37.5" stroke="#2B245C" strokeWidth="2" strokeLinecap="round" />
              <Path d="M 63 40.5 L 56 37.5" stroke="#2B245C" strokeWidth="2" strokeLinecap="round" />
              {/* Eyes */}
              <Circle cx="45" cy="44.5" r="2.2" fill="#1E1B4B" />
              <Circle cx="59" cy="44.5" r="2.2" fill="#1E1B4B" />
              {/* Slight frown */}
              <Path
                d="M 47 57.5 Q 52 53.5 57 57.5"
                stroke="#7A3E36"
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
              />
            </G>
          ) : null}

          {mood === "celebrate" ? (
            <G>
              {/* Happy closed-arc eyes */}
              <Path
                d="M 41.5 44.5 Q 45 40.5 48.5 44.5"
                stroke="#1E1B4B"
                strokeWidth="2.3"
                strokeLinecap="round"
                fill="none"
              />
              <Path
                d="M 55.5 44.5 Q 59 40.5 62.5 44.5"
                stroke="#1E1B4B"
                strokeWidth="2.3"
                strokeLinecap="round"
                fill="none"
              />
              {/* Big open joyful smile */}
              <Path
                d="M 45.5 53.5 Q 52 62.5 58.5 53.5 Z"
                fill="#7A2E3A"
              />
              <Path
                d="M 47 54.2 L 57 54.2"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </G>
          ) : null}
        </G>
      </Svg>
    </View>
  );
}

export function EmailEnvelopeIllustration() {
  const phase = useGentlePulse(2800);
  const bob = Math.sin(phase * Math.PI * 2) * 3.5;

  return (
    <View style={{ width: 120, height: 108, alignItems: "center", justifyContent: "center" }}>
      <Svg width={120} height={108} viewBox="0 0 120 108">
        {/* Soft floor shadow */}
        <Rect x="24" y="94" width="72" height="8" rx="4" fill="#CBD5E1" opacity={0.55} />

        <G transform={`translate(0, ${bob})`}>
          {/* Envelope back flap */}
          <Path
            d="M 16 40 L 60 12 L 104 40 L 104 86 C 104 90 101 92 97 92 L 23 92 C 19 92 16 90 16 86 Z"
            fill="#4338CA"
          />

          {/* Sliding white letter */}
          <Rect x="28" y="20" width="64" height="54" rx="8" fill="#FFFFFF" />
          {/* Letter lines */}
          <Rect x="40" y="32" width="40" height="5" rx="2.5" fill="#CBD5E1" />
          <Rect x="46" y="42" width="28" height="5" rx="2.5" fill="#E2E8F0" />
          {/* Mint verification highlight bar */}
          <Rect x="38" y="54" width="44" height="10" rx="5" fill="#7CF2C8" />

          {/* Envelope front pockets */}
          <Path
            d="M 16 42 L 60 68 L 104 42 L 104 86 C 104 90 101 92 97 92 L 23 92 C 19 92 16 90 16 86 Z"
            fill="#5B4DF5"
          />
          <Path
            d="M 18 90 L 60 62 L 102 90"
            fill="#6D61F8"
            opacity={0.7}
          />
        </G>
      </Svg>
    </View>
  );
}

