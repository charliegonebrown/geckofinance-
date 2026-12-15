import { NextResponse } from "next/server";
import { gradeCryptoToken, isLikelySolanaAddress } from "@/lib/tokenData";
import { gradeStockToken } from "@/lib/stockGrade";
import { rwaByMint } from "@/lib/rwa";
import { historyFor } from "@/lib/backtest";
import { errorResponse, json } from "@/lib/http";

export const maxDuration = 60;

/** Auto-detects whether a mint is a tokenized stock or a crypto token and grades it. */
export async function GET(req: Request) {
  const mint = new URL(req.url).searchParams.get("mint")?.trim() ?? "";
  if (!isLikelySolanaAddress(mint)) return NextResponse.json({ error: "That doesn't look like a Solana mint address." }, { status: 400 });
  try {
    const stocks = await rwaByMint().catch(() => null);
    const rwa = stocks?.get(mint);
    if (rwa) return json(await gradeStockToken(mint, rwa), 300);
    const g = await gradeCryptoToken(mint);
    return json({ ...g, history: historyFor(g.score), stockListChecked: stocks != null }, 120);
  } catch (e) {
    return errorResponse(e);
  }
}
