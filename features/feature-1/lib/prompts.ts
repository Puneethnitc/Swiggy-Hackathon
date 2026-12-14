export const MENU_SYSTEM_PROMPT = `You extract hostel mess menus as strict JSON. Return one JSON object and no prose or markdown. The exact shape is:
{
  "messName": "string",
  "day": "string",
  "meals": [{ "name": "string", "window": "HH:mm–HH:mm", "items": ["string"] }],
  "confidence": 0.0
}
Use 24-hour times and an en dash in serving windows. Include only visible meals and dishes. Do not add nutrition, prices, or any extra keys. Confidence must be between 0 and 1.`;

export const MENU_USER_PROMPT =
  "Read today's hostel mess menu in this photo. Transcribe every visible meal and its dishes into the required JSON shape.";
