/**
 * All scoring weights and thresholds live here so they can be tuned in one place.
 * Weights do not need to add up to 100: the overall grade is a weighted average
 * over the components that actually have data, and missing ones are left out.
 */

export const TOKEN_WEIGHTS = {
  liquidity: 25,
  volumeToMcap: 15,
  age: 15,
  holderConcentration: 15,
  fdvToMcap: 15,
  drawdown: 15,
} as const;

export type TokenComponentKey = keyof typeof TOKEN_WEIGHTS;

/** Piecewise-linear breakpoints: [input, score]. Inputs must be ascending. */
export const TOKEN_CURVES = {
  /** log10(liquidity USD) -> score. $10k = 0, $100k = 35, $1M = 70, $10M+ = 100 */
  liquidityLog10: [
    [4, 0],
    [5, 35],
    [6, 70],
    [7, 100],
  ],
  /** 24h volume / market cap -> score. Very low = no one trading; very high = possible wash trading. */
  volumeToMcap: [
    [0, 0],
    [0.002, 20],
    [0.01, 60],
    [0.03, 100],
    [0.5, 100],
    [1, 60],
    [3, 20],
    [10, 0],
  ],
  /** age in days -> score */
  ageDays: [
    [0, 0],
    [7, 15],
    [30, 35],
    [90, 55],
    [180, 70],
    [365, 85],
    [730, 100],
  ],
  /** top-10 holder share in percent -> score */
  top10Pct: [
    [0, 100],
    [20, 100],
    [35, 75],
    [50, 50],
    [70, 25],
    [90, 0],
  ],
  /** FDV / market cap -> score */
  fdvToMcap: [
    [1, 100],
    [1.25, 85],
    [2, 60],
    [5, 20],
    [10, 0],
  ],
  /** drawdown from ATH in percent (0..100) -> score */
  drawdownPct: [
    [0, 100],
    [20, 100],
    [50, 60],
    [80, 25],
    [95, 5],
    [99, 0],
  ],
} as const satisfies Record<string, readonly (readonly [number, number])[]>;

/** Volume/mcap above this is flagged as wash-trading-like. */
export const WASH_TRADING_RATIO = 1;

/** Grade colour bands, shared by crypto (0-100) and stocks (0-6 scaled to 0-100). */
export const GRADE_BANDS = { green: 70, amber: 40 } as const;

/** Tokenized stock exit-size checks (USD) and price-impact thresholds (percent). */
export const EXIT_SIZES_USD = [1_000, 10_000] as const;
export const SLIPPAGE_OK_PCT = 1;
export const SLIPPAGE_WARN_PCT = 3;

/** Company-quality rules for tokenized stocks (from SEC EDGAR 10-K data). */
export const STOCK_RULES = {
  minAvgRoePct: 15,
  roeYears: 5,
  minFcfPositiveShare: 0.8,
  fcfMaxYears: 10,
  minNetMarginPct: 10,
  minRetainedToEquity: 0.5,
  minEpsCagrPct: 7,
  epsMaxYears: 10,
  peMedianYears: 5,
} as const;

/** A token counts as "dead" in the backtest if it stopped trading or lost at least this much. */
export const DEAD_DRAWDOWN_PCT = 95;
export const DEAD_NO_TRADE_DAYS = 14;

/**
 * Intrinsic value (two-stage discounted free cash flow) with a margin of safety.
 * Shown for information only; NOT part of the 6 quality rules, because the author's own
 * 2014-2026 backtest found DCF did not improve stock selection.
 */
export const DCF = {
  discountRate: 0.1, // required annual return
  terminalGrowth: 0.03, // growth after year 10
  maxGrowth: 0.15, // cap on the stage-1 growth rate
  minGrowth: 0, // floor on the stage-1 growth rate
  fallbackGrowth: 0.03, // used when no EPS/FCF growth history is available
  highGrowthYears: 5, // years 1-5 at the stage-1 rate, years 6-10 fade to terminal growth
  years: 10,
  fcfAvgYears: 3, // starting free cash flow = average of the last N fiscal years
  marginOfSafety: 0.3, // "buy below" = intrinsic value x (1 - 30%)
} as const;

/**
 * Buffett's rules of thumb (Mary Buffett & David Clark, "Warren Buffett and the
 * Interpretation of Financial Statements"). Shown as a separate checklist.
 */
export const BUFFETT = {
  avgYears: 5, // "consistently": ratios are averaged over the last 5 fiscal years
  minGrossMargin: 0.4,
  maxSgaToGross: 0.3,
  maxRndToGross: 0.3,
  maxDepToGross: 0.1,
  maxInterestToOpInc: 0.15,
  minNetMargin: 0.2,
  minEpsUpShare: 0.7, // EPS up in at least 70% of years
  maxDebtYears: 4, // long-term debt payable from 3-4 years of net earnings
  maxAdjDebtToEquity: 0.8, // total liabilities / (equity + treasury stock)
  maxCapexToEarnings: 0.25,
} as const;
