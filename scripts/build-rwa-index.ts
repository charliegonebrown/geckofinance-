/**
 * Builds data/rwa-index.json: every tokenized stock on CoinGecko that has a Solana mint.
 * The app reads this snapshot so it doesn't need hundreds of API calls per cold start
 * (essential on the free Demo key, which allows ~30 calls/min).
 *
 *   COINGECKO_API_KEY=... npm run rwa-index              (Demo key, default)
 *   COINGECKO_PLAN=pro COINGECKO_API_KEY=... npm run rwa-index
 *   ... npm run rwa-index -- --limit 100                 (only the 100 largest stocks)
 */
import { writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { buildSolanaTokenizedStocks } from "../src/lib/rwa";
import { CG_PLAN } from "../src/lib/coingecko";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "data", "rwa-index.json");
const i = process.argv.indexOf("--limit");
const limit = i > 0 ? Number(process.argv[i + 1]) : undefined;

async function main() {
  if (!process.env.COINGECKO_API_KEY) throw new Error("Set COINGECKO_API_KEY first.");
  console.log(`Plan: ${CG_PLAN}. Building the Solana tokenized-stock index${limit ? ` (top ${limit})` : ""}…`);
  const t0 = Date.now();
  const tokens = await buildSolanaTokenizedStocks(limit, (done, total) => process.stdout.write(`\r  ${done}/${total} stocks checked`));
  console.log();
  writeFileSync(OUT, JSON.stringify({ generatedAt: new Date().toISOString(), plan: CG_PLAN, tokens }, null, 2));
  console.log(`Wrote ${tokens.length} Solana tokens to ${OUT} in ${((Date.now() - t0) / 60000).toFixed(1)} min.`);
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
