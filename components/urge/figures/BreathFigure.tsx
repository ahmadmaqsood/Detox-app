import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  G,
  Line,
  Path,
  Rect,
} from "react-native-svg";

import { lerp, useLoopPhase } from "./useLoopPhase";

export type BreathPhaseKind = "in" | "hold" | "out";

export function BreathFigure({
  size = 180,
  phase: externalPhase,
  fill: externalFill,
  quiet = false,
  paused = false,
}: {
  size?: number;
  phase?: BreathPhaseKind;
  /** 0..1 lung fill amount */
  fill?: number;
  /** Hides airflow lines (for compact plan preview card) */
  quiet?: boolean;
  paused?: boolean;
}) {
  // Autonomous calm loop when not controlled by BreathingStepView
  const autoP = useLoopPhase(quiet ? 5200 : 14000, paused || externalFill !== undefined, 24);
  let phase: BreathPhaseKind = externalPhase ?? "in";
  let fill = externalFill ?? 0;

  if (externalFill === undefined) {
    if (quiet) {
      const s = 0.5 - 0.5 * Math.cos(autoP * Math.PI * 2);
      fill = lerp(0.28, 0.92, s);
      phase = autoP < 0.5 ? "in" : "out";
    } else {
      const sec = autoP * 14;
      if (sec < 4) {
        phase = "in";
        fill = 0.5 - 0.5 * Math.cos((sec / 4) * Math.PI);
      } else if (sec < 8) {
        phase = "hold";
        fill = 1;
      } else {
        phase = "out";
        fill = 0.5 + 0.5 * Math.cos(((sec - 8) / 6) * Math.PI);
      }
    }
  }

  const lungScale = lerp(0.88, 1.06, fill);
  const torsoLift = lerp(2, -4, fill);
  const fillY = lerp(110, 68, fill);
  const flowColor = phase === "out" ? "#8cc6ff" : "#7af1c7";
  const flowOpacity = quiet ? 0 : phase === "hold" ? 0.14 : 0.78;
  const mouthOpen = phase === "out" ? 3.8 : 1.5;

  const streamShift = phase === "out" ? fill * -10 : fill * 10;

  return (
    <Svg width={size} height={size} viewBox="0 0 200 200">
      <Defs>
        <ClipPath id="bfLungsClip">
          <Path d="M95 79 C84 79 77 92 78 106 C79 114 87 116 95 111 Z" />
          <Path d="M105 79 C116 79 123 92 122 106 C121 114 113 116 105 111 Z" />
        </ClipPath>
      </Defs>

      {/* Subtle mat line */}
      <Rect x="34" y="160" width="132" height="5" rx="2.5" fill="#4f4f85" opacity="0.65" />

      {/* Airflow streaks (hidden in quiet preview) */}
      {!quiet && flowOpacity > 0.05 && (
        <G opacity={flowOpacity} stroke={flowColor} strokeWidth={2.5} strokeLinecap="round">
          <Line
            x1={38 + (phase === "out" ? -streamShift : streamShift * 0.6)}
            y1="62"
            x2={64 + (phase === "out" ? -streamShift : streamShift * 0.6)}
            y2="70"
          />
          <Line
            x1={26 + (phase === "out" ? -streamShift : streamShift * 0.8)}
            y1="82"
            x2={56 + (phase === "out" ? -streamShift : streamShift * 0.8)}
            y2="82"
          />
          <Line
            x1={42 + (phase === "out" ? -streamShift : streamShift * 0.5)}
            y1="100"
            x2={62 + (phase === "out" ? -streamShift : streamShift * 0.5)}
            y2="92"
          />
          <Line
            x1={162 - (phase === "out" ? -streamShift : streamShift * 0.6)}
            y1="62"
            x2={136 - (phase === "out" ? -streamShift : streamShift * 0.6)}
            y2="70"
          />
          <Line
            x1={174 - (phase === "out" ? -streamShift : streamShift * 0.8)}
            y1="82"
            x2={144 - (phase === "out" ? -streamShift : streamShift * 0.8)}
            y2="82"
          />
          <Line
            x1={158 - (phase === "out" ? -streamShift : streamShift * 0.5)}
            y1="100"
            x2={138 - (phase === "out" ? -streamShift : streamShift * 0.5)}
            y2="92"
          />
        </G>
      )}

      {/* Crossed legs (shorts + skin) */}
      <Path
        d="M52 156 C52 140 72 134 100 134 C128 134 148 140 148 156 C148 161 136 162 100 162 C64 162 52 161 52 156 Z"
        fill="#6a5cf5"
      />
      <Path d="M62 154 C74 144 92 144 100 152" stroke="#4338b8" strokeWidth="4" strokeLinecap="round" fill="none" />
      <Path d="M138 154 C126 144 108 144 100 152" stroke="#4338b8" strokeWidth="4" strokeLinecap="round" fill="none" />
      <Ellipse cx="68" cy="158" rx="9" ry="5" fill="#dca37b" />
      <Ellipse cx="132" cy="158" rx="9" ry="5" fill="#dca37b" />

      {/* Torso rising gently with breath */}
      <G transform={`translate(0, ${torsoLift.toFixed(2)})`}>
        {/* Arms resting on knees */}
        <Path
          d="M72 80 L55 118 L66 142"
          stroke="#f0bd95"
          strokeWidth="12"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        <Path
          d="M128 80 L145 118 L134 142"
          stroke="#f0bd95"
          strokeWidth="12"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
        {/* Sleeves */}
        <Path d="M74 79 L60 98" stroke="#5fdcb1" strokeWidth="15" strokeLinecap="round" />
        <Path d="M126 79 L140 98" stroke="#5fdcb1" strokeWidth="15" strokeLinecap="round" />
        {/* Hands resting calmly */}
        <Circle cx="65" cy="144" r="6" fill="#dca37b" />
        <Circle cx="135" cy="144" r="6" fill="#dca37b" />

        {/* Shirt torso */}
        <Path
          d="M72 72 C72 67 80 65 100 65 C120 65 128 67 128 72 L123 136 L77 136 Z"
          fill="#5fdcb1"
        />

        {/* Animated Lungs inside chest */}
        <G
          transform={`translate(100, 96) scale(${lungScale.toFixed(3)}) translate(-100, -96)`}
        >
          {/* Trachea */}
          <Line x1="100" y1="62" x2="100" y2="83" stroke="#e9fff6" strokeWidth="4" strokeLinecap="round" />
          <Line x1="100" y1="81" x2="90" y2="90" stroke="#e9fff6" strokeWidth="2.8" strokeLinecap="round" />
          <Line x1="100" y1="81" x2="110" y2="90" stroke="#e9fff6" strokeWidth="2.8" strokeLinecap="round" />

          {/* Lung silhouette backing */}
          <Path
            d="M95 79 C84 79 77 92 78 106 C79 114 87 116 95 111 Z"
            fill="#1f3b3a"
            opacity="0.55"
          />
          <Path
            d="M105 79 C116 79 123 92 122 106 C121 114 113 116 105 111 Z"
            fill="#1f3b3a"
            opacity="0.55"
          />

          {/* Animated glowing lung fill */}
          <G clipPath="url(#bfLungsClip)">
            <Rect
              x="74"
              y={fillY.toFixed(2)}
              width="52"
              height="52"
              fill={phase === "hold" ? "#b7aeff" : phase === "out" ? "#8cc6ff" : "#b4f8e0"}
              opacity="0.92"
            />
          </G>
        </G>

        {/* Neck */}
        <Rect x="92" y="54" width="16" height="14" rx="5" fill="#dca37b" />

        {/* Ears */}
        <Circle cx="79" cy="40" r="4.5" fill="#dca37b" />
        <Circle cx="121" cy="40" r="4.5" fill="#dca37b" />

        {/* Head */}
        <Ellipse cx="100" cy="39" rx="20" ry="22" fill="#f0bd95" />

        {/* Hair */}
        <Path
          d="M80 35 C79 17 90 12 100 12 C110 12 121 17 120 35 C115 26 108 24 100 24 C92 24 85 26 80 35 Z"
          fill="#3a3078"
        />

        {/* Peaceful closed eyes */}
        <Path
          d="M88 39 Q92 42 96 39"
          stroke="#3a3078"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />
        <Path
          d="M104 39 Q108 42 112 39"
          stroke="#3a3078"
          strokeWidth="2.2"
          strokeLinecap="round"
          fill="none"
        />

        {/* Nose + Breathing mouth */}
        <Path d="M100 41 L99 46 L101 46" stroke="#c68b66" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        <Ellipse cx="100" cy="51.5" rx={mouthOpen === 3.8 ? 4 : 3.2} ry={mouthOpen / 2} fill="#3a3078" opacity="0.72" />
      </G>
    </Svg>
  );
}

