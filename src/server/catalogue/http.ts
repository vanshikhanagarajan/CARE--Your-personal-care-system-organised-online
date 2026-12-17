export class DataError extends Error {
  status: number;
  constructor(status: number, code: string) {
    super(code);
    this.status = status;
  }
}

const cache = new Map<string, { expires: number; result: Promise<unknown> }>();
const times = new Map<string, number[]>();
export function limit(group: string, max: number, windowMs: number) {
  const now = Date.now();
  const recent = (times.get(group) ?? []).filter(t => now - t < windowMs);
  if (recent.length >= max) throw new DataError(429, "rate_limited");
  times.set(group, [...recent, now]);
}

export async function request(url: string, group: "search" | "barcode" | "pubchem", timeout = 12000): Promise<unknown> {
  const hit = cache.get(url);
  if (hit && hit.expires > Date.now()) return hit.result;
  if (group === "pubchem") {
    limit(group, 4, 1000);
    limit("pubchem-minute", 200, 60000);
  } else limit(group, group === "search" ? 9 : 90, 60000);
  const contact = process.env.OPEN_BEAUTY_FACTS_USER_AGENT?.match(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i)?.[0];
  if (group !== "pubchem" && !contact) throw new DataError(503,"provider_contact_unconfigured");
  const agent = group === "pubchem" ? "CARE/0.1" : "CARE/0.1 ("+contact+")";
  const signal = AbortSignal.timeout(timeout);
  const result = (async () => {
    try {
      const res = await fetch(url, { headers: { "User-Agent": agent, Accept: "application/json" },
        signal, cache: "no-store", redirect: "error" });
      if (res.status === 404) return null;
      if (res.status === 429 || res.status === 503) throw new DataError(503, "provider_busy");
      if (!res.ok) throw new DataError(502, "provider_error");
      return await res.json();
    } catch (e) {
      if (e instanceof DataError) throw e;
      throw signal.aborted ? new DataError(504,"provider_timeout") : new DataError(502,"provider_unavailable");
    }
  })();
  if (cache.size >= 128) cache.delete(cache.keys().next().value!);
  cache.set(url, { expires: Date.now() + 300000, result });
  try { return await result; } catch (e) { cache.delete(url); throw e; }
}
