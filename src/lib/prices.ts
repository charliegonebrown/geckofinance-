/**
 * Underlying US share prices. CoinGecko's RWA endpoints report the *tokenized*
 * price only, not the underlying share's reference price, so the underlying
 * price comes from a public quote source and is labelled as such in the UI.
 * Tries Yahoo Finance's public chart API first, then Stooq.
 */
import { cached } from "./cache";
import type { PriceLookup } from "./secRules";

export type SharePrices = {
  current: number | null;
  currentTime: string | null;
  monthly: { t: number; close: number }[]; // unix ms (month start), split-adjusted close
  source: string;
  sourceUrl: string;
};

async function getJson(url: string): Promise<any> {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (TokenGrade research tool)" }, next: { revalidate: 900 } } as RequestInit);
  if (!res.ok) throw new Error(`${res.status}`);
  return res.json();
}

async function getText(url: string): Promise<string> {
  const res = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (TokenGrade research tool)" }, next: { revalidate: 900 } } as RequestInit);
  if (!res.ok) throw new Error(`${res.status}`);
  return res.text();
}

async function fromYahoo(ticker: string): Promise<SharePrices> {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(ticker)}?range=10y&interval=1mo`;
  const j = await getJson(url);
  const r = j?.chart?.result?.[0];
  if (!r) throw new Error("no result");
  const ts: number[] = r.timestamp ?? [];
  const closes: (number | null)[] = r.indicators?.quote?.[0]?.close ?? [];
  const monthly = ts
    .map((t, i) => ({ t: t * 1000, close: closes[i] as number }))
    .filter((p) => typeof p.close === "number" && Number.isFinite(p.close));
  const current = typeof r.meta?.regularMarketPrice === "number" ? r.meta.regularMarketPrice : monthly.at(-1)?.close ?? null;
  const ct = r.meta?.regularMarketTime ? new Date(r.meta.regularMarketTime * 1000).toISOString() : null;
  return { current, currentTime: ct, monthly, source: "Yahoo Finance (not CoinGecko)", sourceUrl: url };
}

function parseCsv(text: string): string[][] {
  return text
    .trim()
    .split(/\r?\n/)
    .map((l) => l.split(","));
}

async function fromStooq(ticker: string): Promise<SharePrices> {
  const sym = `${ticker.toLowerCase()}.us`;
  const histUrl = `https://stooq.com/q/d/l/?s=${encodeURIComponent(sym)}&i=m`;
  const rows = parseCsv(await getText(histUrl));
  const head = rows[0]?.map((h) => h.toLowerCase()) ?? [];
  const di = head.indexOf("date");
  const ci = head.indexOf("close");
  if (di < 0 || ci < 0) throw new Error("bad csv");
  const monthly = rows
    .slice(1)
    .map((r) => ({ t: Date.parse(r[di]), close: Number(r[ci]) }))
    .filter((p) => Number.isFinite(p.t) && Number.isFinite(p.close));
  let current: number | null = monthly.at(-1)?.close ?? null;
  let currentTime: string | null = null;
  try {
    const q = parseCsv(await getText(`https://stooq.com/q/l/?s=${encodeURIComponent(sym)}&f=sd2t2c&h&e=csv`));
    const c = Number(q[1]?.[4]);
    if (Number.isFinite(c)) {
      current = c;
      currentTime = `${q[1][1]} ${q[1][2]}`;
    }
  } catch {
    /* keep monthly close */
  }
  return { current, currentTime, monthly, source: "Stooq (not CoinGecko)", sourceUrl: histUrl };
}

export async function sharePrices(ticker: string): Promise<SharePrices | null> {
  return cached(`px:${ticker}`, 15 * 60_000, async () => {
    for (const f of [fromYahoo, fromStooq]) {
      try {
        const r = await f(ticker);
        if (r.current != null) return r;
      } catch {
        /* try next */
      }
    }
    return null;
  });
}

export function toPriceLookup(p: SharePrices | null): PriceLookup | null {
  if (!p) return null;
  return {
    current: p.current,
    source: p.source,
    closeAt(iso: string) {
      const target = Date.parse(iso);
      const d = new Date(target);
      // the monthly bar that contains the fiscal year end date
      let best: { t: number; close: number } | null = null;
      for (const m of p.monthly) {
        const md = new Date(m.t);
        if (md.getUTCFullYear() === d.getUTCFullYear() && md.getUTCMonth() === d.getUTCMonth()) return m.close;
        if (m.t <= target && (!best || m.t > best.t)) best = m;
      }
      return best && target - best.t < 40 * 86_400_000 ? best.close : null;
    },
  };
}
