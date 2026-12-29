/**
 * Screen 7a — Settings > Export (`app/settingsExport.tsx`)
 * Exact match to the Export design:
 * - 5 toggleable data checkboxes (Urges and slips OFF by default)
 * - From segmented control: 30 days | 3 months | Everything
 * - File segmented control: PDF report | Spreadsheet
 * - Violet "Create my file" button generating real PDF / CSV via `exportService`
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useFocusEffect, useRouter } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  SectionTitleRow,
  SpiritualButton,
  SpiritualCard,
  SpiritualScreenHeader,
  SpiritualSegmentedControl,
} from "@/components/spiritual/SpiritualPrimitives";
import { getEntriesCompletionSummary } from "@/lib/firestoreDatabase";
import { generateAndShareExport } from "@/lib/settings/exportService";
import type {
  ExportFormat,
  ExportRange,
  ExportSelection,
} from "@/lib/settings/types";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

export default function SettingsExportScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const [habitsDays, setHabitsDays] = useState(0);
  const [selection, setSelection] = useState<ExportSelection>({
    habits: true,
    deen: true,
    diet: false,
    workouts: false,
    urges: false, // Private. Off by default
    range: "30d",
    format: "pdf",
  });
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    const summary = await getEntriesCompletionSummary().catch(() => ({
      total: 0,
      done: 0,
      rate: 0,
    }));
    setHabitsDays(summary.total);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const toggleItem = (
    key: "habits" | "deen" | "diet" | "workouts" | "urges",
  ) => {
    Haptics.selectionAsync().catch(() => {});
    setSelection((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const hasAnySelected =
    selection.habits ||
    selection.deen ||
    selection.diet ||
    selection.workouts ||
    selection.urges;

  const handleCreateFile = async () => {
    if (!hasAnySelected || exporting) return;
    setExporting(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    try {
      await generateAndShareExport(selection);
    } catch (err: any) {
      Alert.alert(
        "Export failed",
        err?.message || "Could not create your export file right now.",
      );
    } finally {
      setExporting(false);
    }
  };

  const rows: Array<{
    key: "habits" | "deen" | "diet" | "workouts" | "urges";
    title: string;
    subtitle: string;
  }> = [
    {
      key: "habits",
      title: "Habits and streaks",
      subtitle: habitsDays > 0 ? `${habitsDays} logged entries` : "Daily ticks and streaks",
    },
    {
      key: "deen",
      title: "Prayers, Quran and fasts",
      subtitle: "For your own record",
    },
    {
      key: "diet",
      title: "Meals and weight",
      subtitle: "Useful for a dietitian",
    },
    {
      key: "workouts",
      title: "Workouts",
      subtitle: "Sets, weights and records",
    },
    {
      key: "urges",
      title: "Urges and slips",
      subtitle: "Private. Off by default",
    },
  ];

  return (
    <View style={styles.root}>
      <SpiritualScreenHeader title="Export" onBack={() => router.back()} />

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <SectionTitleRow title="What to include" />
        <SpiritualCard style={styles.listCard}>
          {rows.map((r, idx) => {
            const checked = selection[r.key];
            return (
              <View key={r.key}>
                {idx > 0 ? <View style={styles.divider} /> : null}
                <Pressable
                  onPress={() => toggleItem(r.key)}
                  style={styles.row}
                >
                  <View
                    style={[styles.checkbox, checked && styles.checkboxChecked]}
                  >
                    {checked ? (
                      <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                    ) : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowTitle}>{r.title}</Text>
                    <Text style={styles.rowSub}>{r.subtitle}</Text>
                  </View>
                </Pressable>
              </View>
            );
          })}
        </SpiritualCard>

        <SectionTitleRow title="From" />
        <SpiritualSegmentedControl<ExportRange>
          value={selection.range}
          onChange={(range) => setSelection((p) => ({ ...p, range }))}
          options={[
            { value: "30d", label: "30 days" },
            { value: "3m", label: "3 months" },
            { value: "all", label: "Everything" },
          ]}
        />

        <SectionTitleRow title="File" />
        <SpiritualSegmentedControl<ExportFormat>
          value={selection.format}
          onChange={(format) => setSelection((p) => ({ ...p, format }))}
          options={[
            { value: "pdf", label: "PDF report" },
            { value: "csv", label: "Spreadsheet" },
          ]}
        />

        <View style={styles.ctaWrap}>
          <SpiritualButton
            label={exporting ? "Creating file..." : "Create my file"}
            variant="violet"
            icon="download-outline"
            disabled={!hasAnySelected || exporting}
            onPress={() => void handleCreateFile()}
          />
          <Text style={styles.footnote}>
            You pick where to save or send it next.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: SPIRITUAL_COLORS.lightBg,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 4,
    gap: 14,
  },
  listCard: {
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.lightRingIdle,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
  },
  checkboxChecked: {
    backgroundColor: SPIRITUAL_COLORS.emerald,
    borderColor: SPIRITUAL_COLORS.emerald,
  },
  rowTitle: {
    fontSize: 15.5,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  rowSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
  ctaWrap: {
    marginTop: 8,
    gap: 10,
  },
  footnote: {
    fontSize: 12.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    textAlign: "center",
  },
});

