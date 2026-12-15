import { NextResponse } from "next/server";
import { researchCompany, searchTickers } from "@/lib/research";
import { json } from "@/lib/http";

export const maxDuration = 60;

/** GET /api/research?ticker=MSFT  → full research.  GET /api/research?q=micro → ticker search. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const q = u.searchParams.get("q");
  if (q != null) {
    try {
      return json({ hits: await searchTickers(q) }, 3600);
    } catch (e) {
      return NextResponse.json({ error: String((e as Error)?.message ?? e) }, { status: 502 });
    }
  }
  const ticker = (u.searchParams.get("ticker") ?? "").trim();
  if (!/^[A-Za-z0-9.\-]{1,10}$/.test(ticker)) return NextResponse.json({ error: "Enter a US stock ticker, e.g. MSFT." }, { status: 400 });
  try {
    const r = await researchCompany(ticker);
    if (!r) return NextResponse.json({ error: `${ticker.toUpperCase()} wasn't found in the SEC's list of US-listed companies.` }, { status: 404 });
    return json(r, 1800);
  } catch (e) {
    return NextResponse.json({ error: `Couldn't load SEC data right now: ${String((e as Error)?.message ?? e).slice(0, 120)}` }, { status: 502 });
  }
}
