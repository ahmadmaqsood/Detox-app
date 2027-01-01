/**
 * Profile, Places, Support Contact & Quick-Add Domain Types.
 * Offline-first schema synced cleanly to Firestore under `users/{uid}/profile_v2/*`.
 */

import type { Mode } from "@/lib/types";

export type AppLanguage = "en" | "roman_ur" | "ur";

export interface UserProfilePrefs {
  displayName: string;
  avatarColor: string; // default "#7CF2C8"
  avatarEmoji?: string;
  language: AppLanguage;
  memberSinceIso: string; // YYYY-MM-DD
  updatedAt: number;
}

export interface SupportContactPrefs {
  primaryName: string;
  primaryRelation: string; // e.g. "Friend", "Brother"
  primaryPhone: string;
  showCallInUrgeMode: boolean;
  offerIMadeItInUrgeMode: boolean;
  secondaryName: string;
  secondaryRelation: string;
  secondaryPhone: string;
  updatedAt: number;
}

export interface CustomPlace {
  id: string;
  name: string;
  icon: "home-outline" | "business-outline" | "airplane-outline" | "school-outline" | "cafe-outline" | "location-outline";
  mappedMode: Mode; // maps to core habit mode
  createdAt: number;
}

export interface PlacesPrefs {
  activePlaceId: string; // "home" | "hostel" | "office" | "travel" | custom id
  autoSwitchEnabled: boolean;
  customPlaces: CustomPlace[];
  updatedAt: number;
}

export interface DrawerLiveSummary {
  displayName: string;
  avatarColor: string;
  streak: number;
  xp: number;
  prayersDoneToday: number;
  kcalLeft: number | null;
  fitnessSubtitle: string;
  focusMinToday: number;
  urgesResisted: number;
  badgesUnlocked: number;
  badgesTotal: number;
}

export interface SevenDayHabitDot {
  isoDate: string;
  letter: string; // "M", "T", "W", ...
  doneCount: number;
  totalCount: number;
  metHalf: boolean;
}

