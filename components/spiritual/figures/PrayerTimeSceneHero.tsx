/**
 * Exact 5-Prayer Mosque Hero Scenes ported verbatim from the user's 5 SVG files:
 * `fajr.svg`, `dhuhr.svg`, `asr.svg`, `maghrib.svg`, `isha.svg` (350×360 viewBox).
 *
 * Optimizations:
 * - Pure lightweight vector paths (stripped C2PA metadata — minimal memory footprint).
 * - Full-bleed sky gradient layer + `xMidYMax meet` art layer so nothing ever clips
 *   outside the rounded card corners on narrow or wide phones.
 * - Sun, crescent, and clouds tucked gently inside the frame so they stay completely visible.
 */

import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

import type { PrayerName } from "@/lib/spiritual/types";

export interface PrayerHeroTheme {
  fallbackBg: string;
  isLightSky: boolean;
  labelColor: string;
  bigColor: string;
  subColor: string;
  ctaVariant: "mint" | "ink";
}

const HERO_THEMES: Record<PrayerName, PrayerHeroTheme> = {
  fajr: {
    fallbackBg: "#1B2059",
    isLightSky: false,
    labelColor: "#EAE7FF",
    bigColor: "#FFFFFF",
    subColor: "#E0DCF8",
    ctaVariant: "mint",
  },
  dhuhr: {
    fallbackBg: "#6DBBF3",
    isLightSky: true,
    labelColor: "#142033",
    bigColor: "#121826",
    subColor: "#1E293B",
    ctaVariant: "ink",
  },
  asr: {
    fallbackBg: "#F9C45C",
    isLightSky: true,
    labelColor: "#26190B",
    bigColor: "#121826",
    subColor: "#332210",
    ctaVariant: "ink",
  },
  maghrib: {
    fallbackBg: "#33185E",
    isLightSky: false,
    labelColor: "#F6E2EE",
    bigColor: "#FFFFFF",
    subColor: "#F5D7E4",
    ctaVariant: "mint",
  },
  isha: {
    fallbackBg: "#070A24",
    isLightSky: false,
    labelColor: "#DCE2FF",
    bigColor: "#FFFFFF",
    subColor: "#C8D1FA",
    ctaVariant: "mint",
  },
};

export function getPrayerHeroTheme(prayer: PrayerName): PrayerHeroTheme {
  return HERO_THEMES[prayer] ?? HERO_THEMES.asr;
}

interface MosqueColors {
  wall: string;
  shade: string;
  trim: string;
  dome: string;
  domeShade: string;
  win: string;
}

const MOSQUE_COLORS: Record<PrayerName, MosqueColors> = {
  fajr: {
    wall: "#4A4488",
    shade: "#3A3678",
    trim: "#7468AE",
    dome: "#2F2C6C",
    domeShade: "#26245E",
    win: "#FFD48A",
  },
  dhuhr: {
    wall: "#FFFFFF",
    shade: "#DCE6EF",
    trim: "#E8BE62",
    dome: "#17A08C",
    domeShade: "#0E8272",
    win: "#3C7FA8",
  },
  asr: {
    wall: "#F2CB8C",
    shade: "#CF9650",
    trim: "#A9682A",
    dome: "#1F7F86",
    domeShade: "#14626A",
    win: "#6B3E17",
  },
  maghrib: {
    wall: "#3D1A58",
    shade: "#2F1248",
    trim: "#5B2A72",
    dome: "#2A0F42",
    domeShade: "#220B38",
    win: "#FFC25E",
  },
  isha: {
    wall: "#3A4AA0",
    shade: "#2B3884",
    trim: "#FFD27A",
    dome: "#5566C4",
    domeShade: "#4251A8",
    win: "#FFC24A",
  },
};

const SKY_GRADIENTS: Record<PrayerName, Array<{ offset: string; color: string }>> = {
  fajr: [
    { offset: "0", color: "#1B2059" },
    { offset: "0.38", color: "#4A4796" },
    { offset: "0.58", color: "#B0739F" },
    { offset: "0.76", color: "#F6B98F" },
  ],
  dhuhr: [
    { offset: "0", color: "#6DBBF3" },
    { offset: "0.7", color: "#D9F0FF" },
  ],
  asr: [
    { offset: "0", color: "#F9C45C" },
    { offset: "0.72", color: "#FFE9BD" },
  ],
  maghrib: [
    { offset: "0", color: "#33185E" },
    { offset: "0.38", color: "#7B2E7C" },
    { offset: "0.6", color: "#E5615C" },
    { offset: "0.78", color: "#FFB45E" },
  ],
  isha: [
    { offset: "0", color: "#070A24" },
    { offset: "0.75", color: "#25337F" },
  ],
};

// Verbatim star coordinates from fajr.svg, maghrib.svg, isha.svg
const FAJR_STARS: Array<[number, number, number]> = [
  [85, 37, 1.7], [15, 93, 0.9], [23, 42, 1.7], [76, 54, 0.9],
  [22, 43, 1.7], [61, 99, 1.7], [153, 23, 1.7], [42, 60, 0.9],
  [220, 23, 1.7], [31, 56, 1.2], [26, 47, 0.9], [24, 33, 1.2],
  [87, 96, 1.2], [78, 56, 1.7], [13, 108, 1.7], [169, 10, 1.7],
];

const MAGHRIB_STARS: Array<[number, number, number]> = [
  [200, 16, 0.9], [51, 16, 1.7], [53, 39, 0.9], [66, 50, 0.9],
  [201, 14, 1.2], [52, 39, 1.7], [80, 46, 0.9],
];

const ISHA_STARS: Array<[number, number, number]> = [
  [341, 143, 1.2], [34, 48, 1.2], [14, 63, 0.9], [44, 43, 1.2],
  [72, 41, 0.9], [160, 13, 0.9], [82, 75, 1.2], [316, 158, 1.7],
  [181, 24, 1.2], [98, 22, 0.9], [17, 148, 1.2], [12, 123, 0.9],
  [68, 70, 1.2], [26, 118, 0.9], [98, 28, 1.7], [90, 20, 1.7],
  [281, 111, 1.7], [341, 115, 1.7], [24, 134, 0.9], [38, 115, 1.2],
  [275, 124, 1.7], [83, 36, 1.7], [40, 99, 1.7], [25, 86, 1.7],
  [339, 180, 1.2], [323, 156, 1.2], [146, 15, 1.7], [29, 128, 0.9],
  [35, 42, 0.9], [8, 97, 1.2], [26, 148, 0.9], [54, 97, 1.7],
  [8, 105, 1.7], [322, 146, 1.7],
];

const CLOUD_PATH =
  "M-34 8A11 11 0 0 1 -26 -8A16 16 0 0 1 4 -14A13 13 0 0 1 26 -6A9 9 0 0 1 34 8Z";

function VerbatimPalm({
  x,
  y,
  scale,
  trunk,
  leaf,
}: {
  x: number;
  y: number;
  scale: number;
  trunk: string;
  leaf: string;
}) {
  return (
    <G transform={`translate(${x} ${y}) scale(${scale})`}>
      <Path d="M-3 0Q2 -26 -2 -50H2Q6 -26 4 0Z" fill={trunk} />
      <Path d="M0 -52Q-14 -62 -28 -40Q-12.6 -49 0 -48Z" fill={leaf} />
      <Path d="M0 -52Q-12 -80 -24 -58Q-10.8 -67 0 -48Z" fill={leaf} />
      <Path d="M0 -52Q-5 -96 -10 -74Q-4.5 -83 0 -48Z" fill={leaf} />
      <Path d="M0 -52Q6 -96 12 -74Q5.4 -83 0 -48Z" fill={leaf} />
      <Path d="M0 -52Q12.5 -79 25 -57Q11.25 -66 0 -48Z" fill={leaf} />
      <Path d="M0 -52Q14 -60 28 -38Q12.6 -47 0 -48Z" fill={leaf} />
    </G>
  );
}

/**
 * Verbatim Mosque architectural geometry from all 5 SVG files.
 */
function VerbatimMosque({
  c,
  y = 276,
}: {
  c: MosqueColors;
  y?: number;
}) {
  return (
    <G transform={`translate(175 ${y}) scale(0.94)`}>
      {/* Base plinth */}
      <Path d="M-134 24V-6H134V24Z" fill={c.shade} />
      <Path d="M-134 -6H134V-2H-134Z" fill={c.trim} />

      {/* Left outer wing */}
      <Path d="M-72 -6V-32H-112V-6Z" fill={c.wall} />
      <Path d="M-72 -32H-114V-35H-72Z" fill={c.trim} />
      <G transform="translate(-82 -6)">
        <Path d="M-5 0V-10.2Q-5 -14.45 0 -17Q5 -14.45 5 -10.2V0Z" fill={c.win} />
      </G>
      <G transform="translate(-100 -6)">
        <Path d="M-5 0V-10.2Q-5 -14.45 0 -17Q5 -14.45 5 -10.2V0Z" fill={c.win} />
      </G>

      {/* Left minaret */}
      <Path d="M-128 -6V-100H-116V-6Z" fill={c.wall} />
      <Path d="M-121 -6V-100H-116V-6Z" fill={c.shade} />
      <Path d="M-131 -44H-113L-115 -39H-129Z" fill={c.trim} />
      <Path d="M-131 -74H-113L-115 -69H-129Z" fill={c.trim} />
      <Path d="M-131 -100H-113L-115 -95H-129Z" fill={c.trim} />
      <Path d="M-127 -100V-112H-117V-100Z" fill={c.wall} />
      <Path d="M-124 -102V-109H-120V-102Z" fill={c.win} />
      <Path
        d="M-129 -112C-130 -120 -125 -124 -122 -131C-119 -124 -114 -120 -115 -112Z"
        fill={c.dome}
      />

      {/* Left side dome */}
      <Path d="M-64 -46V-53H-36V-46Z" fill={c.wall} />
      <Path
        d="M-66 -53C-72 -65 -59 -71 -50 -80C-41 -71 -28 -65 -34 -53Z"
        fill={c.dome}
      />
      <Path
        d="M-47 -53C-41 -64 -46 -72 -50 -80C-41 -71 -28 -65 -34 -53Z"
        fill={c.domeShade}
      />
      <Path d="M-51 -79V-87H-49V-79Z" fill={c.trim} />

      {/* Right outer wing */}
      <Path d="M72 -6V-32H112V-6Z" fill={c.shade} />
      <Path d="M72 -32H114V-35H72Z" fill={c.trim} />
      <G transform="translate(82 -6)">
        <Path d="M-5 0V-10.2Q-5 -14.45 0 -17Q5 -14.45 5 -10.2V0Z" fill={c.win} />
      </G>
      <G transform="translate(100 -6)">
        <Path d="M-5 0V-10.2Q-5 -14.45 0 -17Q5 -14.45 5 -10.2V0Z" fill={c.win} />
      </G>

      {/* Right minaret */}
      <Path d="M116 -6V-100H128V-6Z" fill={c.wall} />
      <Path d="M123 -6V-100H128V-6Z" fill={c.shade} />
      <Path d="M113 -44H131L129 -39H115Z" fill={c.trim} />
      <Path d="M113 -74H131L129 -69H115Z" fill={c.trim} />
      <Path d="M113 -100H131L129 -95H115Z" fill={c.trim} />
      <Path d="M117 -100V-112H127V-100Z" fill={c.wall} />
      <Path d="M120 -102V-109H124V-102Z" fill={c.win} />
      <Path
        d="M115 -112C114 -120 119 -124 122 -131C125 -124 130 -120 129 -112Z"
        fill={c.dome}
      />

      {/* Right side dome */}
      <Path d="M36 -46V-53H64V-46Z" fill={c.wall} />
      <Path
        d="M34 -53C28 -65 41 -71 50 -80C59 -71 72 -65 66 -53Z"
        fill={c.dome}
      />
      <Path
        d="M53 -53C59 -64 54 -72 50 -80C59 -71 72 -65 66 -53Z"
        fill={c.domeShade}
      />
      <Path d="M49 -79V-87H51V-79Z" fill={c.trim} />

      {/* Main central facade */}
      <Path d="M-74 -6V-46H74V-6Z" fill={c.wall} />
      <Path d="M26 -6V-46H74V-6Z" fill={c.shade} />
      <Path d="M-76 -46H76V-50H-76Z" fill={c.trim} />
      {[-60, -42, 42, 60].map((tx) => (
        <G key={tx} transform={`translate(${tx} -6)`}>
          <Path d="M-6 0V-15.6Q-6 -22.1 0 -26Q6 -22.1 6 -15.6V0Z" fill={c.win} />
        </G>
      ))}

      {/* Central dome drum + 5 windows */}
      <Path d="M-29 -58V-72H29V-58Z" fill={c.wall} />
      <Path d="M8 -58V-72H29V-58Z" fill={c.shade} />
      {[-20, -10, 0, 10, 20].map((wx) => (
        <Path
          key={wx}
          d={`M${wx - 2.2} -60V-67Q${wx} -71 ${wx + 2.2} -67V-60Z`}
          fill={c.win}
        />
      ))}
      <Path d="M-32 -72H32V-75H-32Z" fill={c.trim} />

      {/* Grand central onion dome + finial crescent */}
      <Path
        d="M-32 -75C-50 -98 -24 -112 0 -132C24 -112 50 -98 32 -75Z"
        fill={c.dome}
      />
      <Path
        d="M6 -75C22 -96 12 -114 0 -132C24 -112 50 -98 32 -75Z"
        fill={c.domeShade}
      />
      <Path d="M-1.3 -130V-141H1.3V-130Z" fill={c.trim} />
      <Path d="M-1 -154A6 6 0 1 0 5 -146A5 5 0 1 1 -1 -154Z" fill={c.trim} />

      {/* Central entrance pavilion & triple arch */}
      <Path d="M-24 -6V-60H24V-6Z" fill={c.wall} />
      <Path d="M-26 -60H26V-64H-26Z" fill={c.trim} />
      <G transform="translate(0 -6)">
        <Path d="M-17 0V-27.6Q-17 -39.1 0 -46Q17 -39.1 17 -27.6V0Z" fill={c.trim} />
        <Path d="M-14 0V-24.6Q-14 -34.85 0 -41Q14 -34.85 14 -24.6V0Z" fill={c.shade} />
        <Path d="M-9 0V-18Q-9 -25.5 0 -30Q9 -25.5 9 -18V0Z" fill={c.win} />
      </G>
    </G>
  );
}

export function PrayerTimeSceneBg({ prayer }: { prayer: PrayerName }) {
  const skyStops = SKY_GRADIENTS[prayer] ?? SKY_GRADIENTS.asr;
  const mosqueColors = MOSQUE_COLORS[prayer] ?? MOSQUE_COLORS.asr;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {/* Full-bleed sky gradient layer (fills 100% of card width/height on any device) */}
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 350 360"
        preserveAspectRatio="none"
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <LinearGradient id={`skyFill_${prayer}`} x1="0" y1="0" x2="0" y2="1">
            {skyStops.map((s, idx) => (
              <Stop key={idx} offset={s.offset} stopColor={s.color} />
            ))}
          </LinearGradient>
        </Defs>
        <Rect width={350} height={360} fill={`url(#skyFill_${prayer})`} />
        {/* Extend foreground ground cleanly across full width on wide phones */}
        <Rect
          x={0}
          y={274}
          width={350}
          height={86}
          fill={
            prayer === "fajr"
              ? "#211F55"
              : prayer === "dhuhr"
                ? "#3FAE6B"
                : prayer === "asr"
                  ? "#B4732F"
                  : prayer === "maghrib"
                    ? "#4A1D5E"
                    : "#080B26"
          }
        />
      </Svg>

      {/* Crisp aspect-preserved verbatim SVG scene (nothing ever clipped at top or sides!) */}
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 350 360"
        preserveAspectRatio="xMidYMid meet"
        style={StyleSheet.absoluteFill}
      >
        {/* ─── FAJR ─────────────────────────────────────────── */}
        {prayer === "fajr" ? (
          <>
            {FAJR_STARS.map(([cx, cy, r], i) => (
              <Circle key={i} cx={cx} cy={cy} r={r} fill="#FFFFFF" opacity={0.8} />
            ))}
            {/* Crescent tucked slightly inside frame */}
            <G transform="translate(299 54) scale(0.92) translate(-307 -48)">
              <Path
                d="M307.25 37.9A15 15 0 1 0 316.1 57.25A12 12 0 1 1 307.25 37.9Z"
                fill="#FFF1D0"
              />
            </G>
            <Path d="M0 246Q60 214 130 236T270 224T350 236V360H0Z" fill="#8A6AA6" />
            <Path d="M0 262Q90 238 190 254T350 246V360H0Z" fill="#5D4F94" />
            <VerbatimMosque c={mosqueColors} y={276} />
            <Path d="M0 282Q90 268 175 274T350 270V360H0Z" fill="#211F55" />
            <Path
              d="M0 262Q80 254 160 262T350 258V268Q240 276 150 270T0 274Z"
              fill="#F2C4C0"
              opacity={0.28}
            />
          </>
        ) : null}

        {/* ─── DHUHR ────────────────────────────────────────── */}
        {prayer === "dhuhr" ? (
          <>
            {/* Sun slightly smaller & tucked comfortably inside top-right corner */}
            <Circle cx={296} cy={52} r={32} fill="#FFF3B8" opacity={0.55} />
            <Circle cx={296} cy={52} r={19} fill="#FFD54A" />
            {/* 3 Fluffy white clouds scaled slightly smaller & tucked inside frame */}
            <G transform="translate(52 54) scale(0.82)">
              <Path d={CLOUD_PATH} fill="#FFFFFF" opacity={0.95} />
            </G>
            <G transform="translate(304 132) scale(0.70)">
              <Path d={CLOUD_PATH} fill="#FFFFFF" opacity={0.9} />
            </G>
            <G transform="translate(38 150) scale(0.54)">
              <Path d={CLOUD_PATH} fill="#FFFFFF" opacity={0.85} />
            </G>
            <Path d="M0 256Q80 236 170 250T350 240V360H0Z" fill="#8CCF9A" />
            <VerbatimMosque c={mosqueColors} y={276} />
            <VerbatimPalm x={18} y={284} scale={0.9} trunk="#8A6238" leaf="#2C9A5B" />
            <VerbatimPalm x={334} y={286} scale={1} trunk="#8A6238" leaf="#2C9A5B" />
            <Path d="M0 280Q90 268 175 274T350 270V360H0Z" fill="#3FAE6B" />
            <Path d="M146 274H204L250 360H100Z" fill="#F3E6C4" />
          </>
        ) : null}

        {/* ─── ASR ──────────────────────────────────────────── */}
        {prayer === "asr" ? (
          <>
            {/* Afternoon sun slightly smaller & tucked cleanly inside right edge */}
            <Circle cx={288} cy={150} r={40} fill="#FFF6D8" opacity={0.6} />
            <Circle cx={288} cy={150} r={24} fill="#FFFBEA" />
            {/* Cloud tucked cleanly inside top-left */}
            <G transform="translate(58 50) scale(0.72)">
              <Path d={CLOUD_PATH} fill="#FFF6DF" opacity={0.55} />
            </G>
            {/* 3 Birds */}
            <Path
              d="M45 109Q49 106 52 112Q55 106 59 109"
              stroke="#7A4A16"
              strokeWidth={1.8}
              strokeLinecap="round"
            />
            <Path
              d="M68.4 97.6Q71.6 95.2 74 100Q76.4 95.2 79.6 97.6"
              stroke="#7A4A16"
              strokeWidth={1.44}
              strokeLinecap="round"
            />
            <Path
              d="M33.1 93.9Q35.9 91.8 38 96Q40.1 91.8 42.9 93.9"
              stroke="#7A4A16"
              strokeWidth={1.26}
              strokeLinecap="round"
            />
            <Path d="M0 250Q70 222 150 244T350 230V360H0Z" fill="#E0A558" />
            <VerbatimMosque c={mosqueColors} y={276} />
            <VerbatimPalm x={22} y={286} scale={1} trunk="#6B4420" leaf="#5E7D34" />
            <VerbatimPalm x={336} y={284} scale={0.8} trunk="#6B4420" leaf="#5E7D34" />
            <Path d="M0 280Q90 268 175 274T350 270V360H0Z" fill="#B4732F" />
            <Path d="M20 281L0 296V303L52 281Z" fill="#8E5620" />
            <Path d="M60 276H290L190 300H0V292Z" fill="#8E5620" opacity={0.5} />
          </>
        ) : null}

        {/* ─── MAGHRIB ──────────────────────────────────────── */}
        {prayer === "maghrib" ? (
          <>
            {MAGHRIB_STARS.map(([cx, cy, r], i) => (
              <Circle key={i} cx={cx} cy={cy} r={r} fill="#FFFFFF" opacity={0.8} />
            ))}
            <Path
              d="M0 200H350V203H0ZM40 214H310V216H40Z"
              fill="#FFD9A0"
              opacity={0.35}
            />
            <Circle cx={175} cy={232} r={62} fill="#FFCF70" opacity={0.45} />
            <Circle cx={175} cy={232} r={46} fill="#FFE08A" />
            <Path
              d="M39 153Q43 150 46 156Q49 150 53 153"
              stroke="#2A0F42"
              strokeWidth={1.8}
              strokeLinecap="round"
            />
            <Path
              d="M64.4 143.6Q67.6 141.2 70 146Q72.4 141.2 75.6 143.6"
              stroke="#2A0F42"
              strokeWidth={1.44}
              strokeLinecap="round"
            />
            <Path
              d="M297.7 157.3Q301.3 154.6 304 160Q306.7 154.6 310.3 157.3"
              stroke="#2A0F42"
              strokeWidth={1.62}
              strokeLinecap="round"
            />
            <VerbatimMosque c={mosqueColors} y={274} />
            <Path d="M0 273H350V360H0Z" fill="#4A1D5E" />
            <Path d="M0 273H350V276H0Z" fill="#F08A62" />
            <Path d="M115 281H235V284H115Z" fill="#FFB45E" opacity={0.75} />
            <Path d="M131 288H219V291H131Z" fill="#FFB45E" opacity={0.6} />
            <Path d="M105 346H245V349H105Z" fill="#FFB45E" opacity={0.3} />
            <Path d="M139 352H211V355H139Z" fill="#FFB45E" opacity={0.25} />
            <VerbatimPalm x={20} y={277} scale={1.05} trunk="#220B38" leaf="#220B38" />
            <VerbatimPalm x={330} y={277} scale={0.9} trunk="#220B38" leaf="#220B38" />
          </>
        ) : null}

        {/* ─── ISHA ─────────────────────────────────────────── */}
        {prayer === "isha" ? (
          <>
            {ISHA_STARS.map(([cx, cy, r], i) => (
              <Circle key={i} cx={cx} cy={cy} r={r} fill="#FFFFFF" opacity={0.8} />
            ))}
            {/* Large glowing crescent tucked cleanly inside top-right */}
            <Circle cx={292} cy={60} r={35} fill="#8FA0FF" opacity={0.14} />
            <G transform="translate(292 60) scale(0.90) translate(-298 -58)">
              <Path
                d="M306.4 35.44A24 24 0 1 0 320.56 66.4A19.2 19.2 0 1 1 306.4 35.44Z"
                fill="#FFE9A8"
              />
            </G>
            <Path d="M0 252Q80 228 170 244T350 232V360H0Z" fill="#182260" />
            <VerbatimMosque c={mosqueColors} y={276} />
            <Path d="M0 280Q90 268 175 274T350 270V360H0Z" fill="#080B26" />
            {[24, 62, 288, 326].map((lx) => (
              <G key={lx}>
                <Circle cx={lx} cy={284} r={7} fill="#FFC24A" opacity={0.25} />
                <Circle cx={lx} cy={284} r={2.6} fill="#FFE2A0" />
              </G>
            ))}
          </>
        ) : null}
      </Svg>
    </View>
  );
}
