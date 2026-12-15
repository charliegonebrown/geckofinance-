import { NextResponse } from "next/server";
import { isLikelySolanaAddress } from "@/lib/tokenData";
import { gradeWallet } from "@/lib/portfolio";
import { errorResponse, json } from "@/lib/http";

export const maxDuration = 60;

export async function GET(_req: Request, ctx: { params: Promise<{ owner: string }> }) {
  const { owner } = await ctx.params;
  if (!isLikelySolanaAddress(owner)) return NextResponse.json({ error: "That doesn't look like a Solana wallet address." }, { status: 400 });
  try {
    return json(await gradeWallet(owner), 60);
  } catch (e) {
    return errorResponse(e);
  }
}
