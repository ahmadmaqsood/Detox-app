import type { DishVisualKind } from "./types";

/** Exact soft pastel card backgrounds matching the Meal GIF Library */
export const DISH_PASTEL_BG: Record<DishVisualKind, string> = {
  tea: "#fff1e1",
  coffee: "#f0ebff",
  biryani: "#ffeedb",
  eggs: "#fff6d6",
  banana: "#fff8d4",
  apple: "#ffe9e6",
  orange: "#ffeed9",
  strawberry: "#ffe8ee",
  mango: "#fff2d6",
  oats: "#efecff",
  rice_daal: "#fff6da",
  chicken_roti: "#e8f8ef",
  pudding: "#f9ebf7",
  pasta: "#ffefe3",
  plate: "#f1f2f7",
};

export const DISH_IS_WARM: Record<DishVisualKind, boolean> = {
  tea: true,
  coffee: true,
  biryani: true,
  eggs: true,
  banana: false,
  apple: false,
  orange: false,
  strawberry: false,
  mango: false,
  oats: true,
  rice_daal: true,
  chicken_roti: true,
  pudding: false,
  pasta: true,
  plate: true,
};

function matchesRule(q: string, asciiRe: RegExp, urduWords?: string): boolean {
  if (asciiRe.test(q)) return true;
  if (urduWords) {
    const urduRe = new RegExp(`(?:^|[^\\p{L}\\p{N}])(?:${urduWords})(?=$|[^\\p{L}\\p{N}])`, "u");
    if (urduRe.test(q)) return true;
  }
  return false;
}

/**
 * Smart multi-language resolver (English, Roman Urdu, Urdu) that automatically maps
 * any scanned, typed, or logged meal to its exact animated Meal GIF illustration.
 * Priority order ensures composite meals (e.g. "Chicken biryani", "Daal chawal and 2 eggs",
 * "Oats with banana", "Chicken pasta") pick the primary dish illustration!
 */
export function resolveDishVisual(
  title?: string | null,
  items?: Array<{ name?: string; nameEn?: string; foodId?: string | null }>,
): DishVisualKind {
  const parts: string[] = [];
  if (title) parts.push(title);
  if (items) {
    for (const it of items) {
      if (it.name) parts.push(it.name);
      if (it.nameEn) parts.push(it.nameEn);
      if (it.foodId) parts.push(it.foodId.replace(/_/g, " "));
    }
  }
  const q = parts.join(" ").toLowerCase();
  if (!q.trim()) return "plate";

  // 1. Desserts / Pudding (exclude "sweet potato")
  if (
    matchesRule(
      q,
      /\b(pudding|custard|mousse|kheer|firni|trifle|dessert|brownie|cake|chocolate|sweet(?!\s+potato)|halwa|ice ?cream|tiramisu)\b/,
      "پڈنگ|کھیر|حلوہ|کیک",
    )
  ) {
    return "pudding";
  }

  // 2. Pasta / Noodles
  if (
    matchesRule(
      q,
      /\b(pasta|spaghetti|macaroni|penne|fettuccine|alfredo|lasagna|noodles|chowmein|ramen)\b/,
      "میکرونی|پاستا|نوڈلز",
    )
  ) {
    return "pasta";
  }

  // 3. Biryani / Pulao
  if (
    matchesRule(
      q,
      /\b(biryani|pulao|pilaf|yakhni|mandi|fried rice)\b/,
      "بریانی|پلاؤ",
    )
  ) {
    return "biryani";
  }

  // 4. Oats / Porridge
  if (
    matchesRule(
      q,
      /\b(oats|oatmeal|daliya|dalia|porridge|granola|muesli|cereal|overnight)\b/,
      "دلیا|اوٹس|جو",
    )
  ) {
    return "oats";
  }

  // 5. Daal & Chawal / Lentils
  if (
    matchesRule(
      q,
      /\b(daal|dal|lentil|lentils|chawal|khichdi|rajma|chana|chole|haleem|lobia)\b/,
      "دال|چاول|چنے|حلیم",
    )
  ) {
    return "rice_daal";
  }

  // 6. Tea / Chai
  if (
    matchesRule(
      q,
      /\b(chai|tea|doodh ?patti|kahwa|qahwa|green tea|matcha|karak)\b/,
      "چائے|قہوہ",
    )
  ) {
    return "tea";
  }

  // 7. Coffee / Espresso / Shake
  if (
    matchesRule(
      q,
      /\b(coffee|espresso|latte|cappuccino|americano|mocha|caffeine)\b/,
      "کافی",
    )
  ) {
    return "coffee";
  }

  // 8. Chicken, Roti, Salad & Savory Mains
  if (
    matchesRule(
      q,
      /\b(chicken|roti|chapati|chappati|paratha|naan|tikka|karahi|salan|nihari|kebab|kabab|steak|beef|mutton|fish|machli|salad|kachumber|grilled|wrap|shawarma|sandwich|burger)\b/,
      "چکن|مرغی|روٹی|چپاتی|پراٹھا|نان|کڑاہی|نہاری|سلاد|مچھلی",
    )
  ) {
    return "chicken_roti";
  }

  // 9. Eggs
  if (
    matchesRule(
      q,
      /\b(egg|eggs|anda|anday|omelette|omlet|boiled egg|fried egg|scrambled|poached)\b/,
      "انڈا|انڈے",
    )
  ) {
    return "eggs";
  }

  // 10. Specific Fruits
  if (matchesRule(q, /\b(strawberry|strawberries|berry|berries)\b/, "اسٹرابیری")) {
    return "strawberry";
  }
  if (matchesRule(q, /\b(mango|mangoes|aam)\b/, "آم")) {
    return "mango";
  }
  if (
    matchesRule(
      q,
      /\b(orange|oranges|malta|kino|kinnow|santra|tangerine|citrus)\b/,
      "مالٹا|کینو",
    )
  ) {
    return "orange";
  }
  if (matchesRule(q, /\b(apple|apples|saib|seb)\b/, "سیب")) {
    return "apple";
  }
  if (matchesRule(q, /\b(banana|bananas|kela|kelay)\b/, "کیلا|کیلے")) {
    return "banana";
  }

  // 11. Plain boiled rice fallback
  if (matchesRule(q, /\b(rice|chawal)\b/, "چاول")) {
    return "rice_daal";
  }

  return "plate";
}

