/**
 * Feature 1 (MessPass) domain types. Kept local to the feature folder.
 * Money is integer paise; times are minutes.
 */

export interface MessMeal {
  name: string;
  window: string;
  items: string[];
}

export interface MessMenu {
  messName: string;
  day: string;
  meals: MessMeal[];
  confidence: number;
}

export interface Deal {
  id: string;
  restaurant: string;
  name: string;
  pricePaise: number;
  etaMinutes: number;
  rating: number;
  cuisines: string[];
  imageUrl?: string;
  isVeg?: boolean;
  reason: string; // human "why now" one-liner
}

export interface AnalyzeResult {
  menu: MessMenu;
  deals: Deal[];
  demo: boolean; // true when a mock/fallback payload was used
  verdict: string;
}

export interface ScanState {
  status: "idle" | "scanning" | "done" | "error";
  result?: AnalyzeResult;
  error?: string;
}
