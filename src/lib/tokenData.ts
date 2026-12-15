/** Fetches CoinGecko on-chain data for a Solana token and turns it into a grade. */
import { cg, cgMaybe, num, SOLANA, IS_DEMO, MULTI_CHUNK } from "./coingecko";
import {
  buildComponents,
  overallScore,
  coverage,
  gradeColor,
  usd,
  type Component,
  type Source,
  type GradeColor,
} from "./tokenScore";
import type { TokenComponentKey } from "./config";
import { mapLimit } from "./cache";

export type TokenGrade = {
  kind: "crypto";
  mint: string;
  name: string;
  symbol: string;
  image: string | null;
  priceUsd: number | null;
  score: number | null;
  color: GradeColor;
  coverage: number;
  components: Component[];
  flags: string[];
  safety: { mintAuthority: string | null; freezeAuthority: string | null; gtScore: number | null };
  coingeckoCoinId: string | null;
  topPool: { address: string; name: string; reserveUsd: number | null } | null;
  fetchedAt: string;
};

const T = (mint: string) => `/onchain/networks/${SOLANA}/tokens/${mint}`;

export function isLikelySolanaAddress(s: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s);
}

type Pool = { address: string; name: string; createdAt: string | null; reserveUsd: number | null };

function poolsFrom(list: any[] | undefined): Pool[] {
  return (list ?? [])
    .filter((p) => p && (p.type === "pool" || p.attributes?.pool_created_at !== undefined))
    .map((p) => ({
      address: String(p.attributes?.address ?? ""),
      name: String(p.attributes?.name ?? ""),
      createdAt: p.attributes?.pool_created_at ?? null,
      reserveUsd: num(p.attributes?.reserve_in_usd),
    }));
}

/** Max daily close over up to ~2 years of the pool's history (6-month window per call). */
async function poolAth(poolAddress: string): Promise<{ ath: number | null; days: number }> {
  let before: number | undefined = undefined;
  let ath: number | null = null;
  let days = 0;
  // Demo keys get ~6 months of OHLCV in one call; Pro pages back up to ~2 years.
  for (let page = 0; page < (IS_DEMO ? 1 : 4); page++) {
    const r: any = await cgMaybe(
      `/onchain/networks/${SOLANA}/pools/${poolAddress}/ohlcv/day`,
      { aggregate: 1, limit: 180, currency: "usd", token: "base", before_timestamp: before },
      3600,
    );
    const list: number[][] = r?.data?.attributes?.ohlcv_list ?? [];
    if (!list.length) break;
    days += list.length;
    for (const c of list) {
      const close = Number(c[4]);
      if (Number.isFinite(close) && (ath == null || close > ath)) ath = close;
    }
    const oldest = Math.min(...list.map((c) => Number(c[0])));
    before = oldest - 1;
    if (list.length < 180) break;
  }
  return { ath, days };
}

export async function gradeCryptoToken(mint: string): Promise<TokenGrade> {
  const tokenPath = T(mint);
  const [tok, info, pools] = await Promise.all([
    cg<any>(tokenPath, { include: "top_pools" }, 120),
    cgMaybe<any>(`${tokenPath}/info`, undefined, 1800),
    cgMaybe<any>(`${tokenPath}/pools`, { page: 1 }, 600),
  ]);

  const a = tok?.data?.attributes ?? {};
  const priceUsd = num(a.price_usd);
  const fdv = num(a.fdv_usd);
  let mcap = num(a.market_cap_usd);
  let mcapSrc: Source | null = mcap != null
    ? { label: "Market cap (on-chain)", endpoint: `GET ${tokenPath}`, field: "data.attributes.market_cap_usd", value: usd(mcap) }
    : null;
  const liq = num(a.total_reserve_in_usd);
  const vol24 = num(a.volume_usd?.h24);
  const coinId: string | null = a.coingecko_coin_id ?? info?.data?.attributes?.coingecko_coin_id ?? null;

  const allPools = [...poolsFrom(tok?.included), ...poolsFrom(pools?.data)];
  const created = allPools.map((p) => p.createdAt).filter((d): d is string => !!d).map((d) => Date.parse(d)).filter(Number.isFinite);
  const firstPool = created.length ? Math.min(...created) : null;
  const ageDays = firstPool != null ? (Date.now() - firstPool) / 86_400_000 : null;
  const topPool = [...allPools].sort((x, y) => (y.reserveUsd ?? 0) - (x.reserveUsd ?? 0))[0] ?? null;

  // Holder concentration: token info first, then top_holders as a fallback. Never invented.
  const ia = info?.data?.attributes ?? {};
  let top10 = num(ia.holders?.distribution_percentage?.top_10);
  let holderSrc: Source | null =
    top10 != null
      ? { label: "Top-10 holder share", endpoint: `GET ${tokenPath}/info`, field: "data.attributes.holders.distribution_percentage.top_10", value: `${top10}%` }
      : null;
  // top_holders is a paid-plan endpoint, so it is only tried with a Pro key.
  if (top10 == null && !IS_DEMO) {
    const th = await cgMaybe<any>(`${tokenPath}/top_holders`, { holders: 10 }, 1800);
    const hs: any[] = th?.data?.attributes?.holders ?? [];
    if (hs.length) {
      const sum = hs.reduce((s, h) => s + (num(h.percentage) ?? 0), 0);
      if (sum > 0) {
        top10 = sum;
        holderSrc = { label: "Sum of top-10 holder %", endpoint: `GET ${tokenPath}/top_holders?holders=10`, field: "data.attributes.holders[].percentage", value: `${sum.toFixed(2)}%` };
      }
    }
  }

  // Drawdown: CoinGecko coin ATH if the token is listed, otherwise pool OHLCV.
  let ddPct: number | null = null;
  let athUsd: number | null = null;
  let ddSrc: Source[] = [];
  if (coinId) {
    const coin = await cgMaybe<any>(`/coins/${coinId}`, { localization: false, tickers: false, community_data: false, developer_data: false, sparkline: false }, 900);
    const md = coin?.market_data;
    const ath = num(md?.ath?.usd);
    const athChg = num(md?.ath_change_percentage?.usd);
    if (ath != null && athChg != null) {
      athUsd = ath;
      ddPct = Math.max(0, -athChg);
      ddSrc = [
        { label: "All-time high", endpoint: `GET /coins/${coinId}`, field: "market_data.ath.usd", value: usd(ath) },
        { label: "Change from ATH", endpoint: `GET /coins/${coinId}`, field: "market_data.ath_change_percentage.usd", value: `${athChg.toFixed(2)}%` },
      ];
    }
    if (mcap == null) {
      const m = num(md?.market_cap?.usd);
      if (m != null && m > 0) {
        mcap = m;
        mcapSrc = { label: "Market cap (CoinGecko coin)", endpoint: `GET /coins/${coinId}`, field: "market_data.market_cap.usd", value: usd(m) };
      }
    }
  }
  if (ddPct == null && topPool?.address && priceUsd != null) {
    const { ath, days } = await poolAth(topPool.address);
    if (ath != null && ath > 0) {
      athUsd = Math.max(ath, priceUsd);
      ddPct = Math.max(0, (1 - priceUsd / athUsd) * 100);
      ddSrc = [
        { label: `Max daily close (top pool, ${days} days)`, endpoint: `GET /onchain/networks/solana/pools/${topPool.address}/ohlcv/day`, field: "data.attributes.ohlcv_list[][4]", value: usd(ath) },
        { label: "Current price", endpoint: `GET ${tokenPath}`, field: "data.attributes.price_usd", value: usd(priceUsd) },
      ];
    }
  }

  const mcapForVolume = mcap ?? fdv;
  const sources: Partial<Record<TokenComponentKey, Source[]>> = {
    liquidity: [{ label: "Total pool reserves", endpoint: `GET ${tokenPath}`, field: "data.attributes.total_reserve_in_usd", value: usd(liq) }],
    volumeToMcap: [
      { label: "24h volume", endpoint: `GET ${tokenPath}`, field: "data.attributes.volume_usd.h24", value: usd(vol24) },
      mcapSrc ?? { label: "FDV (used because no market cap)", endpoint: `GET ${tokenPath}`, field: "data.attributes.fdv_usd", value: usd(fdv) },
    ],
    age: [
      {
        label: `Earliest pool_created_at of ${allPools.length} pools returned`,
        endpoint: `GET ${tokenPath}/pools`,
        field: "data[].attributes.pool_created_at",
        value: firstPool ? new Date(firstPool).toISOString().slice(0, 10) : "n/a",
      },
    ],
    holderConcentration: holderSrc ? [holderSrc] : [{ label: "Holder distribution", endpoint: `GET ${tokenPath}/info`, field: "data.attributes.holders", value: "not available" }],
    fdvToMcap: [
      { label: "FDV", endpoint: `GET ${tokenPath}`, field: "data.attributes.fdv_usd", value: usd(fdv) },
      mcapSrc ?? { label: "Market cap", endpoint: `GET ${tokenPath}`, field: "data.attributes.market_cap_usd", value: "not available" },
    ],
    drawdown: ddSrc.length ? ddSrc : [{ label: "Price history", endpoint: "n/a", field: "n/a", value: "not available" }],
  };

  const components = buildComponents(
    { liquidityUsd: liq, volume24hUsd: vol24, marketCapUsd: mcap, mcapForVolume, fdvUsd: fdv, ageDays, top10Pct: top10, drawdownPct: ddPct, athUsd },
    sources,
  );
  const score = overallScore(components);
  const flags = components.filter((c) => c.flag).map((c) => c.flag!) as string[];

  const mintAuthority = ia.mint_authority ?? null;
  const freezeAuthority = ia.freeze_authority ?? null;
  if (mintAuthority && String(mintAuthority).toLowerCase() !== "no") flags.push("Creator can still mint more tokens");
  if (freezeAuthority && String(freezeAuthority).toLowerCase() !== "no") flags.push("Creator can freeze wallets");

  return {
    kind: "crypto",
    mint,
    name: a.name ?? ia.name ?? "Unknown token",
    symbol: a.symbol ?? ia.symbol ?? "?",
    image: a.image_url && a.image_url !== "missing.png" ? a.image_url : ia.image?.small ?? null,
    priceUsd,
    score,
    color: gradeColor(score),
    coverage: coverage(components),
    components,
    flags,
    safety: { mintAuthority, freezeAuthority, gtScore: num(ia.gt_score) },
    coingeckoCoinId: coinId,
    topPool: topPool ? { address: topPool.address, name: topPool.name, reserveUsd: topPool.reserveUsd } : null,
    fetchedAt: new Date().toISOString(),
  };
}

export type TokenQuote = {
  mint: string;
  name: string;
  symbol: string;
  priceUsd: number | null;
  image: string | null;
  liquidityUsd: number | null;
};

/** Batch price lookup for wallet holdings (50 addresses per call on Analyst, 30 on Demo). */
export async function quoteTokens(mints: string[]): Promise<Map<string, TokenQuote>> {
  const out = new Map<string, TokenQuote>();
  const chunks: string[][] = [];
  for (let i = 0; i < mints.length; i += MULTI_CHUNK) chunks.push(mints.slice(i, i + MULTI_CHUNK));
  await mapLimit(chunks, 3, async (chunk) => {
    const r = await cgMaybe<any>(`/onchain/networks/${SOLANA}/tokens/multi/${chunk.join(",")}`, undefined, 120);
    for (const t of r?.data ?? []) {
      const a = t.attributes ?? {};
      const addr = String(a.address ?? "");
      if (!addr) continue;
      out.set(addr, {
        mint: addr,
        name: a.name ?? "",
        symbol: a.symbol ?? "",
        priceUsd: num(a.price_usd),
        image: a.image_url && a.image_url !== "missing.png" ? a.image_url : null,
        liquidityUsd: num(a.total_reserve_in_usd),
      });
    }
  });
  return out;
}
