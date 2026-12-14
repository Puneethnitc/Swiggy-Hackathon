import { describe, expect, it } from "vitest";
import {
  formatCountdown,
  formatIst,
  isExpired,
  secondsUntil,
  utcNowIso,
} from "@/shared/lib/time";

describe("time", () => {
  it("keeps timestamps in UTC ISO", () => {
    expect(utcNowIso(0)).toBe("1970-01-01T00:00:00.000Z");
  });

  it("computes whole seconds remaining", () => {
    const now = Date.parse("2026-12-14T12:00:00.000Z");
    expect(secondsUntil("2026-12-14T12:00:30.000Z", now)).toBe(30);
    expect(secondsUntil("2026-12-14T11:59:59.000Z", now)).toBe(0);
    expect(isExpired("2026-12-14T11:59:59.000Z", now)).toBe(true);
  });

  it("formats countdowns", () => {
    expect(formatCountdown(0)).toBe("00:00");
    expect(formatCountdown(65)).toBe("01:05");
    expect(formatCountdown(3665)).toBe("1:01:05");
  });

  it("formats a demo timestamp in IST", () => {
    expect(formatIst("2026-12-14T12:00:00.000Z")).toContain("2026");
  });
});
