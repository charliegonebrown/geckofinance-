/**
 * The point-in-time backtest (see scripts/backtest.ts for the method). Environment-agnostic:
 * the caller supplies `get(path, params)`, so the same code runs in the Node script (disk cache)
 * and in the browser with the visitor's own CoinGecko key.
 */
import { aliveAt, bucketStats, forwardOutcome, pointInTimeScore, sortCandles, spearman, verdict, type Candle, type Observation } from "./backtestCore";
import type { BacktestResult } from "./backtest";

export type Getter = (path: string, params?: Record<string, string | number | undefined>) => Promise<any>;

export type RunOptions = {
  get: Getter;
  plan: "demo" | "pro";
  pages: number; // pages of 20 pools per band (pro) or per sort order (demo)
  maxTokens?: number;
  now?: number;
  signal?: { aborted: boolean };
  onProgress?: (message: string, fraction: number) => void;
  callCount?: () => number;
};

export type BacktestOutput = Extract<BacktestResult, { status: "ok" }> & { plan: string; observations: number; apiCalls: number | null };

type Ctx = { get: Getter; pages: number; demo: boolean; NOW: number; progress: (m: string, f: number) => void };
const DAY = 86_400;

type PoolInfo = { pool: string; token: string; symbol: string; createdAt: number; reserveNow: number | null };

function addPools(r: any, seen: Map<string, PoolInfo>) {
  const data: any[] = r?.data ?? [];
  const tokens = new Map<string, any>((r?.included ?? []).map((t: any) => [t.id, t]));
  for (const p of data) {
    const baseId = p.relationships?.base_token?.data?.id as string | undefined;
    const tok = baseId ? tokens.get(baseId) : undefined;
    const tokenAddr: string = tok?.attributes?.address ?? (baseId ? baseId.replace(/^solana_/, "") : "");
    if (!tokenAddr || seen.has(tokenAddr)) continue;
    const createdAt = Date.parse(p.attributes?.pool_created_at ?? "") / 1000;
    if (!Number.isFinite(createdAt)) continue;
    seen.set(tokenAddr, {
      pool: p.attributes.address,
      token: tokenAddr,
      symbol: tok?.attributes?.symbol ?? "?",
      createdAt,
      reserveNow: p.attributes?.reserve_in_usd != null ? Number(p.attributes.reserve_in_usd) : null,
    });
  }
  return data.length;
}

/** Demo-plan universe: today's top Solana pools under several sort orders (survivors only). */
async function universeDemo(ctx: Ctx): Promise<PoolInfo[]> {
  const { get, pages, NOW } = ctx;
  const seen = new Map<string, PoolInfo>();
  for (const sort of ["h24_tx_count_desc", "h24_volume_usd_desc"]) {
    for (let page = 1; page <= pages; page++) {
      const r = await get("/onchain/networks/solana/pools", { include: "base_token", sort, page });
      const n = addPools(r, seen);
      ctx.progress(`Finding tokens: ${seen.size} so far`, 0.05 * ((page - 1) / pages));
      if (n < 20) break;
    }
  }
  // keep tokens old enough to exist at the first backtest date or soon after
  return [...seen.values()].filter((p) => p.createdAt < NOW - 30 * DAY);
}

async function universe(ctx: Ctx): Promise<PoolInfo[]> {
  const { get, pages } = ctx;
  if (ctx.demo) return universeDemo(ctx);
  // pool age bands in days at the time the script runs
  const bands: [number, number][] = [
    [14, 45],
    [45, 90],
    [90, 135],
    [135, 180],
    [180, 270],
    [270, 365],
    [365, 545],
  ];
  const seen = new Map<string, PoolInfo>();
  for (const [lo, hi] of bands) {
    for (let page = 1; page <= pages; page++) {
      const r = await get("/onchain/pools/megafilter", {
        networks: "solana",
        pool_created_hour_min: lo * 24,
        pool_created_hour_max: hi * 24,
        sort: "pool_created_at_desc",
        include: "base_token",
        page,
      });
      const data: any[] = r?.data ?? [];
      const tokens = new Map<string, any>((r?.included ?? []).map((t: any) => [t.id, t]));
      for (const p of data) {
        const baseId = p.relationships?.base_token?.data?.id as string | undefined;
        const tok = baseId ? tokens.get(baseId) : undefined;
        const tokenAddr: string = tok?.attributes?.address ?? (baseId ? baseId.replace(/^solana_/, "") : "");
        if (!tokenAddr || seen.has(tokenAddr)) continue;
        const createdAt = Date.parse(p.attributes?.pool_created_at ?? "") / 1000;
        if (!Number.isFinite(createdAt)) continue;
        seen.set(tokenAddr, {
          pool: p.attributes.address,
          token: tokenAddr,
          symbol: tok?.attributes?.symbol ?? "?",
          createdAt,
          reserveNow: p.attributes?.reserve_in_usd != null ? Number(p.attributes.reserve_in_usd) : null,
        });
      }
      ctx.progress(`Finding tokens: ${seen.size} so far (pools ${lo}-${hi} days old)`, 0.05);
      if (data.length < 20) break;
    }
  }
  return [...seen.values()];
}

async function candles(ctx: Ctx, pool: string, fromSec: number): Promise<Candle[]> {
  const { get } = ctx;
  const out: Candle[] = [];
  let before: number | undefined = undefined;
  for (let i = 0; i < 5; i++) {
    const r = await get(`/onchain/networks/solana/pools/${pool}/ohlcv/day`, { aggregate: 1, limit: 180, currency: "usd", before_timestamp: before });
    if (ctx.demo && i > 0 && !r) break; // older history may not be available on the Demo plan
    const list: Candle[] = (r?.data?.attributes?.ohlcv_list ?? []).map((c: number[]) => c.map(Number) as Candle);
    if (!list.length) break;
    out.push(...list);
    const oldest = Math.min(...list.map((c) => c[0]));
    if (oldest <= fromSec || list.length < 180) break;
    before = oldest - 1;
  }
  const uniq = new Map(out.map((c) => [c[0], c]));
  return sortCandles([...uniq.values()]);
}

async function supplies(ctx: Ctx, tokens: string[]): Promise<Map<string, number | null>> {
  const { get } = ctx;
  const MULTI = ctx.demo ? 30 : 50;
  const m = new Map<string, number | null>();
  for (let i = 0; i < tokens.length; i += MULTI) {
    const chunk = tokens.slice(i, i + MULTI);
    const r = await get(`/onchain/networks/solana/tokens/multi/${chunk.join(",")}`, { include_inactive_source: "true" });
    for (const t of r?.data ?? []) {
      const s = Number(t.attributes?.normalized_total_supply);
      m.set(t.attributes?.address, Number.isFinite(s) && s > 0 ? s : null);
    }
    ctx.progress(`Reading token supplies: ${Math.min(i + MULTI, tokens.length)}/${tokens.length}`, 0.08);
  }
  return m;
}

export async function runBacktest(opts: RunOptions): Promise<BacktestOutput> {
  const NOW = opts.now ?? Math.floor(Date.now() / 1000);
  const demo = opts.plan === "demo";
  const ctx: Ctx = { get: opts.get, pages: opts.pages, demo, NOW, progress: (m, f) => opts.onProgress?.(m, f) };
  const PAGES_PER_BAND = opts.pages;
  const DEMO = demo;
  const PLAN = opts.plan;
  const dates: number[] = [];
  for (let k = 1; k <= 13; k++) dates.push(NOW - k * 14 * DAY);
  dates.sort((a, b) => a - b);
  const earliest = dates[0];

  let pools = await universe(ctx);
  if (opts.maxTokens) pools = pools.slice(0, opts.maxTokens);
  const supply = await supplies(ctx, pools.map((p) => p.token));

  const obs: Observation[] = [];
  let i = 0;
  let deadAtEnd = 0;
  for (const p of pools) {
    i++;
    if (opts.signal?.aborted) throw new Error("Backtest cancelled.");
    ctx.progress(`Scoring token ${i} of ${pools.length}`, 0.1 + 0.9 * (i / pools.length));
    const cs = await candles(ctx, p.pool, Math.max(p.createdAt, earliest - 365 * DAY));
    if (!cs.length) continue;
    if (!cs.some((c) => c[0] > NOW - 14 * DAY && c[5] > 0)) deadAtEnd++;
    for (const t of dates) {
      if (p.createdAt > t || !aliveAt(cs, t)) continue;
      const s = pointInTimeScore(cs, t, p.createdAt, supply.get(p.token) ?? null);
      if (s.score == null) continue;
      const f30 = forwardOutcome(cs, t, 30, NOW);
      const f90 = forwardOutcome(cs, t, 90, NOW);
      obs.push({ token: p.token, date: t, score: s.score, r30: f30?.ret ?? null, r90: f90?.ret ?? null, died90: f90 ? f90.died : null });
    }
  }

  const stats = bucketStats(obs);
  const with90 = obs.filter((o) => o.r90 != null);
  const rho = spearman(
    with90.map((o) => o.score),
    with90.map((o) => o.r90!),
  );
  const result = {
    status: "ok" as const,
    plan: PLAN,
    generatedAt: new Date().toISOString(),
    method:
      "Every 14 days over the last ~6 months, each Solana token that was trading at that date was scored using only data available then. Forward returns use the daily close 30 and 90 days later; a token that stopped trading for 14+ days or lost 95%+ is counted as died (-100%).",
    componentsUsed: ["Token age (pool_created_at)", "Drawdown from prior all-time high (daily closes up to the date)", "7-day average volume vs FDV"],
    componentsExcluded: [
      { key: "liquidity", why: "CoinGecko returns current pool reserves only; there is no historical liquidity series." },
      { key: "holderConcentration", why: "Holder distribution is current-only (the holders chart has counts, not concentration)." },
      { key: "fdvToMcap", why: "No historical circulating supply / market cap for long-tail on-chain tokens." },
    ],
    dates: dates.map((d) => new Date(d * 1000).toISOString().slice(0, 10)),
    universe: {
      pools: pools.length,
      tokens: new Set(obs.map((o) => o.token)).size,
      deadAtEnd,
      notes: [
        ...(DEMO
          ? [
              "Free Demo API key: the Pro-only megafilter endpoint wasn't available, so the universe is today's most-traded Solana pools. Every token in it survived to today, so the 'died' rate is understated and returns are flattered (survivorship bias). Re-run with COINGECKO_PLAN=pro for the less-biased sample.",
            ]
          : []),
        DEMO
          ? `Sampled from /onchain/networks/solana/pools (${PAGES_PER_BAND} pages of 20 per sort order, by 24h transactions and by 24h volume).`
          : `Sampled with /onchain/pools/megafilter across pool-age bands (${PAGES_PER_BAND} pages of 20 per band), sorted newest-first within each band, with no liquidity or volume filter.`,
        "FDV uses today's total supply (point-in-time supply is not available); for most SPL tokens supply is fixed, but burns/mints add small look-ahead error.",
        "The same token appears at several dates, so observations are not independent; treat bucket differences as indicative.",
        "Pools that CoinGecko no longer indexes at all cannot be sampled, so some survivorship bias remains.",
      ],
    },
    buckets: stats,
    observations: obs.length,
    spearman90: rho,
    verdict: verdict(stats, rho),
    apiCalls: opts.callCount?.() ?? null,
  };
  return result as BacktestOutput;
}

