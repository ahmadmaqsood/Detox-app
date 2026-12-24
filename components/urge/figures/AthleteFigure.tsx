import Svg, { Circle, G, Line, Path, Rect } from "react-native-svg";

import { lerp, useLoopPhase } from "./useLoopPhase";

export type AthleteMove = "pushups" | "squats" | "walk";

export function AthleteFigure({
  move,
  size = 180,
  paused = false,
  onRepPhase,
}: {
  move: AthleteMove;
  size?: number;
  paused?: boolean;
  onRepPhase?: (goingDown: boolean) => void;
}) {
  const period = move === "pushups" ? 2600 : move === "squats" ? 2900 : 1150;
  const p = useLoopPhase(period, paused, 28);

  // Smooth down/up wave (0 = top/standing, 1 = bottom/lowest point)
  const wave = 0.5 - 0.5 * Math.cos(p * Math.PI * 2);

  if (move === "pushups") {
    // Ground y = 132. Feet fixed on left; hands fixed on right.
    const footX = 36;
    const footY = 128;
    const handX = 148;
    const handY = 128;

    const shoulderY = lerp(74, 108, wave);
    const shoulderX = lerp(138, 144, wave);
    const hipY = lerp(94, 118, wave);
    const hipX = lerp(86, 90, wave);
    const kneeX = lerp(60, 62, wave);
    const kneeY = lerp(111, 123, wave);
    const elbowX = lerp(143, 134, wave);
    const elbowY = lerp(101, 114, wave);
    const headX = shoulderX + 18;
    const headY = shoulderY - 8;

    if (onRepPhase && Math.abs(p - 0.25) < 0.04) {
      // consumer can derive via parent timer if preferred
    }

    return (
      <Svg width={size} height={size * 0.85} viewBox="0 0 200 170">
        {/* Floor line */}
        <Rect x="22" y="132" width="156" height="4.5" rx="2.25" fill="#4f4f85" opacity="0.7" />

        {/* Back leg & shoe */}
        <Line x1={hipX} y1={hipY} x2={kneeX} y2={kneeY} stroke="#4338b8" strokeWidth="11" strokeLinecap="round" />
        <Line x1={kneeX} y1={kneeY} x2={footX} y2={footY} stroke="#c68b66" strokeWidth="9" strokeLinecap="round" />
        <Rect x={footX - 6} y={footY - 9} width="9" height="15" rx="4" fill="#d9d9ee" />

        {/* Front leg & shoe */}
        <Line x1={hipX + 2} y1={hipY} x2={kneeX + 2} y2={kneeY} stroke="#6a5cf5" strokeWidth="12" strokeLinecap="round" />
        <Line x1={kneeX + 2} y1={kneeY} x2={footX + 3} y2={footY} stroke="#f0bd95" strokeWidth="9.5" strokeLinecap="round" />
        <Rect x={footX - 3} y={footY - 9} width="10" height="15" rx="4.5" fill="#ffffff" />

        {/* Back arm */}
        <Line x1={shoulderX - 4} y1={shoulderY + 2} x2={elbowX - 6} y2={elbowY + 2} stroke="#dca37b" strokeWidth="8.5" strokeLinecap="round" />
        <Line x1={elbowX - 6} y1={elbowY + 2} x2={handX - 5} y2={handY} stroke="#dca37b" strokeWidth="8" strokeLinecap="round" />

        {/* Torso (green shirt) */}
        <Line
          x1={hipX + 4}
          y1={hipY}
          x2={shoulderX}
          y2={shoulderY}
          stroke="#5fdcb1"
          strokeWidth="22"
          strokeLinecap="round"
        />

        {/* Shorts band */}
        <Line
          x1={hipX - 4}
          y1={hipY + 3}
          x2={hipX + 16}
          y2={lerp(hipY - 6, hipY - 2, wave)}
          stroke="#6a5cf5"
          strokeWidth="17"
          strokeLinecap="round"
        />

        {/* Front arm */}
        <Line x1={shoulderX} y1={shoulderY + 3} x2={elbowX} y2={elbowY} stroke="#f0bd95" strokeWidth="9.5" strokeLinecap="round" />
        <Line x1={elbowX} y1={elbowY} x2={handX} y2={handY} stroke="#f0bd95" strokeWidth="9" strokeLinecap="round" />

        {/* Head & Hair */}
        <Circle cx={headX} cy={headY} r="13" fill="#f0bd95" />
        <Path
          d={`M${headX - 11} ${headY - 4} C${headX - 8} ${headY - 17} ${headX + 8} ${headY - 17} ${headX + 13} ${headY - 5} Z`}
          fill="#3a3078"
        />
      </Svg>
    );
  }

  if (move === "squats") {
    // Side view facing right; feet stay flat on y=154
    const footX = 104;
    const footY = 154;
    const hipX = lerp(98, 66, wave);
    const hipY = lerp(92, 120, wave);
    const kneeX = lerp(104, 124, wave);
    const kneeY = lerp(124, 122, wave);
    const shoulderX = lerp(99, 102, wave);
    const shoulderY = lerp(52, 82, wave);
    const elbowX = lerp(102, 124, wave);
    const elbowY = lerp(74, 80, wave);
    const handX = lerp(105, 148, wave);
    const handY = lerp(94, 78, wave);
    const headX = shoulderX + lerp(1, 7, wave);
    const headY = shoulderY - 16;

    return (
      <Svg width={size} height={size} viewBox="0 0 200 180">
        {/* Floor */}
        <Rect x="42" y="156" width="116" height="4.5" rx="2.25" fill="#4f4f85" opacity="0.7" />

        {/* Back leg */}
        <Line x1={hipX - 4} y1={hipY} x2={kneeX - 5} y2={kneeY} stroke="#4338b8" strokeWidth="14" strokeLinecap="round" />
        <Line x1={kneeX - 5} y1={kneeY} x2={footX - 6} y2={footY} stroke="#dca37b" strokeWidth="10" strokeLinecap="round" />
        <Rect x={footX - 14} y={footY - 4} width="24" height="8" rx="4" fill="#d9d9ee" />

        {/* Front leg */}
        <Line x1={hipX} y1={hipY} x2={kneeX} y2={kneeY} stroke="#6a5cf5" strokeWidth="15" strokeLinecap="round" />
        <Line x1={kneeX} y1={kneeY} x2={footX} y2={footY} stroke="#f0bd95" strokeWidth="10.5" strokeLinecap="round" />
        <Rect x={footX - 8} y={footY - 4} width="26" height="8.5" rx="4.2" fill="#ffffff" />

        {/* Torso */}
        <Line
          x1={hipX}
          y1={hipY - 4}
          x2={shoulderX}
          y2={shoulderY}
          stroke="#5fdcb1"
          strokeWidth="22"
          strokeLinecap="round"
        />

        {/* Shorts top */}
        <Line
          x1={hipX - 2}
          y1={hipY}
          x2={lerp(hipX + 1, hipX + 6, wave)}
          y2={hipY + 8}
          stroke="#6a5cf5"
          strokeWidth="17"
          strokeLinecap="round"
        />

        {/* Arm extended forward on squat */}
        <Line x1={shoulderX + 2} y1={shoulderY + 2} x2={elbowX} y2={elbowY} stroke="#f0bd95" strokeWidth="9.5" strokeLinecap="round" />
        <Line x1={elbowX} y1={elbowY} x2={handX} y2={handY} stroke="#f0bd95" strokeWidth="9" strokeLinecap="round" />

        {/* Head */}
        <Circle cx={headX} cy={headY} r="13.5" fill="#f0bd95" />
        <Path
          d={`M${headX - 13} ${headY - 2} C${headX - 12} ${headY - 17} ${headX + 11} ${headY - 17} ${headX + 13} ${headY - 5} C${headX + 6} ${headY - 9} ${headX - 4} ${headY - 8} ${headX - 13} ${headY - 2} Z`}
          fill="#3a3078"
        />
      </Svg>
    );
  }

  // WALK cycle facing right
  const swing = Math.sin(p * Math.PI * 2);
  const bob = Math.abs(Math.cos(p * Math.PI * 2)) * 4;
  const hipX = 98;
  const hipY = 92 - bob;
  const shoulderX = 100;
  const shoulderY = 54 - bob;

  const leg1X = hipX + swing * 22;
  const leg1KneeX = hipX + swing * 12 + 4;
  const leg1KneeY = hipY + 32;
  const leg1FootY = 152 - Math.max(0, swing) * 5;

  const leg2X = hipX - swing * 22;
  const leg2KneeX = hipX - swing * 12 + 4;
  const leg2KneeY = hipY + 32;
  const leg2FootY = 152 - Math.max(0, -swing) * 5;

  const arm1X = shoulderX - swing * 22;
  const arm2X = shoulderX + swing * 22;
  const headX = shoulderX + 2;
  const headY = shoulderY - 16;

  return (
    <Svg width={size} height={size} viewBox="0 0 200 180">
      {/* Ground line */}
      <Rect x="40" y="156" width="120" height="4.5" rx="2.25" fill="#4f4f85" opacity="0.7" />

      {/* Subtle lavender motion streaks behind walker */}
      <G stroke="#a79dfe" strokeWidth="3" strokeLinecap="round" opacity={0.42}>
        <Line x1={38 + (p * 12) % 10} y1="78" x2={56 + (p * 12) % 10} y2="78" />
        <Line x1={32 + (p * 14) % 10} y1="96" x2={52 + (p * 14) % 10} y2="96" />
        <Line x1={42 + (p * 10) % 10} y1="114" x2={58 + (p * 10) % 10} y2="114" />
      </G>

      {/* Back arm */}
      <Line x1={shoulderX} y1={shoulderY + 2} x2={arm2X} y2={shoulderY + 34} stroke="#dca37b" strokeWidth="8.5" strokeLinecap="round" />

      {/* Back leg */}
      <Line x1={hipX} y1={hipY} x2={leg2KneeX} y2={leg2KneeY} stroke="#4338b8" strokeWidth="13" strokeLinecap="round" />
      <Line x1={leg2KneeX} y1={leg2KneeY} x2={leg2X} y2={leg2FootY} stroke="#dca37b" strokeWidth="10" strokeLinecap="round" />
      <Rect x={leg2X - 8} y={leg2FootY - 4} width="24" height="8.5" rx="4.2" fill="#d9d9ee" />

      {/* Front leg */}
      <Line x1={hipX} y1={hipY} x2={leg1KneeX} y2={leg1KneeY} stroke="#6a5cf5" strokeWidth="14" strokeLinecap="round" />
      <Line x1={leg1KneeX} y1={leg1KneeY} x2={leg1X} y2={leg1FootY} stroke="#f0bd95" strokeWidth="10.5" strokeLinecap="round" />
      <Rect x={leg1X - 8} y={leg1FootY - 4} width="24" height="8.5" rx="4.2" fill="#ffffff" />

      {/* Torso */}
      <Line
        x1={hipX}
        y1={hipY - 4}
        x2={shoulderX}
        y2={shoulderY}
        stroke="#5fdcb1"
        strokeWidth="22"
        strokeLinecap="round"
      />

      {/* Front arm */}
      <Line x1={shoulderX + 1} y1={shoulderY + 2} x2={arm1X} y2={shoulderY + 34} stroke="#f0bd95" strokeWidth="9.5" strokeLinecap="round" />

      {/* Head */}
      <Circle cx={headX} cy={headY} r="13.5" fill="#f0bd95" />
      <Path
        d={`M${headX - 13} ${headY - 2} C${headX - 12} ${headY - 17} ${headX + 11} ${headY - 17} ${headX + 13} ${headY - 5} C${headX + 6} ${headY - 9} ${headX - 4} ${headY - 8} ${headX - 13} ${headY - 2} Z`}
        fill="#3a3078"
      />
    </Svg>
  );
}

