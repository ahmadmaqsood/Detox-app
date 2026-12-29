import { StyleSheet, View } from "react-native";
import Svg, { G, Path } from "react-native-svg";

import { useLoopPhase } from "@/components/urge/figures/useLoopPhase";
import { DISH_IS_WARM, DISH_PASTEL_BG } from "@/lib/health/dishVisualResolver";
import type { DishVisualKind } from "@/lib/health/types";
import { FreshMealsArt } from "./mealArt/FreshMealsArt";
import { HotMealsArt } from "./mealArt/HotMealsArt";

function Sparkle({
  cx,
  cy,
  r,
  opacity,
  color,
}: {
  cx: number;
  cy: number;
  r: number;
  opacity: number;
  color: string;
}) {
  if (opacity <= 0.04 || r <= 0.2) return null;
  const d = `M${cx} ${cy - r} Q${cx} ${cy} ${cx + r} ${cy} Q${cx} ${cy} ${cx} ${cy + r} Q${cx} ${cy} ${cx - r} ${cy} Q${cx} ${cy} ${cx} ${cy - r} Z`;
  return <Path d={d} fill={color} opacity={opacity} />;
}

/**
 * Pixel-perfect 14-item animated Meal GIF Library renderer:
 * Tea, Coffee, Biryani, Eggs, Banana, Apple, Orange, Strawberry, Mango,
 * Oats, Daal chawal, Chicken roti & salad, Chocolate pudding, Pasta (+ Plate).
 * Includes smooth bobbing, rising undulating steam for warm dishes,
 * 3 twinkling 4-point sparkles, and optional exact soft pastel tile backdrop (`withTile`).
 */
export function DishFigure({
  kind = "plate",
  size = 64,
  animated = true,
  darkBg = false,
  withTile = false,
}: {
  kind?: DishVisualKind;
  size?: number;
  animated?: boolean;
  darkBg?: boolean;
  withTile?: boolean;
}) {
  const p = useLoopPhase(3200, !animated, 24);
  const bob = animated ? Math.sin(p * Math.PI * 2) * 2.2 : 0;

  // Undulating rising steam wisps for warm dishes
  const s1 = animated ? p : 0.35;
  const s2 = animated ? (p + 0.48) % 1 : 0.65;
  const steamY1 = -(s1 * 16);
  const steamY2 = -(s2 * 16);
  const steamOp1 = animated ? Math.sin(s1 * Math.PI) * 0.85 : 0.55;
  const steamOp2 = animated ? Math.sin(s2 * Math.PI) * 0.72 : 0.45;
  const steamColor = darkBg ? "#dcd8ff" : "#ffffff";
  const steamFallback = darkBg ? "#dcd8ff" : "#cfd5e6";
  const isWarm = DISH_IS_WARM[kind] ?? true;

  // 3 staggered twinkling 4-point sparkles
  const sp1 = animated ? 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(p * Math.PI * 2), 2) : 0.75;
  const sp2 = animated ? 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin((p + 0.35) * Math.PI * 2), 2) : 0.6;
  const sp3 = animated ? 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin((p + 0.7) * Math.PI * 2), 2) : 0.65;
  const sparkleColor = darkBg ? "#fff4c9" : "#ffffff";

  const isHot =
    kind === "tea" ||
    kind === "coffee" ||
    kind === "biryani" ||
    kind === "eggs" ||
    kind === "oats" ||
    kind === "rice_daal" ||
    kind === "chicken_roti" ||
    kind === "pasta";

  const svgNode = (
    <Svg width={size} height={size} viewBox="0 0 120 120">
      {/* Subtle rising steam for warm foods & drinks */}
      {isWarm && (
        <G
          stroke={withTile ? steamColor : steamFallback}
          strokeWidth={3.2}
          strokeLinecap="round"
          fill="none"
        >
          <Path
            d={`M48 ${42 + steamY1} C43 ${34 + steamY1} 53 ${26 + steamY1} 48 ${18 + steamY1}`}
            opacity={steamOp1}
          />
          <Path
            d={`M64 ${39 + steamY2} C59 ${31 + steamY2} 69 ${23 + steamY2} 64 ${15 + steamY2}`}
            opacity={steamOp2}
          />
          {kind === "biryani" && (
            <Path
              d={`M78 ${43 + steamY1 * 0.85} C74 ${35 + steamY1 * 0.85} 82 ${27 + steamY1 * 0.85} 78 ${19 + steamY1 * 0.85}`}
              opacity={steamOp1 * 0.8}
            />
          )}
        </G>
      )}

      {/* Animated food / drink illustration */}
      <G transform={`translate(0, ${bob.toFixed(2)})`}>
        {isHot ? (
          <HotMealsArt kind={kind} darkBg={darkBg} />
        ) : (
          <FreshMealsArt kind={kind} darkBg={darkBg} />
        )}
      </G>

      {/* Twinkling 4-point sparkles matching the Meal GIF Library */}
      {(withTile || darkBg) && (
        <G>
          <Sparkle cx={22} cy={46} r={5.2 * (0.7 + 0.3 * sp1)} opacity={sp1} color={sparkleColor} />
          <Sparkle cx={96} cy={38} r={4.6 * (0.7 + 0.3 * sp2)} opacity={sp2} color={sparkleColor} />
          <Sparkle cx={99} cy={67} r={3.6 * (0.7 + 0.3 * sp3)} opacity={sp3 * 0.85} color={sparkleColor} />
        </G>
      )}
    </Svg>
  );

  if (!withTile) return svgNode;

  return (
    <View
      style={[
        styles.tile,
        {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.26),
          backgroundColor: DISH_PASTEL_BG[kind] ?? "#f1f2f7",
        },
      ]}
    >
      {svgNode}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
});
