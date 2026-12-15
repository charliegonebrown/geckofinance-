import { solanaTokenizedStocks, tokenMarkets, rwaSnapshot } from "@/lib/rwa";
import { IS_DEMO } from "@/lib/coingecko";
import { exitChecks } from "@/lib/slippage";
import { errorResponse, json } from "@/lib/http";

export const maxDuration = 60;

/** All tokenized stocks with a Solana mint, with on-chain price, liquidity, volume and holders. */
export async function GET() {
  try {
    const list = await solanaTokenizedStocks();
    const markets = await tokenMarkets(
      list.map((t) => t.mint),
      !IS_DEMO,
      new Map(list.map((t) => [t.mint, t.tokenId])), // holder counts cost one call per token: Pro only in the list (always shown on the detail page)
    );
    const rows = list
      .map((t) => {
        const m = markets.get(t.mint);
        return {
          ...t,
          priceUsd: m?.priceUsd ?? null,
          liquidityUsd: m?.liquidityUsd ?? null,
          volume24hUsd: m?.volume24hUsd ?? null,
          holders: m?.holders ?? null,
          liquidityRating: exitChecks(m?.liquidityUsd ?? null).rating,
        };
      })
      .sort((a, b) => (b.liquidityUsd ?? 0) - (a.liquidityUsd ?? 0));
    const snap = rwaSnapshot();
    return json({ count: rows.length, rows, plan: IS_DEMO ? "demo" : "pro", indexFrom: snap.tokens.length ? `snapshot ${snap.generatedAt}` : "live", fetchedAt: new Date().toISOString() }, 600);
  } catch (e) {
    return errorResponse(e);
  }
}
