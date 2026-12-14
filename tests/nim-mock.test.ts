import { beforeEach, describe, expect, it } from "vitest";
import { chat, resetNimRuntime } from "@/shared/nim/client";

beforeEach(() => {
  process.env.NVIDIA_NIM_MODE = "mock";
  process.env.NVIDIA_API_KEY = "";
  resetNimRuntime();
});

describe("mock NIM client", () => {
  it("returns a menu fixture for a vision message with no API key", async () => {
    const result = await chat({
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: "Read this menu" },
            {
              type: "image_url",
              image_url: { url: "data:image/png;base64,AAAA" },
            },
          ],
        },
      ],
    });
    expect(result.mode).toBe("mock");
    const parsed = JSON.parse(result.text) as { meals: unknown[] };
    expect(parsed.meals.length).toBeGreaterThan(0);
  });

  it("returns a text fixture for a text-only message", async () => {
    const result = await chat({
      messages: [{ role: "user", content: "Explain the mess score" }],
    });
    expect(result.mode).toBe("mock");
    expect(JSON.parse(result.text)).toHaveProperty("text");
  });
});
