"use client";

import { useEffect, useRef, useState } from "react";
import { runBacktest, type BacktestOutput } from "@/lib/backtestRunner";
import { BacktestResults } from "./BacktestResults";

const SIZES = {
  quick: { label: "Quick", tokens: 40, pages: 2 },
  standard: { label: "Standard", tokens: 120, pages: 6 },
  large: { label: "Large", tokens: 250, pages: 10 },
} as const;
type Size = keyof typeof SIZES;

const STORE = "gf-backtest-run";
const KEYSTORE = "gf-cg-key";

/** Runs the backtest in the visitor's browser with their own CoinGecko key. */
export function BacktestRunner() {
  const [key, setKey] = useState("");
  const [remember, setRemember] = useState(false);
  const [plan, setPlan] = useState<"demo" | "pro">("demo");
  const [size, setSize] = useState<Size>("quick");
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ msg: string; f: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BacktestOutput | null>(null);
  const [startedAt, setStartedAt] = useState(0);
  const cancel = useRef({ aborted: false });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORE);
      if (saved) setResult(JSON.parse(saved));
      const k = localStorage.getItem(KEYSTORE);
      if (k) {
        const { key: kk, plan: pp } = JSON.parse(k);
        setKey(kk);
        setPlan(pp);
        setRemember(true);
      }
    } catch {
      /* storage unavailable */
    }
  }, []);

  const est = (() => {
    const s = SIZES[size];
    const calls = s.tokens * 1.3 + s.pages * 2 + 10;
    const secs = plan === "demo" ? calls * 2.1 : calls * 0.15;
    return secs < 90 ? `about ${Math.max(1, Math.round(secs / 10) * 10)} seconds` : `about ${Math.round(secs / 60)} minutes`;
  })();

  async function start() {
    setError(null);
    if (key.trim().length < 10) {
      setError("Paste your CoinGecko API key first.");
      return;
    }
    try {
      if (remember) localStorage.setItem(KEYSTORE, JSON.stringify({ key: key.trim(), plan }));
      else localStorage.removeItem(KEYSTORE);
    } catch {
      /* ignore */
    }
    cancel.current = { aborted: false };
    setRunning(true);
    setStartedAt(Date.now());
    setProgress({ msg: "Starting…", f: 0 });
    const base = plan === "pro" ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3";
    const keyParam = plan === "pro" ? "x_cg_pro_api_key" : "x_cg_demo_api_key";
    const spacing = plan === "demo" ? 2100 : 150;
    let last = 0;
    let calls = 0;
    let useProxy = false;
    const k = key.trim();

    async function get(path: string, params: Record<string, string | number | undefined> = {}) {
      for (let attempt = 0; attempt < 5; attempt++) {
        if (cancel.current.aborted) throw new Error("Backtest cancelled.");
        const wait = Math.max(0, last + spacing - Date.now());
        if (wait) await new Promise((r) => setTimeout(r, wait));
        last = Date.now();
        calls++;
        const qs = new URLSearchParams();
        for (const [a, b] of Object.entries(params)) if (b !== undefined) qs.set(a, String(b));
        let res: Response;
        try {
          if (!useProxy) {
            qs.set(keyParam, k);
            res = await fetch(`${base}${path}?${qs}`);
          } else {
            qs.set("path", path);
            qs.set("plan", plan);
            res = await fetch(`/api/cg-proxy?${qs}`, { headers: { "x-user-cg-key": k } });
          }
        } catch {
          if (!useProxy) {
            useProxy = true; // browser blocked the direct call: go through our pass-through
            continue;
          }
          throw new Error("Network error. Check your connection and try again.");
        }
        if (res.status === 401 || res.status === 403) throw new Error(`CoinGecko rejected the key (${res.status}). Check it, and that the plan matches (free Demo vs paid Pro).`);
        if (res.status === 429 || res.status >= 500) {
          await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
          continue;
        }
        return res.ok ? res.json() : null;
      }
      throw new Error("CoinGecko kept saying ‘too many requests’. Wait a minute and try again.");
    }

    try {
      const s = SIZES[size];
      const r = await runBacktest({
        get,
        plan,
        pages: s.pages,
        maxTokens: s.tokens,
        signal: cancel.current,
        callCount: () => calls,
        onProgress: (msg, f) => setProgress({ msg, f }),
      });
      setResult(r);
      try {
        localStorage.setItem(STORE, JSON.stringify(r));
      } catch {
        /* ignore */
      }
    } catch (e) {
      setError(String((e as Error)?.message ?? e));
    } finally {
      setRunning(false);
      setProgress(null);
    }
  }

  const download = () => {
    if (!result) return;
    const blob = new Blob([JSON.stringify(result, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "backtest.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const elapsed = startedAt && progress ? Math.round((Date.now() - startedAt) / 1000) : 0;

  return (
    <div className="space-y-6">
      <div className="card p-5 md:p-6 space-y-4">
        <div>
          <h2 className="font-display text-xl font-bold">Run the backtest yourself</h2>
          <p className="mt-1 text-sm text-muted">
            Use your own CoinGecko API key. The test runs in your browser, and your key is only used for this test: it is never stored on our server.
            Get a free key at{" "}
            <a href="https://www.coingecko.com/en/developers/dashboard" target="_blank" rel="noreferrer" className="text-lime-300 underline">
              coingecko.com
            </a>
            .
          </p>
        </div>
        <label className="block">
          <span className="text-sm font-medium">Your CoinGecko API key</span>
          <input
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="CG-…"
            autoComplete="off"
            className="num mt-1 w-full rounded-xl border border-line bg-ink/60 px-3 py-2.5 text-sm outline-none focus:border-lime-300"
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <span className="text-sm font-medium">Your plan</span>
            <div className="mt-1 flex gap-2">
              {(
                [
                  ["demo", "Free (Demo)"],
                  ["pro", "Paid (Analyst+)"],
                ] as const
              ).map(([v, l]) => (
                <button key={v} onClick={() => setPlan(v)} className={`flex-1 rounded-full border px-3 py-2 text-sm ${plan === v ? "border-lime-300 bg-lime-300 text-moss-950 font-semibold" : "border-line text-muted"}`}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="text-sm font-medium">How many tokens</span>
            <div className="mt-1 flex gap-2">
              {(Object.keys(SIZES) as Size[]).map((s) => (
                <button key={s} onClick={() => setSize(s)} className={`flex-1 rounded-full border px-3 py-2 text-sm ${size === s ? "border-lime-300 bg-lime-300 text-moss-950 font-semibold" : "border-line text-muted"}`}>
                  {SIZES[s].label} <span className="num text-xs opacity-70">{SIZES[s].tokens}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <label className="flex items-center gap-2 text-xs text-muted">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Remember my key on this device
        </label>
        <p className="text-xs text-muted">
          This will take {est}. Keep this tab open.{" "}
          {plan === "demo" &&
            "Free keys can’t use the endpoint that finds tokens that later died, so the sample is today’s most-traded tokens and death rates will look lower than reality (the results say so)."}
        </p>
        {!running ? (
          <button onClick={start} className="w-full rounded-full bg-lime-300 px-6 py-3 font-semibold text-moss-950 hover:bg-lime-500 transition">
            Run backtest
          </button>
        ) : (
          <div className="space-y-2">
            <div className="h-3 rounded-full bg-moss-800 overflow-hidden">
              <div className="h-full bg-lime-300 transition-all" style={{ width: `${Math.round((progress?.f ?? 0) * 100)}%` }} />
            </div>
            <div className="flex justify-between text-xs text-muted">
              <span>{progress?.msg}</span>
              <span className="num">
                {Math.round((progress?.f ?? 0) * 100)}% · {elapsed}s
              </span>
            </div>
            <button onClick={() => (cancel.current.aborted = true)} className="w-full rounded-full border border-line px-6 py-2 text-sm text-muted">
              Cancel
            </button>
          </div>
        )}
        {error && <p className="text-sm text-grade-red">{error}</p>}
      </div>

      {result && (
        <div className="space-y-3">
          <BacktestResults b={result} title="Your backtest" />
          <div className="flex flex-wrap gap-2">
            <button onClick={download} className="rounded-full border border-lime-300 px-4 py-2 text-xs font-semibold text-lime-300">
              Download results (JSON)
            </button>
            <button
              onClick={() => {
                setResult(null);
                try {
                  localStorage.removeItem(STORE);
                } catch {
                  /* ignore */
                }
              }}
              className="rounded-full border border-line px-4 py-2 text-xs text-muted"
            >
              Clear
            </button>
          </div>
          <p className="text-[11px] text-muted">To publish these results for every visitor, save the file as data/backtest.json in the repo and redeploy.</p>
        </div>
      )}
    </div>
  );
}
