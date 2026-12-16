import { z } from "zod";
import {
  SCAN_HISTORY_LIMIT,
  SCAN_RESULT_VERSION,
} from "@/features/feature-1/lib/constants";
import {
  scanResultSchema,
  storedScanResultSchema,
  type ScanResult,
} from "@/features/feature-1/lib/schema";

const STORAGE_KEY = "messpass.scan-history.v1";
const historyEntrySchema = z.object({ result: storedScanResultSchema }).strict();
export type ScanHistoryEntry = z.infer<typeof historyEntrySchema>;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

function browserStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function readScanHistory(
  storage: StorageLike | null = browserStorage(),
): ScanHistoryEntry[] {
  if (!storage) return [];
  try {
    const raw: unknown = JSON.parse(storage.getItem(STORAGE_KEY) ?? "[]");
    if (!Array.isArray(raw)) return [];
    return raw
      .map((entry) => historyEntrySchema.safeParse(entry))
      .flatMap((parsed) => (parsed.success ? [parsed.data] : []))
      .slice(0, SCAN_HISTORY_LIMIT);
  } catch {
    return [];
  }
}

export function findCachedScan(
  imageHash: string,
  storage?: StorageLike | null,
): ScanResult | null {
  const entry = readScanHistory(storage).find(
    ({ result }) =>
      result.imageHash === imageHash && result.version === SCAN_RESULT_VERSION,
  );
  if (!entry) return null;
  const parsed = scanResultSchema.safeParse({ ...entry.result, cached: true });
  return parsed.success ? parsed.data : null;
}

export function saveScanHistory(
  result: ScanResult,
  storage: StorageLike | null = browserStorage(),
): ScanHistoryEntry[] {
  const entry = { result: { ...result, cached: false } };
  const entries = [
    entry,
    ...readScanHistory(storage).filter(
      ({ result: previous }) => previous.imageHash !== result.imageHash,
    ),
  ].slice(0, SCAN_HISTORY_LIMIT);
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Private browsing/quota failures must not block the scan itself.
  }
  return entries;
}
