import { useEffect, useRef } from "react";
import Svg, {
  Circle,
  Defs,
  G,
  Line,
  LinearGradient,
  Path,
  Rect,
  Stop,
} from "react-native-svg";

import { easeInOutCubic, lerp, useLoopPhase } from "./useLoopPhase";

export interface NamazPosture {
  id: string;
  label: string;
  cue: string;
  // Articulated joint coords (viewBox 0 0 240 240, floor mat at y=206)
  hip: [number, number];
  shoulder: [number, number];
  head: [number, number];
  knee: [number, number];
  foot: [number, number];
  elbow: [number, number];
  hand: [number, number];
  headTurn?: boolean;
}

export const NAMAZ_POSTURES: Record<string, NamazPosture> = {
  takbir: {
    id: "takbir",
    label: "Takbir",
    cue: "Allahu Akbar",
    hip: [94, 134],
    shoulder: [96, 86],
    head: [97, 64],
    knee: [95, 168],
    foot: [93, 202],
    elbow: [108, 78],
    hand: [104, 58],
  },
  qiyam: {
    id: "qiyam",
    label: "Qiyam",
    cue: "Al-Fatiha, then a surah",
    hip: [94, 134],
    shoulder: [96, 86],
    head: [97, 64],
    knee: [95, 168],
    foot: [93, 202],
    elbow: [100, 108],
    hand: [110, 114],
  },
  ruku: {
    id: "ruku",
    label: "Ruku",
    cue: "Subhana Rabbiyal Azeem",
    hip: [92, 132],
    shoulder: [134, 126],
    head: [152, 130],
    knee: [95, 168],
    foot: [93, 202],
    elbow: [120, 150],
    hand: [101, 168],
  },
  qawmah: {
    id: "qawmah",
    label: "Qawmah",
    cue: "Sami'Allahu liman hamidah",
    hip: [94, 134],
    shoulder: [96, 86],
    head: [97, 64],
    knee: [95, 168],
    foot: [93, 202],
    elbow: [96, 112],
    hand: [96, 136],
  },
  sujud: {
    id: "sujud",
    label: "Sujud",
    cue: "Subhana Rabbiyal A'la",
    hip: [82, 152],
    shoulder: [126, 184],
    head: [150, 194],
    knee: [104, 200],
    foot: [64, 198],
    elbow: [132, 190],
    hand: [150, 202],
  },
  jalsa: {
    id: "jalsa",
    label: "Jalsa",
    cue: "Rabbighfir li",
    hip: [86, 174],
    shoulder: [92, 130],
    head: [96, 108],
    knee: [114, 198],
    foot: [64, 200],
    elbow: [106, 156],
    hand: [116, 176],
  },
  tashahhud: {
    id: "tashahhud",
    label: "Tashahhud",
    cue: "At-tahiyyatu lillah",
    hip: [86, 174],
    shoulder: [92, 130],
    head: [96, 108],
    knee: [114, 198],
    foot: [64, 200],
    elbow: [106, 156],
    hand: [122, 172],
  },
  salam: {
    id: "salam",
    label: "Salam",
    cue: "Assalamu alaikum wa rahmatullah",
    hip: [86, 174],
    shoulder: [92, 130],
    head: [98, 108],
    knee: [114, 198],
    foot: [64, 200],
    elbow: [106, 156],
    hand: [116, 176],
    headTurn: true,
  },
};

export const RAKAT_1_SEQ = [
  "qiyam",
  "ruku",
  "qawmah",
  "sujud",
  "jalsa",
  "sujud",
] as const;

export const RAKAT_2_SEQ = [
  "qiyam",
  "ruku",
  "qawmah",
  "sujud",
  "jalsa",
  "sujud",
  "tashahhud",
] as const;

const FULL_LOOP = [
  { rakat: 1, idx: 0, id: "takbir" },
  { rakat: 1, idx: 0, id: "qiyam" },
  { rakat: 1, idx: 1, id: "ruku" },
  { rakat: 1, idx: 2, id: "qawmah" },
  { rakat: 1, idx: 3, id: "sujud" },
  { rakat: 1, idx: 4, id: "jalsa" },
  { rakat: 1, idx: 5, id: "sujud" },
  { rakat: 2, idx: 0, id: "qiyam" },
  { rakat: 2, idx: 1, id: "ruku" },
  { rakat: 2, idx: 2, id: "qawmah" },
  { rakat: 2, idx: 3, id: "sujud" },
  { rakat: 2, idx: 4, id: "jalsa" },
  { rakat: 2, idx: 5, id: "sujud" },
  { rakat: 2, idx: 6, id: "tashahhud" },
  { rakat: 2, idx: 6, id: "salam" },
] as const;

export function PrayerFigure({
  size = 240,
  bare = false,
  paused = false,
  onStepChange,
}: {
  size?: number;
  bare?: boolean;
  paused?: boolean;
  onStepChange?: (info: {
    posture: NamazPosture;
    rakat: 1 | 2;
    rakatIdx: number;
    rakatTotal: number;
  }) => void;
}) {
  const stepMs = 2600;
  const totalMs = FULL_LOOP.length * stepMs;
  const phase = useLoopPhase(totalMs, paused, 26);

  const exactIdx = phase * FULL_LOOP.length;
  const curIdx = Math.floor(exactIdx) % FULL_LOOP.length;
  const nextIdx = (curIdx + 1) % FULL_LOOP.length;
  const localT = exactIdx - Math.floor(exactIdx);
  // First 760ms transitions smoothly, rest holds posture calmly
  const transFrac = Math.min(1, localT / (760 / stepMs));
  const e = easeInOutCubic(transFrac);

  const curItem = FULL_LOOP[curIdx];
  const nextItem = FULL_LOOP[nextIdx];
  const a = NAMAZ_POSTURES[curItem.id];
  const b = NAMAZ_POSTURES[nextItem.id];

  const lastReportedRef = useRef(-1);
  useEffect(() => {
    if (curIdx !== lastReportedRef.current) {
      lastReportedRef.current = curIdx;
      onStepChange?.({
        posture: a,
        rakat: curItem.rakat,
        rakatIdx: curItem.idx,
        rakatTotal: curItem.rakat === 1 ? RAKAT_1_SEQ.length : RAKAT_2_SEQ.length,
      });
    }
  }, [curIdx, a, curItem, onStepChange]);

  const interpPt = (pa: [number, number], pb: [number, number]): [number, number] => [
    lerp(pa[0], pb[0], e),
    lerp(pa[1], pb[1], e),
  ];

  const hip = interpPt(a.hip, b.hip);
  const shoulder = interpPt(a.shoulder, b.shoulder);
  const head = interpPt(a.head, b.head);
  const knee = interpPt(a.knee, b.knee);
  const foot = interpPt(a.foot, b.foot);
  const elbow = interpPt(a.elbow, b.elbow);
  const hand = interpPt(a.hand, b.hand);

  return (
    <Svg width={size} height={size} viewBox="0 0 240 240">
      <Defs>
        <LinearGradient id="mihrabGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#4a42a0" stopOpacity="0.95" />
          <Stop offset="55%" stopColor="#25235a" stopOpacity="0.96" />
          <Stop offset="100%" stopColor="#141633" stopOpacity="0.98" />
        </LinearGradient>
      </Defs>

      {/* Mihrab arch & stars */}
      {!bare && (
        <G>
          <Path
            d="M24 214 L24 108 Q24 54 120 14 Q216 54 216 108 L216 214 Z"
            fill="url(#mihrabGrad)"
            stroke="rgba(167,157,254,0.42)"
            strokeWidth="2.5"
          />
          {/* Subtle inner arch line */}
          <Path
            d="M32 210 L32 110 Q32 62 120 26 Q208 62 208 110 L208 210"
            fill="none"
            stroke="rgba(167,157,254,0.16)"
            strokeWidth="1.2"
          />
          {/* Crescent moon */}
          <Path
            d="M170 68 A16 16 0 1 0 185 88 A13 13 0 1 1 170 68 Z"
            fill="#ffd08a"
          />
          {/* Twinkling stars */}
          <Circle cx="152" cy="54" r="1.8" fill="#ffe7bc" opacity="0.85" />
          <Circle cx="186" cy="108" r="1.5" fill="#e6e3ff" opacity="0.7" />
          <Circle cx="136" cy="96" r="1.3" fill="#ffe7bc" opacity="0.65" />
          <Circle cx="68" cy="64" r="1.5" fill="#e6e3ff" opacity="0.55" />
          <Circle cx="192" cy="52" r="1.2" fill="#ffd08a" opacity="0.65" />
        </G>
      )}

      {/* Green prayer mat */}
      <Rect x="34" y="204" width="172" height="7" rx="3.5" fill="#4fb890" />
      <Rect x="44" y="206" width="152" height="2" rx="1" fill="#7af1c7" opacity="0.55" />

      {/* Lower leg (foot to knee) */}
      <Line
        x1={foot[0]}
        y1={foot[1]}
        x2={knee[0]}
        y2={knee[1]}
        stroke="#e4e0fa"
        strokeWidth="13"
        strokeLinecap="round"
      />
      {/* Upper leg (knee to hip) */}
      <Line
        x1={knee[0]}
        y1={knee[1]}
        x2={hip[0]}
        y2={hip[1]}
        stroke="#f3f1ff"
        strokeWidth="16"
        strokeLinecap="round"
      />
      {/* Torso in white thobe */}
      <Line
        x1={hip[0]}
        y1={hip[1]}
        x2={shoulder[0]}
        y2={shoulder[1]}
        stroke="#f3f1ff"
        strokeWidth="22"
        strokeLinecap="round"
      />
      {/* Thobe lower drape */}
      <Line
        x1={hip[0] - 2}
        y1={hip[1] + 2}
        x2={knee[0] - 2}
        y2={knee[1] - 4}
        stroke="#ffffff"
        strokeWidth="15"
        strokeLinecap="round"
        opacity="0.35"
      />

      {/* Bare feet */}
      <Path
        d={`M${foot[0] - 6} ${foot[1]} L${foot[0] + 10} ${foot[1]}`}
        stroke="#f0bd95"
        strokeWidth="6.5"
        strokeLinecap="round"
      />

      {/* Arm (shoulder -> elbow -> hand) */}
      <Line
        x1={shoulder[0] + 2}
        y1={shoulder[1] + 3}
        x2={elbow[0]}
        y2={elbow[1]}
        stroke="#e4e0fa"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <Line
        x1={elbow[0]}
        y1={elbow[1]}
        x2={hand[0]}
        y2={hand[1]}
        stroke="#f0bd95"
        strokeWidth="7.5"
        strokeLinecap="round"
      />

      {/* Head */}
      <Circle cx={head[0]} cy={head[1]} r="12" fill="#f0bd95" />
      {/* Mint Kufi prayer cap */}
      <Path
        d={`M${head[0] - 11.5} ${head[1] - 3.5} C${head[0] - 10} ${head[1] - 15} ${head[0] + 10} ${head[1] - 15} ${head[0] + 11.5} ${head[1] - 3.5} Z`}
        fill="#7af1c7"
      />
      <Line
        x1={head[0] - 11}
        y1={head[1] - 3.5}
        x2={head[0] + 11}
        y2={head[1] - 3.5}
        stroke="#5fcfa8"
        strokeWidth="2"
      />
    </Svg>
  );
}

