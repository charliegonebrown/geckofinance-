"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Research, TickerHit } from "@/lib/research";
import { RuleList, countPass } from "@/components/RuleList";
import { ValuationCalculator, type CalcDefaults } from "@/components/ValuationCalculator";
import { ErrorBox, NotAdvice, Skeleton } from "@/components/ui";
import { manualBusinessChecks, manualEdgeChecks, type ManualInputs } from "@/lib/manual";
import { DCF } from "@/lib/config";
import { usd } from "@/lib/tokenScore";

const EXAMPLES = ["MSFT", "KO", "AAPL", "NVDA", "COST", "JNJ"];

export function ResearchView({ initialTicker }: { initialTicker: string }) {
  const [tab, setTab] = useState<"lookup" | "manual">("lookup");
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl md:text-3xl font-bold">Research a company</h1>
        <p className="mt-1 text-sm text-muted">
          Check any US-listed company (thousands of them, straight from their SEC reports), or type in a company’s numbers yourself. Then set your own valuation assumptions.
        </p>
      </div>
      <div className="inline-flex rounded-full border border-line p-1 text-sm">
        {(
          [
            ["lookup", "Look up a US company"],
            ["manual", "Enter numbers yourself"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} onClick={() => setTab(k)} className={`rounded-full px-4 py-1.5 transition ${tab === k ? "bg-lime-300 text-moss-950 font-semibold" : "text-muted"}`}>
            {l}
          </button>
        ))}
      </div>
      {tab === "lookup" ? <Lookup initialTicker={initialTicker} /> : <Manual />}
      <NotAdvice />
    </div>
  );
}

// ---------------------------------------------------------------- lookup

function Lookup({ initialTicker }: { initialTicker: string }) {
  const [q, setQ] = useState(initialTicker);
  const [hits, setHits] = useState<TickerHit[]>([]);
  const [open, setOpen] = useState(false);
  const [ticker, setTicker] = useState(initialTicker);
  const [data, setData] = useState<Research | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (timer.current) clearTimeout(timer.current);
    if (!q.trim() || q.trim().toUpperCase() === ticker.toUpperCase()) {
      setHits([]);
      return;
    }
    timer.current = setTimeout(() => {
      fetch(`/api/research?q=${encodeURIComponent(q.trim())}`)
        .then((r) => r.json())
        .then((j) => setHits(j.hits ?? []))
        .catch(() => setHits([]));
    }, 200);
  }, [q, ticker]);

  useEffect(() => {
    if (!ticker) return;
    let alive = true;
    setLoading(true);
    setError(null);
    setData(null);
    try {
      const u = new URL(window.location.href);
      u.searchParams.set("ticker", ticker);
      window.history.replaceState(null, "", u.toString());
    } catch {
      /* ignore */
    }
    fetch(`/api/research?ticker=${encodeURIComponent(ticker)}`)
      .then(async (r) => {
        const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
        if (!alive) return;
        if (!r.ok) setError(j.error ?? `HTTP ${r.status}`);
        else setData(j);
      })
      .catch((e) => alive && setError(String(e)))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [ticker]);

  const pick = (t: string) => {
    setTicker(t.toUpperCase());
    setQ(t.toUpperCase());
    setOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="relative">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (hits[0] && q.trim().toUpperCase() !== hits[0].ticker) pick(hits[0].ticker);
            else if (q.trim()) pick(q.trim());
          }}
          className="flex gap-2 rounded-full border border-line bg-ink/60 p-1.5 focus-within:border-lime-300"
        >
          <input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            placeholder="Company name or ticker, e.g. Microsoft or MSFT"
            className="flex-1 min-w-0 bg-transparent px-4 text-sm outline-none"
            aria-label="Company name or ticker"
            autoCapitalize="characters"
          />
          <button className="rounded-full bg-lime-300 px-5 py-2 text-sm font-semibold text-moss-950">Check</button>
        </form>
        {open && hits.length > 0 && (
          <ul className="absolute z-20 mt-2 w-full overflow-hidden rounded-2xl border border-line bg-panel shadow-xl">
            {hits.map((h) => (
              <li key={h.cik}>
                <button onClick={() => pick(h.ticker)} className="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-moss-800">
                  <span className="num w-16 shrink-0 font-semibold text-lime-300">{h.ticker}</span>
                  <span className="truncate text-sm">{h.name}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {!ticker && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
            Try:
            {EXAMPLES.map((t) => (
              <button key={t} onClick={() => pick(t)} className="rounded-full border border-line px-3 py-1 hover:border-lime-300 hover:text-cream">
                {t}
              </button>
            ))}
          </div>
        )}
      </div>

      {error && <ErrorBox message={error} />}
      {loading && (
        <div className="space-y-3" aria-busy="true">
          <Skeleton className="h-32" />
          <Skeleton className="h-64" />
          <p className="text-xs text-muted">Reading the company’s yearly reports from the SEC…</p>
        </div>
      )}
      {data && <ResearchResult r={data} />}
    </div>
  );
}

function ResearchResult({ r }: { r: Research }) {
  const biz = countPass(r.rules);
  const edge = countPass(r.edge);
  const calc: CalcDefaults | null = useMemo(() => (r.valuation ? { ...r.valuation } : null), [r]);
  return (
    <div className="space-y-5 fade-in">
      <div className="card p-5 md:p-6">
        <h2 className="font-display text-2xl font-bold leading-tight">{r.name}</h2>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs">
          <span className="num rounded-md bg-lime-300/15 px-1.5 py-0.5 font-semibold text-lime-300">{r.ticker}</span>
          {r.profile?.sector && <span className="rounded-md border border-line px-1.5 py-0.5 text-muted">{r.profile.sector}</span>}
          {r.profile?.exchanges?.length ? <span className="text-muted">{r.profile.exchanges.join(", ")}</span> : null}
        </div>
        {r.profile?.summary && <p className="mt-3 text-sm leading-relaxed text-cream/90">{r.profile.summary}</p>}
        {r.profile?.industry && <p className="mt-2 text-xs text-muted">Industry: {r.profile.industry}</p>}
        {r.status === "ok" && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Score label="Business checks" a={biz.passed} b={biz.total} />
            <Score label="Lasting-edge checks" a={edge.passed} b={edge.total} />
          </div>
        )}
        {r.note && <p className="mt-3 text-sm text-grade-amber">{r.note}</p>}
      </div>

      {calc && <ValuationCalculator defaults={calc} title={`What is one ${r.ticker} share worth?`} />}

      {r.rules.length > 0 && (
        <div className="card p-5 md:p-6">
          <h3 className="font-display text-lg font-bold">The 6 business checks</h3>
          <p className="mt-1 mb-2 text-xs text-muted">From the company’s yearly reports (10-K). The last one is about price, so it counts as a soft signal.</p>
          <RuleList rules={r.rules} kind="business" />
        </div>
      )}
      {r.edge.length > 0 && (
        <div className="card p-5 md:p-6">
          <h3 className="font-display text-lg font-bold">Does it have a lasting edge?</h3>
          <p className="mt-1 mb-2 text-sm text-muted">Classic value-investing rules of thumb for businesses that rivals find hard to copy and that don’t rely on borrowing.</p>
          <RuleList rules={r.edge} kind="edge" />
        </div>
      )}
      {r.history.length > 0 && (
        <div className="card p-5 md:p-6">
          <h3 className="font-display text-lg font-bold">Last {r.history.length} years at a glance</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-xs md:text-sm num whitespace-nowrap">
              <thead className="text-left text-muted">
                <tr>
                  <th className="py-1 pr-3 font-medium">Year</th>
                  <th className="py-1 pr-3 font-medium">Sales</th>
                  <th className="py-1 pr-3 font-medium">Profit</th>
                  <th className="py-1 pr-3 font-medium">Free cash</th>
                  <th className="py-1 font-medium">EPS</th>
                </tr>
              </thead>
              <tbody>
                {[...r.history].reverse().map((h) => (
                  <tr key={h.year} className="border-t border-line/50">
                    <td className="py-1.5 pr-3">{h.year}</td>
                    <td className="py-1.5 pr-3">{usd(h.revenue)}</td>
                    <td className={`py-1.5 pr-3 ${(h.netIncome ?? 0) < 0 ? "text-grade-red" : ""}`}>{usd(h.netIncome)}</td>
                    <td className={`py-1.5 pr-3 ${(h.fcf ?? 0) < 0 ? "text-grade-red" : ""}`}>{usd(h.fcf)}</td>
                    <td className="py-1.5">{h.eps == null ? "n/a" : `$${h.eps.toFixed(2)}`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
      <div className="text-[11px] text-muted space-y-0.5">
        <div>Sources:</div>
        {r.sources.map((s) => (
          <div key={s.url}>
            <a href={s.url} target="_blank" rel="noreferrer" className="underline break-all">
              {s.label}
            </a>
          </div>
        ))}
      </div>
    </div>
  );
}

function Score({ label, a, b }: { label: string; a: number; b: number }) {
  const f = b ? a / b : 0;
  const c = f >= 0.75 ? "text-grade-green" : f >= 0.5 ? "text-grade-amber" : "text-grade-red";
  return (
    <div className="rounded-xl border border-line p-3">
      <div className="text-xs text-muted">{label}</div>
      <div className={`num text-2xl font-bold ${c}`}>
        {a}/{b}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- manual entry

type MField = { key: keyof ManualInputs; label: string; unit: "$M" | "M" | "$" | "yrs"; help?: string };
const GROUPS: { title: string; fields: MField[] }[] = [
  {
    title: "Income statement (one year)",
    fields: [
      { key: "revenue", label: "Revenue (sales)", unit: "$M" },
      { key: "grossProfit", label: "Gross profit", unit: "$M", help: "Revenue minus cost of the goods sold." },
      { key: "sga", label: "SG&A (overhead)", unit: "$M", help: "Selling, general & administrative costs." },
      { key: "rnd", label: "R&D", unit: "$M", help: "Leave blank if none." },
      { key: "depreciation", label: "Depreciation & amortization", unit: "$M" },
      { key: "operatingIncome", label: "Operating income", unit: "$M" },
      { key: "interest", label: "Interest expense", unit: "$M", help: "Leave blank if none." },
      { key: "netIncome", label: "Net income (profit)", unit: "$M" },
    ],
  },
  {
    title: "Balance sheet (end of year)",
    fields: [
      { key: "cash", label: "Cash & equivalents", unit: "$M" },
      { key: "currentDebt", label: "Short-term debt", unit: "$M" },
      { key: "longTermDebt", label: "Long-term debt", unit: "$M" },
      { key: "totalLiabilities", label: "Total liabilities", unit: "$M" },
      { key: "equity", label: "Shareholders’ equity", unit: "$M" },
      { key: "retainedEarnings", label: "Retained earnings", unit: "$M" },
      { key: "treasuryStock", label: "Treasury stock (shares bought back)", unit: "$M", help: "Leave blank if none." },
    ],
  },
  {
    title: "Cash flow",
    fields: [
      { key: "operatingCashFlow", label: "Cash from operations", unit: "$M" },
      { key: "capex", label: "Capital spending (capex)", unit: "$M", help: "Money spent on equipment and buildings." },
    ],
  },
  {
    title: "Per share",
    fields: [
      { key: "shares", label: "Shares outstanding (diluted)", unit: "M" },
      { key: "price", label: "Share price", unit: "$" },
      { key: "epsNow", label: "EPS this year", unit: "$" },
      { key: "epsPast", label: "EPS some years ago", unit: "$" },
      { key: "epsYears", label: "How many years ago", unit: "yrs" },
    ],
  },
];

const MONEY = new Set<keyof ManualInputs>(["revenue", "grossProfit", "sga", "rnd", "depreciation", "operatingIncome", "interest", "netIncome", "cash", "currentDebt", "longTermDebt", "totalLiabilities", "equity", "retainedEarnings", "treasuryStock", "operatingCashFlow", "capex"]);

function Manual() {
  const [name, setName] = useState("");
  const [v, setV] = useState<Partial<Record<keyof ManualInputs, string>>>({});
  const inputs: ManualInputs = useMemo(() => {
    const o: ManualInputs = {};
    for (const [k, s] of Object.entries(v) as [keyof ManualInputs, string][]) {
      if (s == null || s.trim() === "") continue;
      const x = Number(s.replace(/,/g, ""));
      if (!Number.isFinite(x)) continue;
      o[k] = MONEY.has(k) || k === "shares" ? x * 1e6 : x;
    }
    return o;
  }, [v]);
  const biz = useMemo(() => manualBusinessChecks(inputs), [inputs]);
  const edge = useMemo(() => manualEdgeChecks(inputs), [inputs]);
  const filled = Object.keys(inputs).length;
  const calc: CalcDefaults = useMemo(
    () => ({
      fcfStart: inputs.operatingCashFlow != null ? inputs.operatingCashFlow - Math.abs(inputs.capex ?? 0) : null,
      growth: inputs.epsNow && inputs.epsPast && inputs.epsYears && inputs.epsNow > 0 && inputs.epsPast > 0 ? Math.min(DCF.maxGrowth, Math.max(0, Math.pow(inputs.epsNow / inputs.epsPast, 1 / inputs.epsYears) - 1)) : DCF.fallbackGrowth,
      highGrowthYears: DCF.highGrowthYears,
      years: DCF.years,
      discountRate: DCF.discountRate,
      terminalGrowth: DCF.terminalGrowth,
      marginOfSafety: DCF.marginOfSafety,
      shares: inputs.shares ?? null,
      cash: inputs.cash ?? 0,
      debt: (inputs.longTermDebt ?? 0) + (inputs.currentDebt ?? 0),
      price: inputs.price ?? null,
      growthSource: inputs.epsNow && inputs.epsPast && inputs.epsYears ? "from the EPS you entered, capped at 15%" : "default 3%; enter past EPS to use real growth",
    }),
    [inputs],
  );
  const b = countPass(biz);
  const e = countPass(edge);
  return (
    <div className="space-y-5">
      <div className="card p-5 md:p-6 space-y-5">
        <p className="text-sm text-muted">
          Copy the numbers from a company’s annual report: any company, anywhere. Money is in <strong className="text-cream">millions</strong> (so $2.5 billion = 2500). Leave
          anything you don’t have blank; checks that need it will say so.
        </p>
        <label className="block">
          <span className="text-sm font-medium">Company name (optional)</span>
          <input value={name} onChange={(x) => setName(x.target.value)} className="mt-1 w-full rounded-xl border border-line bg-ink/60 px-3 py-2 text-sm outline-none focus:border-lime-300" />
        </label>
        {GROUPS.map((g) => (
          <fieldset key={g.title}>
            <legend className="font-display font-bold mb-2">{g.title}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {g.fields.map((f) => (
                <label key={f.key} className="block">
                  <span className="text-sm">{f.label}</span>
                  <div className="mt-1 flex items-center rounded-xl border border-line bg-ink/60 focus-within:border-lime-300">
                    {(f.unit === "$M" || f.unit === "$") && <span className="pl-3 text-sm text-muted">$</span>}
                    <input
                      inputMode="decimal"
                      value={v[f.key] ?? ""}
                      onChange={(x) => setV({ ...v, [f.key]: x.target.value })}
                      className="num w-full bg-transparent px-3 py-2 text-sm outline-none"
                      aria-label={f.label}
                    />
                    <span className="pr-3 text-xs text-muted">{f.unit === "$M" || f.unit === "M" ? "million" : f.unit === "yrs" ? "years" : ""}</span>
                  </div>
                  {f.help && <span className="mt-0.5 block text-[11px] text-muted">{f.help}</span>}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>

      {filled > 0 && (
        <>
          <div className="card p-5 md:p-6">
            <h2 className="font-display text-xl font-bold">{name || "Your company"}</h2>
            <p className="mt-1 text-xs text-muted">Based on one year of numbers you entered, so it’s a snapshot: the company lookup checks up to 10 years.</p>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <Score label="Business checks" a={b.passed} b={biz.filter((r) => r.pass !== null).length || b.total} />
              <Score label="Lasting-edge checks" a={e.passed} b={edge.filter((r) => r.pass !== null).length || e.total} />
            </div>
          </div>
          <ValuationCalculator defaults={calc} title={`What is one ${name || "share"} worth?`} />
          <div className="card p-5 md:p-6">
            <h3 className="font-display text-lg font-bold">Business checks</h3>
            <RuleList rules={biz} kind="business" />
          </div>
          <div className="card p-5 md:p-6">
            <h3 className="font-display text-lg font-bold">Does it have a lasting edge?</h3>
            <RuleList rules={edge} kind="edge" />
          </div>
        </>
      )}
    </div>
  );
}
