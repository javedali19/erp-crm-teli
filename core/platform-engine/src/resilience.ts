import type { CircuitBreakerState } from "@platform/contracts";

interface BreakerRecord {
  state: CircuitBreakerState;
  failures: number;
  openedAt: number | null;
  lastError: string | null;
}

export class CircuitBreakerRegistry {
  private readonly breakers = new Map<string, BreakerRecord>();
  private readonly failureThreshold: number;
  private readonly cooldownMs: number;

  constructor(failureThreshold = 3, cooldownMs = 5000) {
    this.failureThreshold = failureThreshold;
    this.cooldownMs = cooldownMs;
  }

  public getState(target: string): BreakerRecord {
    const existing = this.breakers.get(target);
    if (!existing) {
      return { state: "CLOSED", failures: 0, openedAt: null, lastError: null };
    }
    if (
      existing.state === "OPEN" &&
      existing.openedAt !== null &&
      Date.now() - existing.openedAt >= this.cooldownMs
    ) {
      const halfOpen: BreakerRecord = { ...existing, state: "HALF_OPEN" };
      this.breakers.set(target, halfOpen);
      return halfOpen;
    }
    return existing;
  }

  public canExecute(target: string): boolean {
    return this.getState(target).state !== "OPEN";
  }

  public recordSuccess(target: string): void {
    this.breakers.set(target, {
      state: "CLOSED",
      failures: 0,
      openedAt: null,
      lastError: null,
    });
  }

  public recordFailure(target: string, error: string): BreakerRecord {
    const curr = this.getState(target);
    const failures = curr.failures + 1;
    const shouldOpen =
      curr.state === "HALF_OPEN" || failures >= this.failureThreshold;
    const next: BreakerRecord = {
      state: shouldOpen ? "OPEN" : "CLOSED",
      failures,
      openedAt: shouldOpen ? Date.now() : null,
      lastError: error,
    };
    this.breakers.set(target, next);
    return next;
  }

  public reset(target: string): void {
    this.breakers.delete(target);
  }

  public snapshot(): Record<string, BreakerRecord> {
    const out: Record<string, BreakerRecord> = {};
    for (const [k] of this.breakers) {
      out[k] = this.getState(k);
    }
    return out;
  }
}

export const globalCircuitBreakers = new CircuitBreakerRegistry(3, 5000);

export interface RetryFetchOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  timeoutMs?: number;
  maxRetries?: number;
  breakerKey?: string;
}

export async function resilientFetch(
  url: string,
  options: RetryFetchOptions = {}
): Promise<{ ok: boolean; status: number; data: unknown; error?: string }> {
  const {
    method = "GET",
    headers = {},
    body,
    timeoutMs = 2500,
    maxRetries = 2,
    breakerKey,
  } = options;

  if (breakerKey && !globalCircuitBreakers.canExecute(breakerKey)) {
    return {
      ok: false,
      status: 503,
      data: null,
      error: `Circuit breaker OPEN for '${breakerKey}'`,
    };
  }

  let lastErr = "Request failed";
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json", ...headers },
        body,
        signal: controller.signal,
      });
      clearTimeout(timer);
      const text = await res.text();
      let parsed: unknown = null;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        parsed = text;
      }

      if (res.ok) {
        if (breakerKey) globalCircuitBreakers.recordSuccess(breakerKey);
        return { ok: true, status: res.status, data: parsed };
      }

      lastErr = `HTTP ${res.status}: ${
        typeof parsed === "object" && parsed && "error" in parsed
          ? String((parsed as { error: unknown }).error)
          : text || res.statusText
      }`;

      // Do not retry 4xx client/auth errors
      if (res.status >= 400 && res.status < 500) {
        return { ok: false, status: res.status, data: parsed, error: lastErr };
      }
    } catch (err) {
      clearTimeout(timer);
      lastErr = err instanceof Error ? err.message : String(err);
    }

    if (attempt < maxRetries) {
      const delayMs = 40 * Math.pow(2, attempt);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }

  if (breakerKey) globalCircuitBreakers.recordFailure(breakerKey, lastErr);
  return { ok: false, status: 503, data: null, error: lastErr };
}

export class SlidingWindowRateLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly limit: number;
  private readonly windowMs: number;

  constructor(limit = 120, windowMs = 60_000) {
    this.limit = limit;
    this.windowMs = windowMs;
  }

  public check(key: string): { allowed: boolean; remaining: number } {
    const now = Date.now();
    const recent = (this.hits.get(key) || []).filter(
      (ts) => now - ts < this.windowMs
    );
    if (recent.length >= this.limit) {
      this.hits.set(key, recent);
      return { allowed: false, remaining: 0 };
    }
    recent.push(now);
    this.hits.set(key, recent);
    return { allowed: true, remaining: this.limit - recent.length };
  }
}

export const globalRateLimiter = new SlidingWindowRateLimiter(300, 60_000);
