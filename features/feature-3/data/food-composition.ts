/**
 * Small, sourced, versioned food-composition reference for nutrition arithmetic.
 *
 * This is NOT Swiggy catalog data and is never used to invented live menu,
 * product, price, stock, offer, or availability data. Values are approximate
 * per 100 g/ml and are intended for clearly labeled estimates only.
 *
 * Sources: Indian Food Composition Tables (IFCT 2017, ICMR-NIN) and USDA
 * FoodData Central (SR Legacy / FoodData Central entries), rounded.
 */
export const FOOD_COMPOSITION_VERSION = "nutrimate-ref-2026-12-v1";

export interface CompositionEntry {
  key: string;
  name: string;
  aliases: string[];
  per100: {
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
  };
  /** Grams (or ml, approximated as grams) for one named unit. */
  units: Record<string, number>;
  defaultUnit: string;
  source: string;
}

export const FOOD_COMPOSITION: CompositionEntry[] = [
  {
    key: "idli",
    name: "Idli",
    aliases: ["idli", "idlis"],
    per100: { calories: 130, proteinG: 3.5, carbsG: 26, fatG: 0.5 },
    units: { piece: 40, serving: 80 },
    defaultUnit: "piece",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "sambar",
    name: "Sambar",
    aliases: ["sambar", "sambhar"],
    per100: { calories: 55, proteinG: 2.5, carbsG: 7, fatG: 2 },
    units: { bowl: 200, cup: 150, serving: 200 },
    defaultUnit: "bowl",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "rice",
    name: "Cooked rice",
    aliases: ["rice", "steamed rice", "white rice", "chawal"],
    per100: { calories: 130, proteinG: 2.7, carbsG: 28, fatG: 0.3 },
    units: { bowl: 200, cup: 150, plate: 250, serving: 200 },
    defaultUnit: "bowl",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "dal",
    name: "Cooked dal",
    aliases: ["dal", "daal", "lentil curry", "toor dal", "moong dal"],
    per100: { calories: 85, proteinG: 5, carbsG: 12, fatG: 2 },
    units: { bowl: 200, cup: 150, serving: 200 },
    defaultUnit: "bowl",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "roti",
    name: "Roti / chapati",
    aliases: ["roti", "rotis", "chapati", "chapatis", "phulka"],
    per100: { calories: 260, proteinG: 8, carbsG: 50, fatG: 3 },
    units: { piece: 40, serving: 80 },
    defaultUnit: "piece",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "milk",
    name: "Milk",
    aliases: ["milk", "doodh", "toned milk"],
    per100: { calories: 62, proteinG: 3.2, carbsG: 4.8, fatG: 3.4 },
    units: { glass: 250, cup: 200, ml: 1, serving: 250 },
    defaultUnit: "glass",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "egg",
    name: "Egg",
    aliases: ["egg", "eggs", "boiled egg", "anda"],
    per100: { calories: 155, proteinG: 13, carbsG: 1.1, fatG: 11 },
    units: { piece: 50, serving: 100 },
    defaultUnit: "piece",
    source: "USDA FoodData Central (approx.)",
  },
  {
    key: "curd",
    name: "Curd / yogurt",
    aliases: ["curd", "dahi", "yogurt", "yoghurt"],
    per100: { calories: 60, proteinG: 3.5, carbsG: 5, fatG: 3 },
    units: { bowl: 150, cup: 150, serving: 150 },
    defaultUnit: "bowl",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "paneer",
    name: "Paneer",
    aliases: ["paneer", "cottage cheese"],
    per100: { calories: 265, proteinG: 18, carbsG: 6, fatG: 20 },
    units: { piece: 30, serving: 100 },
    defaultUnit: "serving",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "rajma",
    name: "Rajma (kidney beans)",
    aliases: ["rajma", "kidney beans"],
    per100: { calories: 120, proteinG: 7, carbsG: 20, fatG: 1 },
    units: { bowl: 200, cup: 150, serving: 200 },
    defaultUnit: "bowl",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "chole",
    name: "Chole (chickpeas)",
    aliases: ["chole", "chana", "chickpeas", "chickpea"],
    per100: { calories: 130, proteinG: 7.5, carbsG: 21, fatG: 2 },
    units: { bowl: 200, cup: 150, serving: 200 },
    defaultUnit: "bowl",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "poha",
    name: "Poha",
    aliases: ["poha", "flattened rice"],
    per100: { calories: 130, proteinG: 2.6, carbsG: 25, fatG: 2 },
    units: { bowl: 200, plate: 250, serving: 200 },
    defaultUnit: "bowl",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "upma",
    name: "Upma",
    aliases: ["upma", "uppuma"],
    per100: { calories: 120, proteinG: 3, carbsG: 20, fatG: 3 },
    units: { bowl: 200, serving: 200 },
    defaultUnit: "bowl",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "dosa",
    name: "Dosa",
    aliases: ["dosa", "dosas"],
    per100: { calories: 170, proteinG: 4, carbsG: 27, fatG: 5 },
    units: { piece: 100, serving: 100 },
    defaultUnit: "piece",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "banana",
    name: "Banana",
    aliases: ["banana", "bananas", "kela"],
    per100: { calories: 89, proteinG: 1.1, carbsG: 23, fatG: 0.3 },
    units: { piece: 120, serving: 120 },
    defaultUnit: "piece",
    source: "USDA FoodData Central (approx.)",
  },
  {
    key: "apple",
    name: "Apple",
    aliases: ["apple", "apples", "seb"],
    per100: { calories: 52, proteinG: 0.3, carbsG: 14, fatG: 0.2 },
    units: { piece: 180, serving: 180 },
    defaultUnit: "piece",
    source: "USDA FoodData Central (approx.)",
  },
  {
    key: "sprouts",
    name: "Sprouts",
    aliases: ["sprouts", "sprout", "moong sprouts"],
    per100: { calories: 100, proteinG: 8, carbsG: 18, fatG: 0.7 },
    units: { bowl: 150, cup: 150, serving: 150 },
    defaultUnit: "bowl",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "chai",
    name: "Milk tea / chai",
    aliases: ["chai", "tea", "milk tea"],
    per100: { calories: 50, proteinG: 1.5, carbsG: 7, fatG: 2 },
    units: { cup: 150, glass: 200, serving: 150 },
    defaultUnit: "cup",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "bread",
    name: "Bread",
    aliases: ["bread", "bread slice", "toast"],
    per100: { calories: 265, proteinG: 9, carbsG: 49, fatG: 3.2 },
    units: { slice: 30, piece: 30, serving: 60 },
    defaultUnit: "slice",
    source: "USDA FoodData Central (approx.)",
  },
  {
    key: "oats",
    name: "Oats",
    aliases: ["oats", "oatmeal", "rolled oats"],
    per100: { calories: 389, proteinG: 16.9, carbsG: 66, fatG: 6.9 },
    units: { serving: 40, bowl: 40, cup: 80 },
    defaultUnit: "serving",
    source: "USDA FoodData Central (approx.)",
  },
  {
    key: "peanut_butter",
    name: "Peanut butter",
    aliases: ["peanut butter", "peanut spread"],
    per100: { calories: 588, proteinG: 25, carbsG: 20, fatG: 50 },
    units: { serving: 32, tablespoon: 16, tbsp: 16 },
    defaultUnit: "serving",
    source: "USDA FoodData Central (approx.)",
  },
  {
    key: "soy_chunks",
    name: "Soya chunks (cooked)",
    aliases: ["soy chunks", "soya chunks", "soya", "soy"],
    per100: { calories: 345, proteinG: 52, carbsG: 33, fatG: 0.5 },
    units: { serving: 50, bowl: 50, cup: 50 },
    defaultUnit: "serving",
    source: "IFCT 2017 (approx., dry weight)",
  },
  {
    key: "mixed_veg",
    name: "Mixed vegetable sabzi",
    aliases: ["sabzi", "sabji", "mixed veg", "vegetable curry", "veg curry"],
    per100: { calories: 80, proteinG: 2.5, carbsG: 10, fatG: 3 },
    units: { bowl: 150, cup: 150, serving: 150 },
    defaultUnit: "bowl",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "noodles",
    name: "Cooked noodles",
    aliases: ["noodles", "maggi", "instant noodles"],
    per100: { calories: 130, proteinG: 4, carbsG: 22, fatG: 3 },
    units: { bowl: 200, serving: 200, pack: 70 },
    defaultUnit: "bowl",
    source: "IFCT 2017 / USDA (approx.)",
  },
  {
    key: "lassi",
    name: "Lassi",
    aliases: ["lassi"],
    per100: { calories: 70, proteinG: 3, carbsG: 10, fatG: 2 },
    units: { glass: 250, cup: 200, serving: 250 },
    defaultUnit: "glass",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "buttermilk",
    name: "Buttermilk",
    aliases: ["buttermilk", "chaas"],
    per100: { calories: 40, proteinG: 3, carbsG: 5, fatG: 1 },
    units: { glass: 250, cup: 200, serving: 250 },
    defaultUnit: "glass",
    source: "IFCT 2017 (approx.)",
  },
  {
    key: "almonds",
    name: "Almonds",
    aliases: ["almond", "almonds", "badam"],
    per100: { calories: 579, proteinG: 21, carbsG: 22, fatG: 50 },
    units: { serving: 20, piece: 1.2 },
    defaultUnit: "serving",
    source: "USDA FoodData Central (approx.)",
  },
  {
    key: "tofu",
    name: "Tofu",
    aliases: ["tofu"],
    per100: { calories: 76, proteinG: 8, carbsG: 1.9, fatG: 4.8 },
    units: { serving: 100, piece: 50 },
    defaultUnit: "serving",
    source: "USDA FoodData Central (approx.)",
  },
  {
    key: "soy_milk",
    name: "Soy milk",
    aliases: ["soy milk", "soya milk"],
    per100: { calories: 54, proteinG: 3.3, carbsG: 6, fatG: 1.8 },
    units: { glass: 250, cup: 200, ml: 1, serving: 250 },
    defaultUnit: "glass",
    source: "USDA FoodData Central (approx.)",
  },
  {
    key: "samosa",
    name: "Samosa",
    aliases: ["samosa", "samosas"],
    per100: { calories: 262, proteinG: 4, carbsG: 30, fatG: 14 },
    units: { piece: 60, serving: 120 },
    defaultUnit: "piece",
    source: "IFCT 2017 (approx.)",
  },
];

export const COMPOSITION_BY_KEY = new Map(
  FOOD_COMPOSITION.map((entry) => [entry.key, entry]),
);
