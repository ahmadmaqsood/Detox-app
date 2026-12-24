import Svg, { Circle, Ellipse, G, Line, Path, Rect } from "react-native-svg";

import { useLoopPhase } from "@/components/urge/figures/useLoopPhase";

/**
 * 1:1 port of prototype `Coach.dc.html`:
 * - Blink 140 ms every 3.7 s
 * - Head bob ±1.5 px (period 2.86 s) & tilt ±3° (period 5.71 s)
 * - Whistle swing ±4° (period 2.99 s)
 * - Open talking mouth when `talk > 0.12`
 * - Exact colors: cap #7af1c7 / brim #46c79d, beard #2b2140, jersey #6a5cf5, whistle #ffc061
 */
export function CoachFigure({
  size = 56,
  talking = false,
}: {
  size?: number;
  talking?: boolean;
}) {
  // Continuous 37s phase mapped to seconds
  const phase = useLoopPhase(37_000, false, 24);
  const t = phase * 37 + 1.0;

  const isBlink = ((t + 0.6) % 3.7) < 0.14;
  const bob = 1.5 * Math.sin(t * 2.2);
  const tilt = 3 * Math.sin(t * 1.1);
  const whistleRot = 4 * Math.sin(t * 2.1);
  const talkVal = talking
    ? Math.max(0, Math.sin(t * 9) * Math.sin(t * 2.3 + 1))
    : 0;

  return (
    <Svg width={size} height={size} viewBox="0 0 240 240">
      {/* Indigo bust disc */}
      <Circle cx="120" cy="120" r="110" fill="#4f3eef" />

      {/* Jersey shoulders & sleeves */}
      <Path
        d="M52 214 C56 164 82 150 120 150 C158 150 184 164 188 214 C170 226 146 230 120 230 C94 230 70 226 52 214 Z"
        fill="#6a5cf5"
      />
      <Path d="M62 178 L78 164" stroke="#8f84fb" strokeWidth={12} strokeLinecap="round" opacity={0.55} />
      <Path d="M178 178 L162 164" stroke="#8f84fb" strokeWidth={12} strokeLinecap="round" opacity={0.55} />

      {/* Swinging Lanyard & Whistle */}
      <G transform={`rotate(${whistleRot.toFixed(2)}, 120, 165)`}>
        <Line x1="100" y1="152" x2="120" y2="184" stroke="#7af1c7" strokeWidth={3.4} strokeLinecap="round" />
        <Line x1="140" y1="152" x2="120" y2="184" stroke="#7af1c7" strokeWidth={3.4} strokeLinecap="round" />
        <Circle cx="120" cy="190" r="10" fill="#ffc061" />
        <Rect x="120" y="182" width="12" height="7" rx="3" fill="#ffc061" />
        <Circle cx="120" cy="190" r="3" fill="#a86a00" />
      </G>

      {/* Head w/ bob & tilt */}
      <G
        transform={`translate(120, ${(98 + bob).toFixed(2)}) rotate(${tilt.toFixed(2)}) scale(1.15)`}
      >
        {/* Neck */}
        <Rect x="-10" y="28" width="20" height="22" rx="8" fill="#dca37b" />
        {/* Ears */}
        <Circle cx="-29" cy="4" r="6.5" fill="#dca37b" />
        <Circle cx="29" cy="4" r="6.5" fill="#dca37b" />
        {/* Face */}
        <Ellipse cx="0" cy="4" rx="28" ry="30" fill="#f0bd95" />
        {/* Beard */}
        <Path
          d="M-26 8 C-25 32 25 32 26 8 C20 18 10 21 0 21 C-10 21 -20 18 -26 8 Z"
          fill="#2b2140"
        />
        {/* Mint Cap & Brim */}
        <Path
          d="M-28 -10 C-26 -38 26 -38 28 -10 Z"
          fill="#7af1c7"
        />
        <Rect x="-32" y="-12" width="64" height="8" rx="4" fill="#46c79d" />
        {/* Nose */}
        <Path d="M0 4 L-2 11 L2 11" stroke="#c4875f" strokeWidth={2} fill="none" strokeLinecap="round" />

        {/* Blinking Eyes */}
        {isBlink ? (
          <G stroke="#2a1d3d" strokeWidth={2.3} fill="none" strokeLinecap="round">
            <Path d="M-15.5 0 Q-10.3 4 -5.1 0" />
            <Path d="M5.1 0 Q10.3 4 15.5 0" />
          </G>
        ) : (
          <G fill="#2a1d3d">
            <Circle cx="-10.5" cy="1" r="2.8" />
            <Circle cx="10.5" cy="1" r="2.8" />
          </G>
        )}

        {/* Talking mouth vs calm smile */}
        {talkVal > 0.12 ? (
          <Ellipse cx="0" cy="19.5" rx={7} ry={Math.max(2, talkVal * 9)} fill="#6d2b25" />
        ) : (
          <Path d="M-7 19.5 Q0 24.5 7 19.5" stroke="#a8573f" strokeWidth={2.4} fill="none" strokeLinecap="round" />
        )}
      </G>
    </Svg>
  );
}
