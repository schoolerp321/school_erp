import { Injectable } from '@nestjs/common';

const WINDOW_MS = 60 * 60 * 1000;
const MAX_ENTRIES = 10_000;

/** Single-process demo limiter; production requires a shared store across API instances. */
@Injectable()
export class AdmissionRateLimitService {
  private readonly attempts = new Map<string, number[]>();

  consume(key: string, now = Date.now()): { allowed: boolean; retryAfterSeconds: number } {
    const cutoff = now - WINDOW_MS;
    const recent = (this.attempts.get(key) ?? []).filter((timestamp) => timestamp > cutoff);
    if (recent.length >= 5) {
      this.attempts.set(key, recent);
      return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((recent[0] + WINDOW_MS - now) / 1000)) };
    }

    if (!this.attempts.has(key) && this.attempts.size >= MAX_ENTRIES) {
      for (const [entryKey, timestamps] of this.attempts) {
        if (!timestamps.some((timestamp) => timestamp > cutoff)) this.attempts.delete(entryKey);
      }
      if (this.attempts.size >= MAX_ENTRIES) this.attempts.delete(this.attempts.keys().next().value!);
    }
    recent.push(now);
    this.attempts.set(key, recent);
    return { allowed: true, retryAfterSeconds: 0 };
  }
}
