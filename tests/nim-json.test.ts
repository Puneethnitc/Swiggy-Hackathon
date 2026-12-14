import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  extractJsonText,
  NimJsonError,
  parseJsonWithRepair,
  parseStrictJson,
} from "@/shared/nim/json";

const schema = z.object({ name: z.string(), price: z.number() });

describe("NIM JSON parsing", () => {
  it("extracts fenced JSON and ignores prose", () => {
    expect(
      extractJsonText('Here you go:\n```json\n{"name":"Poha","price":59}\n```\nThanks'),
    ).toBe('{"name":"Poha","price":59}');
    expect(extractJsonText('prefix {"name":"Dal","price":80} suffix')).toBe(
      '{"name":"Dal","price":80}',
    );
  });

  it("validates with zod", () => {
    expect(parseStrictJson('{"name":"Poha","price":59}', schema).ok).toBe(true);
    const invalid = parseStrictJson('{"name":"Poha"}', schema);
    expect(invalid.ok).toBe(false);
    expect(invalid.detail).toContain("price");
  });

  it("repairs once and returns the corrected value", async () => {
    const result = await parseJsonWithRepair({
      text: '"not json"',
      schema,
      repair: async () => '{"name":"Rajma","price":105}',
    });
    expect(result.repaired).toBe(true);
    expect(result.data.name).toBe("Rajma");
  });

  it("throws after one failed repair", async () => {
    await expect(
      parseJsonWithRepair({
        text: "nope",
        schema,
        repair: async () => "still nope",
      }),
    ).rejects.toBeInstanceOf(NimJsonError);
  });
});
