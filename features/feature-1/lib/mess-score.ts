import type { MealScore, MessMeal } from "@/features/feature-1/lib/schema";

const PROTEIN_PATTERNS: Record<string, RegExp> = {
  soya: /\b(soya|soy chunks?|nutrela)\b/i,
  dal: /\b(dal|sambar)\b/i,
  rajma: /\brajma\b/i,
  chana: /\b(chana|chole|chickpeas?)\b/i,
  egg: /\b(eggs?|anda)\b/i,
};
const LEGUME_PATTERN = /\b(dal|sambar|rajma|chana|chole|chickpeas?|beans)\b/i;
const CABBAGE_PATTERN = /\b(cabbage|patta gobi)\b/i;
const FRY_PATTERN = /\b(fried|fry|pakora|pakoda|poori|bhatura|chips)\b/i;
const STAPLE_PATTERN = /\b(rice|roti|chapati|phulka|curd|raita|salad|papad|pickle)\b/i;
const COMPLETE_MEAL_PATTERN = /\b(biryani|thali|combo|bowl)\b/i;

function proteins(meal: MessMeal): string[] {
  return Object.entries(PROTEIN_PATTERNS)
    .filter(([, pattern]) => meal.items.some((item) => pattern.test(item)))
    .map(([name]) => name);
}

function parseTime(value: string): number | null {
  const match = value.match(/(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

function servingBounds(window: string): [number, number] | null {
  const times = window.match(/\d{1,2}:\d{2}/g) ?? [];
  if (times.length < 2) return null;
  const start = parseTime(times[0]!);
  const end = parseTime(times[1]!);
  return start === null || end === null ? null : [start, end];
}

export function isEscapeServingWindow(window: string): boolean {
  const bounds = servingBounds(window);
  if (!bounds) return false;
  const [start, rawEnd] = bounds;
  const end = rawEnd <= start ? rawEnd + 1440 : rawEnd;
  return [
    [14 * 60, 16 * 60],
    [19 * 60, 21 * 60],
  ].some(([from, to]) => start < to && end > from);
}

function isServingNow(window: string, localMinutes: number): boolean {
  const bounds = servingBounds(window);
  if (!bounds) return false;
  const [start, rawEnd] = bounds;
  const end = rawEnd <= start ? rawEnd + 1440 : rawEnd;
  const now = localMinutes < start ? localMinutes + 1440 : localMinutes;
  return now >= start && now <= end;
}

export function scoreMeal(meal: MessMeal, allMeals: MessMeal[]): MealScore {
  let score = 88;
  const signals: string[] = [];
  const mealProteins = proteins(meal);
  const repeated = mealProteins.filter((protein) =>
    allMeals.some((other) => other !== meal && proteins(other).includes(protein)),
  );

  if (mealProteins.length > 0) {
    score -= Math.min(18, mealProteins.length * 9);
    signals.push("Budget protein on the plate");
  }
  if (repeated.length > 0) {
    score -= Math.min(16, repeated.length * 8);
    signals.push("Protein repeats across meals");
  }

  const cabbage = meal.items.some((item) => CABBAGE_PATTERN.test(item));
  if (cabbage) {
    score -= 14;
    signals.push("Cabbage on the plate");
  }

  const legumes = meal.items.filter((item) => LEGUME_PATTERN.test(item)).length;
  if (legumes > 0) {
    score -= legumes >= 2 ? 12 : 6;
    signals.push(legumes >= 2 ? "Legume-heavy" : "Legume side");
  }

  const fried = meal.items.filter((item) => FRY_PATTERN.test(item)).length;
  if (fried > 0) {
    score -= fried >= 2 ? 16 : 5;
    signals.push(fried >= 2 ? "Fry-heavy" : "One fried item");
  }

  const nonStaples = new Set(
    meal.items
      .filter((item) => !STAPLE_PATTERN.test(item))
      .map((item) => item.trim().toLowerCase()),
  );
  const completeMeal = meal.items.some((item) => COMPLETE_MEAL_PATTERN.test(item));
  if (!completeMeal && nonStaples.size <= 1) {
    score -= 12;
    signals.push("Low variety");
  } else if (!completeMeal && nonStaples.size === 2) {
    score -= 4;
    signals.push("Limited variety");
  }

  if (isEscapeServingWindow(meal.window)) {
    score -= 4;
    signals.push("2–4 PM / 7–9 PM window");
  }

  score = Math.max(0, Math.min(100, Math.round(score)));
  const hasSoya = mealProteins.includes("soya");
  const verdict =
    hasSoya && cabbage
      ? "Soya chunks again?"
      : repeated.length > 0
        ? "A familiar protein lineup today."
        : fried >= 2
          ? "A fry-heavy plate today."
          : score >= 75
            ? "A solid plate with good variety."
            : "A simple plate — a change of pace could help.";

  return { mealName: meal.name, window: meal.window, score, verdict, signals };
}

export function scoreMeals(meals: MessMeal[]): MealScore[] {
  return meals.map((meal) => scoreMeal(meal, meals));
}

export function selectWorstMeal(
  scores: MealScore[],
  localMinutes?: number,
): MealScore {
  if (scores.length === 0) throw new Error("At least one meal score is required.");
  return [...scores].sort((left, right) => {
    const leftNow =
      localMinutes !== undefined && isServingNow(left.window, localMinutes);
    const rightNow =
      localMinutes !== undefined && isServingNow(right.window, localMinutes);
    return left.score - right.score || Number(rightNow) - Number(leftNow);
  })[0];
}
