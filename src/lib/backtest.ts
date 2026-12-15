/** Types and lookup for the precomputed backtest results in data/backtest.json. */
import raw from "../../data/backtest.json";
import { bucketOf } from "./tokenScore";

export type BucketStats = {
  bucket: string;
  n: number;
  n90: number;
  median30: number | null; // percent
  median90: number | null; // percent
  lostOver50Pct30: number | null; // share 0..100
  lostOver50Pct90: number | null;
  diedPct90: number | null;
};

export type BacktestResult =
  | { status: "not_run"; message: string }
  | {
      status: "ok";
      generatedAt: string;
      method: string;
      componentsUsed: string[];
      componentsExcluded: { key: string; why: string }[];
      dates: string[];
      universe: { pools: number; tokens: number; deadAtEnd: number; notes: string[] };
      buckets: BucketStats[];
      spearman90: number | null;
      verdict: string;
    };

export const backtest = raw as unknown as BacktestResult;

export function historyFor(score: number | null): BucketStats | null {
  if (score == null || backtest.status !== "ok") return null;
  const b = bucketOf(score);
  return backtest.buckets.find((x) => x.bucket === b) ?? null;
}
