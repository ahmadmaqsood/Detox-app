/**
 * "Switch by itself" for Places.
 *
 * Picking a place while the switch is on remembers where the phone is. Later, opening the
 * app near a remembered spot selects that place. Coordinates stay on this phone and are
 * never added to the Places data that is backed up.
 */

import * as Location from "expo-location";
import { Platform } from "react-native";

import { getPlacesPrefs, updatePlacesPrefs } from "@/lib/profile/profileStorage";
import type { Mode } from "@/lib/types";
import Storage from "@/lib/userScopedStorage";

const SPOTS_KEY = "@detox_place_spots_v1";
const MATCH_RADIUS_M = 250;

type Spot = { lat: number; lng: number };

async function getSpots(): Promise<Record<string, Spot>> {
  const raw = await Storage.getItem(SPOTS_KEY);
  return raw ? (JSON.parse(raw) as Record<string, Spot>) : {};
}

async function currentSpot(): Promise<Spot | null> {
  const { granted } = await Location.getForegroundPermissionsAsync();
  if (!granted) return null;
  const pos =
    (await Location.getLastKnownPositionAsync({
      maxAge: 5 * 60_000,
      requiredAccuracy: 150,
    })) ??
    (await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    }));
  return { lat: pos.coords.latitude, lng: pos.coords.longitude };
}

export function distanceMeters(a: Spot, b: Spot): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) *
      Math.cos(rad(b.lat)) *
      Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h));
}

export async function requestPlaceLocation(): Promise<boolean> {
  if (Platform.OS === "web") return false;
  return (await Location.requestForegroundPermissionsAsync()).granted;
}

/** Returns false when the phone's position isn't available. */
export async function rememberPlaceSpot(placeId: string): Promise<boolean> {
  try {
    const spot = await currentSpot();
    if (!spot) return false;
    await Storage.setItem(
      SPOTS_KEY,
      JSON.stringify({ ...(await getSpots()), [placeId]: spot }),
    );
    return true;
  } catch {
    return false;
  }
}

/** Selects the nearest remembered place. Returns its mode when the place changed. */
export async function autoSwitchPlace(): Promise<Mode | null> {
  if (Platform.OS === "web") return null;
  const prefs = await getPlacesPrefs();
  if (!prefs.autoSwitchEnabled) return null;
  const spots = await getSpots();
  if (Object.keys(spots).length === 0) return null;
  const here = await currentSpot();
  if (!here) return null;

  const custom = new Map(prefs.customPlaces.map((p) => [p.id, p.mappedMode]));
  const [nearest] = Object.entries(spots)
    // A custom place may have been removed since
    .filter(([id]) => custom.has(id) || ["home", "hostel", "office", "travel"].includes(id))
    .map(([id, spot]) => ({ id, meters: distanceMeters(here, spot) }))
    .sort((a, b) => a.meters - b.meters);
  if (!nearest || nearest.meters > MATCH_RADIUS_M) return null;
  if (nearest.id === prefs.activePlaceId) return null;

  await updatePlacesPrefs({ activePlaceId: nearest.id });
  return custom.get(nearest.id) ?? (nearest.id as Mode);
}
