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
} from "react-native-svg";

/**
 * 1:1 port of prototype `Hydrate.dc.html`:
 * - Exponential level chase (`shown += (goal - shown) * 0.055`)
 * - Slosh impulse on add (`kick = 1`, `kick *= 0.985`, `amp = 4 + 7 * kick`)
 * - Dual sine waves (speed 2.4 rad/s, back #a5d3ff offset -3px, front #58b3ff -> #2f6fe6)
 * - 9 rising bubbles with horizontal wobble
 * - Gravity water droplet visible only while `kick > 0.25`
 */
export function HydrateFigure({
  progress,
  size = 180,
  animated = true,
  dropActive = false,
}: {
  progress: number;
  size?: number;
  animated?: boolean;
  dropActive?: boolean;
}) {
  const goalRef = useRef(Math.max(0, Math.min(1, progress)));
  const shownRef = useRef(Math.max(0, Math.min(1, progress)));
  const kickRef = useRef(0);
  const tRef = useRef(1.0);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [frame, setFrame] = useState({ t: 1.0, shown: goalRef.current, kick: 0 });

  useEffect(() => {
    const nextGoal = Math.max(0, Math.min(1, progress));
    if (nextGoal > shownRef.current + 0.004 || dropActive) {
      kickRef.current = 1;
    }
    goalRef.current = nextGoal;
  }, [progress, dropActive]);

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
    if (!animated || reduceMotion) {
      shownRef.current = goalRef.current;
      setFrame({ t: 1.0, shown: goalRef.current, kick: 0 });
      return;
    }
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
        shownRef.current += (goalRef.current - shownRef.current) * 0.055;
        kickRef.current *= 0.985;
        if (kickRef.current < 0.01) kickRef.current = 0;
        setFrame({
          t: tRef.current,
          shown: shownRef.current,
          kick: kickRef.current,
        });
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [animated, reduceMotion]);

  const { t, shown, kick } = frame;
  const waterY = 308 + (14 - 308) * Math.max(0.03, Math.min(1, shown));
  const amp = 4 + 7 * kick;

  const makeWave = (ph: number, k: number) => {
    let d = `M 20 ${(waterY + amp * k * Math.sin(20 / 24 + t * 2.4 + ph) - (k < 1 ? 3 : 0)).toFixed(1)}`;
    for (let x = 30; x <= 200; x += 10) {
      const y = waterY + amp * k * Math.sin(x / 24 + t * 2.4 + ph) - (k < 1 ? 3 : 0);
      d += ` L ${x} ${y.toFixed(1)}`;
    }
    return d + " L 200 326 L 20 326 Z";
  };

  // Droplet visible while sloshing (kick > 0.25)
  const showDrop = kick > 0.25;
  const fDrop = (t * 0.9) % 1;
  const dropY = -34 + (6 - -34) * (fDrop * fDrop);

  return (
    <Svg width={size} height={size * 1.45} viewBox="0 0 220 326">
      <Defs>
        <LinearGradient id="hydFrontGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#58b3ff" />
          <Stop offset="100%" stopColor="#2f6fe6" />
        </LinearGradient>
        <ClipPath id="hydClip">
          <Path d="M110 18 C88 18 72 34 72 56 C72 68 76 77 81 84 C55 94 42 118 42 146 L42 206 C42 216 54 220 60 212 L68 188 L68 294 C68 308 82 312 92 312 C102 312 106 306 108 294 L110 232 L112 294 C114 306 118 312 128 312 C138 312 152 308 152 294 L152 188 L160 212 C166 220 178 216 178 206 L178 146 C178 118 165 94 139 84 C144 77 148 68 148 56 C148 34 132 18 110 18 Z" />
        </ClipPath>
      </Defs>

      {/* Floor shadow */}
      <Ellipse cx="110" cy="316" rx="58" ry="6" fill="#0b0e1d" opacity={0.12} />

      {/* Falling gravity droplet (only while kick > 0.25) */}
      {showDrop && (
        <Path
          d={`M110 ${dropY - 12} C104 ${dropY - 2} 102 ${dropY + 4} 110 ${dropY + 8} C118 ${dropY + 4} 116 ${dropY - 2} 110 ${dropY - 12} Z`}
          fill="#58b3ff"
          opacity={Math.min(1, kick)}
        />
      )}

      {/* Interior backing */}
      <Path
        d="M110 18 C88 18 72 34 72 56 C72 68 76 77 81 84 C55 94 42 118 42 146 L42 206 C42 216 54 220 60 212 L68 188 L68 294 C68 308 82 312 92 312 C102 312 106 306 108 294 L110 232 L112 294 C114 306 118 312 128 312 C138 312 152 308 152 294 L152 188 L160 212 C166 220 178 216 178 206 L178 146 C178 118 165 94 139 84 C144 77 148 68 148 56 C148 34 132 18 110 18 Z"
        fill="#e6eefc"
      />

      {/* Clipped water waves & 9 bubbles */}
      <G clipPath="url(#hydClip)">
        <Path d={makeWave(2.2, 0.9)} fill="#a5d3ff" />
        <Path d={makeWave(0, 1)} fill="url(#hydFrontGrad)" />

        {/* 9 rising bubbles w/ horizontal wobble */}
        {animated && !reduceMotion && (
          <G stroke="#ffffff" strokeWidth={5} strokeLinecap="round" opacity={0.6}>
            {Array.from({ length: 9 }).map((_, k) => {
              const u = (t * (0.16 + (k % 3) * 0.05) + k * 0.23) % 1;
              const by = 300 + (waterY + 10 - 300) * u;
              const bx = 62 + ((k * 41) % 96) + 4 * Math.sin(t * 2 + k);
              return <Circle key={k} cx={bx} cy={by} r={0.5} />;
            })}
          </G>
        )}

        {/* Specular highlight */}
        <Path d="M62 110 L62 178" stroke="#ffffff" strokeWidth={6} strokeLinecap="round" opacity={0.75} />
      </G>

      {/* Outer silhouette stroke */}
      <Path
        d="M110 18 C88 18 72 34 72 56 C72 68 76 77 81 84 C55 94 42 118 42 146 L42 206 C42 216 54 220 60 212 L68 188 L68 294 C68 308 82 312 92 312 C102 312 106 306 108 294 L110 232 L112 294 C114 306 118 312 128 312 C138 312 152 308 152 294 L152 188 L160 212 C166 220 178 216 178 206 L178 146 C178 118 165 94 139 84 C144 77 148 68 148 56 C148 34 132 18 110 18 Z"
        fill="none"
        stroke="#b9c9ee"
        strokeWidth={7}
      />
    </Svg>
  );
}
