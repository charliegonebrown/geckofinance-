/** Tokenized stocks on Solana, from CoinGecko's RWA endpoints. */
import { cg, cgMaybe, num, SOLANA, IS_DEMO, MULTI_CHUNK } from "./coingecko";
import { cached, mapLimit } from "./cache";
import rwaIndex from "../../data/rwa-index.json";

export type RwaToken = {
  rwaId: string;
  rwaName: string;
  ticker: string; // underlying ticker (RWA symbol, upper-cased)
  rwaImage: string | null;
  tokenId: string; // CoinGecko coin id of the token
  tokenSymbol: string;
  tokenName: string;
  mint: string;
  issuerId: string | null;
  issuerName: string | null;
};

const SOLANA_PLATFORM_KEYS = ["solana", "Solana", "sol"];

/** On a Demo key a live build is limited to the largest stocks so it fits in one request. */
export const DEMO_LIVE_LIMIT = 20;

async function stockRwas(maxPages = 6): Promise<any[]> {
  const all: any[] = [];
  for (let page = 1; page <= maxPages; page++) {
    const r = await cg<any[]>("/rwas/markets", { asset_type: "stock", per_page: 250, page }, 6 * 3600);
    if (!Array.isArray(r) || !r.length) break;
    all.push(...r);
    if (r.length < 250) break;
  }
  return all;
}

/** Snapshot written by `npm run rwa-index` (data/rwa-index.json), if it has been built. */
export function rwaSnapshot(): { generatedAt: string | null; tokens: RwaToken[] } {
  const idx = rwaIndex as unknown as { generatedAt: string | null; tokens: RwaToken[] };
  return { generatedAt: idx.generatedAt ?? null, tokens: Array.isArray(idx.tokens) ? idx.tokens : [] };
}

/**
 * Live build: /rwas/markets (stocks) then /rwas/{id}?tokens=true for each one.
 * `limit` caps how many stocks get the per-stock call (largest market caps first).
 */
export async function buildSolanaTokenizedStocks(limit?: number, onProgress?: (done: number, total: number) => void): Promise<RwaToken[]> {
  let rwas = await stockRwas(limit ? Math.ceil(limit / 250) : 6);
  if (limit) rwas = rwas.slice(0, limit);
  let done = 0;
  const lists = await mapLimit(rwas, IS_DEMO ? 1 : 8, async (r: any) => {
      const d = await cgMaybe<any>(`/rwas/${r.id}`, { tokens: true }, 6 * 3600);
      const toks: any[] = d?.tokens ?? [];
      const out: RwaToken[] = [];
      for (const t of toks) {
        const plat = t.platforms ?? {};
        const key = SOLANA_PLATFORM_KEYS.find((k) => plat[k]);
        if (!key) continue;
        out.push({
          rwaId: String(r.id),
          rwaName: String(d?.name ?? r.name ?? r.id),
          ticker: String(d?.symbol ?? r.symbol ?? "").toUpperCase(),
          rwaImage: (typeof r.image === "string" ? r.image : r.image?.small) ?? d?.image?.small ?? null,
          tokenId: String(t.id),
          tokenSymbol: String(t.symbol ?? "").toUpperCase(),
          tokenName: String(t.name ?? ""),
          mint: String(plat[key]),
          issuerId: t.issuer_details?.id ?? null,
          issuerName: t.issuer_details?.name ?? null,
        });
      }
    onProgress?.(++done, rwas.length);
    return out;
  });
  return lists.flat();
}

/**
 * Every tokenized stock token with a Solana mint. Uses the committed snapshot when it exists,
 * otherwise builds live (all stocks on Pro, the largest ${DEMO_LIVE_LIMIT} on Demo). Cached 6 hours.
 */
export async function solanaTokenizedStocks(): Promise<RwaToken[]> {
  return cached("rwa:solana", 6 * 3600_000, async () => {
    const snap = rwaSnapshot();
    if (snap.tokens.length) return snap.tokens;
    return buildSolanaTokenizedStocks(IS_DEMO ? DEMO_LIVE_LIMIT : undefined);
  });
}

export async function rwaByMint(): Promise<Map<string, RwaToken>> {
  const list = await solanaTokenizedStocks();
  return new Map(list.map((t) => [t.mint, t]));
}

export type TokenMarket = {
  priceUsd: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  holders: number | null;
  priceSource: string;
};

/** On-chain market data for many Solana mints (50 per call) plus holder counts. */
/**
 * Prices for tokenized-stock mints. First the on-chain endpoint (price + pool liquidity); for any
 * mint it has no price for (e.g. no indexed Solana pool), falls back to CoinGecko's coin price for
 * the token (/simple/price with the token's CoinGecko id from the RWA endpoint).
 */
export async function tokenMarkets(mints: string[], withHolders: boolean, coinIds?: Map<string, string>): Promise<Map<string, TokenMarket>> {
  const out = new Map<string, TokenMarket>();
  const chunks: string[][] = [];
  for (let i = 0; i < mints.length; i += MULTI_CHUNK) chunks.push(mints.slice(i, i + MULTI_CHUNK));
  await mapLimit(chunks, 3, async (c) => {
    const r = await cgMaybe<any>(`/onchain/networks/${SOLANA}/tokens/multi/${c.join(",")}`, undefined, 300);
    for (const t of r?.data ?? []) {
      const a = t.attributes ?? {};
      out.set(String(a.address), {
        priceUsd: num(a.price_usd),
        liquidityUsd: num(a.total_reserve_in_usd),
        volume24hUsd: num(a.volume_usd?.h24),
        holders: null,
        priceSource: "data.attributes.price_usd",
      });
    }
  });
  const missing = mints.filter((m) => out.get(m)?.priceUsd == null && coinIds?.get(m));
  for (let i = 0; i < missing.length; i += 100) {
    const chunk = missing.slice(i, i + 100);
    const ids = [...new Set(chunk.map((m) => coinIds!.get(m)!))];
    const r = await cgMaybe<Record<string, { usd?: number; usd_24h_vol?: number }>>(
      "/simple/price",
      { ids: ids.join(","), vs_currencies: "usd", include_24hr_vol: true },
      300,
    );
    for (const m of chunk) {
      const p = r?.[coinIds!.get(m)!];
      if (p?.usd == null) continue;
      const cur = out.get(m);
      const entry = { priceUsd: p.usd, liquidityUsd: cur?.liquidityUsd ?? null, volume24hUsd: cur?.volume24hUsd ?? num(p.usd_24h_vol), holders: null, priceSource: "GET /simple/price (coin price, all markets)" };
      out.set(m, entry);
    }
  }
  if (withHolders) {
    await mapLimit(mints, 6, async (m) => {
      const info = await cgMaybe<any>(`/onchain/networks/${SOLANA}/tokens/${m}/info`, undefined, 3600);
      const count = num(info?.data?.attributes?.holders?.count);
      const cur = out.get(m);
      if (cur) cur.holders = count;
      else out.set(m, { priceUsd: null, liquidityUsd: null, volume24hUsd: null, holders: count, priceSource: "" });
    });
  }
  return out;
}
