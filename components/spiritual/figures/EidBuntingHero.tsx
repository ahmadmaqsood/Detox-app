/**
 * Figure 7 — Eid Festive Bunting Banner (`RamadanEid.dc.html`, `350×64`).
 * 100% verbatim SVG triangles and colors.
 */

import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";

const FLAGS: Array<{ d: string; fill: string }> = [
  { d: "M6 20h22l-11 24z", fill: "#7CF2C8" },
  { d: "M35 26h22l-11 24z", fill: "#FFC76B" },
  { d: "M64 31h22l-11 24z", fill: "#FF9F85" },
  { d: "M93 32h22l-11 24z", fill: "#C9C2FF" },
  { d: "M122 29h22l-11 24z", fill: "#7CF2C8" },
  { d: "M151 24h22l-11 24z", fill: "#FFC76B" },
  { d: "M180 19h22l-11 24z", fill: "#FF9F85" },
  { d: "M209 26h22l-11 24z", fill: "#C9C2FF" },
  { d: "M238 31h22l-11 24z", fill: "#7CF2C8" },
  { d: "M267 32h22l-11 24z", fill: "#FFC76B" },
  { d: "M296 30h22l-11 24z", fill: "#FF9F85" },
  { d: "M325 24h22l-11 24z", fill: "#C9C2FF" },
];

export function EidBuntingSvg() {
  return (
    <View pointerEvents="none" style={styles.wrap}>
      <Svg width="100%" height={64} viewBox="0 0 350 64" preserveAspectRatio="xMidYMin meet">
        {FLAGS.map((f, i) => (
          <Path key={i} d={f.d} fill={f.fill} />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 64,
  },
});

