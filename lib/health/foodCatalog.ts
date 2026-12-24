import type { FoodItem, MealSlot } from "./types";

/**
 * Starter USDA FoodData Central (CC0) + South Asian / Pakistani local foods.
 * Values are ALWAYS per 100 g cooked / as-eaten (except dry oats).
 */
export const STARTER_FOODS: FoodItem[] = [
  {
    id: "rice_white_cooked",
    nameEn: "White rice, cooked",
    nameLocal: "Chawal",
    aliases: ["rice", "chawal", "boiled rice", "steamed rice", "sada chawal", "چاول"],
    state: "cooked",
    kcal: 130,
    protein: 2.7,
    carbs: 28.2,
    fat: 0.3,
    unitName: "cup",
    unitGrams: 160,
    category: "carb",
    source: "usda",
    dishVisual: "rice_daal",
  },
  {
    id: "chicken_breast_cooked",
    nameEn: "Chicken breast, cooked",
    nameLocal: "Murgi",
    aliases: ["chicken", "murgi", "grilled chicken", "boiled chicken", "tikka", "chicken breast", "مرغی"],
    state: "cooked",
    kcal: 165,
    protein: 31.0,
    carbs: 0,
    fat: 3.6,
    unitName: "piece",
    unitGrams: 150,
    category: "protein",
    source: "usda",
    dishVisual: "chicken_roti",
  },
  {
    id: "daal_lentils_boiled",
    nameEn: "Lentils (daal), boiled",
    nameLocal: "Daal",
    aliases: ["daal", "dal", "lentils", "masoor", "moong", "chana daal", "yellow daal", "دال"],
    state: "cooked",
    kcal: 116,
    protein: 9.0,
    carbs: 20.1,
    fat: 0.4,
    unitName: "bowl",
    unitGrams: 200,
    category: "protein",
    source: "usda",
    dishVisual: "rice_daal",
  },
  {
    id: "egg_boiled",
    nameEn: "Egg, boiled",
    nameLocal: "Anda",
    aliases: ["egg", "eggs", "anda", "boiled egg", "ubla anda", "انڈا"],
    state: "cooked",
    kcal: 155,
    protein: 12.6,
    carbs: 1.1,
    fat: 10.6,
    unitName: "egg",
    unitGrams: 50,
    category: "protein",
    source: "usda",
    dishVisual: "eggs",
  },
  {
    id: "chapati",
    nameEn: "Chapati (whole wheat)",
    nameLocal: "Roti",
    aliases: ["chapati", "roti", "wheat roti", "phulka", "atta roti", "روٹی", "چپاتی"],
    state: "cooked",
    kcal: 297,
    protein: 11.3,
    carbs: 46.4,
    fat: 7.5,
    unitName: "chapati",
    unitGrams: 40,
    category: "carb",
    source: "local",
    dishVisual: "chicken_roti",
  },
  {
    id: "yogurt_dahi",
    nameEn: "Yogurt (dahi), whole milk",
    nameLocal: "Dahi",
    aliases: ["yogurt", "dahi", "curd", "raita", "plain yogurt", "دہی"],
    state: "drink",
    kcal: 61,
    protein: 3.5,
    carbs: 4.7,
    fat: 3.3,
    unitName: "cup",
    unitGrams: 100,
    category: "dairy",
    source: "usda",
    dishVisual: "chicken_roti",
  },
  {
    id: "oats_dry",
    nameEn: "Oats, dry",
    nameLocal: "Daliya / Oats",
    aliases: ["oats", "oatmeal", "rolled oats", "daliya", "porridge", "جو"],
    state: "raw",
    kcal: 379,
    protein: 13.2,
    carbs: 67.7,
    fat: 6.5,
    unitName: "serving",
    unitGrams: 60,
    category: "carb",
    source: "usda",
    dishVisual: "oats",
  },
  {
    id: "milk_whole",
    nameEn: "Milk, whole",
    nameLocal: "Doodh",
    aliases: ["milk", "doodh", "full cream milk", "fresh milk", "دودھ"],
    state: "drink",
    kcal: 61,
    protein: 3.2,
    carbs: 4.8,
    fat: 3.3,
    unitName: "glass",
    unitGrams: 250,
    category: "dairy",
    source: "usda",
    dishVisual: "oats",
  },
  {
    id: "banana",
    nameEn: "Banana",
    nameLocal: "Kela",
    aliases: ["banana", "kela", "ripe banana", "کیلا"],
    state: "raw",
    kcal: 89,
    protein: 1.1,
    carbs: 22.8,
    fat: 0.3,
    unitName: "banana",
    unitGrams: 118,
    category: "fruit",
    source: "usda",
    dishVisual: "banana",
  },
  {
    id: "black_coffee",
    nameEn: "Black coffee",
    nameLocal: "Coffee",
    aliases: ["coffee", "black coffee", "espresso", "americano", "کافی"],
    state: "drink",
    kcal: 2,
    protein: 0.1,
    carbs: 0,
    fat: 0,
    unitName: "cup",
    unitGrams: 240,
    category: "drink",
    source: "usda",
    dishVisual: "coffee",
  },
  {
    id: "chicken_biryani",
    nameEn: "Chicken biryani",
    nameLocal: "Biryani",
    aliases: ["biryani", "chicken biryani", "sindhi biryani", "بریانی"],
    state: "cooked",
    kcal: 175,
    protein: 8.5,
    carbs: 23.0,
    fat: 5.5,
    unitName: "plate",
    unitGrams: 350,
    category: "dish",
    source: "local",
    dishVisual: "rice_daal",
  },
  {
    id: "chicken_karahi",
    nameEn: "Chicken karahi",
    nameLocal: "Karahi",
    aliases: ["karahi", "chicken karahi", "chicken curry", "salan", "کڑاہی"],
    state: "cooked",
    kcal: 168,
    protein: 16.0,
    carbs: 4.0,
    fat: 9.8,
    unitName: "serving",
    unitGrams: 200,
    category: "dish",
    source: "local",
    dishVisual: "chicken_roti",
  },
  {
    id: "paratha_plain",
    nameEn: "Paratha, plain",
    nameLocal: "Paratha",
    aliases: ["paratha", "parantha", "ghee paratha", "پراٹھا"],
    state: "cooked",
    kcal: 326,
    protein: 6.4,
    carbs: 42.0,
    fat: 14.5,
    unitName: "paratha",
    unitGrams: 80,
    category: "carb",
    source: "local",
    dishVisual: "chicken_roti",
  },
  {
    id: "naan_plain",
    nameEn: "Naan, plain",
    nameLocal: "Naan",
    aliases: ["naan", "tandoori naan", "roghni naan", "نان"],
    state: "cooked",
    kcal: 290,
    protein: 8.9,
    carbs: 50.0,
    fat: 5.7,
    unitName: "naan",
    unitGrams: 90,
    category: "carb",
    source: "local",
    dishVisual: "chicken_roti",
  },
  {
    id: "beef_nihari",
    nameEn: "Beef nihari",
    nameLocal: "Nihari",
    aliases: ["nihari", "beef nihari", "نہاری"],
    state: "cooked",
    kcal: 195,
    protein: 14.5,
    carbs: 5.0,
    fat: 13.0,
    unitName: "bowl",
    unitGrams: 250,
    category: "dish",
    source: "local",
    dishVisual: "plate",
  },
  {
    id: "haleem",
    nameEn: "Haleem (chicken/beef)",
    nameLocal: "Haleem",
    aliases: ["haleem", "khichda", "حلیم"],
    state: "cooked",
    kcal: 148,
    protein: 9.8,
    carbs: 17.5,
    fat: 4.5,
    unitName: "bowl",
    unitGrams: 250,
    category: "dish",
    source: "local",
    dishVisual: "plate",
  },
  {
    id: "chana_masala",
    nameEn: "Chickpeas (chana), cooked",
    nameLocal: "Chana",
    aliases: ["chana", "chole", "chickpeas", "safed chana", "chanay", "چنے"],
    state: "cooked",
    kcal: 164,
    protein: 8.9,
    carbs: 27.4,
    fat: 2.6,
    unitName: "bowl",
    unitGrams: 180,
    category: "protein",
    source: "usda",
    dishVisual: "rice_daal",
  },
  {
    id: "chai_milk_tea",
    nameEn: "Chai (milk tea, light sugar)",
    nameLocal: "Chai",
    aliases: ["chai", "tea", "doodh patti", "milk tea", "چائے"],
    state: "drink",
    kcal: 48,
    protein: 1.6,
    carbs: 6.2,
    fat: 1.8,
    unitName: "cup",
    unitGrams: 180,
    category: "drink",
    source: "local",
    dishVisual: "coffee",
  },
  {
    id: "apple",
    nameEn: "Apple",
    nameLocal: "Saib",
    aliases: ["apple", "saib", "seb", "سیب"],
    state: "raw",
    kcal: 52,
    protein: 0.3,
    carbs: 13.8,
    fat: 0.2,
    unitName: "apple",
    unitGrams: 180,
    category: "fruit",
    source: "usda",
    dishVisual: "banana",
  },
  {
    id: "dates",
    nameEn: "Dates (khajoor)",
    nameLocal: "Khajoor",
    aliases: ["dates", "date", "khajoor", "ajwa", "کھجور"],
    state: "raw",
    kcal: 282,
    protein: 2.5,
    carbs: 75.0,
    fat: 0.4,
    unitName: "date",
    unitGrams: 24,
    category: "fruit",
    source: "usda",
    dishVisual: "banana",
  },
  {
    id: "almonds",
    nameEn: "Almonds",
    nameLocal: "Badam",
    aliases: ["almonds", "badam", "nuts", "بادام"],
    state: "raw",
    kcal: 579,
    protein: 21.2,
    carbs: 21.6,
    fat: 49.9,
    unitName: "handful",
    unitGrams: 28,
    category: "fat",
    source: "usda",
    dishVisual: "plate",
  },
  {
    id: "whey_protein",
    nameEn: "Whey protein powder",
    nameLocal: "Protein shake",
    aliases: ["whey", "protein", "protein powder", "protein shake", "whey scoop"],
    state: "packaged",
    kcal: 400,
    protein: 80.0,
    carbs: 6.7,
    fat: 3.3,
    unitName: "scoop",
    unitGrams: 30,
    category: "protein",
    source: "usda",
    dishVisual: "coffee",
  },
  {
    id: "peanut_butter",
    nameEn: "Peanut butter",
    aliases: ["peanut butter", "pb"],
    state: "packaged",
    kcal: 588,
    protein: 25.0,
    carbs: 20.0,
    fat: 50.0,
    unitName: "tbsp",
    unitGrams: 16,
    category: "fat",
    source: "usda",
    dishVisual: "oats",
  },
  {
    id: "grilled_fish",
    nameEn: "Fish, grilled",
    nameLocal: "Machli",
    aliases: ["fish", "machli", "grilled fish", "salmon", "مچھلی"],
    state: "cooked",
    kcal: 145,
    protein: 24.0,
    carbs: 0,
    fat: 5.0,
    unitName: "fillet",
    unitGrams: 150,
    category: "protein",
    source: "usda",
    dishVisual: "plate",
  },
  {
    id: "cucumber_salad",
    nameEn: "Fresh salad (mixed veg)",
    nameLocal: "Salad",
    aliases: ["salad", "kachumber", "cucumber", "vegetables", "sabzi", "سلاد"],
    state: "raw",
    kcal: 22,
    protein: 1.0,
    carbs: 4.5,
    fat: 0.2,
    unitName: "bowl",
    unitGrams: 150,
    category: "other",
    source: "usda",
    dishVisual: "plate",
  },
  {
    id: "cooking_oil",
    nameEn: "Cooking oil / ghee",
    nameLocal: "Tel / Ghee",
    aliases: ["oil", "ghee", "butter", "cooking oil", "tel", "olive oil", "تیل", "گھی"],
    state: "raw",
    kcal: 884,
    protein: 0,
    carbs: 0,
    fat: 100.0,
    unitName: "tbsp",
    unitGrams: 14,
    category: "fat",
    source: "usda",
    dishVisual: "plate",
  },
  {
    id: "egg_omelette",
    nameEn: "Omelette (2 eggs, light oil)",
    nameLocal: "Omelette",
    aliases: ["omelette", "omlet", "fried egg", "scrambled eggs"],
    state: "cooked",
    kcal: 185,
    protein: 11.8,
    carbs: 1.5,
    fat: 14.5,
    unitName: "serving",
    unitGrams: 115,
    category: "protein",
    source: "local",
    dishVisual: "eggs",
  },
  {
    id: "sweet_potato_boiled",
    nameEn: "Sweet potato, boiled",
    nameLocal: "Shakarkandi",
    aliases: ["sweet potato", "shakarkandi", "potato", "aloo", "boiled potato"],
    state: "cooked",
    kcal: 86,
    protein: 1.6,
    carbs: 20.1,
    fat: 0.1,
    unitName: "medium",
    unitGrams: 130,
    category: "carb",
    source: "usda",
    dishVisual: "plate",
  },
];

function normalize(s: string): string {
  return s.toLowerCase().trim().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ");
}

function similarityScore(query: string, target: string): number {
  const q = normalize(query);
  const t = normalize(target);
  if (!q || !t) return 0;
  if (t === q) return 100;
  if (t.startsWith(q)) return 85;
  if (t.includes(q)) return 70;
  if (q.includes(t) && t.length >= 3) return 60;

  const qTokens = q.split(" ").filter(Boolean);
  const tTokens = t.split(" ").filter(Boolean);
  let hits = 0;
  for (const qt of qTokens) {
    if (tTokens.some((tt) => tt.startsWith(qt) || tt.includes(qt) || qt.includes(tt))) {
      hits += 1;
    }
  }
  return qTokens.length > 0 ? Math.round((hits / qTokens.length) * 55) : 0;
}

export function searchFoods(
  query: string,
  customFoods: FoodItem[] = [],
  limit = 16,
): FoodItem[] {
  const all = [...customFoods, ...STARTER_FOODS];
  const q = normalize(query);
  if (!q) return all.slice(0, limit);

  const scored = all
    .map((food) => {
      const candidates = [food.nameEn, food.nameLocal ?? "", ...food.aliases];
      const best = Math.max(...candidates.map((c) => similarityScore(q, c)));
      return { food, score: best };
    })
    .filter((x) => x.score >= 25)
    .sort((a, b) => b.score - a.score);

  return scored.slice(0, limit).map((x) => x.food);
}

/**
 * Matches an AI-returned item name to our canonical food table so macros come
 * from the database * grams (Golden Rule).
 */
export function matchParsedFood(
  nameEn: string,
  nameLocal: string | null | undefined,
  customFoods: FoodItem[] = [],
): FoodItem | null {
  const all = [...customFoods, ...STARTER_FOODS];
  const queries = [nameEn, nameLocal ?? ""].filter((s) => s.trim().length > 0);
  let bestFood: FoodItem | null = null;
  let bestScore = 0;

  for (const food of all) {
    const candidates = [food.nameEn, food.nameLocal ?? "", ...food.aliases];
    for (const q of queries) {
      for (const c of candidates) {
        const s = similarityScore(q, c);
        if (s > bestScore) {
          bestScore = s;
          bestFood = food;
        }
      }
    }
  }

  return bestScore >= 52 ? bestFood : null;
}

// ─── Default Starter Plan (Section 12) ────────────────────────

function makeSlotItem(foodId: string, grams: number, idx: number) {
  const f = STARTER_FOODS.find((x) => x.id === foodId)!;
  return {
    id: `slot_it_${foodId}_${idx}`,
    foodId: f.id,
    name: f.nameEn.split(",")[0],
    grams,
    kcalPer100g: f.kcal,
    proteinPer100g: f.protein,
    carbsPer100g: f.carbs,
    fatPer100g: f.fat,
    unitName: f.unitName ?? null,
    unitGrams: f.unitGrams ?? null,
  };
}

export function buildDefaultMealSlots(): MealSlot[] {
  const allDays = [1, 2, 3, 4, 5, 6, 7];
  return [
    {
      id: "slot_breakfast",
      name: "Breakfast",
      localTime: "08:00",
      weekdays: allDays,
      alarm: true,
      headsUpMin: 10,
      repeatMin: 60,
      position: 0,
      dishVisual: "oats",
      items: [makeSlotItem("oats_dry", 60, 0), makeSlotItem("milk_whole", 200, 1)],
    },
    {
      id: "slot_lunch",
      name: "Lunch",
      localTime: "14:00",
      weekdays: allDays,
      alarm: true,
      headsUpMin: 10,
      repeatMin: 60,
      position: 1,
      dishVisual: "rice_daal",
      items: [
        makeSlotItem("rice_white_cooked", 200, 0),
        makeSlotItem("daal_lentils_boiled", 200, 1),
        makeSlotItem("egg_boiled", 100, 2), // 2 eggs = 100 g
      ],
    },
    {
      id: "slot_pre_gym",
      name: "Before gym",
      localTime: "17:00",
      weekdays: [1, 2, 3, 4, 5, 6],
      alarm: true,
      headsUpMin: 10,
      repeatMin: 60,
      position: 2,
      dishVisual: "coffee",
      items: [makeSlotItem("black_coffee", 240, 0)],
    },
    {
      id: "slot_gym_marker",
      name: "Gym session",
      localTime: "17:45",
      weekdays: [1, 2, 3, 4, 5, 6],
      alarm: false,
      headsUpMin: 10,
      repeatMin: 0,
      position: 3,
      isGymMarker: true,
      items: [],
    },
    {
      id: "slot_post_gym",
      name: "After gym",
      localTime: "19:00",
      weekdays: [1, 2, 3, 4, 5, 6],
      alarm: true,
      headsUpMin: 10,
      repeatMin: 60,
      position: 4,
      dishVisual: "banana",
      items: [makeSlotItem("banana", 118, 0)],
    },
    {
      id: "slot_dinner",
      name: "Dinner",
      localTime: "21:00",
      weekdays: allDays,
      alarm: true,
      headsUpMin: 10,
      repeatMin: 60,
      position: 5,
      dishVisual: "chicken_roti",
      items: [
        makeSlotItem("chicken_breast_cooked", 150, 0),
        makeSlotItem("chapati", 80, 1), // 2 chapati = 80 g
        makeSlotItem("yogurt_dahi", 100, 2),
      ],
    },
  ];
}

