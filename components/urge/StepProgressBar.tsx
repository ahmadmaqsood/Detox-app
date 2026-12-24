import { StyleSheet, View } from "react-native";

import type { UrgePalette } from "./urgeTheme";

export function StepProgressBar({
  total,
  completedIndices,
  activeIndex,
  p,
}: {
  total: number;
  completedIndices: number[];
  activeIndex?: number;
  p: UrgePalette;
}) {
  const doneSet = new Set(completedIndices);

  return (
    <View style={styles.row}>
      {Array.from({ length: Math.max(1, total) }).map((_, idx) => {
        const isDone = doneSet.has(idx);
        const isActive = !isDone && idx === activeIndex;
        const bg = isDone
          ? p.mintDoneCheck
          : isActive
            ? p.indigo
            : p.track;

        return <View key={idx} style={[styles.segment, { backgroundColor: bg }]} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  segment: {
    flex: 1,
    height: 4.5,
    borderRadius: 999,
  },
});
