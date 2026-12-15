/**
 * Server-side CoinGecko API client. The key is read from COINGECKO_API_KEY and
 * is only ever sent from the server (API routes / scripts), never from the browser.
 *
 * COINGECKO_PLAN=demo (default, free key) uses api.coingecko.com + x-cg-demo-api-key
 * and stays under ~30 calls/min. COINGECKO_PLAN=pro (Analyst+) uses pro-api.coingecko.com.
 */
import { cached, makeSpacer } from "./cache";

export const CG_PLAN: "demo" | "pro" = (process.env.COINGECKO_PLAN || "demo").toLowerCase() === "pro" ? "pro" : "demo";
export const IS_DEMO = CG_PLAN === "demo";
export const CG_BASE =
  process.env.COINGECKO_BASE_URL || (IS_DEMO ? "https://api.coingecko.com/api/v3" : "https://pro-api.coingecko.com/api/v3");
export const CG_KEY_HEADER = IS_DEMO ? "x-cg-demo-api-key" : "x-cg-pro-api-key";
/** Max addresses per /onchain/networks/{network}/tokens/multi call. */
export const MULTI_CHUNK = IS_DEMO ? 30 : 50;

export class CgError extends Error {
  constructor(
    message: string,
    public status: number,
    public path: string,
  ) {
    super(message);
  }
}

// Demo: ~30 calls/min. Analyst: 500 calls/min (we use ~8/s).
const spacer = makeSpacer(IS_DEMO ? 2100 : 125);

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
        headers: { accept: "application/json", [CG_KEY_HEADER]: key },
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
