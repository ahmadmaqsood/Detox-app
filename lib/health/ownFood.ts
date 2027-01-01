import type { FoodItem } from "./types";

/** A food made from what one serving has, or the reason it can't be saved. */
export function ownFood(
  name: string,
  typed: { grams: string; kcal: string; protein: string; carbs: string; fat: string },
): FoodItem | string {
  const clean = name.trim().replace(/\s+/g, " ");
  if (clean.length < 2) return "Give it a name.";
  const grams = Number(typed.grams);
  if (!(grams >= 1 && grams <= 2000)) return "The weight must be between 1 and 2,000 g.";
  const [protein, carbs, fat] = [typed.protein, typed.carbs, typed.fat].map((v) => Number(v || 0));
  if (![protein, carbs, fat].every((n) => n >= 0)) return "Check the numbers.";
  if (protein + carbs + fat > grams) return "Protein, carbs and fat weigh more than the serving.";
  // Without calories they follow from the rest
  const kcal = typed.kcal ? Number(typed.kcal) : protein * 4 + carbs * 4 + fat * 9;
  if (!(kcal >= 0)) return "Check the numbers.";
  if (!typed.kcal && kcal === 0) return "Fill in the calories.";
  if (kcal > grams * 9) return "That is more calories than pure fat has. Check the weight.";
  const per100 = (n: number) => Math.round((n / grams) * 1000) / 10;
  return {
    // The same name again corrects the first one
    id: `custom_${clean.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "_")}`,
    nameEn: clean,
    aliases: [clean.toLowerCase()],
    state: "cooked",
    kcal: per100(kcal),
    protein: per100(protein),
    carbs: per100(carbs),
    fat: per100(fat),
    unitName: "serving",
    unitGrams: grams,
    category: "other",
    source: "custom",
  };
}
