import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

import { useLoopPhase } from "@/components/urge/figures/useLoopPhase";
import type { DishVisualKind } from "@/lib/health/types";

export function DishFigure({
  kind = "plate",
  size = 64,
  animated = true,
  darkBg = false,
}: {
  kind?: DishVisualKind;
  size?: number;
  animated?: boolean;
  darkBg?: boolean;
}) {
  const p = useLoopPhase(3200, !animated, 20);
  const bob = animated ? Math.sin(p * Math.PI * 2) * 2.2 : 0;
  const steamY1 = animated ? -(p * 12) : -4;
  const steamY2 = animated ? -(((p + 0.45) % 1) * 12) : -6;
  const steamOp1 = animated ? Math.sin(p * Math.PI) * 0.72 : 0.45;
  const steamOp2 = animated ? Math.sin(((p + 0.45) % 1) * Math.PI) * 0.6 : 0.35;
  const steamColor = darkBg ? "#C9C3FF" : "#9CA3AF";
  const isWarm = kind === "oats" || kind === "rice_daal" || kind === "coffee" || kind === "chicken_roti" || kind === "biryani" || kind === "plate";

  return (
    <Svg width={size} height={size} viewBox="0 0 80 80">
      {/* Subtle rising steam for warm meals */}
      {isWarm && (
        <G stroke={steamColor} strokeWidth={2.2} strokeLinecap="round" fill="none">
          <Path
            d={`M31 ${27 + steamY1} C28 ${22 + steamY1} 34 ${17 + steamY1} 31 ${12 + steamY1}`}
            opacity={steamOp1}
          />
          <Path
            d={`M43 ${25 + steamY2} C40 ${20 + steamY2} 46 ${15 + steamY2} 43 ${10 + steamY2}`}
            opacity={steamOp2}
          />
          <Path
            d={`M53 ${28 + steamY1 * 0.8} C50 ${23 + steamY1 * 0.8} 56 ${18 + steamY1 * 0.8} 53 ${13 + steamY1 * 0.8}`}
            opacity={steamOp1 * 0.75}
          />
        </G>
      )}

      <G transform={`translate(0, ${bob.toFixed(2)})`}>
        {kind === "coffee" ? (
          <G>
            <Path d="M56 38 C64 38 64 52 56 52" stroke="#4F3EEF" strokeWidth={4} fill="none" strokeLinecap="round" />
            <Rect x="22" y="32" width="34" height="28" rx="8" fill="#4F3EEF" />
            <Ellipse cx="39" cy="34" rx="15" ry="4" fill="#3B251E" />
            <Rect x="18" y="61" width="42" height="5" rx="2.5" fill={darkBg ? "#3B3C6E" : "#D1D5DB"} />
          </G>
        ) : kind === "banana" ? (
          <G>
            <Ellipse cx="40" cy="60" rx="24" ry="6" fill={darkBg ? "#2F315D" : "#E5E7EB"} />
            <Path
              d="M22 44 C26 58 48 61 60 40 C62 36 58 32 54 36 C46 47 32 49 27 38 C24 34 20 38 22 44 Z"
              fill="#FFC061"
              stroke="#D99429"
              strokeWidth={1.8}
            />
            <Path d="M55 34 L59 30" stroke="#78350F" strokeWidth={3} strokeLinecap="round" />
          </G>
        ) : kind === "eggs" ? (
          <G>
            <Ellipse cx="40" cy="54" rx="28" ry="12" fill={darkBg ? "#2F315D" : "#E5E7EB"} />
            <Ellipse cx="33" cy="48" rx="12" ry="9" fill="#FFFFFF" stroke="#D1D5DB" strokeWidth={1.5} />
            <Circle cx="33" cy="47" r="5" fill="#FFC061" />
            <Ellipse cx="50" cy="50" rx="12" ry="9" fill="#FFFFFF" stroke="#D1D5DB" strokeWidth={1.5} />
            <Circle cx="50" cy="49" r="5" fill="#FFC061" />
          </G>
        ) : kind === "oats" ? (
          <G>
            <Path d="M14 42 C14 62 66 62 66 42 Z" fill="#4F3EEF" />
            <Ellipse cx="40" cy="42" rx="26" ry="8" fill="#FDE6C4" />
            <Circle cx="31" cy="41" r="2.2" fill="#D99429" />
            <Circle cx="41" cy="39" r="2.4" fill="#B45309" />
            <Circle cx="49" cy="42" r="2.2" fill="#D99429" />
            <Path d="M35 44 C38 41 44 41 47 44" stroke="#F59E0B" strokeWidth={2.5} strokeLinecap="round" fill="none" />
          </G>
        ) : kind === "rice_daal" ? (
          <G>
            <Path d="M13 42 C13 62 67 62 67 42 Z" fill="#1F2937" />
            <Ellipse cx="40" cy="42" rx="27" ry="9" fill="#FFFFFF" />
            {/* Daal half */}
            <Path d="M40 33 A27 9 0 0 1 67 42 A27 9 0 0 1 40 51 Z" fill="#FFC061" />
            {/* Rice dots */}
            <Circle cx="28" cy="40" r="1.5" fill="#E5E7EB" />
            <Circle cx="34" cy="44" r="1.6" fill="#E5E7EB" />
            <Circle cx="24" cy="44" r="1.4" fill="#E5E7EB" />
            {/* Garnish herb */}
            <Circle cx="52" cy="41" r="2.5" fill="#069166" />
          </G>
        ) : kind === "biryani" ? (
          <G>
            <Ellipse cx="40" cy="54" rx="29" ry="12" fill={darkBg ? "#0b0e1d" : "#cfd3e6"} opacity={darkBg ? 0.35 : 0.7} />
            <Ellipse cx="40" cy="50" rx="27" ry="10.5" fill="#ffffff" />
            <Path d="M16 49 C16 30 64 30 64 49 Z" fill="#f0a83a" />
            <Path d="M16 49 C16 34 34 31 38 49 Z" fill="#d98922" />
            {/* Chicken piece & coriander */}
            <Ellipse cx="45" cy="43" rx="8" ry="5" fill="#a65a2a" />
            <Path d="M40 42 L48 41" stroke="#d58a50" strokeWidth={2.5} strokeLinecap="round" />
            <Circle cx="28" cy="41" r="2.2" fill="#57b04d" />
            <Circle cx="52" cy="46" r="2" fill="#57b04d" />
            <Path d="M26 45 L30 44 M34 39 L37 40 M50 38 L53 40" stroke="#fff0cf" strokeWidth={2} strokeLinecap="round" />
          </G>
        ) : kind === "chicken_roti" ? (
          <G>
            <Ellipse cx="40" cy="52" rx="29" ry="13" fill={darkBg ? "#2F315D" : "#E5E7EB"} />
            <Ellipse cx="40" cy="50" rx="26" ry="11" fill="#FFFFFF" />
            {/* Chapati stack */}
            <Ellipse cx="29" cy="48" rx="11" ry="6.5" fill="#E2B170" stroke="#C68B46" strokeWidth={1.2} />
            {/* Chicken fillet */}
            <Ellipse cx="49" cy="49" rx="12" ry="7" fill="#D97757" />
            <Path d="M43 46 L46 52 M49 45 L52 52 M54 46 L56 51" stroke="#9A3412" strokeWidth={1.4} strokeLinecap="round" opacity={0.65} />
            {/* Mint garnish */}
            <Circle cx="38" cy="42" r="3" fill="#7AF1C7" />
          </G>
        ) : (
          <G>
            <Ellipse cx="40" cy="53" rx="28" ry="12" fill={darkBg ? "#2F315D" : "#E5E7EB"} />
            <Ellipse cx="40" cy="50" rx="25" ry="10" fill="#FFFFFF" />
            <Circle cx="31" cy="48" r="6" fill="#7AF1C7" />
            <Circle cx="44" cy="47" r="7" fill="#FFC061" />
            <Circle cx="53" cy="50" r="5" fill="#FFAB99" />
          </G>
        )}
      </G>
    </Svg>
  );
}

