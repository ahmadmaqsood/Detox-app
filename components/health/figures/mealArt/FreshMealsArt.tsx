import { Circle, Ellipse, G, Path } from "react-native-svg";

import type { DishVisualKind } from "@/lib/health/types";

/**
 * Pixel-perfect fresh fruit, dessert & plate vector illustrations (viewBox 0 0 120 120)
 * matching the Meal GIF Library: Banana, Apple, Orange, Strawberry, Mango,
 * Chocolate pudding, and default balanced Plate.
 */
export function FreshMealsArt({
  kind,
  darkBg,
}: {
  kind: Extract<
    DishVisualKind,
    "banana" | "apple" | "orange" | "strawberry" | "mango" | "pudding" | "plate"
  >;
  darkBg: boolean;
}) {
  const shadowFill = darkBg ? "#090b18" : "#c6cad9";
  const shadowOp = darkBg ? 0.34 : 0.48;

  // 1. Banana — curved ripe yellow banana w/ brown stem, tip & subtle ridge lines
  if (kind === "banana") {
    return (
      <G>
        <Ellipse cx={60} cy={97} rx={32} ry={6} fill={shadowFill} opacity={shadowOp} />
        {/* Main banana body */}
        <Path
          d="M27 56 C33 88 78 92 94 52 C95 48 91 44 87 48 C75 68 44 71 34 52 C31 48 26 51 27 56 Z"
          fill="#ffe15c"
          stroke="#e5b82c"
          strokeWidth={1.8}
          strokeLinejoin="round"
        />
        {/* Lower shaded belly */}
        <Path
          d="M32 66 C45 86 78 86 92 54 C84 74 52 79 32 66 Z"
          fill="#f2c430"
        />
        {/* Inner ridge highlight */}
        <Path
          d="M36 58 C48 73 73 72 86 52"
          fill="none"
          stroke="#fff3b0"
          strokeWidth={2.5}
          strokeLinecap="round"
        />
        {/* Left tip */}
        <Path d="M26 53 L31 55" stroke="#7d5022" strokeWidth={4} strokeLinecap="round" />
        {/* Right stem */}
        <Path d="M89 47 L93 41" stroke="#7d5022" strokeWidth={5} strokeLinecap="round" />
        <Circle cx={94} cy={40} r={2.2} fill="#5c3814" />
      </G>
    );
  }

  // 2. Apple — glossy red apple w/ shading, shine oval, curved stem & green leaf
  if (kind === "apple") {
    return (
      <G>
        <Ellipse cx={60} cy={98} rx={28} ry={6} fill={shadowFill} opacity={shadowOp} />
        {/* Apple body */}
        <Path
          d="M60 44 C49 38 30 43 30 63 C30 82 44 95 54 94 C57 93.5 59 92 60 92 C61 92 63 93.5 66 94 C76 95 90 82 90 63 C90 43 71 38 60 44 Z"
          fill="#d9423a"
        />
        {/* Right shade */}
        <Path
          d="M60 44 C71 38 90 43 90 63 C90 82 76 95 66 94 C73 84 76 58 60 44 Z"
          fill="#be322b"
          opacity={0.65}
        />
        {/* Top dip */}
        <Path d="M52 44 Q60 48 68 44" fill="none" stroke="#a62922" strokeWidth={2.2} strokeLinecap="round" />
        {/* Gloss highlight */}
        <Ellipse cx={43} cy={59} rx={5.2} ry={10} fill="#f27d77" opacity={0.65} transform="rotate(14, 43, 59)" />
        {/* Stem */}
        <Path d="M60 44 C60 35 63 29 67 27" fill="none" stroke="#6b3c1c" strokeWidth={4.2} strokeLinecap="round" />
        {/* Leaf */}
        <Path d="M62 34 C69 24 84 26 85 35 C77 41 66 39 62 34 Z" fill="#4ab866" />
        <Path d="M64 34 Q74 31 82 34" fill="none" stroke="#358f4c" strokeWidth={1.3} strokeLinecap="round" />
      </G>
    );
  }

  // 3. Orange — textured whole orange + overlapping juicy front slice
  if (kind === "orange") {
    return (
      <G>
        <Ellipse cx={60} cy={98} rx={34} ry={6} fill={shadowFill} opacity={shadowOp} />
        {/* Whole orange */}
        <Circle cx={54} cy={65} r={28} fill="#f59a28" />
        <Path
          d="M54 37 A28 28 0 0 1 82 65 A28 28 0 0 1 54 93 C67 86 72 52 54 37 Z"
          fill="#e07e18"
          opacity={0.55}
        />
        {/* Peel texture dimples */}
        <Circle cx={42} cy={54} r={1.3} fill="#d67814" opacity={0.6} />
        <Circle cx={38} cy={63} r={1.2} fill="#d67814" opacity={0.6} />
        <Circle cx={47} cy={49} r={1.2} fill="#d67814" opacity={0.6} />
        <Circle cx={45} cy={74} r={1.3} fill="#d67814" opacity={0.55} />
        {/* Highlight */}
        <Ellipse cx={41} cy={51} rx={4.5} ry={7.5} fill="#ffc266" opacity={0.6} transform="rotate(28, 41, 51)" />
        {/* Green calyx */}
        <Circle cx={54} cy={38} r={3.4} fill="#46a85a" />
        <Path d="M54 36 L55 32" stroke="#5c3d1e" strokeWidth={2.5} strokeLinecap="round" />

        {/* Overlapping sliced orange circle on front-right */}
        <Circle cx={80} cy={79} r={18} fill="#ffa730" stroke="#e58617" strokeWidth={1.6} />
        <Circle cx={80} cy={79} r={15} fill="#fff3cf" />
        <Circle cx={80} cy={79} r={12.5} fill="#ffb338" />
        {/* Citrus segments */}
        <Path
          d="M80 66.5 L80 91.5 M67.5 79 L92.5 79 M71.2 70.2 L88.8 87.8 M88.8 70.2 L71.2 87.8"
          stroke="#fff3cf"
          strokeWidth={1.8}
          strokeLinecap="round"
        />
        <Circle cx={80} cy={79} r={2.2} fill="#fff3cf" />
      </G>
    );
  }

  // 4. Strawberry — cluster of 3 plump red strawberries w/ leafy crowns & yellow seeds
  if (kind === "strawberry") {
    const Berry = ({ tx, ty, rot, sc }: { tx: number; ty: number; rot: number; sc: number }) => (
      <G transform={`translate(${tx}, ${ty}) rotate(${rot}) scale(${sc})`}>
        <Path
          d="M0 -22 C16 -22 22 -8 18 7 C14 21 5 28 0 28 C-5 28 -14 21 -18 7 C-22 -8 -16 -22 0 -22 Z"
          fill="#e03a4c"
        />
        <Path
          d="M0 -22 C16 -22 22 -8 18 7 C14 21 5 28 0 28 C7 18 10 -6 0 -22 Z"
          fill="#c42739"
          opacity={0.5}
        />
        {/* Golden seed dots */}
        <Circle cx={-7} cy={-6} r={1.5} fill="#ffe48c" />
        <Circle cx={3} cy={-8} r={1.5} fill="#ffe48c" />
        <Circle cx={10} cy={-2} r={1.5} fill="#ffe48c" />
        <Circle cx={-10} cy={5} r={1.5} fill="#ffe48c" />
        <Circle cx={0} cy={4} r={1.5} fill="#ffe48c" />
        <Circle cx={7} cy={10} r={1.5} fill="#ffe48c" />
        <Circle cx={-4} cy={15} r={1.5} fill="#ffe48c" />
        <Circle cx={2} cy={19} r={1.4} fill="#ffe48c" />
        {/* Green crown */}
        <Path
          d="M-15 -18 L-6 -22 L0 -30 L6 -22 L15 -18 L7 -14 L0 -18 L-7 -14 Z"
          fill="#3ba85d"
        />
      </G>
    );

    return (
      <G>
        <Ellipse cx={60} cy={97} rx={36} ry={6} fill={shadowFill} opacity={shadowOp} />
        <Berry tx={36} ty={74} rot={-22} sc={0.72} />
        <Berry tx={84} ty={75} rot={20} sc={0.72} />
        <Berry tx={60} ty={66} rot={0} sc={0.96} />
      </G>
    );
  }

  // 5. Mango — smooth golden-orange mango w/ sunset blush & long green leaf
  if (kind === "mango") {
    return (
      <G>
        <Ellipse cx={60} cy={98} rx={28} ry={6} fill={shadowFill} opacity={shadowOp} />
        {/* Mango silhouette */}
        <Path
          d="M54 39 C75 37 89 53 86 73 C83 91 66 96 54 94 C41 92 31 79 34 62 C37 46 43 40 54 39 Z"
          fill="#ffb338"
        />
        {/* Warm orange-coral cheek */}
        <Path
          d="M66 42 C84 48 89 64 85 77 C81 91 66 96 54 94 C69 88 79 65 66 42 Z"
          fill="#f07e2b"
          opacity={0.8}
        />
        {/* Glossy specular crescent */}
        <Path
          d="M44 53 C40 61 41 72 46 79"
          fill="none"
          stroke="#ffe599"
          strokeWidth={4.5}
          strokeLinecap="round"
          opacity={0.75}
        />
        {/* Stem & slender leaf */}
        <Path d="M55 39 L56 32" stroke="#6e421e" strokeWidth={3.6} strokeLinecap="round" />
        <Path d="M56 35 C66 25 84 26 90 34 C81 42 66 41 56 35 Z" fill="#46b36c" />
        <Path d="M58 35 Q73 32 86 34" fill="none" stroke="#2f8a4e" strokeWidth={1.3} strokeLinecap="round" />
      </G>
    );
  }

  // 6. Chocolate pudding — glass cup, layered cocoa mousse, whipped cream swirl, chocolate drizzle & red cherry
  if (kind === "pudding") {
    return (
      <G>
        <Ellipse cx={60} cy={99} rx={28} ry={5.5} fill={shadowFill} opacity={shadowOp} />
        {/* Outer glass cup */}
        <Path
          d="M35 55 L85 55 L78 94 C77 97 43 97 42 94 Z"
          fill="#ffffff"
          fillOpacity={0.72}
          stroke="#d7dceb"
          strokeWidth={2.2}
        />
        {/* Rich dark chocolate base layer */}
        <Path
          d="M39 65 L81 65 L75.5 92 C74.5 94 45.5 94 44.5 92 Z"
          fill="#542c1a"
        />
        {/* Cream stripe layer */}
        <Path d="M38.5 60 L81.5 60 L81 65.5 L39 65.5 Z" fill="#f3ede4" />
        {/* Deeper cocoa bottom shadow */}
        <Path
          d="M42.5 81 L77.5 81 L75.5 92 C74.5 94 45.5 94 44.5 92 Z"
          fill="#3d1e10"
          opacity={0.65}
        />
        {/* Glass reflection highlight */}
        <Path d="M44 60 L47 89" stroke="#ffffff" strokeWidth={3.5} strokeLinecap="round" opacity={0.48} />
        {/* Swirled white whipped cream dome */}
        <Path
          d="M37 56 C37 46 47 45 50 45 C50 38 68 38 70 45 C74 45 83 47 83 56 C74 60 46 60 37 56 Z"
          fill="#ffffff"
          stroke="#e5e8f2"
          strokeWidth={1.4}
        />
        {/* Chocolate syrup drizzle wave */}
        <Path
          d="M44 50 Q52 54 60 50 Q68 46 76 50"
          fill="none"
          stroke="#4d2614"
          strokeWidth={2.6}
          strokeLinecap="round"
        />
        {/* Glossy red cherry & curved stem */}
        <Path d="M60 33 C62 24 68 21 71 22" fill="none" stroke="#5c361a" strokeWidth={2.2} strokeLinecap="round" />
        <Circle cx={60} cy={37} r={6.2} fill="#db2e3b" />
        <Circle cx={58} cy={35} r={1.8} fill="#ff9ca3" />
      </G>
    );
  }

  // Default balanced Plate
  return (
    <G>
      <Ellipse cx={60} cy={95} rx={44} ry={8} fill={shadowFill} opacity={shadowOp} />
      <Ellipse cx={60} cy={88} rx={44} ry={13.5} fill={darkBg ? "#d4d7ec" : "#d9dde9"} />
      <Ellipse cx={60} cy={85.5} rx={42} ry={12} fill="#ffffff" />
      <Ellipse cx={60} cy={85} rx={33} ry={8.5} fill="#f1f3f9" />
      <Circle cx={45} cy={76} r={10} fill="#7af1c7" />
      <Circle cx={62} cy={74} r={11} fill="#ffc061" />
      <Circle cx={77} cy={78} r={8.5} fill="#ff9f8a" />
    </G>
  );
}

