import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

import { useLoopPhase } from "@/components/urge/figures/useLoopPhase";

export type FitAthleteMove = "gym" | "curl" | "home" | "pushups" | "squats" | "walk" | "run";

type Vec2 = [number, number];

const D = Math.PI / 180;
const mix = (a: number, b: number, p: number) => a + (b - a) * p;
const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.max(0, Math.min(1, x)));
const at = (a: Vec2, b: Vec2, k: number): Vec2 => [mix(a[0], b[0], k), mix(a[1], b[1], k)];
const off = (p: Vec2, x: number, y: number): Vec2 => [p[0] + x, p[1] + y];

/** Exact verbatim `limb()` tapered tangent-arc capsule path from `Athlete.dc.html` */
function limb(a: Vec2, b: Vec2, r1: number, r2: number): string {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.max(Math.hypot(dx, dy), Math.abs(r1 - r2) + 0.01);
  const t = Math.atan2(dy, dx);
  const k = Math.acos(Math.max(-1, Math.min(1, (r1 - r2) / d)));
  const f = (v: number) => v.toFixed(1);
  const pt = (c: Vec2, r: number, q: number) =>
    `${f(c[0] + r * Math.cos(q))} ${f(c[1] + r * Math.sin(q))}`;
  return `M${pt(a, r1, t + k)}L${pt(b, r2, t + k)}A${r2} ${r2} 0 ${k > Math.PI / 2 ? 1 : 0} 0 ${pt(b, r2, t - k)}L${pt(a, r1, t - k)}A${r1} ${r1} 0 ${k < Math.PI / 2 ? 1 : 0} 0 ${pt(a, r1, t + k)}Z`;
}

/** Exact verbatim `bend()` 2-bone IK solver from `Athlete.dc.html` (`s = -1` knees, `s = +1` pushup elbow) */
function bend(a: Vec2, b: Vec2, l1: number, l2: number, s: 1 | -1): Vec2 {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const d = Math.min(Math.hypot(dx, dy), l1 + l2 - 0.4);
  const n = Math.hypot(dx, dy) || 1;
  const ux = dx / n;
  const uy = dy / n;
  const q = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - q * q)) * s;
  return [a[0] + ux * q - uy * h, a[1] + uy * q + ux * h];
}

const SPEC = {
  pushups: { len: 2600, vb: "34 104 232 118", mat: [44, 222] as [number, number] },
  squats: { len: 2900, vb: "62 -4 196 224", mat: [92, 128] as [number, number] },
  curl: { len: 2400, vb: "58 -4 196 224", mat: [84, 128] as [number, number] },
  run: { len: 640, vb: "46 -4 206 224", mat: [70, 160] as [number, number] },
  walk: { len: 1150, vb: "52 -4 196 224", mat: [70, 160] as [number, number] },
};

type SpecKey = keyof typeof SPEC;

interface LimbSet {
  an: Vec2;
  to: Vec2;
  heel?: Vec2;
  kn: Vec2;
  hi: Vec2;
  sh: Vec2;
  el: Vec2;
  ha: Vec2;
  palm: Vec2;
}

interface PoseResult extends LimbSet {
  hd: Vec2;
  ph: number;
  dx: number;
  dy: number;
  shade: number;
  bell?: boolean;
  far?: LimbSet;
}

function depth(x: number): number {
  if (x < 0.42) return ease(x / 0.42);
  if (x < 0.48) return 1;
  if (x < 0.86) return 1 - ease((x - 0.48) / 0.38);
  return 0;
}

function pose(move: SpecKey, x: number): PoseResult {
  if (move === "pushups") {
    const p = depth(x);
    const th = Math.asin(mix(45, 14, p) / 150);
    const dir: Vec2 = [Math.cos(th), -Math.sin(th)];
    const an: Vec2 = [62, 190];
    const on = (k: number): Vec2 => [an[0] + dir[0] * k, an[1] + dir[1] * k];
    const sh = on(150);
    const ha: Vec2 = [200, 201];
    const el = bend(sh, ha, 30, 28, 1);
    const up = th + 14 * D;
    return {
      an,
      to: [69, 201],
      kn: on(42),
      hi: on(86),
      sh,
      el,
      ha,
      palm: [208, 202],
      hd: [sh[0] + 25 * Math.cos(up), sh[1] - 25 * Math.sin(up)],
      ph: 90 - up / D,
      dx: 7,
      dy: -2,
      shade: 88,
    };
  }

  if (move === "squats") {
    const p = depth(x);
    const an: Vec2 = [150, 192];
    const hi: Vec2 = [mix(148, 118, p), mix(103.6, 154, p)];
    const lean = mix(3, 38, p) * D;
    const sh: Vec2 = [hi[0] + 62 * Math.sin(lean), hi[1] - 62 * Math.cos(lean)];
    const a = mix(80, 1, p);
    const el: Vec2 = [sh[0] + 30 * Math.cos((a + 8) * D), sh[1] + 30 * Math.sin((a + 8) * D)];
    const ha: Vec2 = [el[0] + 28 * Math.cos((a - 8) * D), el[1] + 28 * Math.sin((a - 8) * D)];
    return {
      an,
      to: [171, 201],
      heel: [146, 200],
      kn: bend(hi, an, 46, 44, -1),
      hi,
      sh,
      el,
      ha,
      palm: ha,
      hd: [sh[0] + 25 * Math.sin(lean * 0.5), sh[1] - 25 * Math.cos(lean * 0.5)],
      ph: (lean / D) * 0.3,
      dx: 8,
      dy: -2,
      shade: 46,
    };
  }

  if (move === "curl") {
    const p = depth(x);
    const hi: Vec2 = [148, 104];
    const sh: Vec2 = [150, 42];
    const a = mix(84, -58, p) * D;
    const el: Vec2 = [sh[0] + 2, sh[1] + 30];
    const ha: Vec2 = [el[0] + 28 * Math.cos(a), el[1] + 28 * Math.sin(a)];
    const an: Vec2 = [148, 192];
    return {
      an,
      to: [170, 201],
      heel: [144, 200],
      kn: bend(hi, an, 46, 44, -1),
      hi,
      sh,
      el,
      ha,
      palm: ha,
      bell: true,
      hd: [sh[0] + 3, sh[1] - 25],
      ph: 2 + 4 * p,
      dx: 9,
      dy: -2,
      shade: 44,
    };
  }

  // Walk & Run verbatim kinematics
  const fast = move === "run";
  const SPAN = fast ? 32 : 28;
  const LIFT = fast ? 44 : 17;
  const foot = (fRaw: number): [number, number, number] => {
    const f = ((fRaw % 1) + 1) % 1;
    const duty = fast ? 0.4 : 0.58;
    if (f < duty) return [150 + mix(SPAN, -SPAN, f / duty), 192, 0];
    const q = (f - duty) / (1 - duty);
    return [
      150 + mix(-SPAN, SPAN, ease(q)),
      192 - LIFT * Math.sin(Math.PI * Math.pow(q, fast ? 0.7 : 1)),
      mix(fast ? 70 : 38, -14, q),
    ];
  };

  const hi: Vec2 = [150, 105.5 - 2 * Math.cos(4 * Math.PI * x)];
  const sh: Vec2 = [fast ? 163 : 154, hi[1] - (fast ? 60 : 62)];
  const F = foot(x);
  const G = foot(x + 0.5);

  const arm = (k: number) => {
    const a = (fast ? 100 - 46 * k : 90 - 30 * k) * D;
    const b = a - (fast ? 92 : 26) * D;
    const el: Vec2 = [sh[0] + 30 * Math.cos(a), sh[1] + 30 * Math.sin(a)];
    return { el, ha: [el[0] + 28 * Math.cos(b), el[1] + 28 * Math.sin(b)] as Vec2 };
  };

  const shoe = (q: [number, number, number]) => {
    const r = q[2] * D;
    return {
      an: [q[0], q[1]] as Vec2,
      to: [
        q[0] + 21 * Math.cos(r) - 9 * Math.sin(r),
        q[1] + 21 * Math.sin(r) + 9 * Math.cos(r),
      ] as Vec2,
      heel: [
        q[0] - 4 * Math.cos(r) - 8 * Math.sin(r),
        q[1] - 4 * Math.sin(r) + 8 * Math.cos(r),
      ] as Vec2,
    };
  };

  const s = Math.cos(2 * Math.PI * x);
  const A = arm(-s);
  const B = arm(s);
  const aShoe = shoe(F);
  const bShoe = shoe(G);

  return {
    ...aShoe,
    kn: bend(hi, aShoe.an, 46, 44, -1),
    hi,
    sh,
    el: A.el,
    ha: A.ha,
    palm: A.ha,
    hd: [sh[0] + (fast ? 8 : 3), sh[1] - 24],
    ph: fast ? 8 : 2,
    dx: 0,
    dy: 0,
    shade: 44,
    far: {
      ...bShoe,
      kn: bend(hi, bShoe.an, 46, 44, -1),
      hi,
      sh,
      el: B.el,
      ha: B.ha,
      palm: B.ha,
    },
  };
}

const armD = (q: LimbSet) =>
  limb(q.sh, q.el, 6.6, 5.6) + limb(q.el, q.ha, 5.6, 4.2) + limb(q.ha, q.palm, 4.6, 3.8);
const legD = (q: LimbSet) => limb(q.hi, q.kn, 10.5, 7.6) + limb(q.kn, q.an, 7.6, 5);
const shoeD = (q: LimbSet) =>
  limb(q.heel || q.an, q.to, 5.4, 4.4) + limb(q.an, q.to, 5, 4.2);

/**
 * 100% verbatim port of prototype `Athlete.dc.html`.
 */
export function FitAthleteFigure({
  move = "gym",
  size = 160,
  width,
  height,
  bare = true,
  paused = false,
}: {
  move?: FitAthleteMove;
  size?: number;
  width?: number;
  height?: number;
  bare?: boolean;
  paused?: boolean;
}) {
  const mode: SpecKey = move === "gym" ? "curl" : move === "home" ? "pushups" : move;
  const S = SPEC[mode];
  const rawX = useLoopPhase(S.len, paused, 33);
  const x = paused ? 0.3 : rawX;
  const q = pose(mode, x);

  const shiftPt = (p: Vec2): Vec2 => off(p, q.dx, q.dy);
  const b: LimbSet = q.far || {
    an: shiftPt(q.an),
    to: shiftPt(q.to),
    heel: q.heel ? shiftPt(q.heel) : undefined,
    kn: shiftPt(q.kn),
    hi: shiftPt(q.hi),
    sh: shiftPt(q.sh),
    el: shiftPt(q.el),
    ha: shiftPt(q.ha),
    palm: shiftPt(q.palm),
  };

  const matL = S.mat[0];
  const matW = S.mat[1];
  const matX = matL + matW / 2;
  const dim = bare ? 0.16 : 0.45;
  const matO = bare ? 0 : 0.55;
  const streakO = mode === "walk" && !bare ? 0.35 : 0;
  const shift = (x * 60) % 60;
  const streaks =
    mode === "walk"
      ? `M${(96 - shift * 0.5).toFixed(1)} 92h-22M${(88 - shift * 0.6).toFixed(1)} 120h-14M${(100 - shift * 0.4).toFixed(1)} 148h-18`
      : "";

  const defaultW = mode === "pushups" ? Math.round(size * 1.2) : size;
  const defaultH =
    mode === "pushups"
      ? Math.round(defaultW * (118 / 232))
      : Math.round(defaultW * (224 / (mode === "run" ? 206 : 196)));

  return (
    <Svg width={width ?? defaultW} height={height ?? defaultH} viewBox={S.vb}>
      <Ellipse cx={matX} cy={212} rx={q.shade} ry={7} fill="#05060f" opacity={dim} />
      {matO > 0 && (
        <Rect x={matL} y={206} width={matW} height={5} rx={2.5} fill="#a79dfe" opacity={matO} />
      )}
      {streakO > 0 && streaks !== "" && (
        <Path
          d={streaks}
          fill="none"
          stroke="#a79dfe"
          strokeWidth={3}
          strokeLinecap="round"
          opacity={streakO}
        />
      )}

      {/* Back limbs */}
      <Path d={armD(b)} fill="#c68b66" />
      <Path d={limb(b.sh, at(b.sh, b.el, 0.62), 8.4, 7.4)} fill="#46a987" />
      <Path d={legD(b)} fill="#c68b66" />
      <Path d={shoeD(b)} fill="#a9a9cc" />
      <Path d={limb(b.hi, at(b.hi, b.kn, 0.66), 11.4, 9.4)} fill="#4338b8" />

      {/* Front leg & torso */}
      <Path d={legD(q)} fill="#f0bd95" />
      <Path d={shoeD(q)} fill="#ffffff" />
      <Path d={limb(q.hi, at(q.hi, q.kn, 0.66), 12, 9.8)} fill="#6a5cf5" />
      <Path d={limb(q.sh, q.hd, 6.4, 5.4)} fill="#dca37b" />
      <Path d={limb(q.sh, at(q.sh, q.hi, 0.94), 12.6, 11.4)} fill="#5fdcb1" />

      {/* Exact side-profile head, hair & ear */}
      <G
        transform={`translate(${q.hd[0].toFixed(1)}, ${q.hd[1].toFixed(1)}) rotate(${q.ph.toFixed(1)})`}
      >
        <Path
          d="M-3-12.4C7-13.6 12-6.5 11.8-1.5L14 3 11.4 4.6C11.4 10 8 13 3 13-5 13-11.5 8-12.3 0-12.8-7-9-11.8-3-12.4Z"
          fill="#f0bd95"
        />
        <Path
          d="M11.6-5C11-14 2-17.5-5-15.2-13.5-12.6-16-3-13.6 4.5-12.8 7.5-11 9-8.6 9-8.6 5-6.4 2.5-3 1.2-2.4-3 2-5.4 11.6-5Z"
          fill="#3a3078"
        />
        <Ellipse cx={-2.6} cy={2.8} rx={2.3} ry={3} fill="#dca37b" />
      </G>

      {/* Dumbbell plate & bar (curl mode) */}
      {q.bell && (
        <>
          <Circle
            cx={q.ha[0]}
            cy={q.ha[1]}
            r={12}
            fill="#a79dfe"
            stroke="#e6e3ff"
            strokeWidth={3}
          />
          <Circle cx={q.ha[0]} cy={q.ha[1] - 1} r={3.5} fill="#4338b8" />
        </>
      )}

      {/* Front arm & sleeve */}
      <Path d={armD(q)} fill="#f0bd95" />
      <Path d={limb(q.sh, at(q.sh, q.el, 0.62), 8.8, 7.6)} fill="#8ff7d5" />
    </Svg>
  );
}
