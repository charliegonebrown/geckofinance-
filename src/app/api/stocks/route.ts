import { NextResponse } from "next/server";
import { tokenizedStockIndex, tokenMarkets } from "@/lib/rwa";
import { IS_DEMO } from "@/lib/coingecko";
import { exitChecks } from "@/lib/slippage";
import { errorResponse, json } from "@/lib/http";

export const maxDuration = 60;

/** All tokenized stocks with a Solana mint, with on-chain price, liquidity, volume and holders. */
export async function GET() {
  try {
    const idx = await tokenizedStockIndex(38_000);
    const list = idx.tokens;
    const markets = await tokenMarkets(
      list.map((t) => t.mint),
      false, // holder counts cost one call per token, so they're shown on each stock's page instead
      new Map(list.map((t) => [t.mint, t.tokenId])),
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
    const body = { count: rows.length, rows, complete: idx.complete, checked: idx.checked, total: idx.total, plan: IS_DEMO ? "demo" : "pro", indexFrom: idx.source, fetchedAt: new Date().toISOString() };
    // don't let the CDN cache a half-built list
    return idx.complete ? json(body, 600) : NextResponse.json(body, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    return errorResponse(e);
  }
}
