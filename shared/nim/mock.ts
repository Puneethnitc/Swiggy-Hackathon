/**
 * Deterministic NIM fixtures. The menu payload is intentionally generic; the
 * feature's own zod schema validates it in mock and live mode alike.
 */

export const MOCK_MENU_JSON = JSON.stringify({
  messName: "Hostel Mess — Demo",
  day: "Monday",
  meals: [
    {
      name: "Lunch",
      window: "12:30–14:30",
      items: [
        "Soya chunks curry",
        "Cabbage sabzi",
        "Dal tadka",
        "Steamed rice",
        "Tawa roti",
      ],
    },
    {
      name: "Dinner",
      window: "19:00–21:00",
      items: ["Aloo gobi", "Dal", "Steamed rice", "Tawa roti"],
    },
  ],
  confidence: 0.92,
});

export function mockNimResponse(hasImage: boolean): string {
  return hasImage
    ? MOCK_MENU_JSON
    : JSON.stringify({ text: "Mock NIM response (demo mode)." });
}
