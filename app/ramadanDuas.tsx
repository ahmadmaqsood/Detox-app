/** Ramadan · My dua list: written before Ramadan, read in the last ten nights. */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  SpiritualButton,
  SpiritualCard,
  SpiritualLoadingView,
  SpiritualScreenHeader,
} from "@/components/spiritual/SpiritualPrimitives";
import { getRamadanState, updateRamadanState } from "@/lib/spiritual/spiritualStorage";
import { SPIRITUAL_COLORS } from "@/lib/spiritual/spiritualTheme";

export default function RamadanDuasScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [duas, setDuas] = useState<string[] | null>(null);
  const [text, setText] = useState("");

  useEffect(() => {
    void getRamadanState().then((r) => setDuas(r.duaList));
  }, []);

  if (!duas) return <SpiritualLoadingView label="Loading your duas..." />;

  const change = async (next: (list: string[]) => string[]) => {
    Haptics.selectionAsync().catch(() => {});
    setDuas((await updateRamadanState((r) => ({ duaList: next(r.duaList) }))).duaList);
  };

  const add = () => {
    const dua = text.trim();
    if (!dua) return;
    setText("");
    void change((list) => (list.includes(dua) ? list : [...list, dua]));
  };

  const remove = (dua: string) =>
    Alert.alert("Remove this dua?", dua, [
      { text: "Keep", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => void change((list) => list.filter((d) => d !== dua)),
      },
    ]);

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <SpiritualScreenHeader title="My dua list" onBack={() => router.back()} />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: Math.max(insets.bottom, 16) + 28 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <SpiritualCard style={styles.card}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="For my parents' health"
            placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
            accessibilityLabel="Write a dua"
            multiline
            maxLength={300}
            style={styles.input}
          />
          <SpiritualButton label="Add to my list" onPress={add} disabled={!text.trim()} />
        </SpiritualCard>

        {duas.length ? (
          <SpiritualCard style={styles.list}>
            {duas.map((dua, i) => (
              <View key={dua} style={[styles.row, i > 0 && styles.line]}>
                <Text style={styles.dua}>{dua}</Text>
                <Pressable
                  onPress={() => remove(dua)}
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove: ${dua}`}
                >
                  <Ionicons name="trash-outline" size={20} color={SPIRITUAL_COLORS.lightMuted} />
                </Pressable>
              </View>
            ))}
          </SpiritualCard>
        ) : (
          <Text style={styles.empty}>
            Write what you want to ask Allah for. It will be here on the last ten nights.
          </Text>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: SPIRITUAL_COLORS.lightBg },
  content: { paddingHorizontal: 20, paddingTop: 4, gap: 16 },
  card: { padding: 16, gap: 12 },
  input: {
    minHeight: 84,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: SPIRITUAL_COLORS.lightInputBorder,
    backgroundColor: SPIRITUAL_COLORS.lightInputBg,
    padding: 12,
    fontSize: 16,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightInk,
    textAlignVertical: "top",
  },
  list: { paddingHorizontal: 16, paddingVertical: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 15 },
  line: { borderTopWidth: 1, borderTopColor: SPIRITUAL_COLORS.lightTrack },
  dua: {
    flex: 1,
    fontSize: 16,
    fontWeight: "600",
    lineHeight: 23,
    color: SPIRITUAL_COLORS.lightInk,
  },
  empty: {
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 22,
    textAlign: "center",
    color: SPIRITUAL_COLORS.lightMuted,
    paddingHorizontal: 20,
  },
});
