import { NextResponse } from "next/server";
import { gradeCryptoToken, isLikelySolanaAddress } from "@/lib/tokenData";
import { historyFor } from "@/lib/backtest";
import { errorResponse, json } from "@/lib/http";

export const maxDuration = 60;

export async function GET(_req: Request, ctx: { params: Promise<{ mint: string }> }) {
  const { mint } = await ctx.params;
  if (!isLikelySolanaAddress(mint)) return NextResponse.json({ error: "That doesn't look like a Solana mint address." }, { status: 400 });
  try {
    const grade = await gradeCryptoToken(mint);
    return json({ ...grade, history: historyFor(grade.score) }, 120);
  } catch (e) {
    return errorResponse(e);
  }
}
