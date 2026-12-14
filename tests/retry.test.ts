import { describe, expect, it } from "vitest";
import { withRetry } from "@/shared/lib/retry";

class FakeRateLimit extends Error {
  retryAfterMs: number;
  constructor(retryAfterMs: number) {
    super("429");
    this.retryAfterMs = retryAfterMs;
  }
}

describe("retry", () => {
  it("retries a forced 429 and succeeds", async () => {
    let calls = 0;
    const delays: number[] = [];
    const result = await withRetry(
      async () => {
        calls += 1;
        if (calls === 1) throw new FakeRateLimit(2500);
        return "ok";
      },
      {
        attempts: 3,
        isRetryable: (error) => error instanceof FakeRateLimit,
        retryAfterMs: (error) =>
          error instanceof FakeRateLimit ? error.retryAfterMs : undefined,
        sleep: async (ms) => {
          delays.push(ms);
        },
        jitterRatio: 0,
      },
    );
    expect(result).toBe("ok");
    expect(calls).toBe(2);
    expect(delays[0]).toBeGreaterThanOrEqual(2500);
  });

  it("does not retry non-retryable errors", async () => {
    let calls = 0;
    await expect(
      withRetry(
        async () => {
          calls += 1;
          throw new Error("auth");
        },
        { attempts: 3, isRetryable: () => false, sleep: async () => {} },
      ),
    ).rejects.toThrow("auth");
    expect(calls).toBe(1);
  });

  it("gives up after the attempt budget", async () => {
    let calls = 0;
    await expect(
      withRetry(
        async () => {
          calls += 1;
          throw new FakeRateLimit(0);
        },
        {
          attempts: 2,
          isRetryable: (error) => error instanceof FakeRateLimit,
          sleep: async () => {},
          jitterRatio: 0,
        },
      ),
    ).rejects.toBeInstanceOf(FakeRateLimit);
    expect(calls).toBe(2);
  });
});
