import { NextResponse } from "next/server";

export const maxDuration = 30;

/**
 * Pass-through for the in-browser backtest, used only if the browser can't call CoinGecko
 * directly. The visitor's own key is forwarded for this one request and never stored or logged.
 * Only the read-only endpoints the backtest needs are allowed.
 */
const ALLOWED = [
  /^\/onchain\/networks\/solana\/pools$/,
  /^\/onchain\/networks\/solana\/pools\/[1-9A-HJ-NP-Za-km-z]{32,44}\/ohlcv\/day$/,
  /^\/onchain\/networks\/solana\/tokens\/multi\/[1-9A-HJ-NP-Za-km-z,]{32,2300}$/,
  /^\/onchain\/pools\/megafilter$/,
];

export async function GET(req: Request) {
  const u = new URL(req.url);
  const path = u.searchParams.get("path") ?? "";
  const plan = u.searchParams.get("plan") === "pro" ? "pro" : "demo";
  const key = req.headers.get("x-user-cg-key") ?? "";
  if (!ALLOWED.some((r) => r.test(path))) return NextResponse.json({ error: "Endpoint not allowed." }, { status: 400 });
  if (!key || key.length > 100) return NextResponse.json({ error: "Missing API key." }, { status: 400 });
  const base = plan === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
  const target = new URL(base + path);
  for (const [k, v] of u.searchParams) if (k !== "path" && k !== "plan") target.searchParams.set(k, v);
  const res = await fetch(target, { headers: { accept: "application/json", [plan === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key"]: key }, cache: "no-store" });
  const body = await res.text();
  return new NextResponse(body, { status: res.status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
