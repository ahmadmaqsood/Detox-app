import { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

import type { DishVisualKind } from "@/lib/health/types";

/**
 * Pixel-perfect warm meal & drink vector illustrations (viewBox 0 0 120 120)
 * matching the Meal GIF Library: Tea, Coffee, Biryani, Eggs, Oats, Daal chawal,
 * Chicken roti & salad, and Pasta.
 */
export function HotMealsArt({
  kind,
  darkBg,
}: {
  kind: Extract<
    DishVisualKind,
    "tea" | "coffee" | "biryani" | "eggs" | "oats" | "rice_daal" | "chicken_roti" | "pasta"
  >;
  darkBg: boolean;
}) {
  const shadowFill = darkBg ? "#090b18" : "#c6cad9";
  const shadowOp = darkBg ? 0.34 : 0.48;
  const plateRim = darkBg ? "#d4d7ec" : "#d9dde9";

  // 1. Tea — white teacup w/ 2 periwinkle stripes, milk tea & saucer
  if (kind === "tea") {
    return (
      <G>
        <Ellipse cx={60} cy={95} rx={36} ry={6.5} fill={shadowFill} opacity={shadowOp} />
        {/* Saucer */}
        <Ellipse cx={60} cy={89} rx={36} ry={8.5} fill={plateRim} />
        <Ellipse cx={60} cy={87} rx={34} ry={7.5} fill="#ffffff" />
        <Ellipse cx={60} cy={87} rx={21} ry={4} fill="#eef0f7" />
        {/* Cup handle */}
        <Path
          d="M84 57 C98 57 98 76 82 77"
          fill="none"
          stroke="#e5e8f2"
          strokeWidth={7.5}
          strokeLinecap="round"
        />
        <Path
          d="M84 57 C97 57 97 75 82 76"
          fill="none"
          stroke="#ffffff"
          strokeWidth={4.5}
          strokeLinecap="round"
        />
        {/* Cup body */}
        <Path
          d="M32 51 L88 51 C88 78 78 88 60 88 C42 88 32 78 32 51 Z"
          fill="#ffffff"
          stroke="#e4e7f2"
          strokeWidth={1.6}
        />
        {/* Subtle left shading */}
        <Path
          d="M32 51 L43 51 C43 76 48 86 60 88 C42 88 32 78 32 51 Z"
          fill="#f2f4fa"
        />
        {/* Two periwinkle stripes */}
        <Path d="M33.5 63.5 Q60 68 86.5 63.5" fill="none" stroke="#7680f0" strokeWidth={3.6} strokeLinecap="round" />
        <Path d="M36 72 Q60 76 84 72" fill="none" stroke="#8f97f6" strokeWidth={2.8} strokeLinecap="round" />
        {/* Rim & milk tea surface */}
        <Ellipse cx={60} cy={51} rx={28} ry={7.2} fill="#eef0f8" stroke="#e0e3ef" strokeWidth={1.2} />
        <Ellipse cx={60} cy={51.5} rx={24} ry={5.4} fill="#9c6137" />
        <Ellipse cx={60} cy={52.4} rx={21} ry={4.2} fill="#c48a5c" />
        <Path d="M46 50.8 Q56 48.8 68 50.5" fill="none" stroke="#e4bc95" strokeWidth={1.8} strokeLinecap="round" opacity={0.85} />
      </G>
    );
  }

  // 2. Coffee — tall cream mug w/ periwinkle band, dark roast, saucer & 2 coffee beans
  if (kind === "coffee") {
    return (
      <G>
        <Ellipse cx={60} cy={97} rx={38} ry={6.5} fill={shadowFill} opacity={shadowOp} />
        {/* Saucer */}
        <Ellipse cx={60} cy={92} rx={38} ry={8} fill={plateRim} />
        <Ellipse cx={60} cy={90} rx={36} ry={7} fill="#ffffff" />
        {/* Handle */}
        <Path
          d="M84 52 C100 52 100 77 83 78"
          fill="none"
          stroke="#e4e6ef"
          strokeWidth={8}
          strokeLinecap="round"
        />
        <Path
          d="M84 52 C98 52 98 76 83 77"
          fill="none"
          stroke="#faf8f2"
          strokeWidth={4.5}
          strokeLinecap="round"
        />
        {/* Tall mug body */}
        <Path
          d="M36 44 L84 44 L82 84 C81.5 89 72 91 60 91 C48 91 38.5 89 38 84 Z"
          fill="#fbfaf5"
          stroke="#e5e4df"
          strokeWidth={1.5}
        />
        {/* Soft shading */}
        <Path
          d="M36 44 L48 44 L49 90 C42 89 38.5 87 38 84 Z"
          fill="#f1efe8"
        />
        {/* Single bold periwinkle stripe */}
        <Path d="M37 68 Q60 72 83 68" fill="none" stroke="#6d76f2" strokeWidth={4.2} strokeLinecap="round" />
        {/* Rim & espresso */}
        <Ellipse cx={60} cy={44} rx={24} ry={6.5} fill="#efede7" stroke="#dfddd6" strokeWidth={1.2} />
        <Ellipse cx={60} cy={44.8} rx={20.5} ry={4.6} fill="#3d2215" />
        <Path d="M47 44 Q57 42 71 44.2" fill="none" stroke="#d4aa7d" strokeWidth={1.8} strokeLinecap="round" opacity={0.85} />
        {/* Two roasted coffee beans on saucer */}
        <G transform="translate(29, 92) rotate(-18)">
          <Ellipse cx={0} cy={0} rx={5.2} ry={3.3} fill="#5c3621" />
          <Path d="M-3.5 0 Q0 1.4 3.5 0" stroke="#361d0f" strokeWidth={1.1} fill="none" />
        </G>
        <G transform="translate(91, 90) rotate(22)">
          <Ellipse cx={0} cy={0} rx={5.2} ry={3.3} fill="#5c3621" />
          <Path d="M-3.5 0 Q0 1.4 3.5 0" stroke="#361d0f" strokeWidth={1.1} fill="none" />
        </G>
      </G>
    );
  }

  // 3. Biryani — white plate, spiced rice dome, half boiled egg, chicken drumstick & mint
  if (kind === "biryani") {
    return (
      <G>
        <Ellipse cx={60} cy={95} rx={44} ry={8} fill={shadowFill} opacity={shadowOp} />
        {/* Plate */}
        <Ellipse cx={60} cy={88} rx={44} ry={13.5} fill={plateRim} />
        <Ellipse cx={60} cy={85.5} rx={42} ry={12} fill="#ffffff" />
        <Ellipse cx={60} cy={85} rx={33} ry={8.5} fill="#f2f3f8" />
        {/* Spiced Biryani Rice Mound */}
        <Path
          d="M27 83 C29 52 91 52 93 83 C84 89 36 89 27 83 Z"
          fill="#e7b655"
        />
        <Path
          d="M27 83 C29 56 58 53 60 87 C45 87 33 86 27 83 Z"
          fill="#d9a13c"
          opacity={0.55}
        />
        {/* Saffron, white rice & chili grain accents */}
        <Path
          d="M42 74 l4 -1.5 M52 67 l4 1 M62 76 l5 -1 M72 68 l4 1.5 M46 80 l4 0.5 M66 81 l4 -1.2 M56 72 l3.5 -1"
          stroke="#fff4d6"
          strokeWidth={2.2}
          strokeLinecap="round"
        />
        <Path
          d="M49 77 l3.5 -1.5 M68 74 l3.5 1 M55 63 l3 1.5"
          stroke="#c95b2a"
          strokeWidth={2.2}
          strokeLinecap="round"
        />
        <Path
          d="M39 78 l3 -1 M76 79 l3 -1 M60 66 l3 -1"
          stroke="#4ea65b"
          strokeWidth={2.2}
          strokeLinecap="round"
        />
        {/* Half boiled egg on left */}
        <G transform="translate(46, 65) rotate(-22)">
          <Ellipse cx={0} cy={0} rx={8.5} ry={11} fill="#ffffff" stroke="#e4e6ef" strokeWidth={1.2} />
          <Circle cx={0.5} cy={1.5} r={5} fill="#ffae1f" />
          <Circle cx={-1} cy={0} r={1.6} fill="#ffe082" />
        </G>
        {/* Coriander leaves on top */}
        <Path d="M56 55 C59 48 67 49 65 56 Z" fill="#46a85a" />
        <Path d="M62 56 C67 50 74 53 69 59 Z" fill="#5fc472" />
        {/* Chicken drumstick with bone sticking upper-right */}
        <Path d="M77 61 L93 52" stroke="#ffffff" strokeWidth={5.5} strokeLinecap="round" />
        <Circle cx={95} cy={50.5} r={3.4} fill="#ffffff" />
        <Circle cx={93} cy={54.5} r={3.4} fill="#ffffff" />
        <Path
          d="M62 67 C61 57 76 53 82 60 C87 66 80 77 70 75 C64 74 62 71 62 67 Z"
          fill="#8c441e"
        />
        <Path
          d="M66 64 C69 59 75 58 78 62"
          fill="none"
          stroke="#b86939"
          strokeWidth={2.5}
          strokeLinecap="round"
        />
      </G>
    );
  }

  // 4. Eggs — 2 overlapping sunny-side-up fried eggs on white plate w/ herb leaves
  if (kind === "eggs") {
    return (
      <G>
        <Ellipse cx={60} cy={95} rx={44} ry={8} fill={shadowFill} opacity={shadowOp} />
        <Ellipse cx={60} cy={88} rx={44} ry={13.5} fill={plateRim} />
        <Ellipse cx={60} cy={85.5} rx={42} ry={12} fill="#ffffff" />
        <Ellipse cx={60} cy={85} rx={33} ry={8.5} fill="#f1f3f9" />
        {/* Left fried egg */}
        <Path
          d="M27 78 C25 65 37 59 50 61 C61 62 66 72 62 82 C57 90 29 90 27 78 Z"
          fill="#ffffff"
          stroke="#e2e5f0"
          strokeWidth={1.6}
        />
        <Circle cx={47} cy={74} r={10} fill="#ffa71c" />
        <Circle cx={49.5} cy={76} r={8} fill="#f2920f" opacity={0.35} />
        <Ellipse cx={43.5} cy={70.5} rx={3.4} ry={2.2} fill="#ffe494" transform="rotate(-25, 43.5, 70.5)" />
        {/* Right fried egg overlapping */}
        <Path
          d="M55 77 C54 64 67 57 81 60 C92 63 95 75 89 83 C82 90 57 89 55 77 Z"
          fill="#ffffff"
          stroke="#e2e5f0"
          strokeWidth={1.6}
        />
        <Circle cx={73} cy={73} r={10.2} fill="#ffa71c" />
        <Circle cx={75.5} cy={75} r={8.2} fill="#f2920f" opacity={0.35} />
        <Ellipse cx={69.5} cy={69.5} rx={3.4} ry={2.2} fill="#ffe494" transform="rotate(-25, 69.5, 69.5)" />
        {/* Fresh herb garnish */}
        <Path d="M56 62 C55 54 64 53 64 61 Z" fill="#46ae5e" />
        <Path d="M62 61 C65 54 73 56 69 63 Z" fill="#5fc774" />
      </G>
    );
  }

  // 5. Oats — vibrant indigo bowl filled w/ creamy oats, banana slices & blueberries
  if (kind === "oats") {
    return (
      <G>
        <Ellipse cx={60} cy={97} rx={35} ry={6.5} fill={shadowFill} opacity={shadowOp} />
        {/* Indigo bowl base & body */}
        <Path
          d="M23 58 L97 58 C95 85 80 95 60 95 C40 95 25 85 23 58 Z"
          fill="#5c53e8"
        />
        {/* Lower shaded belly */}
        <Path
          d="M28 73 C36 88 84 88 92 73 C87 88 75 95 60 95 C45 95 33 88 28 73 Z"
          fill="#4940cf"
        />
        {/* Specular highlight on bowl */}
        <Path
          d="M32 67 C34 75 38 80 44 83"
          fill="none"
          stroke="#8079f5"
          strokeWidth={3}
          strokeLinecap="round"
          opacity={0.7}
        />
        {/* Outer bowl rim */}
        <Ellipse cx={60} cy={58} rx={37} ry={11} fill="#766ef2" />
        {/* Creamy porridge surface */}
        <Ellipse cx={60} cy={58.5} rx={32.5} ry={8.8} fill="#f2ead7" />
        <Ellipse cx={60} cy={59.5} rx={27} ry={6.5} fill="#e6dac0" opacity={0.55} />
        {/* Banana slices */}
        <Ellipse cx={43} cy={57} rx={5.8} ry={3.4} fill="#ffe074" stroke="#e3b63a" strokeWidth={1} />
        <Ellipse cx={59} cy={55.5} rx={5.8} ry={3.4} fill="#ffe074" stroke="#e3b63a" strokeWidth={1} />
        <Ellipse cx={75} cy={58} rx={5.8} ry={3.4} fill="#ffe074" stroke="#e3b63a" strokeWidth={1} />
        <Ellipse cx={51} cy={62.5} rx={5.5} ry={3.1} fill="#ffe074" stroke="#e3b63a" strokeWidth={1} />
        {/* Blueberries */}
        <Circle cx={49} cy={55} r={3.2} fill="#312e81" />
        <Circle cx={48.2} cy={54} r={1} fill="#818cf8" />
        <Circle cx={67} cy={61.5} r={3.3} fill="#312e81" />
        <Circle cx={66.2} cy={60.5} r={1} fill="#818cf8" />
        <Circle cx={68} cy={54} r={2.8} fill="#312e81" />
        <Circle cx={39} cy={61} r={2.7} fill="#312e81" />
      </G>
    );
  }

  // 6. Daal chawal — white plate w/ fluffy white rice mound, navy daal katori & lemon wedge
  if (kind === "rice_daal") {
    return (
      <G>
        <Ellipse cx={60} cy={95} rx={45} ry={8} fill={shadowFill} opacity={shadowOp} />
        <Ellipse cx={60} cy={88} rx={45} ry={13.5} fill={plateRim} />
        <Ellipse cx={60} cy={85.5} rx={43} ry={12} fill="#ffffff" />
        <Ellipse cx={60} cy={85} rx={34} ry={8.5} fill="#f1f3f9" />
        {/* Fluffy white rice dome on left */}
        <Path
          d="M23 82 C25 54 63 54 65 82 C54 87 33 87 23 82 Z"
          fill="#ffffff"
          stroke="#e5e8f2"
          strokeWidth={1.3}
        />
        <Path
          d="M23 82 C25 60 40 56 44 85 C34 85 27 84 23 82 Z"
          fill="#eef0f7"
          opacity={0.7}
        />
        {/* Rice grain ticks */}
        <Path
          d="M34 69 l3.5 -1 M43 65 l3.5 1.2 M49 74 l4 -0.8 M36 77 l3.8 0.8 M46 79 l3.5 -1 M54 69 l3 1"
          stroke="#d5daea"
          strokeWidth={1.8}
          strokeLinecap="round"
        />
        {/* Dark navy daal katori bowl on right */}
        <Path
          d="M57 67 L95 67 C94 83 86 89 76 89 C66 89 58 83 57 67 Z"
          fill="#1b2566"
        />
        <Ellipse cx={76} cy={67} rx={19} ry={6.2} fill="#2a388c" />
        {/* Golden spiced daal inside katori */}
        <Ellipse cx={76} cy={67.4} rx={15.8} ry={4.6} fill="#eba82e" />
        <Ellipse cx={76} cy={67.8} rx={11.5} ry={3} fill="#f5bc47" opacity={0.75} />
        {/* Tadka garnish dots */}
        <Circle cx={71} cy={66.8} r={1.8} fill="#d9462f" />
        <Circle cx={80} cy={68} r={1.8} fill="#46a85a" />
        <Circle cx={76} cy={65.8} r={1.4} fill="#46a85a" />
        {/* Small yellow lemon wedge on right edge */}
        <Path d="M87 82 L99 77 C100 84 94 88 87 82 Z" fill="#ffe04d" stroke="#e5b822" strokeWidth={1.1} />
      </G>
    );
  }

  // 7. Chicken, roti & salad — plate w/ dotted chapati, grilled chicken breast, lettuce, tomato & cucumber
  if (kind === "chicken_roti") {
    return (
      <G>
        <Ellipse cx={60} cy={95} rx={45} ry={8} fill={shadowFill} opacity={shadowOp} />
        <Ellipse cx={60} cy={88} rx={45} ry={13.5} fill={plateRim} />
        <Ellipse cx={60} cy={85.5} rx={43} ry={12} fill="#ffffff" />
        <Ellipse cx={60} cy={85} rx={34} ry={8.5} fill="#f1f3f9" />
        {/* Golden chapati / roti on left */}
        <Ellipse cx={39} cy={76} rx={18} ry={11} fill="#e3c492" stroke="#cca56c" strokeWidth={1.4} />
        <Circle cx={33} cy={73} r={2} fill="#b58347" opacity={0.7} />
        <Circle cx={43} cy={79} r={2.3} fill="#b58347" opacity={0.65} />
        <Circle cx={46} cy={72} r={1.7} fill="#b58347" opacity={0.6} />
        <Circle cx={35} cy={80} r={1.6} fill="#b58347" opacity={0.6} />
        {/* Fresh green lettuce leaf behind right side */}
        <Circle cx={84} cy={71} r={10} fill="#4eb869" />
        <Circle cx={79} cy={76} r={8.5} fill="#5ec978" />
        {/* Sliced grilled chicken breast in center */}
        <Path
          d="M52 72 C53 63 72 62 79 70 C82 76 76 84 62 84 C53 84 51 78 52 72 Z"
          fill="#ba7c42"
          stroke="#965e2a"
          strokeWidth={1.4}
        />
        {/* Grill marks */}
        <Path
          d="M58 67 L61 81 M64 66 L67 81 M70 67 L73 80"
          stroke="#6b3e18"
          strokeWidth={2.2}
          strokeLinecap="round"
          opacity={0.78}
        />
        {/* Cherry tomato + cucumber slice on right */}
        <Circle cx={81} cy={78} r={5.5} fill="#e04343" />
        <Circle cx={79.5} cy={76.5} r={1.6} fill="#ff9e9e" />
        <Circle cx={90} cy={80} r={5.5} fill="#6cc977" />
        <Circle cx={90} cy={80} r={3.6} fill="#d7f7cc" />
      </G>
    );
  }

  // 8. Pasta — swirled spaghetti nest, rich marinara, 2 meatballs & green basil leaves
  return (
    <G>
      <Ellipse cx={60} cy={95} rx={44} ry={8} fill={shadowFill} opacity={shadowOp} />
      <Ellipse cx={60} cy={88} rx={44} ry={13.5} fill={plateRim} />
      <Ellipse cx={60} cy={85.5} rx={42} ry={12} fill="#ffffff" />
      <Ellipse cx={60} cy={85} rx={33} ry={8.5} fill="#f1f3f9" />
      {/* Swirled spaghetti nest */}
      <Ellipse cx={60} cy={75} rx={27} ry={13.5} fill="#e5b84b" />
      <Path
        d="M35 78 C36 63 84 63 85 78 C83 87 37 87 35 78 Z"
        fill="#f2cc68"
      />
      <Path
        d="M37 74 C45 64 75 64 83 74 M39 80 C48 86 72 86 81 80 M42 69 C52 75 68 75 78 69 M44 77 C54 71 66 71 76 77"
        fill="none"
        stroke="#d6a030"
        strokeWidth={2.6}
        strokeLinecap="round"
      />
      {/* Marinara sauce pool */}
      <Path
        d="M44 69 C46 58 74 58 76 69 C74 76 46 76 44 69 Z"
        fill="#d63829"
      />
      <Path
        d="M49 66 C53 62 67 62 71 66"
        fill="none"
        stroke="#f26b5e"
        strokeWidth={2.2}
        strokeLinecap="round"
        opacity={0.75}
      />
      {/* Two meatballs */}
      <Circle cx={53} cy={66} r={5.4} fill="#8a3b20" />
      <Circle cx={51.5} cy={64.5} r={1.6} fill="#b55b3c" />
      <Circle cx={67} cy={67} r={5.6} fill="#8a3b20" />
      <Circle cx={65.5} cy={65.5} r={1.6} fill="#b55b3c" />
      {/* Green basil leaves */}
      <Path d="M58 61 C56 54 64 53 64 60 Z" fill="#46ab58" />
      <Path d="M62 60 C65 54 72 56 68 62 Z" fill="#60c472" />
    </G>
  );
}

