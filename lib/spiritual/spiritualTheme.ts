/**
 * Exact Design System Tokens for the Spiritual (Deen & Ramadan) Module.
 * Matches every hex color, radius, shadow, and surface from the Claude artifact.
 */

import { Platform, type ViewStyle } from "react-native";

export const SPIRITUAL_COLORS = {
  // Light screen surfaces
  lightBg: "#F1F3F8",
  lightInk: "#121826",
  lightMuted: "#5B6478",
  lightCard: "#FFFFFF",
  lightDivider: "#EEF0F7",
  lightTrack: "#E4E8F1",
  lightChipBg: "#EEF0F7",
  lightChipText: "#3A4359",
  lightToggleOff: "#D5DAE6",
  lightRingIdle: "#8A93AB",
  lightRingDashed: "#B4BBCC",
  lightInputBorder: "#DDE1EC",
  lightInputBg: "#F8F9FC",
  lightPlaceholder: "#6B7389",

  // Dark / Night screen surfaces
  darkBg: "#14123C",
  darkInk: "#F4F5FB",
  darkMuted: "#C6C3E6",
  darkHeroSub: "#E4E0FF",
  darkPanel: "#241F6B",
  darkPanelMid: "#2B2478",
  darkPanelBright: "#2F2888",
  darkGlass: "rgba(255,255,255,0.10)",
  darkGlassSoft: "rgba(255,255,255,0.08)",
  darkGlassMid: "rgba(255,255,255,0.16)",
  darkGlassTrack: "rgba(255,255,255,0.18)",
  darkDivider: "rgba(255,255,255,0.12)",
  darkRingIdle: "#A79EFF",

  // Semantic accents
  violet: "#4F3FF0",
  violetTint: "#EAE7FF",
  violetDeepText: "#2E2494",
  violetAltText: "#3A2AD8",
  violetSoft: "#C9C2FF",
  violetLight: "#DAD6FF",
  violetTrack: "#4A41A8",
  violetBeadIdle: "#6258C4",

  mint: "#7CF2C8",
  mintInk: "#06261B",

  emerald: "#0B8F66",
  emeraldHero: "#0A6B4D",
  emeraldHeroSub: "#CFF3E3",
  emeraldIcon: "#0B7A57",
  emeraldTint: "#E1F6EC",
  emeraldDeepText: "#0B3D2B",
  emeraldRefText: "#2F6B54",
  emeraldPartial: "#9ADCC0",

  gold: "#FFC76B",
  goldDeepText: "#2E1C00",
  goldText: "#3D2600",
  goldWarm: "#E09A2C",
  goldDark: "#D98A00",
  goldExcused: "#FFD28A",
  goldExcusedText: "#4A2C00",
  goldTint: "#FFF1D6",
  goldTintSub: "#5C3700",
  goldTintRef: "#7A4600",
  goldIcon: "#8A4B00",
  goldCalligraphy: "#FFD98A",

  indigoBanner: "#1B1850",
  indigoBannerSub: "#D3D0F2",
  solarSky: "#3A2FC4",
  solarGlow: "#6A4FD6",
  solarGlowWarm: "#A765C4",
  solarHill: "#251E80",

  blue: "#1565C0",
  blueIcon: "#1557A8",
  blueTint: "#E3F1FF",
  blueDeepText: "#0B3A6E",
  waterFill: "#5AA6EE",
  waterEmpty: "#EAF4FF",
  waterBorder: "#2F74C0",

  coral: "#B5321A",
  coralBorder: "#C2381D",
  coralTint: "#FFE9E3",
  coralDeepText: "#5A1608",
  urgeDarkBg: "#4A1F2C",
  urgeIconBg: "#FF9F85",
  urgeIconFg: "#3A0A0A",
  urgeSub: "#F3C9C0",

  navDark: "#121826",
  white: "#FFFFFF",
} as const;

export const SPIRITUAL_RADII = {
  hero: 32,
  cardLg: 28,
  card: 24,
  callout: 22,
  radio: 20,
  tile: 14,
  quickTile: 20,
  input: 14,
  button: 28,
  pill: 999,
} as const;

export const SPIRITUAL_CARD_SHADOW: ViewStyle = Platform.select({
  ios: {
    shadowColor: "#121826",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
  },
  android: {
    elevation: 2,
  },
  default: {},
}) as ViewStyle;

export const SPIRITUAL_BTN_SHADOW: ViewStyle = Platform.select({
  ios: {
    shadowColor: "#121826",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
  },
  android: {
    elevation: 2,
  },
  default: {},
}) as ViewStyle;

export const ARABIC_FONT_FAMILY = Platform.select({
  ios: "Geeza Pro",
  android: "serif",
  default: "serif",
});

