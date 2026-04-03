const { truncateToMinute } = require("../db/mongoStore");

class MinuteBucketBatcher {
  constructor({
    mongoStore,
    flushIntervalMs = 2_000,
    statsEmitter,
  }) {
    this.mongoStore = mongoStore;
    this.flushIntervalMs = flushIntervalMs;
    this.statsEmitter = statsEmitter;

    this.buckets = new Map(); // key -> { minute: Date, records: [] }
    this.flushTimer = null;
    this.isFlushing = false;
  }

  start() {
    if (this.flushTimer) return;
    this.flushTimer = setInterval(() => {
      // Fire-and-forget flush; internal guard prevents concurrent flush.
      void this.flushOldBuckets();
    }, this.flushIntervalMs);
    // Allow immediate flush attempts on startup.
    void this.flushOldBuckets();
  }

  stop() {
    if (this.flushTimer) clearInterval(this.flushTimer);
    this.flushTimer = null;
  }

  addValidatedRecord(record) {
    const minute = truncateToMinute(record.timestamp);
    const key = minute.toISOString();

    const existing = this.buckets.get(key);
    if (existing) {
      existing.records.push(record);
      return;
    }

    this.buckets.set(key, { minute, records: [record] });
  }

  async flushOldBuckets() {
    if (this.isFlushing) return;
    this.isFlushing = true;

    try {
      const now = new Date();
      const currentMinute = truncateToMinute(now).toISOString();

      const flushJobs = [];
      for (const [key, bucket] of this.buckets.entries()) {
        // Only flush buckets that are strictly older than the current minute.
        if (key !== currentMinute && bucket.records.length > 0) {
          flushJobs.push({ key, minute: bucket.minute, records: bucket.records });
        }
      }

      if (flushJobs.length > 0) {
        await Promise.all(
          flushJobs.map((job) =>
            this.mongoStore.upsertRecordsForMinute(job.minute, job.records)
          )
        );
        for (const job of flushJobs) {
          this.buckets.delete(job.key);
        }
      }

      if (this.statsEmitter) {
        this.statsEmitter();
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error(`[listener] flushOldBuckets error: ${err?.message || err}`);
    } finally {
      this.isFlushing = false;
    }
  }

  async flushAll() {
    // Flush everything (used on shutdown).
    if (this.isFlushing) return;
    this.isFlushing = true;
    try {
      const flushJobs = [];
      for (const bucket of this.buckets.values()) {
        if (bucket.records.length === 0) continue;
        flushJobs.push({ minute: bucket.minute, records: bucket.records });
      }
      if (flushJobs.length > 0) {
        await Promise.all(
          flushJobs.map((job) =>
            this.mongoStore.upsertRecordsForMinute(job.minute, job.records)
          )
        );
      }
      this.buckets.clear();
    } finally {
      this.isFlushing = false;
    }
  }
}

module.exports = { MinuteBucketBatcher };

