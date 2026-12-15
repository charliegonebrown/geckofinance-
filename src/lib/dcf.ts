/**
 * Two-stage discounted-free-cash-flow model. Pure and client-safe, so the research page can
 * recalculate instantly when the user changes an assumption.
 */
export type DcfInputs = {
  fcfStart: number; // starting yearly free cash flow, USD
  growth: number; // stage-1 growth per year (0.1 = 10%)
  highGrowthYears: number; // years at the stage-1 rate
  years: number; // total projection years (growth fades to terminal after highGrowthYears)
  discountRate: number; // required yearly return
  terminalGrowth: number; // growth forever after `years`
  shares: number; // diluted shares
  cash: number; // added to the value
  debt: number; // subtracted from the value
  marginOfSafety: number; // 0.3 = buy below 70% of value
};

export type DcfResult = {
  ok: boolean;
  error?: string;
  perShare: number | null;
  buyBelow: number | null;
  enterpriseValue: number | null;
  equityValue: number | null;
  terminalPv: number | null;
  terminalShare: number | null; // share of value that comes from beyond the projection
  projection: { year: number; growth: number; fcf: number; pv: number }[];
};

export function dcf(i: DcfInputs): DcfResult {
  const fail = (error: string): DcfResult => ({ ok: false, error, perShare: null, buyBelow: null, enterpriseValue: null, equityValue: null, terminalPv: null, terminalShare: null, projection: [] });
  if (!(i.fcfStart > 0)) return fail("Free cash flow must be above zero for this method.");
  if (!(i.shares > 0)) return fail("Enter the number of shares.");
  if (!(i.discountRate > i.terminalGrowth)) return fail("The discount rate must be higher than the long-term growth rate.");
  const years = Math.max(1, Math.round(i.years));
  const hi = Math.min(years, Math.max(0, Math.round(i.highGrowthYears)));
  let cf = i.fcfStart;
  let pvSum = 0;
  const projection: DcfResult["projection"] = [];
  for (let y = 1; y <= years; y++) {
    const rate = y <= hi || years === hi ? i.growth : i.growth + ((i.terminalGrowth - i.growth) * (y - hi)) / (years - hi);
    cf *= 1 + rate;
    const pv = cf / Math.pow(1 + i.discountRate, y);
    pvSum += pv;
    projection.push({ year: y, growth: rate, fcf: cf, pv });
  }
  const tv = (cf * (1 + i.terminalGrowth)) / (i.discountRate - i.terminalGrowth);
  const tvPv = tv / Math.pow(1 + i.discountRate, years);
  const ev = pvSum + tvPv;
  const equity = ev + (i.cash || 0) - (i.debt || 0);
  const perShare = equity / i.shares;
  return {
    ok: true,
    perShare,
    buyBelow: perShare * (1 - i.marginOfSafety),
    enterpriseValue: ev,
    equityValue: equity,
    terminalPv: tvPv,
    terminalShare: ev > 0 ? tvPv / ev : null,
    projection,
  };
}
