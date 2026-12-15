"use client";

import { useEffect, useMemo, useState } from "react";
import { dcf } from "@/lib/dcf";
import { usd } from "@/lib/tokenScore";

export type CalcDefaults = {
  fcfStart: number | null;
  growth: number;
  highGrowthYears: number;
  years: number;
  discountRate: number;
  terminalGrowth: number;
  marginOfSafety: number;
  shares: number | null;
  cash: number | null;
  debt: number | null;
  price: number | null;
  growthSource?: string;
  fcfYears?: string[];
  priceSource?: string | null;
};

type Field = { key: keyof State; label: string; help: string; unit: "%" | "$M" | "M" | "yrs" | "$"; step: number };
type State = Record<"fcfStart" | "growth" | "highGrowthYears" | "years" | "discountRate" | "terminalGrowth" | "marginOfSafety" | "shares" | "cash" | "debt" | "price", string>;

const FIELDS: Field[] = [
  { key: "fcfStart", label: "Free cash flow per year", help: "Cash the business makes after paying for equipment. Usually an average of recent years.", unit: "$M", step: 100 },
  { key: "growth", label: "Growth for the first years", help: "How fast you expect that cash to grow each year at first.", unit: "%", step: 0.5 },
  { key: "highGrowthYears", label: "How many fast-growth years", help: "After these, growth slows down to the long-term rate.", unit: "yrs", step: 1 },
  { key: "years", label: "Years to project", help: "Total years before switching to long-term growth forever.", unit: "yrs", step: 1 },
  { key: "terminalGrowth", label: "Long-term growth", help: "Growth forever after that. Keep it near inflation (2–3%).", unit: "%", step: 0.5 },
  { key: "discountRate", label: "Return you want each year", help: "Higher = you demand more, so the share is worth less to you. 8–12% is common.", unit: "%", step: 0.5 },
  { key: "marginOfSafety", label: "Safety cushion", help: "How far below the estimate you’d want to buy, in case it’s too optimistic.", unit: "%", step: 5 },
  { key: "shares", label: "Number of shares", help: "Diluted shares, from the yearly report.", unit: "M", step: 10 },
  { key: "cash", label: "Cash the company holds", help: "Added to the value.", unit: "$M", step: 100 },
  { key: "debt", label: "Debt the company owes", help: "Subtracted from the value.", unit: "$M", step: 100 },
  { key: "price", label: "Current share price", help: "To compare with the estimate.", unit: "$", step: 1 },
];

const toState = (d: CalcDefaults): State => ({
  fcfStart: d.fcfStart != null ? String(+(d.fcfStart / 1e6).toFixed(1)) : "",
  growth: String(+(d.growth * 100).toFixed(1)),
  highGrowthYears: String(d.highGrowthYears),
  years: String(d.years),
  discountRate: String(+(d.discountRate * 100).toFixed(1)),
  terminalGrowth: String(+(d.terminalGrowth * 100).toFixed(1)),
  marginOfSafety: String(Math.round(d.marginOfSafety * 100)),
  shares: d.shares != null ? String(+(d.shares / 1e6).toFixed(1)) : "",
  cash: d.cash != null ? String(+(d.cash / 1e6).toFixed(1)) : "0",
  debt: d.debt != null ? String(+(d.debt / 1e6).toFixed(1)) : "0",
  price: d.price != null ? String(+d.price.toFixed(2)) : "",
});

const n = (s: string) => {
  const v = Number(s.replace(/,/g, ""));
  return Number.isFinite(v) ? v : NaN;
};

const PRESETS = {
  Careful: { growth: -3, discountRate: +2, marginOfSafety: 40 },
  Base: { growth: 0, discountRate: 0, marginOfSafety: 30 },
  Hopeful: { growth: +3, discountRate: -1, marginOfSafety: 20 },
} as const;

export function ValuationCalculator({ defaults, title = "Your valuation" }: { defaults: CalcDefaults; title?: string }) {
  const initial = useMemo(() => toState(defaults), [defaults]);
  const [s, setS] = useState<State>(initial);
  const [preset, setPreset] = useState<keyof typeof PRESETS>("Base");
  useEffect(() => setS(initial), [initial]);

  const applyPreset = (p: keyof typeof PRESETS) => {
    const d = toState(defaults);
    const P = PRESETS[p];
    setPreset(p);
    setS({
      ...d,
      growth: String(+Math.max(0, n(d.growth) + P.growth).toFixed(1)),
      discountRate: String(+(n(d.discountRate) + P.discountRate).toFixed(1)),
      marginOfSafety: String(P.marginOfSafety),
    });
  };

  const r = useMemo(
    () =>
      dcf({
        fcfStart: n(s.fcfStart) * 1e6,
        growth: n(s.growth) / 100,
        highGrowthYears: n(s.highGrowthYears),
        years: n(s.years),
        discountRate: n(s.discountRate) / 100,
        terminalGrowth: n(s.terminalGrowth) / 100,
        shares: n(s.shares) * 1e6,
        cash: (n(s.cash) || 0) * 1e6,
        debt: (n(s.debt) || 0) * 1e6,
        marginOfSafety: Math.min(0.95, Math.max(0, n(s.marginOfSafety) / 100)),
      }),
    [s],
  );
  const price = n(s.price);
  const hasPrice = Number.isFinite(price) && price > 0;
  const verdict = !r.ok || !hasPrice ? null : price <= r.buyBelow! ? "cheap" : price <= r.perShare! ? "fair" : "expensive";
  const max = Math.max(hasPrice ? price : 0, r.perShare ?? 0) * 1.15 || 1;
  const pos = (x: number | null) => `${Math.min(100, Math.max(0, ((x ?? 0) / max) * 100))}%`;
  const mos = Math.round(n(s.marginOfSafety) || 0);

  return (
    <div className="card p-5 md:p-6" id="valuation">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold">{title}</h2>
        <button onClick={() => setS(toState(defaults))} className="text-xs text-muted underline">
          Reset
        </button>
      </div>
      <p className="mt-1 text-sm text-muted">
        Change any number and the estimate updates instantly. Starting values come from the company’s yearly reports{defaults.growthSource ? ` (growth: ${defaults.growthSource})` : ""}.
      </p>

      <div className="mt-3 flex gap-2">
        {(Object.keys(PRESETS) as (keyof typeof PRESETS)[]).map((p) => (
          <button
            key={p}
            onClick={() => applyPreset(p)}
            className={`rounded-full border px-3 py-1 text-xs transition ${preset === p ? "border-lime-300 bg-lime-300 text-moss-950 font-semibold" : "border-line text-muted hover:text-cream"}`}
          >
            {p}
          </button>
        ))}
      </div>

      {/* result */}
      <div className="mt-4 rounded-xl border border-line bg-ink/40 p-4">
        {r.ok ? (
          <>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <div className="text-xs text-muted">Estimated worth</div>
                <div className="num text-xl md:text-2xl font-bold">{usd(r.perShare)}</div>
              </div>
              <div>
                <div className="text-xs text-muted">Cheap if below</div>
                <div className="num text-xl md:text-2xl font-bold text-lime-300">{usd(r.buyBelow)}</div>
              </div>
              <div>
                <div className="text-xs text-muted">Share price</div>
                <div className="num text-xl md:text-2xl font-bold">{hasPrice ? usd(price) : "—"}</div>
              </div>
            </div>
            <div className="relative mt-4 h-3 rounded-full bg-moss-800">
              <div className="absolute inset-y-0 left-0 rounded-full bg-grade-green/40" style={{ width: pos(r.buyBelow) }} />
              <div className="absolute inset-y-0 rounded-r-full bg-grade-amber/40" style={{ left: pos(r.buyBelow), width: `calc(${pos(r.perShare)} - ${pos(r.buyBelow)})` }} />
              {hasPrice && <div className="absolute -top-1.5 h-6 w-1 rounded bg-cream" style={{ left: pos(price) }} />}
            </div>
            {verdict && (
              <p className={`mt-3 text-sm font-medium ${verdict === "cheap" ? "text-grade-green" : verdict === "fair" ? "text-grade-amber" : "text-grade-red"}`}>
                {verdict === "cheap"
                  ? `Looks cheap: the price is more than ${mos}% below your estimate.`
                  : verdict === "fair"
                    ? `Below your estimate, but without the full ${mos}% cushion.`
                    : "Looks expensive: the price is above your estimate."}
              </p>
            )}
            {r.terminalShare != null && r.terminalShare > 0.75 && (
              <p className="mt-2 text-xs text-grade-amber">
                {Math.round(r.terminalShare * 100)}% of this value comes from the years after year {s.years}, so the long-term growth guess matters a lot.
              </p>
            )}
          </>
        ) : (
          <p className="text-sm text-grade-amber">{r.error}</p>
        )}
      </div>

      {/* inputs */}
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {FIELDS.map((f) => (
          <label key={f.key} className="block">
            <span className="text-sm font-medium">{f.label}</span>
            <div className="mt-1 flex items-center rounded-xl border border-line bg-ink/60 focus-within:border-lime-300">
              {(f.unit === "$M" || f.unit === "$") && <span className="pl-3 text-muted text-sm">$</span>}
              <input
                inputMode="decimal"
                value={s[f.key]}
                onChange={(e) => {
                  setPreset("Base");
                  setS({ ...s, [f.key]: e.target.value });
                }}
                className="num w-full bg-transparent px-3 py-2 text-sm outline-none"
                aria-label={f.label}
              />
              <span className="pr-3 text-muted text-xs whitespace-nowrap">{f.unit === "$M" ? "million" : f.unit === "M" ? "million" : f.unit === "$" ? "" : f.unit}</span>
            </div>
            <span className="mt-0.5 block text-[11px] text-muted">{f.help}</span>
          </label>
        ))}
      </div>

      {r.ok && (
        <details className="mt-4 text-xs text-muted">
          <summary className="cursor-pointer select-none">Year-by-year projection</summary>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full num">
              <thead>
                <tr className="text-left">
                  <th className="py-1 pr-3 font-medium">Year</th>
                  <th className="py-1 pr-3 font-medium">Growth</th>
                  <th className="py-1 pr-3 font-medium">Cash flow</th>
                  <th className="py-1 font-medium">Worth today</th>
                </tr>
              </thead>
              <tbody>
                {r.projection.map((p) => (
                  <tr key={p.year} className="border-t border-line/50">
                    <td className="py-1 pr-3">{p.year}</td>
                    <td className="py-1 pr-3">{(p.growth * 100).toFixed(1)}%</td>
                    <td className="py-1 pr-3">{usd(p.fcf)}</td>
                    <td className="py-1">{usd(p.pv)}</td>
                  </tr>
                ))}
                <tr className="border-t border-line/50">
                  <td className="py-1 pr-3" colSpan={3}>
                    All years after that
                  </td>
                  <td className="py-1">{usd(r.terminalPv)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </details>
      )}
      <p className="mt-3 text-[11px] text-muted">An estimate, not a prediction. Small changes to growth or the return you want move the result a lot.</p>
    </div>
  );
}
