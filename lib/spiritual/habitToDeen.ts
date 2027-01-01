/**
 * The other half of `habitAutoTick`: ticking a Namaz or Quran habit by hand also fills in
 * today's prayers and Quran pages in Deen. Only what a habit added is taken back when the
 * habit is unticked; a prayer logged in Deen itself is never removed. Water isn't linked
 * this way on purpose: people log it themselves in Diet.
 */

import { todayISO } from "@/lib/dateUtils";
import { habitSource, namedPrayers, quranPagesPerStep } from "@/lib/habitLink";
import { scheduleFor } from "./deenDayRules";
import { PRAYER_MAP, PRAYERS_META } from "./spiritualCatalog";
import { isPrayerDone } from "./spiritualCalculations";
import {
  getDailyPrayerRecord,
  getDeenSettings,
  hydrateSpiritualFromCloudIfEmpty,
  removePrayerLogEntry,
  savePrayerLogEntry,
  setQuranPagesFromHabit,
} from "./spiritualStorage";

export interface HandTick {
  name: string;
  day: string;
  steps: number;
  target: number;
}

let queue: Promise<unknown> = Promise.resolve();

/** Quick taps on a counter are applied one after another. */
export function applyHabitToDeen(tick: HandTick): Promise<void> {
  const run = queue.then(
    () => apply(tick),
    () => apply(tick),
  );
  queue = run.catch(() => {});
  return run;
}

async function apply({ name, day, steps, target }: HandTick): Promise<void> {
  const source = habitSource(name);
  if (source !== "prayer" && source !== "quran") return;
  await hydrateSpiritualFromCloudIfEmpty();
  if (source === "quran") {
    await setQuranPagesFromHabit(steps * quranPagesPerStep(name), day);
    return;
  }

  const [settings, record] = await Promise.all([getDeenSettings(), getDailyPrayerRecord(day)]);
  const named = namedPrayers(name);
  const all = PRAYERS_META.map((p) => p.key).filter((p) => !named.length || named.includes(p));
  const done = all.filter((p) => isPrayerDone(record, p));
  const complete = steps >= target;
  // "Namaz 3 of 5" is a count of prayers; a habit with fewer steps is all of them or nothing
  const counts = target >= all.length;
  const wanted = complete ? all.length : counts ? steps : steps === 0 ? 0 : done.length;

  if (wanted > done.length) {
    // Prayers whose time hasn't come can't be logged. The latest one is the one just prayed
    const { times } = scheduleFor(settings, day);
    const open = all
      .filter((p) => !done.includes(p) && (day < todayISO() || times[p].getTime() <= Date.now()))
      .reverse()
      .slice(0, wanted - done.length);
    const inJamaat = /\b(jamaat|jamat|masjid|mosque)\b/i.test(name);
    for (const prayer of open) {
      const meta = PRAYER_MAP[prayer];
      const isQasr = settings.travelModeEnabled && meta.canShorten;
      await savePrayerLogEntry(day, {
        prayer,
        status:
          record.prayers[prayer]?.status === "missed" ? "qaza" : inJamaat ? "jamaat" : "on_time",
        sunnahBefore: false,
        sunnahBeforeRakat: 0,
        fardRakat: isQasr ? meta.qasrRakat : meta.fardRakat,
        isQasr,
        loggedAt: Date.now(),
        fromHabit: true,
      });
    }
  } else if (wanted < done.length) {
    const added = done.filter((p) => record.prayers[p]?.fromHabit).reverse();
    for (const prayer of added.slice(0, done.length - wanted)) {
      const { fromHabit: _, ...entry } = record.prayers[prayer]!;
      // A missed prayer the habit had marked as made up is missed again
      if (entry.status === "qaza") await savePrayerLogEntry(day, { ...entry, status: "missed" });
      else await removePrayerLogEntry(day, prayer);
    }
  } else return;

  const { rebuildSpiritualNotifications } = await import("./spiritualNotifications");
  void rebuildSpiritualNotifications();
}
