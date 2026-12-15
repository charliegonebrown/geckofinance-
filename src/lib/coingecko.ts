/**
 * Server-side CoinGecko Pro API client. The key is read from COINGECKO_API_KEY and
 * is only ever sent from the server (API routes / scripts), never from the browser.
 */
import { cached, makeSpacer } from "./cache";

export const CG_BASE = process.env.COINGECKO_BASE_URL || "https://pro-api.coingecko.com/api/v3";

export class CgError extends Error {
  constructor(
    message: string,
    public status: number,
    public path: string,
  ) {
    super(message);
  }
}

// Analyst plan allows 500 calls/min; stay well under it (~8/s).
const spacer = makeSpacer(125);

export function cgUrl(path: string, params?: Record<string, string | number | boolean | undefined>): string {
  const u = new URL(CG_BASE + path);
  for (const [k, v] of Object.entries(params ?? {})) if (v !== undefined) u.searchParams.set(k, String(v));
  return u.toString();
}

/** Public-facing description of an endpoint (no key), used in the sources panel. */
export function endpointLabel(path: string): string {
  return `GET ${path}`;
}

export async function cg<T = any>(
  path: string,
  params?: Record<string, string | number | boolean | undefined>,
  ttlSeconds = 300,
): Promise<T> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new CgError("COINGECKO_API_KEY is not set on the server.", 500, path);
  const url = cgUrl(path, params);
  return cached<T>(`cg:${url}`, ttlSeconds * 1000, async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      await spacer();
      const res = await fetch(url, {
        headers: { accept: "application/json", "x-cg-pro-api-key": key },
        next: { revalidate: ttlSeconds },
      } as RequestInit);
      if (res.status === 429) {
        await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
        continue;
      }
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        throw new CgError(`CoinGecko ${res.status} on ${path}: ${body.slice(0, 200)}`, res.status, path);
      }
      return (await res.json()) as T;
    }
    throw new CgError(`CoinGecko rate limit on ${path}`, 429, path);
  });
}

/** Same as cg() but returns null on 404 instead of throwing. */
export async function cgMaybe<T = any>(
  path: string,
  params?: Record<string, string | number | boolean | undefined>,
  ttlSeconds = 300,
): Promise<T | null> {
  try {
    return await cg<T>(path, params, ttlSeconds);
  } catch (e) {
    if (e instanceof CgError && (e.status === 404 || e.status === 400 || e.status === 403 || e.status === 422)) return null;
    throw e;
  }
}

export const num = (v: unknown): number | null => {
  if (v === null || v === undefined || v === "") return null;
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
};

export const SOLANA = "solana";
