import { SLIPPAGE_OK_PCT, SLIPPAGE_WARN_PCT, EXIT_SIZES_USD } from "./config";

/**
 * Rough price impact of selling `sizeUsd` into constant-product (x*y=k) pools holding
 * `reserveUsd` in total (about half of it on the side you receive). This is an estimate:
 * concentrated-liquidity pools can be deeper near the current price, and routers can split
 * orders across pools, so real slippage may be lower (or higher if liquidity is one-sided).
 */
export function priceImpactPct(sizeUsd: number, reserveUsd: number | null): number | null {
  if (reserveUsd == null || reserveUsd <= 0) return null;
  const side = reserveUsd / 2;
  return (sizeUsd / (side + sizeUsd)) * 100;
}

export type ExitCheck = { sizeUsd: number; impactPct: number | null; rating: "good" | "ok" | "poor" | "unknown" };

export function exitChecks(reserveUsd: number | null): { checks: ExitCheck[]; rating: "good" | "ok" | "poor" | "unknown" } {
  const checks = EXIT_SIZES_USD.map((s) => {
    const impactPct = priceImpactPct(s, reserveUsd);
    const rating: ExitCheck["rating"] =
      impactPct == null ? "unknown" : impactPct <= SLIPPAGE_OK_PCT ? "good" : impactPct <= SLIPPAGE_WARN_PCT ? "ok" : "poor";
    return { sizeUsd: s, impactPct, rating };
  });
  // overall rating follows the $10k check, which is the stricter one
  return { checks, rating: checks[checks.length - 1].rating };
}

export function premiumPct(tokenPrice: number | null, sharePrice: number | null): number | null {
  if (tokenPrice == null || sharePrice == null || sharePrice <= 0) return null;
  return (tokenPrice / sharePrice - 1) * 100;
}
