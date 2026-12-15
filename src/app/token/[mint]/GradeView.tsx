"use client";

import { useEffect, useState } from "react";
import { CryptoReport, StockReport, type CryptoPayload } from "@/components/Reports";
import { ErrorBox, Skeleton } from "@/components/ui";
import { MintSearch } from "@/components/MintSearch";
import type { StockGrade } from "@/lib/stockGrade";

type Payload = CryptoPayload | StockGrade;

export function GradeView({ mint }: { mint: string }) {
  const [data, setData] = useState<Payload | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setData(null);
    setError(null);
    fetch(`/api/grade?mint=${encodeURIComponent(mint)}`)
      .then(async (r) => {
        const j = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
        if (!alive) return;
        if (!r.ok) setError(j.error ?? `HTTP ${r.status}`);
        else setData(j);
      })
      .catch((e) => alive && setError(String(e)));
    return () => {
      alive = false;
    };
  }, [mint]);

  return (
    <div className="space-y-6">
      {/* the paste-a-mint box is only useful on crypto token pages, not on tokenized stocks */}
      {(data?.kind === "crypto" || error) && <MintSearch />}
      {error && <ErrorBox message={error} />}
      {!data && !error && (
        <div className="space-y-4" aria-busy="true">
          <Skeleton className="h-44" />
          <Skeleton className="h-20" />
          <Skeleton className="h-80" />
          <p className="text-xs text-muted">Pulling pools, holders and price history from CoinGecko…</p>
        </div>
      )}
      {data && data.kind === "stock" && <StockReport g={data} />}
      {data && data.kind === "crypto" && <CryptoReport g={data} />}
    </div>
  );
}
