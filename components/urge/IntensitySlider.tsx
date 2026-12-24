import * as Haptics from "expo-haptics";
import { useMemo, useRef, useState } from "react";
import {
  PanResponder,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";

import { getIntensityMeta, getUrgeColor } from "@/lib/urgeModeEngine";
import type { UrgePalette } from "./urgeTheme";

const MIN = 1;
const MAX = 10;
const THUMB_SIZE = 28;
const TRACK_HEIGHT = 11;

export function IntensitySlider({
  value,
  onChange,
  p,
}: {
  value: number;
  onChange: (next: number) => void;
  p: UrgePalette;
}) {
  const [trackWidth, setTrackWidth] = useState(260);
  const trackWidthRef = useRef(260);
  const lastValRef = useRef(value);
  const startXRef = useRef(0);

  const meta = getIntensityMeta(value);
  const numberColor = getUrgeColor(meta.value, p.isDark);

  const valueFromX = (x: number): number => {
    const usable = Math.max(1, trackWidthRef.current - THUMB_SIZE);
    const clamped = Math.max(0, Math.min(usable, x - THUMB_SIZE / 2));
    const ratio = clamped / usable;
    return Math.round(MIN + ratio * (MAX - MIN));
  };

  const applyValue = (next: number) => {
    if (next !== lastValRef.current) {
      lastValRef.current = next;
      Haptics.selectionAsync().catch(() => {});
      onChange(next);
    }
  };

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (evt) => {
          const x = evt.nativeEvent.locationX;
          startXRef.current = x;
          applyValue(valueFromX(x));
        },
        onPanResponderMove: (_evt, gestureState) => {
          applyValue(valueFromX(startXRef.current + gestureState.dx));
        },
        onPanResponderTerminationRequest: () => false,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const onLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) {
      trackWidthRef.current = w;
      setTrackWidth(w);
    }
  };

  const ratio = (value - MIN) / (MAX - MIN);
  const thumbLeft = ratio * Math.max(0, trackWidth - THUMB_SIZE);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: p.card, borderColor: p.cardBorder },
      ]}
    >
      <View style={styles.topRow}>
        <Text style={[styles.title, { color: p.textPrimary }]}>
          How strong is it?
        </Text>
        <View style={styles.readoutRow}>
          <Text style={[styles.bigNum, { color: numberColor }]}>{value}</Text>
          <Text style={[styles.outOf, { color: p.textMuted }]}> /10</Text>
        </View>
      </View>

      <View
        style={styles.sliderTouchArea}
        onLayout={onLayout}
        {...panResponder.panHandlers}
      >
        <View style={styles.trackWrap} pointerEvents="none">
          <Svg width="100%" height={TRACK_HEIGHT}>
            <Defs>
              <LinearGradient id="urgeIntGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <Stop offset="0%" stopColor="#7af1c7" />
                <Stop offset="50%" stopColor="#ffb547" />
                <Stop offset="100%" stopColor="#fd896f" />
              </LinearGradient>
            </Defs>
            <Rect
              width="100%"
              height={TRACK_HEIGHT}
              rx={TRACK_HEIGHT / 2}
              fill="url(#urgeIntGrad)"
            />
          </Svg>
        </View>

        <View
          pointerEvents="none"
          style={[
            styles.thumb,
            {
              left: thumbLeft,
              borderColor: p.isDark ? "rgba(255,255,255,0.45)" : "#FFFFFF",
              shadowColor: p.isDark ? "#000" : "#0F172A",
            },
          ]}
        />
      </View>

      <View style={styles.labelsRow}>
        <Text
          style={[
            styles.scaleLabel,
            {
              color: meta.value <= 3 ? p.mint : p.textMuted,
              fontWeight: meta.value <= 3 ? "700" : "500",
            },
          ]}
        >
          Mild
        </Text>
        <Text
          style={[
            styles.scaleLabel,
            {
              color:
                meta.value >= 4 && meta.value <= 8 ? numberColor : p.textMuted,
              fontWeight: meta.value >= 4 && meta.value <= 8 ? "700" : "500",
            },
          ]}
        >
          {meta.value >= 4 && meta.value <= 8 ? meta.label : "Very strong"}
        </Text>
        <Text
          style={[
            styles.scaleLabel,
            {
              color: meta.value >= 9 ? p.coralText : p.textMuted,
              fontWeight: meta.value >= 9 ? "700" : "500",
            },
          ]}
        >
          Overwhelming
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    borderWidth: 1,
    paddingHorizontal: 18,
    paddingVertical: 15,
    gap: 10,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontSize: 16,
    fontWeight: "700",
  },
  readoutRow: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  bigNum: {
    fontSize: 34,
    fontWeight: "800",
    lineHeight: 38,
    fontVariant: ["tabular-nums"],
  },
  outOf: {
    fontSize: 15,
    fontWeight: "600",
  },
  sliderTouchArea: {
    height: 34,
    justifyContent: "center",
  },
  trackWrap: {
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    overflow: "hidden",
  },
  thumb: {
    position: "absolute",
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 5,
  },
  labelsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  scaleLabel: {
    fontSize: 12.5,
  },
});
