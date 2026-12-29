/**
 * City & Calculation Method Picker Modal for Deen Settings and Qibla.
 */

import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useMemo, useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import {
  CALCULATION_METHODS,
  CITIES_CATALOG,
} from "@/lib/spiritual/spiritualCatalog";
import { SPIRITUAL_COLORS, SPIRITUAL_RADII } from "@/lib/spiritual/spiritualTheme";
import type { CalculationMethodId } from "@/lib/spiritual/types";

export function CityPickerModal({
  visible,
  mode,
  selectedCityId,
  selectedMethodId,
  onSelectCity,
  onSelectMethod,
  onClose,
}: {
  visible: boolean;
  mode: "city" | "method";
  selectedCityId: string;
  selectedMethodId: CalculationMethodId;
  onSelectCity: (cityId: string) => void;
  onSelectMethod: (methodId: CalculationMethodId) => void;
  onClose: () => void;
}) {
  const [query, setQuery] = useState("");

  const filteredCities = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return CITIES_CATALOG;
    return CITIES_CATALOG.filter(
      (c) =>
        c.name.toLowerCase().includes(q) || c.country.toLowerCase().includes(q),
    );
  }, [query]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <Text style={styles.title}>
              {mode === "city" ? "Choose your city" : "Calculation method"}
            </Text>
            <Pressable onPress={onClose} hitSlop={12} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={SPIRITUAL_COLORS.lightInk} />
            </Pressable>
          </View>

          {mode === "city" ? (
            <>
              <View style={styles.searchBox}>
                <Ionicons name="search" size={18} color={SPIRITUAL_COLORS.lightMuted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Search city or country..."
                  placeholderTextColor={SPIRITUAL_COLORS.lightPlaceholder}
                  style={styles.searchInput}
                />
              </View>
              <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
                {filteredCities.map((city) => {
                  const active = city.id === selectedCityId;
                  return (
                    <Pressable
                      key={city.id}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        onSelectCity(city.id);
                        setQuery("");
                        onClose();
                      }}
                      style={[styles.row, active && styles.rowActive]}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rowTitle}>{city.name}</Text>
                        <Text style={styles.rowSub}>{city.country}</Text>
                      </View>
                      {active ? (
                        <Ionicons
                          name="checkmark-circle"
                          size={22}
                          color={SPIRITUAL_COLORS.emerald}
                        />
                      ) : null}
                    </Pressable>
                  );
                })}
                {filteredCities.length === 0 ? (
                  <Text style={styles.emptyText}>No matching cities found.</Text>
                ) : null}
              </ScrollView>
            </>
          ) : (
            <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
              {CALCULATION_METHODS.map((m) => {
                const active = m.id === selectedMethodId;
                return (
                  <Pressable
                    key={m.id}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      onSelectMethod(m.id);
                      onClose();
                    }}
                    style={[styles.row, active && styles.rowActive]}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowTitle}>{m.name}</Text>
                      <Text style={styles.rowSub}>
                        Fajr {m.fajrAngle}° ·{" "}
                        {m.ishaAngle > 0
                          ? `Isha ${m.ishaAngle}°`
                          : `Isha ${m.ishaIntervalMin} min after Maghrib`}
                      </Text>
                    </View>
                    {active ? (
                      <Ionicons
                        name="checkmark-circle"
                        size={22}
                        color={SPIRITUAL_COLORS.emerald}
                      />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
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
    maxHeight: "78%",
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
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: SPIRITUAL_COLORS.lightInputBg,
    borderWidth: 1.5,
    borderColor: SPIRITUAL_COLORS.lightInputBorder,
    borderRadius: SPIRITUAL_RADII.input,
    paddingHorizontal: 14,
    height: 46,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    fontWeight: "600",
    color: SPIRITUAL_COLORS.lightInk,
  },
  list: {
    maxHeight: 380,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 14,
    borderRadius: 16,
    marginBottom: 6,
    backgroundColor: SPIRITUAL_COLORS.lightInputBg,
  },
  rowActive: {
    backgroundColor: SPIRITUAL_COLORS.emeraldTint,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: SPIRITUAL_COLORS.lightInk,
  },
  rowSub: {
    fontSize: 13,
    fontWeight: "500",
    color: SPIRITUAL_COLORS.lightMuted,
    marginTop: 2,
  },
  emptyText: {
    textAlign: "center",
    color: SPIRITUAL_COLORS.lightMuted,
    paddingVertical: 24,
    fontWeight: "600",
  },
});

