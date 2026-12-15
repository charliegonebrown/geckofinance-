import { solanaTokenizedStocks, tokenMarkets } from "@/lib/rwa";
import { exitChecks } from "@/lib/slippage";
import { errorResponse, json } from "@/lib/http";

export const maxDuration = 60;

/** All tokenized stocks with a Solana mint, with on-chain price, liquidity, volume and holders. */
export async function GET() {
  try {
    const list = await solanaTokenizedStocks();
    const markets = await tokenMarkets(
      list.map((t) => t.mint),
      true,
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
    return json({ count: rows.length, rows, fetchedAt: new Date().toISOString() }, 600);
  } catch (e) {
    return errorResponse(e);
  }
}
