/** Wallet grading: classify holdings, price them, grade them, and summarise risk. */
import { getHoldings } from "./solana";
import { quoteTokens, gradeCryptoToken } from "./tokenData";
import { rwaByMint } from "./rwa";
import { gradeStockToken } from "./stockGrade";
import { historyFor, type BucketStats } from "./backtest";
import { mapLimit } from "./cache";
import { IS_DEMO } from "./coingecko";
import type { GradeColor } from "./tokenScore";

export type Row = {
  mint: string;
  symbol: string;
  name: string;
  image: string | null;
  type: "crypto" | "stock" | "unpriced";
  amount: number;
  priceUsd: number | null;
  valueUsd: number | null;
  score: number | null;
  color: GradeColor;
  gradeLabel: string;
  flags: string[];
  history: BucketStats | null;
  error?: string;
};

export type Summary = {
  totalUsd: number;
  lowGradeUsd: number;
  lowGradePct: number;
  ungradedUsd: number;
  biggestRisk: string;
};

// The free Demo key allows ~30 calls/min, so fewer holdings are graded per wallet load.
export const MAX_GRADED_CRYPTO = IS_DEMO ? 4 : 15;
export const MAX_GRADED_STOCKS = IS_DEMO ? 3 : 10;

export async function gradeRow(base: Omit<Row, "score" | "color" | "gradeLabel" | "flags" | "history">): Promise<Row> {
  try {
    if (base.type === "stock") {
      const g = await gradeStockToken(base.mint);
      return {
        ...base,
        priceUsd: base.priceUsd ?? g.token.priceUsd,
        valueUsd: base.valueUsd ?? (g.token.priceUsd != null ? g.token.priceUsd * base.amount : null),
        score: g.score,
        color: g.color,
        gradeLabel: g.rules.length ? `Quality ${g.qualityPassed}/6` : g.qualityStatus === "no10k" ? "No 10-K yet" : "Quality n/a",
        flags: g.flags.slice(0, 3),
        history: null,
      };
    }
    const g = await gradeCryptoToken(base.mint);
    return {
      ...base,
      name: base.name || g.name,
      symbol: base.symbol || g.symbol,
      image: base.image ?? g.image,
      score: g.score,
      color: g.color,
      gradeLabel: g.score != null ? `${g.score}/100` : "n/a",
      flags: g.flags.slice(0, 3),
      history: historyFor(g.score),
    };
  } catch (e: any) {
    return { ...base, score: null, color: "gray", gradeLabel: "error", flags: [], history: null, error: String(e?.message ?? e).slice(0, 160) };
  }
}

export function summarize(rows: Row[]): Summary {
  const total = rows.reduce((s, r) => s + (r.valueUsd ?? 0), 0);
  const low = rows.filter((r) => r.color === "red").reduce((s, r) => s + (r.valueUsd ?? 0), 0);
  const ungraded = rows.filter((r) => r.color === "gray").reduce((s, r) => s + (r.valueUsd ?? 0), 0);
  const byValue = [...rows].filter((r) => r.valueUsd != null).sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0));
  let biggestRisk = "No major risks found in the graded holdings.";
  const top = byValue[0];
  const worstRed = byValue.find((r) => r.color === "red");
  if (top && total > 0 && (top.valueUsd ?? 0) / total > 0.5 && top.color !== "green") {
    biggestRisk = `${((top.valueUsd! / total) * 100).toFixed(0)}% of your portfolio is in one ${top.color === "red" ? "low-grade" : "mid-grade"} asset (${top.symbol}).`;
  } else if (worstRed) {
    biggestRisk = `${worstRed.symbol} is your largest low-grade holding (${((worstRed.valueUsd! / Math.max(total, 1e-9)) * 100).toFixed(1)}% of value)${worstRed.flags[0] ? `: ${worstRed.flags[0].toLowerCase()}` : ""}.`;
  } else if (top && total > 0 && (top.valueUsd ?? 0) / total > 0.5) {
    biggestRisk = `${((top.valueUsd! / total) * 100).toFixed(0)}% of your portfolio is in one asset (${top.symbol}); concentration is the main risk.`;
  }
  return { totalUsd: total, lowGradeUsd: low, lowGradePct: total > 0 ? (low / total) * 100 : 0, ungradedUsd: ungraded, biggestRisk };
}

export async function gradeWallet(owner: string): Promise<{ rows: Row[]; summary: Summary; skipped: number; notes: string[] }> {
  const notes: string[] = [];
  const holdings = await getHoldings(owner);
  const mints = holdings.map((h) => h.mint);
  const [quotes, stocks] = await Promise.all([
    quoteTokens(mints),
    rwaByMint().catch((e) => {
      notes.push(`Tokenized-stock list unavailable right now (${String(e?.message ?? e).slice(0, 80)}); all holdings treated as crypto.`);
      return new Map();
    }),
  ]);

  const bases = holdings.map((h) => {
    const q = quotes.get(h.mint);
    const stock = stocks.get(h.mint);
    const price = q?.priceUsd ?? null;
    return {
      mint: h.mint,
      symbol: q?.symbol || stock?.tokenSymbol || h.mint.slice(0, 4) + "…",
      name: stock ? `${stock.rwaName} (${stock.ticker})` : q?.name || "",
      image: q?.image ?? stock?.rwaImage ?? null,
      type: (stock ? "stock" : q ? "crypto" : "unpriced") as Row["type"],
      amount: h.amount,
      priceUsd: price,
      valueUsd: price != null ? price * h.amount : null,
    };
  });

  const sorted = bases.sort((a, b) => (b.valueUsd ?? -1) - (a.valueUsd ?? -1));
  const crypto = sorted.filter((b) => b.type === "crypto" && (b.valueUsd ?? 0) >= 1).slice(0, MAX_GRADED_CRYPTO);
  const stock = sorted.filter((b) => b.type === "stock").slice(0, MAX_GRADED_STOCKS);
  const toGrade = new Set([...crypto, ...stock].map((b) => b.mint));
  const graded = await mapLimit([...crypto, ...stock], 4, gradeRow);
  const gradedMap = new Map(graded.map((r) => [r.mint, r]));

  let skipped = 0;
  const rows: Row[] = sorted.map((b) => {
    const g = gradedMap.get(b.mint);
    if (g) return g;
    if (!toGrade.has(b.mint)) skipped++;
    return {
      ...b,
      score: null,
      color: "gray" as GradeColor,
      gradeLabel: b.type === "unpriced" ? "no data" : "not graded",
      flags: b.type === "unpriced" ? ["CoinGecko has no on-chain price for this token"] : ["Not graded in this view; tap to grade it"],
      history: null,
    };
  });
  if (skipped)
    notes.push(
      `${skipped} holdings were listed but not graded (only the largest ${MAX_GRADED_CRYPTO} crypto and ${MAX_GRADED_STOCKS} stock holdings are graded per load${IS_DEMO ? " on the free API plan" : ""}). Tap any row to grade it.`,
    );
  return { rows, summary: summarize(rows), skipped, notes };
}
