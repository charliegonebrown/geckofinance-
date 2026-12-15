/** Tokenized stocks on Solana, from CoinGecko's RWA endpoints. */
import { cg, cgMaybe, num, SOLANA } from "./coingecko";
import { cached, mapLimit } from "./cache";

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

async function stockRwas(): Promise<any[]> {
  const all: any[] = [];
  for (let page = 1; page <= 6; page++) {
    const r = await cg<any[]>("/rwas/markets", { asset_type: "stock", per_page: 250, page }, 6 * 3600);
    if (!Array.isArray(r) || !r.length) break;
    all.push(...r);
    if (r.length < 250) break;
  }
  return all;
}

/** Every tokenized stock token that has a Solana mint. Built once and cached for 6 hours. */
export async function solanaTokenizedStocks(): Promise<RwaToken[]> {
  return cached("rwa:solana", 6 * 3600_000, async () => {
    const rwas = await stockRwas();
    const lists = await mapLimit(rwas, 8, async (r: any) => {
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
      return out;
    });
    return lists.flat();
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
export async function tokenMarkets(mints: string[], withHolders: boolean): Promise<Map<string, TokenMarket>> {
  const out = new Map<string, TokenMarket>();
  const chunks: string[][] = [];
  for (let i = 0; i < mints.length; i += 50) chunks.push(mints.slice(i, i + 50));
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
