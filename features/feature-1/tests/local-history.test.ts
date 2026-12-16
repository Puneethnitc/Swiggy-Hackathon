import { describe, expect, it } from "vitest";
import { createScanResult } from "@/features/feature-1/lib/analysis";
import { DEMO_DISHES, DEMO_MENU } from "@/features/feature-1/lib/fixtures";
import {
  findCachedScan,
  readScanHistory,
  saveScanHistory,
  type StorageLike,
} from "@/features/feature-1/lib/local-history";
import type { ScanResult } from "@/features/feature-1/lib/schema";

class MemoryStorage implements StorageLike {
  private value: string | null = null;
  getItem(): string | null { return this.value; }
  setItem(_key: string, value: string): void { this.value = value; }
}

async function resultFor(hash: string): Promise<ScanResult> {
  return createScanResult(
    { imageHash: hash, imageDataUrl: "unused" },
    {
      parseMenu: async () => ({ menu: DEMO_MENU, mode: "mock" }),
      searchDishes: async () => ({ dishes: DEMO_DISHES, mode: "mock" }),
      maxPricePaise: 12000,
      maxEtaMinutes: 20,
      now: () => new Date("2026-12-14T12:00:00.000Z"),
    },
  );
}

describe("local scan history", () => {
  it("deduplicates hashes, caps history at five, and restores a cached result", async () => {
    const storage = new MemoryStorage();
    for (let index = 0; index < 6; index += 1) {
      const result = await resultFor(index.toString(16).padStart(64, "0"));
      saveScanHistory(result, storage);
    }
    expect(readScanHistory(storage)).toHaveLength(5);
    const newestHash = (5).toString(16).padStart(64, "0");
    await saveScanHistory(await resultFor(newestHash), storage);
    expect(readScanHistory(storage)[0]?.result.imageHash).toBe(newestHash);
    expect(findCachedScan(newestHash, storage)?.cached).toBe(true);
  });

  it("fails closed on corrupt local data", () => {
    const storage = new MemoryStorage();
    storage.setItem("ignored", "not-json");
    expect(readScanHistory(storage)).toEqual([]);
    expect(findCachedScan("a".repeat(64), storage)).toBeNull();
  });

  it("preserves legacy v1 scan history for display while rejecting v1 cache hits", async () => {
    const storage = new MemoryStorage();
    const legacyHash = "f".repeat(64);
    const v2Result = await resultFor(legacyHash);
    const v1Entry = { result: { ...v2Result, version: 1, cached: false } };
    storage.setItem("messpass.scan-history.v1", JSON.stringify([v1Entry]));

    expect(readScanHistory(storage)).toHaveLength(1);
    expect(readScanHistory(storage)[0]?.result.version).toBe(1);
    expect(findCachedScan(legacyHash, storage)).toBeNull();

    saveScanHistory(v2Result, storage);
    expect(readScanHistory(storage)).toHaveLength(1);
    expect(readScanHistory(storage)[0]?.result.version).toBe(2);
    expect(findCachedScan(legacyHash, storage)?.cached).toBe(true);
  });
});
