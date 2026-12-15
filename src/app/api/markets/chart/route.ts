import { NextResponse } from "next/server";
import { cg } from "@/lib/coingecko";
import { errorResponse, json } from "@/lib/http";

export const maxDuration = 30;
const ALLOWED_DAYS = new Set(["1", "7", "30", "180", "365"]);

export async function GET(req: Request) {
  const u = new URL(req.url);
  const id = u.searchParams.get("id") ?? "";
  const days = u.searchParams.get("days") ?? "30";
  if (!/^[a-z0-9-]{2,80}$/.test(id) || !ALLOWED_DAYS.has(days)) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  try {
    const r = await cg<any>(`/coins/${id}/market_chart`, { vs_currency: "usd", days }, days === "1" ? 300 : 1800);
    const prices = ((r?.prices ?? []) as [number, number][]).filter((p) => Number.isFinite(p[1]));
    // keep the payload small: at most ~200 points
    const step = Math.max(1, Math.ceil(prices.length / 200));
    const thin = prices.filter((_, i) => i % step === 0 || i === prices.length - 1);
    return json({ id, days: Number(days), prices: thin }, days === "1" ? 120 : 900);
  } catch (e) {
    return errorResponse(e);
  }
}
