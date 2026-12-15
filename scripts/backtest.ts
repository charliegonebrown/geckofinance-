/**
 * Point-in-time backtest of the crypto token score on Solana. The logic lives in
 * src/lib/backtestRunner.ts (also used by the in-browser runner on /backtest).
 *
 *   COINGECKO_API_KEY=... npm run backtest                (free Demo key, default)
 *   COINGECKO_PLAN=pro COINGECKO_API_KEY=... npm run backtest -- --pages 8
 *
 * Responses are cached in scripts/.cache so the script can be re-run or resumed cheaply.
 */
import { createHash } from "node:crypto";
import { mkdirSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { runBacktest } from "../src/lib/backtestRunner";

const HERE = dirname(fileURLToPath(import.meta.url));
const CACHE = join(HERE, ".cache");
const OUT = join(HERE, "..", "data", "backtest.json");
const PLAN = (process.env.COINGECKO_PLAN || "demo").toLowerCase() === "pro" ? "pro" : "demo";
const DEMO = PLAN === "demo";
const BASE = process.env.COINGECKO_BASE_URL || (DEMO ? "https://api.coingecko.com/api/v3" : "https://pro-api.coingecko.com/api/v3");
const KEY_HEADER = DEMO ? "x-cg-demo-api-key" : "x-cg-pro-api-key";
const SPACING_MS = DEMO ? 2100 : 140;
const KEY = process.env.COINGECKO_API_KEY;
if (!KEY) {
  console.error("Set COINGECKO_API_KEY (free Demo key works; set COINGECKO_PLAN=pro for an Analyst+ key).");
  process.exit(1);
}
const arg = (name: string, def: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? Number(process.argv[i + 1]) : def;
};

mkdirSync(CACHE, { recursive: true });
let calls = 0;
let last = 0;

async function get(path: string, params: Record<string, string | number | undefined> = {}): Promise<any> {
  const u = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.searchParams.set(k, String(v));
  const file = join(CACHE, createHash("sha1").update(u.toString()).digest("hex") + ".json");
  if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
  for (let attempt = 0; attempt < 5; attempt++) {
    const wait = Math.max(0, last + SPACING_MS - Date.now());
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

runBacktest({
  get,
  plan: PLAN,
  pages: arg("pages", DEMO ? 10 : 5),
  callCount: () => calls,
  onProgress: (m) => process.stdout.write(`\r${m}                    `),
})
  .then((result) => {
    writeFileSync(OUT, JSON.stringify(result, null, 2));
    console.log(`\nWrote ${OUT}: ${result.observations} observations, ${result.universe.tokens} tokens, rho=${result.spearman90}. ${calls} API calls.`);
    console.table(result.buckets);
  })
  .catch((e) => {
    console.error(e);
    process.exit(1);
  });
