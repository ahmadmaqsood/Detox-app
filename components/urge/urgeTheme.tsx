import { StyleSheet, View } from "react-native";
import Svg, {
  Defs,
  LinearGradient,
  RadialGradient,
  Rect,
  Stop,
} from "react-native-svg";

import { useAppearance } from "@/store/AppearanceContext";

export interface UrgePalette {
  isDark: boolean;
  bg: string;
  bgTop: string;
  bgMid1: string;
  bgMid2: string;
  bgMid3: string;
  glowTop: string;
  glowTopOpacity: number;
  card: string;
  cardBorder: string;
  cardSubtle: string;
  cardSubtleBorder: string;
  activeStepBg: string;
  activeStepBorder: string;
  insightBg: string;
  insightBorder: string;
  innerCircleBg: string;
  iconBtnBg: string;
  iconBtnBorder: string;
  pillBg: string;
  pillBorder: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textTertiary: string;
  // Exact artifact accent tokens
  indigo: string;
  indigoSoft: string;
  indigoSoftBorder: string;
  indigoText: string;
  holdLavender: string;
  exhaleBlue: string;
  planSizeTint: string;
  shareIndigo: string;
  shareSecondary: string;
  shareMint: string;
  mint: string;
  mintDoneCheck: string;
  mintSecondary: string;
  mintSolid: string;
  mintTextOnSolid: string;
  mintSoft: string;
  mintBorder: string;
  coral: string;
  coralText: string;
  coralSoft: string;
  amber: string;
  amberMid: string;
  amberSoft: string;
  track: string;
  dangerDot: string;
  backdropOverlay: string;
  sheetBg: string;
  sheetHandle: string;
  orbOuterRing: string;
  orbInnerRing: string;
  orbIndigoStart: string;
  orbIndigoEnd: string;
  orbMintStart: string;
  orbMintEnd: string;
  switchTrackOff: string;
  switchTrackOn: string;
  switchThumb: string;
}

const DARK_URGE_PALETTE: UrgePalette = {
  isDark: true,
  bg: "#0b0e1d",
  bgTop: "#26255a",
  bgMid1: "#1f1f45",
  bgMid2: "#181937",
  bgMid3: "#0e1021",
  glowTop: "#4a42a0",
  glowTopOpacity: 0.45,
  card: "rgba(255, 255, 255, 0.06)",
  cardBorder: "rgba(255, 255, 255, 0.11)",
  cardSubtle: "rgba(255, 255, 255, 0.045)",
  cardSubtleBorder: "rgba(255, 255, 255, 0.085)",
  activeStepBg: "#192732",
  activeStepBorder: "#7af1c7",
  insightBg: "#1d1d3f",
  insightBorder: "rgba(167, 157, 254, 0.40)",
  innerCircleBg: "#1d1d42",
  iconBtnBg: "rgba(255, 255, 255, 0.12)",
  iconBtnBorder: "rgba(255, 255, 255, 0.10)",
  pillBg: "rgba(255, 255, 255, 0.09)",
  pillBorder: "rgba(255, 255, 255, 0.12)",
  textPrimary: "#f5f5ff",
  textSecondary: "#d9d9ee",
  textMuted: "#c6c6e0",
  textTertiary: "#b9b9d6",
  indigo: "#a79dfe",
  indigoSoft: "rgba(167, 157, 254, 0.16)",
  indigoSoftBorder: "rgba(167, 157, 254, 0.36)",
  indigoText: "#c9c3ff",
  holdLavender: "#b7aeff",
  exhaleBlue: "#8cc6ff",
  planSizeTint: "#c9c3ff",
  shareIndigo: "#4a3dee",
  shareSecondary: "#e6e3ff",
  shareMint: "#8ff7d5",
  mint: "#7af1c7",
  mintDoneCheck: "#5fcfa8",
  mintSecondary: "#a9f7dc",
  mintSolid: "#7af1c7",
  mintTextOnSolid: "#0c1f1a",
  mintSoft: "rgba(122, 241, 199, 0.16)",
  mintBorder: "#7af1c7",
  coral: "#fd896f",
  coralText: "#ff9a82",
  coralSoft: "rgba(253, 137, 111, 0.16)",
  amber: "#ffc061",
  amberMid: "#ffb547",
  amberSoft: "rgba(255, 192, 97, 0.16)",
  track: "rgba(255, 255, 255, 0.17)",
  dangerDot: "#fd896f",
  backdropOverlay: "rgba(5, 7, 16, 0.76)",
  sheetBg: "#181937",
  sheetHandle: "rgba(255, 255, 255, 0.22)",
  orbOuterRing: "rgba(255, 255, 255, 0.08)",
  orbInnerRing: "rgba(255, 255, 255, 0.13)",
  orbIndigoStart: "#b3abff",
  orbIndigoEnd: "#6a5cf5",
  orbMintStart: "#b4f8e0",
  orbMintEnd: "#35bd92",
  switchTrackOff: "rgba(255, 255, 255, 0.20)",
  switchTrackOn: "#4fd3a8",
  switchThumb: "#FFFFFF",
};

const LIGHT_URGE_PALETTE: UrgePalette = {
  isDark: false,
  bg: "#F3F5FA",
  bgTop: "#E7E5FF",
  bgMid1: "#ECEBFF",
  bgMid2: "#F1F3FA",
  bgMid3: "#F4F6FB",
  glowTop: "#5243F0",
  glowTopOpacity: 0.14,
  card: "#FFFFFF",
  cardBorder: "#E2E8F0",
  cardSubtle: "#F8FAFC",
  cardSubtleBorder: "#E8ECF4",
  activeStepBg: "#ECFCF5",
  activeStepBorder: "#10B981",
  insightBg: "#F1F0FF",
  insightBorder: "#CFCBFC",
  innerCircleBg: "#ECEBFF",
  iconBtnBg: "#FFFFFF",
  iconBtnBorder: "#E2E8F0",
  pillBg: "#FFFFFF",
  pillBorder: "#DCE2EC",
  textPrimary: "#111827",
  textSecondary: "#374151",
  textMuted: "#6B7280",
  textTertiary: "#64748B",
  indigo: "#5243F0",
  indigoSoft: "#ECEBFF",
  indigoSoftBorder: "#C7C2FB",
  indigoText: "#3730A3",
  holdLavender: "#7C6EF6",
  exhaleBlue: "#3B82F6",
  planSizeTint: "#4F46E5",
  shareIndigo: "#4a3dee",
  shareSecondary: "#e6e3ff",
  shareMint: "#8ff7d5",
  mint: "#059669",
  mintDoneCheck: "#10B981",
  mintSecondary: "#047857",
  mintSolid: "#10B981",
  mintTextOnSolid: "#FFFFFF",
  mintSoft: "#DCFCE7",
  mintBorder: "#10B981",
  coral: "#EA580C",
  coralText: "#DC2626",
  coralSoft: "#FFEDD5",
  amber: "#D97706",
  amberMid: "#F59E0B",
  amberSoft: "#FEF3C7",
  track: "#E2E8F0",
  dangerDot: "#EF4444",
  backdropOverlay: "rgba(15, 23, 42, 0.45)",
  sheetBg: "#FFFFFF",
  sheetHandle: "#CBD5E1",
  orbOuterRing: "rgba(82, 67, 240, 0.12)",
  orbInnerRing: "rgba(82, 67, 240, 0.18)",
  orbIndigoStart: "#a79dfe",
  orbIndigoEnd: "#4a3dee",
  orbMintStart: "#7af1c7",
  orbMintEnd: "#10B981",
  switchTrackOff: "#CBD5E1",
  switchTrackOn: "#10B981",
  switchThumb: "#FFFFFF",
};

export function useUrgePalette(): UrgePalette {
  const { scheme } = useAppearance();
  return scheme === "dark" ? DARK_URGE_PALETTE : LIGHT_URGE_PALETTE;
}

export function UrgeBackdrop({ p }: { p: UrgePalette }) {
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="urgeBgVert" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={p.bgTop} stopOpacity="1" />
            <Stop offset="24%" stopColor={p.bgMid1} stopOpacity="1" />
            <Stop offset="50%" stopColor={p.bgMid2} stopOpacity="1" />
            <Stop offset="76%" stopColor={p.bgMid3} stopOpacity="1" />
            <Stop offset="100%" stopColor={p.bg} stopOpacity="1" />
          </LinearGradient>
          <RadialGradient id="urgeTopGlow" cx="50%" cy="4%" r="58%">
            <Stop offset="0%" stopColor={p.glowTop} stopOpacity={p.glowTopOpacity} />
            <Stop offset="100%" stopColor={p.glowTop} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#urgeBgVert)" />
        <Rect width="100%" height="100%" fill="url(#urgeTopGlow)" />
      </Svg>
    </View>
  );
}
