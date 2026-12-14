export class ScanCache<T> {
  private readonly values = new Map<string, T>();
  private readonly pending = new Map<string, Promise<T>>();

  constructor(private readonly limit = 20) {}

  async resolve(
    key: string,
    loader: () => Promise<T>,
    forceRefresh = false,
  ): Promise<{ value: T; cached: boolean }> {
    if (!forceRefresh) {
      const cached = this.values.get(key);
      if (cached !== undefined) return { value: cached, cached: true };
      const pending = this.pending.get(key);
      if (pending) return { value: await pending, cached: true };
    }

    const request = loader().finally(() => {
      this.pending.delete(key);
    });
    this.pending.set(key, request);

    try {
      const value = await request;
      if (this.values.size >= this.limit && !this.values.has(key)) {
        const oldest = this.values.keys().next().value;
        if (oldest !== undefined) this.values.delete(oldest);
      }
      // Map insertion order also makes a forced refresh the newest entry.
      this.values.delete(key);
      this.values.set(key, value);
      return { value, cached: false };
    } catch (error) {
      this.pending.delete(key);
      throw error;
    }
  }
}
