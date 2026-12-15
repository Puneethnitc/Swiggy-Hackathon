export const MENU_SYSTEM_PROMPT = `You extract hostel mess menus as strict JSON. Return one JSON object and no prose or markdown. The exact shape is:
{
  "messName": "string",
  "day": "string",
  "meals": [{ "name": "string", "window": "HH:mm–HH:mm", "items": ["string"] }],
  "confidence": 0.0
}
Use 24-hour times and an en dash in serving windows. If serving hours are not visible on the photo, infer standard windows ("08:00–10:00" for Breakfast, "12:30–14:30" for Lunch, "19:00–21:00" for Dinner) and if no meal heading is visible use "Lunch". Include only visible dishes; transcribe every food item accurately. Do not add nutrition, prices, or any extra keys. Confidence must be between 0 and 1.`;

export const MENU_USER_PROMPT =
  "Read the hostel mess menu in this photo. Transcribe every visible meal and all visible food items into the required JSON shape.";
