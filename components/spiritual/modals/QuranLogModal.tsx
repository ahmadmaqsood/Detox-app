/**
 * Interactive modals for Deen Quran screen:
 * - Log pages read / set daily goal & current page
 * - Manage Memorisation (Surah + ayat progress)
 * - View & add Bookmarks
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import * as WebBrowser from "expo-web-browser";
import React, { useEffect, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { SpiritualButton } from "@/components/spiritual/SpiritualPrimitives";
import { POPULAR_SURAHS, surahForPage } from "@/lib/spiritual/spiritualCatalog";
import { SPIRITUAL_COLORS, SPIRITUAL_RADII } from "@/lib/spiritual/spiritualTheme";
import type { QuranState } from "@/lib/spiritual/types";

export type QuranModalMode = "log" | "memorise" | "bookmarks" | null;

export function QuranActionModal({
  mode,
  quran,
  onClose,
  onLogPages,
  onUpdateGoalAndPage,
  onSaveMemorise,
  onAddBookmark,
  onRemoveBookmark,
}: {
  mode: QuranModalMode;
  quran: QuranState;
  onClose: () => void;
  onLogPages: (pages: number) => void;
  onUpdateGoalAndPage: (dailyGoal: number, currentPage: number) => void;
  onSaveMemorise: (surah: string, done: number, total: number) => void;
  onAddBookmark: (page: number, note: string) => void;
  onRemoveBookmark: (id: string) => void;
}) {
  const [pagesInput, setPagesInput] = useState("1");
  const [goalInput, setGoalInput] = useState(String(quran.dailyPageGoal || 9));
  const [pageNumInput, setPageNumInput] = useState(String(quran.currentPage || 0));

  const [memSurah, setMemSurah] = useState(quran.memorisingSurah || "Al-Mulk");
  const [memDone, setMemDone] = useState(String(quran.memorisingDoneAyat || 0));
  const [memTotal, setMemTotal] = useState(String(quran.memorisingTotalAyat || 30));

  const [bmNote, setBmNote] = useState("");

  useEffect(() => {
    if (mode === "log") {
      setPagesInput("1");
      setGoalInput(String(quran.dailyPageGoal || 9));
      setPageNumInput(String(quran.currentPage || 0));
    } else if (mode === "memorise") {
      setMemSurah(quran.memorisingSurah || "Al-Mulk");
      setMemDone(String(quran.memorisingDoneAyat || 0));
      setMemTotal(String(quran.memorisingTotalAyat || 30));
    } else if (mode === "bookmarks") {
      setBmNote("");
    }
  }, [mode, quran]);

  if (!mode) return null;

  const readPage = Math.min(604, (quran.currentPage || 0) + 1);

  return (
    <Modal visible={mode !== null} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <Text style={styles.title}>
              {mode === "log"
                ? "Log Quran reading"
                : mode === "memorise"
                  ? "Memorising"
                  : "Bookmarks"}
            </Text>
            <Pressable onPress={onClose} hitSlop={12} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={SPIRITUAL_COLORS.lightInk} />
            </Pressable>
          </View>

          {mode === "log" ? (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>
              <SpiritualButton
                label={`Read page ${readPage} on Quran.com`}
                variant="softViolet"
                icon="book-outline"
                onPress={() => {
                  void WebBrowser.openBrowserAsync(`https://quran.com/page/${readPage}`).catch(() => {});
                }}
              />
              <Text style={styles.label}>How many pages did you read?</Text>
              <View style={styles.quickRow}>
                {[1, 2, 4, 9, 20].map((n) => (
                  <Pressable
                    key={n}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      onLogPages(n);
                      onClose();
                    }}
                    style={styles.quickChip}
                  >
                    <Text style={styles.quickChipText}>+{n}</Text>
                  </Pressable>
                ))}
              </View>

              <View style={styles.inputRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Custom pages read now</Text>
                  <Text style={styles.rowSub}>Adds to today and advances page</Text>
                </View>
                <TextInput
                  value={pagesInput}
                  onChangeText={setPagesInput}
                  keyboardType="number-pad"
                  style={styles.numInput}
                />
              </View>
              <SpiritualButton
                label="Add pages read"
                variant="mint"
                onPress={() => {
                  const n = Math.max(1, parseInt(pagesInput, 10) || 1);
                  onLogPages(n);
                  onClose();
                }}
              />

              <View style={styles.divider} />
              <Text style={styles.label}>Update bookmark position & daily goal</Text>
              <View style={styles.inputRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Current mushaf page</Text>
                  <Text style={styles.rowSub}>0 to 604</Text>
                </View>
                <TextInput
                  value={pageNumInput}
                  onChangeText={setPageNumInput}
                  keyboardType="number-pad"
                  style={styles.numInput}
                />
              </View>
              <View style={styles.inputRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Daily page target</Text>
                  <Text style={styles.rowSub}>e.g. 9 pages or 20 (1 juz)</Text>
                </View>
                <TextInput
                  value={goalInput}
                  onChangeText={setGoalInput}
                  keyboardType="number-pad"
                  style={styles.numInput}
                />
              </View>
              <SpiritualButton
                label="Save page & goal"
                variant="violet"
                onPress={() => {
                  const g = Math.max(1, Math.min(60, parseInt(goalInput, 10) || 9));
                  const p = Math.max(0, Math.min(604, parseInt(pageNumInput, 10) || 0));
                  onUpdateGoalAndPage(g, p);
                  onClose();
                }}
              />
            </ScrollView>
          ) : null}

          {mode === "memorise" ? (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 14 }}>
              <Text style={styles.label}>Choose a surah or type your own</Text>
              <View style={styles.surahWrap}>
                {POPULAR_SURAHS.filter((s) => s.number >= 55).map((s) => {
                  const active = memSurah === s.name;
                  return (
                    <Pressable
                      key={s.number}
                      onPress={() => {
                        setMemSurah(s.name);
                        setMemTotal(String(s.ayatCount));
                      }}
                      style={[styles.surahPill, active && styles.surahPillActive]}
                    >
                      <Text style={[styles.surahPillTxt, active && { color: "#FFFFFF" }]}>
                        {s.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <TextInput
                value={memSurah}
                onChangeText={setMemSurah}
                placeholder="Surah name (e.g. Al-Mulk)"
                placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
                style={styles.fullInput}
              />

              <View style={styles.inputRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Ayat memorised</Text>
                </View>
                <TextInput
                  value={memDone}
                  onChangeText={setMemDone}
                  keyboardType="number-pad"
                  style={styles.numInput}
                />
              </View>
              <View style={styles.inputRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>Total ayat in surah</Text>
                </View>
                <TextInput
                  value={memTotal}
                  onChangeText={setMemTotal}
                  keyboardType="number-pad"
                  style={styles.numInput}
                />
              </View>
              <SpiritualButton
                label="Save memorisation"
                variant="violet"
                onPress={() => {
                  const total = Math.max(1, parseInt(memTotal, 10) || 30);
                  const done = Math.max(0, Math.min(total, parseInt(memDone, 10) || 0));
                  onSaveMemorise(memSurah.trim() || "Al-Mulk", done, total);
                  onClose();
                }}
              />
            </ScrollView>
          ) : null}

          {mode === "bookmarks" ? (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
              <View style={styles.bmAddBox}>
                <Text style={styles.rowTitle}>
                  Save current page ({Math.max(1, quran.currentPage || 1)} ·{" "}
                  {surahForPage(Math.max(1, quran.currentPage || 1)).name})
                </Text>
                <TextInput
                  value={bmNote}
                  onChangeText={setBmNote}
                  placeholder="Optional note (e.g. after Fajr)"
                  placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
                  style={styles.fullInput}
                />
                <SpiritualButton
                  label="Add bookmark"
                  variant="mint"
                  onPress={() => {
                    onAddBookmark(Math.max(1, quran.currentPage || 1), bmNote.trim());
                    setBmNote("");
                  }}
                />
              </View>

              {quran.bookmarks.length === 0 ? (
                <Text style={styles.emptyText}>
                  No bookmarks saved yet. Save your page above whenever you pause reading.
                </Text>
              ) : (
                quran.bookmarks.map((bm) => (
                  <View key={bm.id} style={styles.bmRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>
                        {bm.surahName} · Page {bm.pageNumber}
                      </Text>
                      {bm.note ? <Text style={styles.rowSub}>{bm.note}</Text> : null}
                    </View>
                    <Pressable
                      onPress={() => onRemoveBookmark(bm.id)}
                      hitSlop={10}
                      style={styles.closeBtn}
                    >
                      <Ionicons name="trash-outline" size={17} color={SPIRITUAL_COLORS.coral} />
                    </Pressable>
                  </View>
                ))
              )}
            </ScrollView>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: "rgba(18,24,38,0.52)",
    justifyContent: "flex-end",
  },
  sheet: {
    backgroundColor: SPIRITUAL_COLORS.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 34,
    maxHeight: "82%",
    gap: 14,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: SPIRITUAL_COLORS.lightToggleOff,
    alignSelf: "center",
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    fontSize: 19,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: SPIRITUAL_COLORS.lightChipBg,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 13,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightMuted,
  },
  quickRow: {
    flexDirection: "row",
    gap: 8,
  },
  quickChip: {
    flex: 1,
    height: 44,
    borderRadius: 14,
    backgroundColor: SPIRITUAL_COLORS.emeraldTint,
    alignItems: "center",
    justifyContent: "center",
  },
  quickChipText: {
    fontSize: 15,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.emeraldDeepText,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightInk,
  },
  rowSub: {
    fontSize: 12.5,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
  numInput: {
    width: 96,
    height: 44,
    borderRadius: SPIRITUAL_RADII.input,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.lightInputBorder,
    backgroundColor: SPIRITUAL_COLORS.lightInputBg,
    textAlign: "center",
    fontSize: 16,
    fontWeight: "800",
    color: SPIRITUAL_COLORS.lightInk,
  },
  fullInput: {
    height: 46,
    borderRadius: SPIRITUAL_RADII.input,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.lightInputBorder,
    backgroundColor: SPIRITUAL_COLORS.lightInputBg,
    paddingHorizontal: 14,
    fontSize: 15,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightInk,
  },
  divider: {
    height: 1,
    backgroundColor: SPIRITUAL_COLORS.lightDivider,
    marginVertical: 4,
  },
  surahWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  surahPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: SPIRITUAL_COLORS.lightChipBg,
  },
  surahPillActive: {
    backgroundColor: SPIRITUAL_COLORS.violet,
  },
  surahPillTxt: {
    fontSize: 13,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightChipText,
  },
  bmAddBox: {
    gap: 10,
    padding: 14,
    borderRadius: 18,
    backgroundColor: SPIRITUAL_COLORS.lightInputBg,
  },
  bmRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 14,
    borderRadius: 16,
    backgroundColor: SPIRITUAL_COLORS.lightInputBg,
  },
  emptyText: {
    textAlign: "center",
    color: SPIRITUAL_COLORS.lightMuted,
    fontSize: 13.5,
    fontWeight: "500",
    paddingVertical: 18,
  },
});

