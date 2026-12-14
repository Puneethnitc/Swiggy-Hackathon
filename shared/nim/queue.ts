/**
 * Sliding-window RPM limiter with a concurrency cap. Kept dependency-free so
 * it can be tested with fake clocks.
 */

export interface RpmQueueOptions {
  maxRpm: number;
  maxConcurrent: number;
  windowMs?: number;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
}

export class RpmQueue {
  private readonly maxRpm: number;
  private readonly maxConcurrent: number;
  private readonly windowMs: number;
  private readonly now: () => number;
  private readonly wait: (ms: number) => Promise<void>;
  private starts: number[] = [];
  private active = 0;

  constructor(options: RpmQueueOptions) {
    this.maxRpm = Math.max(1, options.maxRpm);
    this.maxConcurrent = Math.max(1, options.maxConcurrent);
    this.windowMs = options.windowMs ?? 60_000;
    this.now = options.now ?? Date.now;
    this.wait =
      options.sleep ??
      ((ms) =>
        new Promise((resolve) => {
          setTimeout(resolve, ms);
        }));
  }

  async run<T>(task: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await task();
    } finally {
      this.active -= 1;
    }
  }

  private async acquire(): Promise<void> {
    for (;;) {
      const now = this.now();
      this.starts = this.starts.filter((start) => now - start < this.windowMs);

      if (
        this.active < this.maxConcurrent &&
        this.starts.length < this.maxRpm
      ) {
        this.active += 1;
        this.starts.push(now);
        return;
      }

      const rateWait =
        this.starts.length >= this.maxRpm
          ? this.windowMs - (now - this.starts[0])
          : 0;
      const concurrencyWait = this.active >= this.maxConcurrent ? 25 : 0;
      await this.wait(Math.max(10, rateWait, concurrencyWait));
    }
  }
}
