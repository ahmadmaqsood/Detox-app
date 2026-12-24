import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo } from "react-native";
import Svg, {
  Circle,
  Ellipse,
  G,
  Path,
  Rect,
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

const LEGS_D =
  limb([116, 182], [112, 224], 14, 10) +
  limb([112, 224], [112, 256], 10, 7.6) +
  limb([144, 182], [148, 224], 14, 10) +
  limb([148, 224], [148, 256], 10, 7.6);

const SHORTS_D =
  limb([117, 178], [113.5, 210], 16, 14) +
  limb([143, 178], [146.5, 210], 16, 14) +
  limb([117, 176], [143, 176], 15, 15);

const NECK_D = limb([130, 78], [130, 96], 9, 10);

/**
 * 100% verbatim port of prototype `ScaleFigure.dc.html`:
 * - Trapezoidal 3D scale deck w/ LCD at y=277..298 displaying "74.7 kg" cleanly BELOW shoes (y=268)
 * - Exact tapered `limb()` legs/shorts/neck/arms/sleeves, rounded shirt & face with ears/brows/nose/blink
 * - Exact 6s damped overshoot physics (`shown = kg + 3.4 * exp(-1.5*u) * cos(9*u)`) + instant re-settle on `kg` change
 */
export function ScaleFigure({
  kg,
  width = 240,
  height = 304,
  size,
  animated = true,
}: {
  kg: number;
  width?: number;
  height?: number;
  size?: number;
  animated?: boolean;
}) {
  const [reduceMotion, setReduceMotion] = useState(false);
  const tRef = useRef(4.0);
  const pulseStartRef = useRef(0);
  const [t, setT] = useState(4.0);

  useEffect(() => {
    pulseStartRef.current = tRef.current;
  }, [kg]);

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
    if (!animated || reduceMotion) return;
    let rafId = 0;
    let lastDraw = 0;
    let lastTs = Date.now();
    const tick = () => {
      const now = Date.now();
      const dt = Math.min(0.08, (now - lastTs) / 1000);
      lastTs = now;
      if (now - lastDraw >= 33) {
        lastDraw = now;
        tRef.current += dt;
        setT(tRef.current);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [animated, reduceMotion]);

  const still = !animated || reduceMotion;
  const elapsed = Math.max(0, t - pulseStartRef.current);
  const u = still ? 4 : elapsed % 6;
  const damp = Math.exp(-u * 1.5);
  const sway = still ? 0 : 1.6 * Math.sin(t * 1.3);
  const shown = still ? kg : kg + 3.4 * damp * Math.cos(u * 9);
  const dy = still ? 0 : 5 * damp * Math.cos(u * 9);
  const hopY = Math.max(-3, dy * 0.4);
  const headRot = still || u < 1.6 ? 0 : 3 * Math.sin(t);
  const isBlink = !still && t % 3.7 < 0.14;

  const aL: [Vec2, Vec2, Vec2] = [
    [99, 108],
    [82 - sway * 0.5, 146],
    [84 - sway, 182],
  ];
  const aR: [Vec2, Vec2, Vec2] = [
    [161, 108],
    [178 + sway * 0.5, 146],
    [176 + sway, 182],
  ];
  const arm = (q: [Vec2, Vec2, Vec2]) =>
    limb(q[0], q[1], 9.6, 8) + limb(q[1], q[2], 8, 6);
  const sl = (q: [Vec2, Vec2, Vec2]) =>
    limb(q[0], [mix(q[0][0], q[1][0], 0.62), mix(q[0][1], q[1][1], 0.62)], 10.8, 9.6);

  const svgW = size ?? width;
  const svgH = size ? Math.round(size * (330 / 260)) : height;

  return (
    <Svg width={svgW} height={svgH} viewBox="0 0 260 330">
      {/* Floor shadow */}
      <Ellipse cx={130} cy={320} rx={104} ry={8} fill="#05060f" opacity={0.35} />

      {/* Trapezoidal 3D Digital Scale */}
      <Path
        d="M34 292H226L234 308Q236 318 226 318H34Q24 318 26 308Z"
        fill="#c9cbe6"
      />
      <Path
        d="M44 270H216Q226 270 227 280L229 294Q230 302 222 302H38Q30 302 31 294L33 280Q34 270 44 270Z"
        fill="#ffffff"
      />
      {/* LCD cleanly BELOW shoes (y=277..298) with "kg" */}
      <Rect x={86} y={277} width={88} height={21} rx={8} fill="#111725" />
      <SvgText
        x={130}
        y={293}
        textAnchor="middle"
        fontSize="15"
        fontWeight="800"
        fill="#7af1c7"
      >
        {`${shown.toFixed(1)} kg`}
      </SvgText>

      {/* Standing Person */}
      <G transform={`translate(0, ${n1(hopY)})`}>
        <Path d={LEGS_D} fill="#f0bd95" />
        <Path d={SHORTS_D} fill="#6a5cf5" />
        {/* White sneakers ending cleanly at y=268 (9px above LCD!) */}
        <Path
          d="M98 262q0-9 10-9h8q8 0 8 9v6H98ZM136 262q0-9 8-9h8q10 0 10 9v6H136Z"
          fill="#ffffff"
        />
        <Path
          d="M98 266h26M136 266h26"
          stroke="#c3c3de"
          strokeWidth={3}
          strokeLinecap="round"
        />

        <Path d={NECK_D} fill="#dca37b" />
        {/* Rounded tapered mint shirt + hem */}
        <Path
          d="M99 98Q130 84 161 98 167 102 165 112L158 176H102L95 112Q93 102 99 98Z"
          fill="#5fdcb1"
        />
        <Path
          d="M104 172Q130 178 156 172"
          fill="none"
          stroke="#46b991"
          strokeWidth={3}
          strokeLinecap="round"
        />

        {/* Tapered arms & sleeves */}
        <Path d={arm(aL) + arm(aR)} fill="#f0bd95" />
        <Path d={sl(aL) + sl(aR)} fill="#8ff7d5" />

        {/* Exact Head w/ Ears, Hair, Brows, Blink, Nose, Smile */}
        <G transform={`translate(130, 50) rotate(${n1(headRot)})`}>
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
          {isBlink ? (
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
          <Path
            d={SMILE}
            fill="none"
            stroke="#a8573f"
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </G>
      </G>
    </Svg>
  );
}
