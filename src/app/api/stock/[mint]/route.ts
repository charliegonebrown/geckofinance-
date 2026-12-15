import { NextResponse } from "next/server";
import { isLikelySolanaAddress } from "@/lib/tokenData";
import { gradeStockToken } from "@/lib/stockGrade";
import { errorResponse, json } from "@/lib/http";

export const maxDuration = 60;

export async function GET(_req: Request, ctx: { params: Promise<{ mint: string }> }) {
  const { mint } = await ctx.params;
  if (!isLikelySolanaAddress(mint)) return NextResponse.json({ error: "That doesn't look like a Solana mint address." }, { status: 400 });
  try {
    return json(await gradeStockToken(mint), 300);
  } catch (e) {
    return errorResponse(e);
  }
}
