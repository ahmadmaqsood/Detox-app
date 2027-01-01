/** Prayer times for where the phone is. The position is rounded to about 10 km before saving. */

import * as Location from "expo-location";
import { Platform } from "react-native";

import { distanceMeters } from "@/lib/placeAutoSwitch";
import { CITIES_CATALOG, findCityById } from "./spiritualCatalog";
import { getDeenSettings, updateDeenSettings } from "./spiritualStorage";
import type { CityLocation, DeenSettings } from "./types";

export type DeenPlace = Pick<
  DeenSettings,
  | "cityId"
  | "customCityName"
  | "lat"
  | "lng"
  | "timezoneOffsetHours"
  | "calculationMethod"
  | "asrJuristic"
  | "useMyLocation"
>;

const area = (degrees: number) => Math.round(degrees * 10) / 10;

export function deenPlaceLabel(settings: DeenPlace): string {
  const city = findCityById(settings.cityId);
  return settings.customCityName ?? `${city.name}, ${city.country}`;
}

export function placeForCity(city: CityLocation): DeenPlace {
  return {
    cityId: city.id,
    customCityName: null,
    lat: city.lat,
    lng: city.lng,
    timezoneOffsetHours: city.timezoneOffsetHours,
    calculationMethod: city.defaultMethod,
    asrJuristic: city.defaultAsr,
    useMyLocation: false,
  };
}

/** Times for a spot follow the closest listed city's method, unless that city is far away. */
export function placeForSpot(
  spot: { lat: number; lng: number },
  current: DeenPlace,
): DeenPlace {
  const [nearest] = CITIES_CATALOG.map((city) => ({ city, km: distanceMeters(spot, city) / 1000 })).sort(
    (a, b) => a.km - b.km,
  );
  const { city, km } = nearest;
  const isSameRegion = km < 800;
  return {
    cityId: city.id,
    customCityName: km < 40 ? null : km < 300 ? `Near ${city.name}` : "Your location",
    lat: area(spot.lat),
    lng: area(spot.lng),
    timezoneOffsetHours: -new Date().getTimezoneOffset() / 60,
    calculationMethod: isSameRegion ? city.defaultMethod : current.calculationMethod,
    asrJuristic: isSameRegion ? city.defaultAsr : current.asrJuristic,
    useMyLocation: true,
  };
}

async function readSpot(mayAsk: boolean): Promise<{ lat: number; lng: number } | null> {
  // The phone's own "turn on location" question only when location is off, and only on a tap
  const isOn = await Location.hasServicesEnabledAsync();
  if (!isOn && !mayAsk) return null;
  const locate = (accuracy: Location.Accuracy) =>
    Location.getCurrentPositionAsync({ accuracy, mayShowUserSettingsDialog: !isOn });
  const position =
    (await Location.getLastKnownPositionAsync({ maxAge: 30 * 60_000 })) ??
    (await Promise.race([
      // Cell towers and Wi-Fi are quick; some phones only have GPS switched on
      locate(Location.Accuracy.Low).catch(() => locate(Location.Accuracy.High)),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), isOn ? 25_000 : 45_000)),
    ]));
  return position && { lat: position.coords.latitude, lng: position.coords.longitude };
}

/** Asks for permission if needed. */
export async function findMyPlace(
  current: DeenPlace,
): Promise<{ place: DeenPlace } | { error: "denied" | "unavailable" }> {
  if (Platform.OS === "web") return { error: "unavailable" };
  try {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return { error: "denied" };
    const spot = await readSpot(true);
    return spot ? { place: placeForSpot(spot, current) } : { error: "unavailable" };
  } catch {
    return { error: "unavailable" };
  }
}

let lastCheck = 0;

/** Follows the user when they travel. True when the prayer times moved to another area. */
export async function followMyLocation(): Promise<boolean> {
  if (Platform.OS === "web" || Date.now() - lastCheck < 30 * 60_000) return false;
  const settings = await getDeenSettings();
  if (!settings.useMyLocation) return false;
  lastCheck = Date.now();
  try {
    if (!(await Location.getForegroundPermissionsAsync()).granted) return false;
    const spot = await readSpot(false);
    if (!spot || distanceMeters(spot, settings) < 15_000) return false;
    const place = placeForSpot(spot, settings);
    // Another city's masjid keeps other times
    await updateDeenSettings({ ...place, prayerAdjustMin: {} });
    return true;
  } catch {
    return false;
  }
}
