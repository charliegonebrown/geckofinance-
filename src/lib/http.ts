import { NextResponse } from "next/server";
import { CgError } from "./coingecko";

export function errorResponse(e: unknown) {
  const status = e instanceof CgError ? (e.status === 404 ? 404 : e.status === 429 ? 429 : 502) : 500;
  const message = e instanceof Error ? e.message : String(e);
  const friendly =
    status === 404
      ? "CoinGecko has no on-chain data for this address on Solana."
      : message.includes("COINGECKO_API_KEY")
        ? "Server is missing COINGECKO_API_KEY. Add it to .env.local (see .env.example)."
        : message;
  return NextResponse.json({ error: friendly }, { status: message.includes("COINGECKO_API_KEY") ? 500 : status });
}

export function json(data: unknown, maxAge = 60) {
  return NextResponse.json(data, { headers: { "Cache-Control": `public, s-maxage=${maxAge}, stale-while-revalidate=${maxAge * 5}` } });
}
