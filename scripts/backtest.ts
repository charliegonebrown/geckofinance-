/**
 * Point-in-time backtest of the crypto token score on Solana.
 *
 *   COINGECKO_API_KEY=... npm run backtest            (defaults)
 *   COINGECKO_API_KEY=... npm run backtest -- --pages 8
 *
 * 1. Universe: Solana pools from /onchain/pools/megafilter, sampled across pool-age bands with
 *    NO liquidity or volume filter, so pools that later died are included (less survivorship bias).
 * 2. Dates: every 14 days over the last ~6 months.
 * 3. At each date, score each token that was alive then using only data up to that date
 *    (age, drawdown from prior peak, volume vs FDV). Liquidity, holders and FDV/market cap
 *    have no point-in-time history in the API, so they are excluded (and the output says so).
 * 4. Forward 30/90-day returns; tokens that stop trading or lose 95%+ count as -100% (died).
 * 5. Bucket by score and write data/backtest.json.
 *
 * Free Demo key (COINGECKO_PLAN=demo, the default): megafilter is Pro-only, so the universe is
 * today's top Solana pools (/onchain/networks/solana/pools, several sort orders). Those tokens all
 * survived until today, so the death rate is understated; the output says so. Calls are spaced
 * for ~30/min, so a run takes roughly 10-15 minutes.
 *
 * Responses are cached in scripts/.cache so the script can be re-run or resumed cheaply.
 */
import { createHash } from "node:crypto";
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { aliveAt, bucketStats, forwardOutcome, pointInTimeScore, sortCandles, spearman, verdict, type Candle, type Observation } from "../src/lib/backtestCore";

const HERE = dirname(fileURLToPath(import.meta.url));
const CACHE = join(HERE, ".cache");
const OUT = join(HERE, "..", "data", "backtest.json");
const PLAN = (process.env.COINGECKO_PLAN || "demo").toLowerCase() === "pro" ? "pro" : "demo";
const DEMO = PLAN === "demo";
const BASE = process.env.COINGECKO_BASE_URL || (DEMO ? "https://api.coingecko.com/api/v3" : "https://pro-api.coingecko.com/api/v3");
const KEY_HEADER = DEMO ? "x-cg-demo-api-key" : "x-cg-pro-api-key";
const SPACING_MS = DEMO ? 2100 : 140;
const MULTI = DEMO ? 30 : 50;
const KEY = process.env.COINGECKO_API_KEY;
if (!KEY) {
  console.error("Set COINGECKO_API_KEY (free Demo key works; set COINGECKO_PLAN=pro for an Analyst+ key).");
  process.exit(1);
}

const arg = (name: string, def: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? Number(process.argv[i + 1]) : def;
};
const PAGES_PER_BAND = arg("pages", DEMO ? 10 : 5); // 20 pools per page
const DAY = 86_400;
const NOW = Math.floor(Date.now() / 1000);

mkdirSync(CACHE, { recursive: true });
let calls = 0;
let last = 0;

async function get(path: string, params: Record<string, string | number | undefined> = {}): Promise<any> {
  const u = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.searchParams.set(k, String(v));
  const file = join(CACHE, createHash("sha1").update(u.toString()).digest("hex") + ".json");
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  for (let attempt = 0; attempt < 5; attempt++) {
    const wait = Math.max(0, last + SPACING_MS - Date.now()); // Demo ~28/min, Pro ~7/s
    if (wait) await new Promise((r) => setTimeout(r, wait));
    last = Date.now();
    calls++;
    const res = await fetch(u, { headers: { accept: "application/json", [KEY_HEADER]: KEY! } });
    if (res.status === 429 || res.status >= 500) {
      await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
      continue;
    }
    const body = res.ok ? await res.json() : null;
    if (res.ok || res.status === 404) writeFileSync(file, JSON.stringify(body));
    return body;
  }
  throw new Error(`Failed after retries: ${u.pathname}`);
}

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
async function universeDemo(): Promise<PoolInfo[]> {
  const seen = new Map<string, PoolInfo>();
  for (const sort of ["h24_tx_count_desc", "h24_volume_usd_desc"]) {
    for (let page = 1; page <= PAGES_PER_BAND; page++) {
      const r = await get("/onchain/networks/solana/pools", { include: "base_token", sort, page });
      const n = addPools(r, seen);
      process.stdout.write(`\rUniverse: ${seen.size} tokens (${sort}, page ${page})   `);
      if (n < 20) break;
    }
  }
  console.log();
  // keep tokens old enough to exist at the first backtest date or soon after
  return [...seen.values()].filter((p) => p.createdAt < NOW - 30 * DAY);
}

async function universe(): Promise<PoolInfo[]> {
  if (DEMO) return universeDemo();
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
    for (let page = 1; page <= PAGES_PER_BAND; page++) {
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
      process.stdout.write(`\rUniverse: ${seen.size} tokens (band ${lo}-${hi}d, page ${page})   `);
      if (data.length < 20) break;
    }
  }
  console.log();
  return [...seen.values()];
}

async function candles(pool: string, fromSec: number): Promise<Candle[]> {
  const out: Candle[] = [];
  let before: number | undefined = undefined;
  for (let i = 0; i < 5; i++) {
    const r = await get(`/onchain/networks/solana/pools/${pool}/ohlcv/day`, { aggregate: 1, limit: 180, currency: "usd", before_timestamp: before });
    if (DEMO && i > 0 && !r) break; // older history may not be available on the Demo plan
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

async function supplies(tokens: string[]): Promise<Map<string, number | null>> {
  const m = new Map<string, number | null>();
  for (let i = 0; i < tokens.length; i += MULTI) {
    const chunk = tokens.slice(i, i + MULTI);
    const r = await get(`/onchain/networks/solana/tokens/multi/${chunk.join(",")}`, { include_inactive_source: "true" });
    for (const t of r?.data ?? []) {
      const s = Number(t.attributes?.normalized_total_supply);
      m.set(t.attributes?.address, Number.isFinite(s) && s > 0 ? s : null);
    }
    process.stdout.write(`\rSupplies: ${Math.min(i + MULTI, tokens.length)}/${tokens.length}   `);
  }
  console.log();
  return m;
}

async function main() {
  const dates: number[] = [];
  for (let k = 1; k <= 13; k++) dates.push(NOW - k * 14 * DAY);
  dates.sort((a, b) => a - b);
  const earliest = dates[0];

  const pools = await universe();
  const supply = await supplies(pools.map((p) => p.token));

  const obs: Observation[] = [];
  let i = 0;
  let deadAtEnd = 0;
  for (const p of pools) {
    i++;
    process.stdout.write(`\rCandles: ${i}/${pools.length} (API calls so far: ${calls})   `);
    const cs = await candles(p.pool, Math.max(p.createdAt, earliest - 365 * DAY));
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
  console.log();

  const stats = bucketStats(obs);
  const with90 = obs.filter((o) => o.r90 != null);
  const rho = spearman(
    with90.map((o) => o.score),
    with90.map((o) => o.r90!),
  );
  const result = {
    status: "ok",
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
    apiCalls: calls,
  };
  writeFileSync(OUT, JSON.stringify(result, null, 2));
  console.log(`Wrote ${OUT}: ${obs.length} observations, ${result.universe.tokens} tokens, ρ=${rho}. ${calls} API calls.`);
  console.table(stats);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
