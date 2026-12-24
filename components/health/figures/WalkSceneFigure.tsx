import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, StyleSheet, View } from "react-native";
import Svg, { Circle, G, Path, Rect } from "react-native-svg";

import { FitAthleteFigure } from "./FitAthleteFigure";

const TREES = [40, 108, 196, 280, 390, 458, 546, 630];
const TREES_PATH = TREES.map((x, k) => {
  const y = 146 - (k % 3) * 5;
  return `M${x - 13} ${y}a13 15 0 1 0 26 0 13 15 0 1 0-26 0Z`;
}).join("");
const TRUNKS_PATH = TREES.map((x, k) => `M${x} ${160 - (k % 3) * 5}V176`).join("");

/**
 * 100% verbatim port of prototype `WalkScene.dc.html`.
 */
export function WalkSceneFigure({
  height = 244,
  clear = false,
  gait = "walk",
  size = 0.9,
  animated = true,
  foot = 6,
}: {
  height?: number;
  clear?: boolean;
  gait?: "walk" | "run";
  size?: number;
  animated?: boolean;
  foot?: number;
}) {
  const [reduceMotion, setReduceMotion] = useState(false);
  const tRef = useRef(1.0);
  const [t, setT] = useState(1.0);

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

  const v = gait === "run" ? 2 : 1;
  const farX = -((t * 9 * v) % 350);
  const midX = -((t * 26 * v) % 350);
  const nearX = -((t * 62 * v) % 70);

  const cloudsD = clear
    ? `M${(196 - ((t * 3) % 24)).toFixed(1)} 74h26`
    : `M${(40 - ((t * 4) % 60)).toFixed(1)} 40h34M${(170 - ((t * 3) % 50)).toFixed(1)} 26h24`;

  const manW = Math.round(150 * size);
  const manH = Math.round(172 * size);

  return (
    <View style={[styles.wrap, { height }]}>
      <Svg
        width="100%"
        height="100%"
        viewBox="0 0 350 210"
        preserveAspectRatio="xMidYMax slice"
        style={StyleSheet.absoluteFill}
      >
        <Rect width="350" height="210" fill="#dfe9fd" />
        <Circle cx="286" cy="46" r="34" fill="#ffd98a" opacity={0.45} />
        <Circle cx="286" cy="46" r="22" fill="#ffc048" />
        <Path
          d={cloudsD}
          fill="none"
          stroke="#ffffff"
          strokeWidth={13}
          strokeLinecap="round"
          opacity={0.9}
        />

        {/* Far hills (#b9c4f6) */}
        <G transform={`translate(${farX.toFixed(1)}, 0)`}>
          <Path
            d="M0 160C30 118 66 118 100 146S170 104 210 130 270 158 300 134 340 118 350 140 380 118 416 118 450 146 450 146 520 104 560 130 620 158 650 134 690 118 700 140V210H0Z"
            fill="#b9c4f6"
          />
        </G>

        {/* Mid hills (#8fdcb6) + exact staggered trees */}
        <G transform={`translate(${midX.toFixed(1)}, 0)`}>
          <Path
            d="M0 172C40 146 80 150 120 166S210 144 250 158 320 176 350 166C390 146 430 150 470 166S560 144 600 158 670 176 700 166V210H0Z"
            fill="#8fdcb6"
          />
          <Path d={TREES_PATH} fill="#3fae82" />
          <Path d={TRUNKS_PATH} stroke="#7a5a3c" strokeWidth={5} strokeLinecap="round" />
        </G>

        {/* Sidewalk + dashed road */}
        <Rect y="184" width="350" height="26" fill="#f3f1ff" />
        <G transform={`translate(${nearX.toFixed(1)}, 0)`}>
          <Path
            d="M10 197H50M80 197H120M150 197H190M220 197H260M290 197H330M360 197H400M430 197H470"
            stroke="#c3bdf3"
            strokeWidth={4}
            strokeLinecap="round"
          />
        </G>
      </Svg>

      {/* Centered Athlete */}
      <View pointerEvents="none" style={[styles.manWrap, { bottom: foot }]}>
        <FitAthleteFigure
          move={gait}
          width={manW}
          height={manH}
          bare
          paused={!animated || reduceMotion}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    width: "100%",
    backgroundColor: "#dfe9fd",
    overflow: "hidden",
    position: "relative",
  },
  manWrap: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
  },
});
