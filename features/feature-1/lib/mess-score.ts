/**
 * Mess-score heuristic: rates today's mess meal so the UI can suggest an
 * "escape" Swiggy deal when the mess is a skip. Lower score = stronger escape
 * signal. Pure function, easy to unit test.
 */

const ESCAPE_TRIGGERS = [
  "soya",
  "soya chunks",
  "cabbage",
  "dal",
    "rice",
  "roti",
  "aloo",
  "gobi",
  "khichdi",
];

const GOOD_SIGNALS = [
  "chicken",
  "paneer",
  "biryani",
  "mutton",
  "fish",
  "egg",
  "kofta",
];

export function scoreMess(items: string[]): { score: number; verdict: string } {
  const text = items.join(" ").toLowerCase();

  let score = 50; // neutral starting point
  for (const trigger of ESCAPE_TRIGGERS) {
    if (text.includes(trigger)) score -= 9;
  }
  for (const signal of GOOD_SIGNALS) {
    if (text.includes(signal)) score += 14;
  }

  score = Math.max(0, Math.min(100, score));

  let verdict: string;
  if (score <= 35) {
    verdict = "Escape today — the mess is a skip.";
  } else if (score <= 60) {
    verdict = "Mess is OK, but there are better options nearby.";
  } else {
    verdict = "Mess looks decent today.";
  }

  return { score, verdict };
}
