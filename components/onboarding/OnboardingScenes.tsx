/**
 * Animated SVG Loop Scenes for the 6-Step Onboarding Story + First Day Sunrise Banner.
 * Pure lightweight `react-native-svg` + smooth low-battery animation loop respecting Reduce Motion.
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useState } from "react";
import {
  AccessibilityInfo,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

/**
 * Shared low-overhead animation phase hook (0..1 looping over `periodMs`).
 */
function useLoopPhase(periodMs: number = 4000): number {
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
    }, 55);
    return () => clearInterval(id);
  }, [periodMs]);

  return phase;
}

// ─── 0. Welcome — Dawn Sky + Spinning Segmented Ring + Mosque ──

export function WelcomeDawnScene() {
  const phase = useLoopPhase(3600);
  const dotAngle = phase * Math.PI * 2 - Math.PI * 0.75;
  const ringCx = 175;
  const ringCy = 152;
  const ringR = 52;
  const dotX = +(ringCx + ringR * Math.cos(dotAngle)).toFixed(1);
  const dotY = +(ringCy + ringR * Math.sin(dotAngle)).toFixed(1);

  // 6 rounded white arc segments forming the iconic Detox broken C-ring
  const segments = [
    [-145, -108],
    [-85, -48],
    [48, 85],
    [108, 145],
    [168, 202],
  ];

  const arcPath = (deg0: number, deg1: number) => {
    const a0 = (deg0 * Math.PI) / 180;
    const a1 = (deg1 * Math.PI) / 180;
    const x0 = +(ringCx + ringR * Math.cos(a0)).toFixed(1);
    const y0 = +(ringCy + ringR * Math.sin(a0)).toFixed(1);
    const x1 = +(ringCx + ringR * Math.cos(a1)).toFixed(1);
    const y1 = +(ringCy + ringR * Math.sin(a1)).toFixed(1);
    return `M${x0} ${y0} A${ringR} ${ringR} 0 0 1 ${x1} ${y1}`;
  };

  return (
    <View style={styles.sceneWrap}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 350 360"
        preserveAspectRatio="xMidYMax slice"
      >
        <Defs>
          <LinearGradient id="welSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#463EA8" />
            <Stop offset="0.42" stopColor="#895CB2" />
            <Stop offset="0.72" stopColor="#F2AF8C" />
            <Stop offset="1" stopColor="#FCE1A8" />
          </LinearGradient>
        </Defs>
        <Rect width={350} height={360} fill="url(#welSky)" />

        {/* Subtle dawn stars */}
        {[
          [32, 34, 1.3],
          [88, 24, 1.1],
          [142, 40, 1.0],
          [266, 28, 1.4],
          [314, 52, 1.2],
          [56, 86, 1.0],
          [294, 96, 1.1],
        ].map(([cx, cy, r], i) => (
          <Circle key={i} cx={cx} cy={cy} r={r} fill="#FFFFFF" opacity={0.65} />
        ))}

        {/* Rising warm sun */}
        <Circle cx={175} cy={292} r={54} fill="#FFE9AD" opacity={0.45} />
        <Circle cx={175} cy={292} r={34} fill="#FFF2C2" opacity={0.85} />

        {/* Translucent violet orb + animated broken ring */}
        <Circle cx={ringCx} cy={ringCy} r={88} fill="#988AF0" opacity={0.34} />
        {segments.map(([d0, d1], i) => (
          <Path
            key={i}
            d={arcPath(d0, d1)}
            stroke="#FFFFFF"
            strokeWidth={11}
            strokeLinecap="round"
            fill="none"
            opacity={0.92}
          />
        ))}
        {/* Orbiting glowing mint dot */}
        <Circle cx={dotX} cy={dotY} r={14} fill={SPIRITUAL_COLORS.mint} opacity={0.32} />
        <Circle cx={dotX} cy={dotY} r={8.5} fill={SPIRITUAL_COLORS.mint} />

        {/* Left mosque silhouette */}
        <G transform="translate(22 216) scale(0.86)">
          <Path
            d="M0 90V64H16V26L20 14L24 26V64H42V52Q42 26 68 18Q94 26 94 52V64H112V26L116 14L120 26V64H136V90Z"
            fill="#5F4FA3"
          />
          <Path d="M68 18V8" stroke="#5F4FA3" strokeWidth={2.5} strokeLinecap="round" />
        </G>

        {/* Rolling hills + emerald foreground */}
        <Path d="M0 296 Q90 272 175 292 T350 282 V360 H0 Z" fill="#6353A8" />
        <Path d="M0 326 Q110 308 210 324 T350 314 V360 H0 Z" fill="#2A8C5E" />
        <Path d="M0 338 Q175 316 350 338 V360 H0 Z" fill="#F1F3F8" />
      </Svg>
    </View>
  );
}

// ─── 1. Story 1 · 2:07 AM ("One more video?") ──────────────────

export function Story1NightScene() {
  const phase = useLoopPhase(3200);
  const bob1 = +(Math.sin(phase * Math.PI * 2) * 5).toFixed(1);
  const bob2 = +(Math.cos(phase * Math.PI * 2) * 5.5).toFixed(1);
  const bob3 = +(Math.sin(phase * Math.PI * 2 + 1.4) * 4).toFixed(1);

  return (
    <View style={styles.sceneWrap}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 350 340"
        preserveAspectRatio="xMidYMax slice"
      >
        <Rect width={350} height={340} fill="#161642" />

        {/* Night window top-right with crescent moon */}
        <G transform="translate(216 74)">
          <Rect
            x={0}
            y={0}
            width={88}
            height={78}
            rx={14}
            fill="#1D1D55"
            stroke="#42409A"
            strokeWidth={4}
          />
          <Path d="M44 0V78 M0 39H88" stroke="#42409A" strokeWidth={3} />
          <Path
            d="M64 16A11 11 0 1 0 72 32A8.5 8.5 0 1 1 64 16Z"
            fill="#FFD478"
          />
          <Circle cx={18} cy={20} r={1.4} fill="#FFFFFF" opacity={0.7} />
          <Circle cx={28} cy={56} r={1.2} fill="#FFFFFF" opacity={0.6} />
        </G>

        {/* Bed headboard + pillow */}
        <Rect x={76} y={162} width={198} height={110} rx={24} fill="#252468" />
        <Rect x={116} y={178} width={118} height={64} rx={22} fill="#C8CEF0" opacity={0.85} />

        {/* Tired character in bed holding glowing phone */}
        <G transform="translate(175 186)">
          {/* Mint shirt */}
          <Path d="M-38 78 Q-36 32 0 32 Q36 32 38 78 Z" fill="#6AE8BE" />
          {/* Head */}
          <Circle cx={0} cy={4} r={25} fill="#E6B28A" />
          {/* Hair */}
          <Path d="M-25 2 A25 25 0 0 1 25 2 Q16 -10 0 -10 Q-16 -10 -25 2 Z" fill="#2A235C" />
          {/* Tired eyes & brows */}
          <Path d="M-12 -3 H-4 M4 -3 H12" stroke="#2A235C" strokeWidth={2.2} strokeLinecap="round" />
          <Circle cx={-8} cy={3} r={2.2} fill="#2A235C" />
          <Circle cx={8} cy={3} r={2.2} fill="#2A235C" />
          {/* Flat tired mouth */}
          <Path d="M-6 14 H6" stroke="#8C593A" strokeWidth={2.2} strokeLinecap="round" />

          {/* Glowing phone held in front */}
          <Rect x={-16} y={40} width={32} height={46} rx={7} fill="#14182B" />
          <Circle cx={-20} cy={64} r={8.5} fill="#E6B28A" />
          <Circle cx={20} cy={64} r={8.5} fill="#E6B28A" />
        </G>

        {/* Floating animated notification & video cards */}
        {/* Red YouTube play card (left) */}
        <G transform={`translate(66 ${118 + bob1}) rotate(-8)`}>
          <Rect x={0} y={0} width={44} height={34} rx={11} fill="#D9452C" />
          <Path d="M18 11 L29 17 L18 23 Z" fill="#FFFFFF" />
        </G>
        {/* Amber bell notification card (mid-left) */}
        <G transform={`translate(106 ${176 + bob3})`}>
          <Rect x={0} y={0} width={28} height={28} rx={9} fill="#8C6A58" opacity={0.85} />
          <Circle cx={14} cy={14} r={5} fill="#FFD59E" />
        </G>
        {/* Violet video card (right) */}
        <G transform={`translate(216 ${146 + bob2}) rotate(7)`}>
          <Rect x={0} y={0} width={42} height={32} rx={10} fill="#4F3FF0" />
          <Path d="M17 10 L27 16 L17 22 Z" fill="#FFFFFF" />
        </G>
        {/* Translucent heart bubble near window */}
        <G transform={`translate(268 ${100 - bob1})`}>
          <Rect x={0} y={0} width={36} height={32} rx={11} fill="#D94F6D" opacity={0.42} />
          <Circle cx={18} cy={16} r={5} fill="#FF9EB5" opacity={0.85} />
        </G>

        {/* Purple duvet blanket */}
        <Path d="M0 264 Q175 232 350 264 V340 H0 Z" fill="#6353E8" />
        <Path d="M0 278 Q175 248 350 278 V340 H0 Z" fill="#4D3DD6" />
        <Path d="M0 308 Q175 276 350 308 V340 H0 Z" fill="#F1F3F8" />
      </Svg>
    </View>
  );
}

// ─── 2. Story 2 · 15 min later ("Every urge passes") ───────────

export function Story2WaveScene() {
  const phase = useLoopPhase(4200);
  const floatY = +(Math.sin(phase * Math.PI * 2) * 7).toFixed(1);
  const waveShift = +(Math.sin(phase * Math.PI * 2) * 14).toFixed(1);
  // Gently animate urge meter falling 7 -> 4 -> 2
  const urgeVal = phase < 0.35 ? 6 : phase < 0.72 ? 4 : 2;
  const barW = urgeVal === 6 ? 46 : urgeVal === 4 ? 28 : 14;

  return (
    <View style={styles.sceneWrap}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 350 340"
        preserveAspectRatio="xMidYMax slice"
      >
        <Defs>
          <LinearGradient id="waveSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#171A58" />
            <Stop offset="0.6" stopColor="#263288" />
            <Stop offset="1" stopColor="#3B53C4" />
          </LinearGradient>
        </Defs>
        <Rect width={350} height={340} fill="url(#waveSky)" />

        {/* Stars */}
        {[
          [40, 62, 1.2],
          [116, 48, 1.0],
          [184, 34, 1.3],
          [260, 44, 1.1],
          [318, 86, 1.2],
        ].map(([cx, cy, r], i) => (
          <Circle key={i} cx={cx} cy={cy} r={r} fill="#FFFFFF" opacity={0.6} />
        ))}

        {/* Full glowing moon left */}
        <Circle cx={88} cy={140} r={44} fill="#8FA2FF" opacity={0.18} />
        <Circle cx={88} cy={140} r={26} fill="#FFE9A8" />
        <Circle cx={80} cy={134} r={5} fill="#F2D17B" />
        <Circle cx={96} cy={148} r={3.5} fill="#F2D17B" />

        {/* Live "Urge" meter pill top-right */}
        <G transform="translate(216 92)">
          <Rect x={0} y={0} width={104} height={50} rx={16} fill="#14163D" opacity={0.85} />
          <SvgText x={14} y={22} fontSize={12} fontWeight="700" fill="#B8C2EA">
            Urge
          </SvgText>
          <SvgText x={88} y={24} fontSize={20} fontWeight="800" fill="#FFC76B" textAnchor="end">
            {urgeVal}
          </SvgText>
          <Rect x={14} y={33} width={76} height={6} rx={3} fill="#2B2E66" />
          <Rect x={14} y={33} width={barW} height={6} rx={3} fill={urgeVal <= 2 ? "#7CF2C8" : "#FFC76B"} />
        </G>

        {/* Floating meditating person on golden wave board */}
        <G transform={`translate(175 ${202 + floatY}) rotate(-6)`}>
          {/* Golden surfboard / mat */}
          <Path d="M-74 44 Q0 28 74 44 Q68 58 0 60 Q-68 58 -74 44 Z" fill="#F5B443" />
          {/* Crossed legs */}
          <Path d="M-40 36 Q-14 14 40 34 Q10 46 -40 36 Z" fill="#5246DF" />
          {/* Torso */}
          <Rect x={-22} y={-24} width={44} height={54} rx={16} fill="#66E6BE" />
          {/* Calm arms resting on knees */}
          <Path
            d="M-20 -14 L-34 12 L-16 24 M20 -14 L34 12 L16 24"
            stroke="#E6B28A"
            strokeWidth={9}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          {/* Peaceful closed-eyes head */}
          <Circle cx={0} cy={-44} r={19} fill="#E6B28A" />
          <Path d="M-19 -46 A19 19 0 0 1 19 -46 Q10 -56 0 -56 Q-10 -56 -19 -46 Z" fill="#2A235C" />
          <Path d="M-9 -43 Q-6 -40 -3 -43 M3 -43 Q6 -40 9 -43" stroke="#2A235C" strokeWidth={2} fill="none" strokeLinecap="round" />
          <Path d="M-4 -35 Q0 -32 4 -35" stroke="#8C593A" strokeWidth={2} fill="none" strokeLinecap="round" />
        </G>

        {/* Smooth undulating waves */}
        <Path
          d={`M-20 264 Q${75 + waveShift} 244 175 262 T370 256 V340 H-20 Z`}
          fill="#4A5EE0"
        />
        <Path
          d={`M-20 282 Q${100 - waveShift} 264 190 282 T370 274 V340 H-20 Z`}
          fill="#6378F2"
        />
        <Path d="M0 308 Q175 276 350 308 V340 H0 Z" fill="#F1F3F8" />
      </Svg>
    </View>
  );
}

// ─── 3. Story 3 · 5:54 AM ("A new kind of morning") ────────────

export function Story3MorningScene() {
  const phase = useLoopPhase(1400);
  const stride = Math.sin(phase * Math.PI * 2);
  const legA = +(stride * 18).toFixed(1);
  const legB = +(-stride * 18).toFixed(1);
  const armA = +(-stride * 14).toFixed(1);
  const bob = +(Math.abs(stride) * -4).toFixed(1);
  const pillPulse = +(0.86 + Math.sin(phase * Math.PI * 2) * 0.14).toFixed(2);

  return (
    <View style={styles.sceneWrap}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 350 340"
        preserveAspectRatio="xMidYMax slice"
      >
        <Defs>
          <LinearGradient id="mornSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#4F3FA3" />
            <Stop offset="0.45" stopColor="#B86E9E" />
            <Stop offset="0.8" stopColor="#F6BE94" />
            <Stop offset="1" stopColor="#FDE4B2" />
          </LinearGradient>
        </Defs>
        <Rect width={350} height={340} fill="url(#mornSky)" />

        {/* Low rising sun */}
        <Circle cx={136} cy={222} r={44} fill="#FFE9B5" opacity={0.5} />
        <Circle cx={136} cy={222} r={26} fill="#FFF4C8" />

        {/* Right mosque silhouette */}
        <G transform="translate(226 190) scale(0.75)">
          <Path
            d="M0 90V64H16V26L20 14L24 26V64H42V52Q42 26 68 18Q94 26 94 52V64H112V26L116 14L120 26V64H136V90Z"
            fill="#7B62A8"
          />
        </G>

        {/* Hills & trees */}
        <Path d="M0 268 Q90 242 185 266 T350 256 V340 H0 Z" fill="#6452A6" />
        <Circle cx={62} cy={254} r={14} fill="#2A9666" />
        <Rect x={60} y={266} width={4} height={24} fill="#7B5434" />
        <Circle cx={154} cy={254} r={14} fill="#2A9666" />
        <Rect x={152} y={266} width={4} height={24} fill="#7B5434" />
        <Circle cx={268} cy={254} r={14} fill="#2A9666" />
        <Rect x={266} y={266} width={4} height={24} fill="#7B5434" />

        <Rect x={0} y={286} width={350} height={24} fill="#2E9D68" />
        <Path d="M0 308 Q175 294 350 308 V340 H0 Z" fill="#F1F3F8" />

        {/* Animated walking person */}
        <G transform={`translate(124 ${200 + bob})`}>
          {/* Back leg */}
          <Path
            d={`M0 50 L${legB} 84`}
            stroke="#3B32B0"
            strokeWidth={11}
            strokeLinecap="round"
          />
          {/* Front leg */}
          <Path
            d={`M0 50 L${legA} 84`}
            stroke="#594FF0"
            strokeWidth={12}
            strokeLinecap="round"
          />
          {/* Torso */}
          <Path d="M-9 14 L9 14 L6 52 L-6 52 Z" fill="#66E6BE" />
          {/* Arm */}
          <Path
            d={`M2 20 L${armA + 12} 44`}
            stroke="#E6B28A"
            strokeWidth={8}
            strokeLinecap="round"
          />
          {/* Head */}
          <Circle cx={2} cy={0} r={13} fill="#E6B28A" />
          <Path d="M-11 -2 A13 13 0 0 1 13 -6 Q2 -12 -11 -2 Z" fill="#2A235C" />
        </G>

        {/* Floating Habit Check Cards on right ("Fajr" ticked, "Water" upcoming) */}
        <G transform="translate(198 118)">
          <Rect x={0} y={0} width={120} height={42} rx={16} fill="#FFFFFF" />
          <Circle cx={22} cy={21} r={12} fill="#0B8F66" />
          <Path
            d="M17 21 L20.5 24.5 L27 17.5"
            stroke="#FFFFFF"
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <SvgText x={42} y={26} fontSize={15} fontWeight="800" fill="#121826">
            Fajr
          </SvgText>
        </G>

        <G transform="translate(212 168)" opacity={pillPulse}>
          <Rect x={0} y={0} width={116} height={40} rx={16} fill="#FFFFFF" opacity={0.42} />
          <Circle cx={22} cy={20} r={10} stroke="#6E4E56" strokeWidth={2} fill="none" />
          <SvgText x={40} y={25} fontSize={14} fontWeight="700" fill="#462F38">
            Water
          </SvgText>
        </G>
      </Svg>
    </View>
  );
}

// ─── 4. Story 4 · 1:00 PM (Interactive 6 Helpers Phone) ────────

interface HelperSpec {
  id: string;
  label: string;
  desc: string;
  icon: keyof typeof Ionicons.glyphMap;
  bg: string;
  color: string;
  solidBg?: string;
}

const SIX_HELPERS: HelperSpec[] = [
  {
    id: "deen",
    label: "Deen",
    desc: "Prayer times, Quran & Ramadan",
    icon: "moon-outline",
    bg: "#E1F6EC",
    color: "#0B7A57",
  },
  {
    id: "diet",
    label: "Diet",
    desc: "Meals, calories & water",
    icon: "restaurant-outline",
    bg: "#FFF1D6",
    color: "#8A4B00",
  },
  {
    id: "urge",
    label: "Urge help",
    desc: "Press it when it gets hard",
    icon: "shield-outline",
    bg: "#C2381D",
    color: "#FFFFFF",
    solidBg: "#C2381D",
  },
  {
    id: "fitness",
    label: "Fitness",
    desc: "Steps, workouts & sleep",
    icon: "barbell-outline",
    bg: "#E3F1FF",
    color: "#1557A8",
  },
  {
    id: "focus",
    label: "Focus",
    desc: "Deep work blocks & limits",
    icon: "timer-outline",
    bg: "#EAE7FF",
    color: "#4F3FF0",
  },
  {
    id: "coach",
    label: "Coach",
    desc: "Private AI guidance daily",
    icon: "chatbubble-outline",
    bg: "#FCE7F3",
    color: "#BE185D",
  },
];

export function Story4HelpersScene() {
  const [selectedId, setSelectedId] = useState("urge");
  const [touched, setTouched] = useState(false);

  // Auto-cycle helpers smoothly until user taps one
  useEffect(() => {
    if (touched) return;
    const ids = ["urge", "deen", "diet", "fitness", "focus", "coach"];
    let idx = 0;
    const id = setInterval(() => {
      idx = (idx + 1) % ids.length;
      setSelectedId(ids[idx]);
    }, 3000);
    return () => clearInterval(id);
  }, [touched]);

  const active =
    SIX_HELPERS.find((h) => h.id === selectedId) ?? SIX_HELPERS[2];
  const leftCol = SIX_HELPERS.slice(0, 3);
  const rightCol = SIX_HELPERS.slice(3, 6);

  const renderTile = (h: HelperSpec) => {
    const isSel = h.id === selectedId;
    return (
      <Pressable
        key={h.id}
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setTouched(true);
          setSelectedId(h.id);
        }}
        style={styles.helperColItem}
      >
        <View
          style={[
            styles.helperIconBox,
            { backgroundColor: h.bg },
            isSel && styles.helperIconSelected,
          ]}
        >
          <Ionicons name={h.icon} size={22} color={h.color} />
        </View>
        <Text style={styles.helperLabel}>{h.label}</Text>
      </Pressable>
    );
  };

  return (
    <View style={[styles.sceneWrap, styles.helpersBg]}>
      <View style={styles.helpersRow}>
        <View style={styles.helpersSide}>{leftCol.map(renderTile)}</View>

        {/* Centered Phone Preview */}
        <View style={styles.phoneFrame}>
          <View
            style={[
              styles.phoneIconBadge,
              { backgroundColor: active.solidBg ?? active.bg },
            ]}
          >
            <Ionicons name={active.icon} size={26} color={active.color} />
          </View>
          <Text style={styles.phoneTitle}>{active.label}</Text>
          <Text style={styles.phoneSub}>{active.desc}</Text>
        </View>

        <View style={styles.helpersSide}>{rightCol.map(renderTile)}</View>
      </View>
    </View>
  );
}

// ─── 5. Story 5 · Day 30 ("This is you, in control") ───────────

export function Story5Day30Scene() {
  const phase = useLoopPhase(5000);
  const rayRot = +(phase * 360).toFixed(1);
  const armLift = +(Math.sin(phase * Math.PI * 4) * 5).toFixed(1);
  const confettiY = +(Math.sin(phase * Math.PI * 2) * 8).toFixed(1);

  return (
    <View style={styles.sceneWrap}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 350 340"
        preserveAspectRatio="xMidYMax slice"
      >
        <Defs>
          <LinearGradient id="day30Sky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#8CCDF5" />
            <Stop offset="0.55" stopColor="#D3EEFC" />
            <Stop offset="1" stopColor="#FFE7B4" />
          </LinearGradient>
        </Defs>
        <Rect width={350} height={340} fill="url(#day30Sky)" />

        {/* Radiant sun + gently rotating rays */}
        <Circle cx={175} cy={176} r={78} fill="#FFE6A3" opacity={0.78} />
        <G transform={`rotate(${rayRot} 175 176)`} opacity={0.65}>
          {[0, 36, 72, 108, 144, 180, 216, 252, 288, 324].map((deg) => (
            <Path
              key={deg}
              d="M175 64 V92"
              transform={`rotate(${deg} 175 176)`}
              stroke="#FFF6D6"
              strokeWidth={9}
              strokeLinecap="round"
            />
          ))}
        </G>

        {/* Confetti pieces */}
        <G transform={`translate(0 ${confettiY})`}>
          <Rect x={76} y={108} width={10} height={5} rx={2} fill="#4F3FF0" transform="rotate(-24 76 108)" />
          <Circle cx={108} cy={128} r={4} fill="#D9452C" />
          <Rect x={262} y={104} width={10} height={5} rx={2} fill="#D9452C" transform="rotate(28 262 104)" />
          <Rect x={238} y={142} width={9} height={5} rx={2} fill="#4F3FF0" transform="rotate(-18 238 142)" />
          <Circle cx={126} cy={186} r={3.5} fill="#0B8F66" />
          <Circle cx={248} cy={196} r={4} fill="#F5B443" />
        </G>

        {/* Green Summit Hill + Winding Milestone Path (1 -> 7 -> 14) */}
        <Path d="M0 284 Q175 194 350 284 V340 H0 Z" fill="#2A9666" />
        <Path d="M0 278 Q60 248 110 278 V340 H0 Z" fill="#6358B8" opacity={0.55} />
        <Path d="M240 278 Q295 246 350 278 V340 H240 Z" fill="#6358B8" opacity={0.55} />

        {/* Winding road */}
        <Path
          d="M175 232 Q196 254 166 266 Q132 278 188 294 L216 312"
          stroke="#ECEFF8"
          strokeWidth={12}
          strokeLinecap="round"
          fill="none"
        />
        {/* Milestone badges 14, 7, 1 */}
        {[
          [184, 248, "14"],
          [144, 276, "7"],
          [186, 294, "1"],
        ].map(([mx, my, label]) => (
          <G key={String(label)}>
            <Circle cx={Number(mx)} cy={Number(my)} r={9} fill="#8E96B0" />
            <SvgText
              x={Number(mx)}
              y={Number(my) + 3.5}
              fontSize={9}
              fontWeight="800"
              fill="#FFFFFF"
              textAnchor="middle"
            >
              {label}
            </SvgText>
          </G>
        ))}

        {/* Red Victory Flag */}
        <Path d="M236 174 V234" stroke="#6E4626" strokeWidth={4} strokeLinecap="round" />
        <Path d="M236 176 H274 L268 198 H236 Z" fill="#D9452C" />

        {/* Joyful Celebratory Character on Summit */}
        <G transform="translate(175 162)">
          {/* Raised arms */}
          <Path
            d={`M-18 6 L-36 ${-22 + armLift} M18 6 L36 ${-22 + armLift}`}
            stroke="#E6B28A"
            strokeWidth={10}
            strokeLinecap="round"
          />
          {/* Torso */}
          <Rect x={-18} y={0} width={36} height={38} rx={10} fill="#66E6BE" />
          {/* Shorts */}
          <Rect x={-18} y={34} width={36} height={22} rx={6} fill="#5A4EF2" />
          {/* Legs */}
          <Rect x={-14} y={54} width={10} height={18} rx={4} fill="#E6B28A" />
          <Rect x={4} y={54} width={10} height={18} rx={4} fill="#E6B28A" />
          {/* White shoes */}
          <Rect x={-16} y={70} width={14} height={6} rx={3} fill="#FFFFFF" />
          <Rect x={2} y={70} width={14} height={6} rx={3} fill="#FFFFFF" />
          {/* Happy Head */}
          <Circle cx={0} cy={-16} r={17} fill="#E6B28A" />
          <Path d="M-17 -19 A17 17 0 0 1 17 -19 Q8 -28 0 -28 Q-8 -28 -17 -19 Z" fill="#2A235C" />
          <Circle cx={-6} cy={-16} r={2} fill="#2A235C" />
          <Circle cx={6} cy={-16} r={2} fill="#2A235C" />
          <Path d="M-6 -9 Q0 -3 6 -9 Z" fill="#C94B38" />
        </G>

        {/* Bottom curved sheet mask */}
        <Path d="M0 308 Q175 280 350 308 V340 H0 Z" fill="#F1F3F8" />
      </Svg>
    </View>
  );
}

// ─── 6. First Day Ready — Sunrise Mosque Banner ────────────────

export function FirstDaySunriseBanner() {
  return (
    <View style={styles.bannerWrap}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 350 170"
        preserveAspectRatio="xMidYMax slice"
      >
        <Defs>
          <LinearGradient id="fdSky" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#3B3189" />
            <Stop offset="0.52" stopColor="#A6619C" />
            <Stop offset="1" stopColor="#F5AE85" />
          </LinearGradient>
        </Defs>
        <Rect width={350} height={170} fill="url(#fdSky)" />
        <Circle cx={175} cy={128} r={62} fill="#F9C598" opacity={0.42} />
        <Circle cx={175} cy={128} r={34} fill="#FFE9AD" />

        {/* Right mosque silhouette */}
        <G transform="translate(230 62) scale(0.76)">
          <Path
            d="M0 90V64H16V26L20 14L24 26V64H42V52Q42 26 68 18Q94 26 94 52V64H112V26L116 14L120 26V64H136V90Z"
            fill="#6653A4"
          />
          <Path d="M68 18V8" stroke="#6653A4" strokeWidth={2.5} strokeLinecap="round" />
        </G>

        <Path d="M0 132 Q110 106 230 128 T350 122 V170 H0 Z" fill="#6353A8" />
        <Path d="M0 156 Q175 130 350 156 V170 H0 Z" fill="#F1F3F8" />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  sceneWrap: {
    flex: 1,
    width: "100%",
    overflow: "hidden",
  },
  bannerWrap: {
    width: "100%",
    height: 184,
    overflow: "hidden",
  },
  helpersBg: {
    backgroundColor: "#DDD9FA",
    justifyContent: "center",
    paddingHorizontal: 18,
    paddingTop: 48,
    paddingBottom: 16,
  },
  helpersRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  helpersSide: {
    gap: 14,
    alignItems: "center",
  },
  helperColItem: {
    alignItems: "center",
    gap: 5,
  },
  helperIconBox: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2.5,
    borderColor: "transparent",
  },
  helperIconSelected: {
    borderColor: "#4F3FF0",
    transform: [{ scale: 1.07 }],
  },
  helperLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  phoneFrame: {
    flex: 1,
    maxWidth: 162,
    height: 224,
    borderRadius: 28,
    backgroundColor: "#FFFFFF",
    borderWidth: 4,
    borderColor: "#121826",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
    gap: 10,
  },
  phoneIconBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  phoneTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
    textAlign: "center",
  },
  phoneSub: {
    fontSize: 12.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    textAlign: "center",
    lineHeight: 17,
  },
});

