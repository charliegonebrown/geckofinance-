"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const EXAMPLES = [
  { label: "JUP", mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
  { label: "BONK", mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263" },
  { label: "WIF", mint: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm" },
];

export function MintSearch({ big = false }: { big?: boolean }) {
  const router = useRouter();
  const [v, setV] = useState("");
  const [err, setErr] = useState("");
  const go = (m: string) => {
    const mint = m.trim();
    if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(mint)) {
      setErr("Paste a Solana mint address (32–44 characters).");
      return;
    }
    setErr("");
    router.push(`/token/${mint}`);
  };
  return (
    <div className="w-full">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go(v);
        }}
        className={`flex gap-2 rounded-full border border-line bg-ink/60 p-1.5 focus-within:border-lime-300 transition ${big ? "" : "max-w-xl"}`}
      >
        <input
          value={v}
          onChange={(e) => setV(e.target.value)}
          placeholder="Paste any Solana mint address…"
          className={`flex-1 bg-transparent px-4 outline-none placeholder:text-muted/70 num ${big ? "text-base py-2" : "text-sm"}`}
          aria-label="Solana mint address"
          spellCheck={false}
        />
        <button className="rounded-full bg-lime-300 px-5 py-2 text-sm font-semibold text-moss-950 hover:bg-lime-500 transition">Grade it</button>
      </form>
      {err && <p className="mt-2 text-xs text-grade-red">{err}</p>}
      {big && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted">
          Try:
          {EXAMPLES.map((e) => (
            <button key={e.mint} onClick={() => go(e.mint)} className="rounded-full border border-line px-3 py-1 hover:border-lime-300 hover:text-cream transition">
              {e.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
