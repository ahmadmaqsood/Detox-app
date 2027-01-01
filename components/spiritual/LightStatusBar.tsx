import { useIsFocused } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";

/** Light clock and battery icons while a dark screen is in front. */
export function LightStatusBar() {
  return useIsFocused() ? <StatusBar style="light" /> : null;
}
