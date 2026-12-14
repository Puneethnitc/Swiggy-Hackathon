import { describe, expect, it } from "vitest";
import { sha256Hex } from "@/shared/lib/hash";

describe("hash", () => {
  it("returns a known SHA-256 hex digest", async () => {
    expect(await sha256Hex("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("hashes bytes and strings consistently", async () => {
    const bytes = new TextEncoder().encode("abc");
    expect(await sha256Hex(bytes)).toBe(await sha256Hex("abc"));
  });
});
