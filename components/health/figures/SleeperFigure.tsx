import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo } from "react-native";
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from "react-native-svg";

type Vec2 = [number, number];

const n1 = (v: number) => v.toFixed(1);
const mix = (a: number, b: number, p: number) => a + (b - a) * p;

function limb(a: Vec2, b: Vec2, r1: number, r2: number): string {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.max(Math.hypot(dx, dy), Math.abs(r1 - r2) + 0.01);
  const t = Math.atan2(dy, dx);
  const k = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / d)));
  const pt = (c: Vec2, r: number, q: number) =>
    `${n1(c[0] + r * Math.cos(q))} ${n1(c[1] + r * Math.sin(q))}`;
  return `M${pt(a, r1, t + k)}L${pt(b, r2, t + k)}A${r2} ${r2} 0 ${k > Math.PI / 2 ? 1 : 0} 0 ${pt(b, r2, t - k)}L${pt(a, r1, t - k)}A${r1} ${r1} 0 ${k < Math.PI / 2 ? 1 : 0} 0 ${pt(a, r1, t + k)}Z`;
}

const SHUT = "M-15.5 0q5.2 4 10.4 0M5.1 0q5.2 4 10.4 0";
const SMILE = "M-7 19.5q7 5 14 0";

/**
 * 100% verbatim port of prototype `Sleeper.dc.html` (both `night` and `morning` scenes).
 */
export function SleeperFigure({
  mode = "night",
  width = "100%",
  height = 286,
  size,
}: {
  mode?: "night" | "morning";
  width?: number | `${number}%`;
  height?: number;
  size?: number;
}) {
  const [reduceMotion, setReduceMotion] = useState(false);
  const tRef = useRef(1.4);
  const [t, setT] = useState(1.4);

  useEffect(() => {
    tRef.current = 1.4;
    setT(1.4);
  }, [mode]);

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((v) => active && setReduceMotion(Boolean(v)))
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener("reduceMotionChanged", (v) =>
      setReduceMotion(Boolean(v)),
    );
    return () => {
      active = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    let rafId = 0;
    let lastDraw = 0;
    let lastTs = Date.now();
    const tick = () => {
      const now = Date.now();
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;
      if (now - lastDraw >= 40) {
        lastDraw = now;
        tRef.current += dt;
        setT(tRef.current);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [reduceMotion]);

  const night = mode === "night";
  const tt = reduceMotion ? 1.4 : t;
  const b = 0.5 - 0.5 * Math.cos(tt * 1.25);
  const y = 5 * b;

  const zCalc = (k: number) => {
    const u = (tt * 0.22 + k * 0.33) % 1;
    return {
      x: 104 + u * 46 + 5 * Math.sin(u * 7),
      y: 112 - u * 74,
      op: u < 0.12 ? u * 8 : Math.max(0, 1 - u),
    };
  };
  const Z = [zCalc(0), zCalc(1), zCalc(2)];
  const tw = (k: number) => 1.7 + 0.9 * Math.sin(tt * 2.1 + k * 2);

  // Morning stretch & yawn kinematics
  const s = 0.5 - 0.5 * Math.cos(tt * 1.1);
  const yawning = s > 0.55;
  const hx = 122;
  const top = 118 - 4 * s;
  const reach = (d: -1 | 1): [Vec2, Vec2, Vec2] => [
    [hx + d * 24, top + 8],
    [hx + d * (42 + 6 * s), top - 22 - 8 * s],
    [hx + d * (24 - 6 * s), top - 58 - 12 * s],
  ];
  const L = reach(-1);
  const R = reach(1);
  const arm = (q: [Vec2, Vec2, Vec2]) =>
    limb(q[0], q[1], 9, 7.6) +
    limb(q[1], q[2], 7.6, 5.6) +
    limb(q[2], [q[2][0], q[2][1] - 6], 6, 5);
  const sl = (q: [Vec2, Vec2, Vec2]) =>
    limb(q[0], [mix(q[0][0], q[1][0], 0.62), mix(q[0][1], q[1][1], 0.62)], 10, 8.8);

  const sunY = 84 - 8 * Math.min(1, tt / 4);
  const cloudD = `M${n1(186 + ((tt * 5) % 30))} 48h22`;

  const quiltD = `M100 178C102 ${n1(150 - y * 0.6)} 118 ${n1(138 - y)} 146 ${n1(136 - y)}S196 ${n1(146 - y * 0.5)} 226 148 276 132 296 134 324 152 322 178C322 190 312 194 300 194H118C106 194 100 188 100 178Z`;
  const foldD = `M100 178C102 ${n1(150 - y * 0.6)} 118 ${n1(138 - y)} 146 ${n1(136 - y)}L152 ${n1(152 - y * 0.6)}C132 ${n1(152 - y * 0.6)} 122 164 122 194H118C106 194 100 188 100 178Z`;
  const seamD = `M172 ${n1(158 - y * 0.4)}c20 6 40 6 56 3M190 180c26 3 54 2 80-2M262 156c10-4 22-5 30-3`;

  const wall = night ? "#24215a" : "#ffeeda";
  const floor = night ? "#181640" : "#f6d9b6";
  const frame = night ? "#4a43a6" : "#ffffff";
  const sheet = night ? "#c9c6ea" : "#ffffff";

  const svgW = size ?? width;
  const svgH = size ? Math.round(size * (270 / 350)) : height;

  return (
    <Svg width={svgW} height={svgH} viewBox="0 0 350 270" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id="skyN" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#1b1850" />
          <Stop offset="1" stopColor="#3b3591" />
        </LinearGradient>
        <LinearGradient id="skyM" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#9ed3ff" />
          <Stop offset="1" stopColor="#ffe0b8" />
        </LinearGradient>
        <ClipPath id="pane">
          <Rect x={176} y={22} width={132} height={104} rx={14} />
        </ClipPath>
      </Defs>

      {/* Wall & Floor */}
      <Rect width={350} height={270} fill={wall} />
      <Rect x={0} y={222} width={350} height={48} fill={floor} />

      {/* Right-aligned Window */}
      <Rect x={168} y={14} width={148} height={120} rx={20} fill={frame} />
      <G clipPath="url(#pane)">
        <Rect x={176} y={22} width={132} height={104} fill={night ? "url(#skyN)" : "url(#skyM)"} />
        {night ? (
          <G>
            <Path d="M268 38a24 24 0 1 0 20 37 19 19 0 1 1-20-37Z" fill="#ffd08a" />
            <Circle cx={198} cy={44} r={tw(0)} fill="#ffffff" />
            <Circle cx={222} cy={66} r={tw(1)} fill="#ffffff" />
            <Circle cx={206} cy={92} r={tw(2)} fill="#ffffff" />
            <Circle cx={240} cy={38} r={tw(2)} fill="#ffffff" />
            <Circle cx={290} cy={106} r={tw(0)} fill="#ffffff" />
          </G>
        ) : (
          <G>
            <Circle cx={242} cy={sunY} r={38} fill="#ffd98a" opacity={0.5} />
            <Circle cx={242} cy={sunY} r={25} fill="#ffb938" />
            <Path
              d="M170 130C190 98 222 104 240 112S292 92 314 110V130Z"
              fill="#7fd1a8"
            />
            <Path
              d={cloudD}
              fill="none"
              stroke="#ffffff"
              strokeWidth={11}
              strokeLinecap="round"
              opacity={0.85}
            />
          </G>
        )}
      </G>
      <Path d="M242 22V126M176 74H308" stroke={frame} strokeWidth={5} />

      {/* Exact Wooden Bed Frame & Headboard */}
      <Rect x={18} y={112} width={16} height={122} rx={8} fill="#7a4a2c" />
      <Rect x={24} y={126} width={22} height={70} rx={10} fill="#94603c" />
      <Rect x={24} y={186} width={304} height={26} rx={10} fill="#94603c" />
      <Rect x={38} y={208} width={12} height={28} rx={5} fill="#7a4a2c" />
      <Rect x={306} y={208} width={12} height={28} rx={5} fill="#7a4a2c" />

      {/* Mattress Sheet & Shaded Pillow */}
      <Rect x={36} y={166} width={284} height={28} rx={13} fill={sheet} />
      <Path
        d="M42 166C40 148 52 144 72 146S108 146 110 160 104 172 84 172 44 176 42 166Z"
        fill="#ffffff"
      />
      <Path
        d="M42 166C40 148 52 144 60 145 54 152 54 164 60 172 48 172 43 171 42 166Z"
        fill="#d5d3ee"
      />

      {night ? (
        <G>
          {/* Side-profile peaceful sleeping head */}
          <G transform="translate(84, 137) rotate(-84) scale(1.7)">
            <Path
              d="M-3-12.4C7-13.6 12-6.5 11.8-1.5L14 3 11.4 4.6C11.4 10 8 13 3 13-5 13-11.5 8-12.3 0-12.8-7-9-11.8-3-12.4Z"
              fill="#f0bd95"
            />
            <Path
              d="M11.6-5C11-14 2-17.5-5-15.2-13.5-12.6-16-3-13.6 4.5-12.8 7.5-11 9-8.6 9-8.6 5-6.4 2.5-3 1.2-2.4-3 2-5.4 11.6-5Z"
              fill="#3a3078"
            />
            <Ellipse cx={-2.6} cy={2.8} rx={2.3} ry={3} fill="#dca37b" />
            <Path
              d="M5.5-1.5q2 1.8 4 0.3"
              fill="none"
              stroke="#6b3f2a"
              strokeWidth={1.3}
              strokeLinecap="round"
            />
          </G>
          {/* Mint pajama collar */}
          <Path d="M104 146L128 138 130 168 106 166Z" fill="#5fdcb1" />
          {/* Breathing layered quilt */}
          <Path d={quiltD} fill="#6a5cf5" />
          <Path d={foldD} fill="#a79dfe" />
          <Path d={seamD} fill="none" stroke="#5243e0" strokeWidth={3} strokeLinecap="round" />
          {/* 3 Staggered floating white z's */}
          <SvgText x={Z[0].x} y={Z[0].y} fontSize={15} fontWeight="800" fill="#ffffff" opacity={Z[0].op}>
            z
          </SvgText>
          <SvgText x={Z[1].x} y={Z[1].y} fontSize={20} fontWeight="800" fill="#ffffff" opacity={Z[1].op}>
            z
          </SvgText>
          <SvgText x={Z[2].x} y={Z[2].y} fontSize={26} fontWeight="800" fill="#ffffff" opacity={Z[2].op}>
            z
          </SvgText>
        </G>
      ) : (
        <G>
          {/* Morning sitting stretching person */}
          <Path d={limb([hx, top - 12], [hx, top + 2], 7.5, 8)} fill="#dca37b" />
          <Path
            d={`M${hx - 28} ${n1(top + 6)}Q${hx} ${n1(top - 8)} ${hx + 28} ${n1(top + 6)}L${hx + 24} 176H${hx - 24}Z`}
            fill="#5fdcb1"
          />
          <Path d={arm(L) + arm(R)} fill="#f0bd95" />
          <Path d={sl(L) + sl(R)} fill="#8ff7d5" />

          {/* Exact Morning Head w/ Ears, Brows, Nose & Synced Yawn */}
          <G
            transform={`translate(${hx}, ${n1(top - 34)}) scale(0.78) rotate(${n1(4 * Math.sin(tt * 1.1))})`}
          >
            <Ellipse cx={-23} cy={1} rx={4.6} ry={6.8} fill="#dca37b" />
            <Ellipse cx={23} cy={1} rx={4.6} ry={6.8} fill="#dca37b" />
            <Path
              d="M-22.5-6C-22.5-24-13-31 0-31S22.5-24 22.5-6C22.5 15 12 30 0 30S-22.5 15-22.5-6Z"
              fill="#f0bd95"
            />
            <Path
              d="M-25.5-2C-30-30-17-44 2-44S30-28 25.5-2C23.5-8 21.5-13 18.5-18 7-15-9-16-16.5-22.5-21-17-23.5-10-25.5-2Z"
              fill="#3a3078"
            />
            <Path
              d="M-16-8.5q5.5-3 10.5-0.5M5.5-9q5-2.5 10.5 0.5"
              fill="none"
              stroke="#3a3078"
              strokeWidth={2.2}
              strokeLinecap="round"
            />
            {yawning ? (
              <Path
                d={SHUT}
                fill="none"
                stroke="#2a1d3d"
                strokeWidth={2.3}
                strokeLinecap="round"
              />
            ) : (
              <>
                <Circle cx={-10.5} cy={1} r={2.5} fill="#2a1d3d" />
                <Circle cx={10.5} cy={1} r={2.5} fill="#2a1d3d" />
              </>
            )}
            <Path
              d="M0 1.5L-3.2 10.5Q0 13 3.2 10.5"
              fill="none"
              stroke="#c4875f"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {yawning ? (
              <Path
                d="M-5 18a5 6 0 1 0 10 0 5 6 0 1 0-10 0Z"
                fill="#8a3d35"
                stroke="#a8573f"
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : (
              <Path
                d={SMILE}
                fill="none"
                stroke="#a8573f"
                strokeWidth={2.4}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </G>

          {/* Morning Quilt */}
          <Path
            d="M66 190C70 160 98 152 122 154S206 158 240 164 312 172 318 190Z"
            fill="#6a5cf5"
          />
          <Path
            d="M74 172C84 158 104 153 122 154S158 158 170 160L166 172C130 166 100 166 74 172Z"
            fill="#a79dfe"
          />
          <Path
            d="M196 172c14 4 30 4 42 2M250 180c14 2 28 2 40 1"
            fill="none"
            stroke="#5243e0"
            strokeWidth={3}
            strokeLinecap="round"
          />
        </G>
      )}
    </Svg>
  );
}
