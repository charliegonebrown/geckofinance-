"use client";

import { useId, useMemo, useState } from "react";

/** Tiny line chart for cards. */
export function Sparkline({ data, up, className = "h-10 w-full" }: { data: number[]; up: boolean; className?: string }) {
  const id = useId().replace(/:/g, "");
  if (data.length < 2) return <div className={className} />;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const pts = data.map((v, i) => [(i / (data.length - 1)) * 100, 30 - ((v - min) / (max - min || 1)) * 28 - 1]);
  const line = pts.map((p) => p.join(",")).join(" ");
  const color = up ? "var(--color-lime-300)" : "var(--color-grade-red)";
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" className={className} aria-hidden>
      <defs>
        <linearGradient id={`sg${id}`} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,30 ${line} 100,30`} fill={`url(#sg${id})`} />
      <polyline points={line} fill="none" stroke={color} strokeWidth="1.6" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/** Price chart with a glowing area and a draggable marker, styled like the reference app. */
export function PriceChart({ prices, height = 220 }: { prices: [number, number][]; height?: number }) {
  const id = useId().replace(/:/g, "");
  const [hover, setHover] = useState<number | null>(null);
  const { pts, min, max } = useMemo(() => {
    const vals = prices.map((p) => p[1]);
    const min = Math.min(...vals);
    const max = Math.max(...vals);
    const pts = prices.map(([, v], i) => [(i / Math.max(1, prices.length - 1)) * 100, 96 - ((v - min) / (max - min || 1)) * 88]);
    return { pts, min, max };
  }, [prices]);
  if (prices.length < 2) return <div style={{ height }} />;
  const line = pts.map((p) => p.join(",")).join(" ");
  const up = prices[prices.length - 1][1] >= prices[0][1];
  const color = up ? "var(--color-lime-300)" : "var(--color-grade-red)";
  const h = hover ?? pts.length - 1;
  const [hx, hy] = pts[h];
  const fmtDate = (t: number) => new Date(t).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const fmtPrice = (v: number) => (v >= 1000 ? `$${v.toLocaleString(undefined, { maximumFractionDigits: 0 })}` : v >= 1 ? `$${v.toFixed(2)}` : `$${v.toPrecision(3)}`);

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    setHover(Math.round(x * (pts.length - 1)));
  };

  return (
    <div className="relative select-none touch-pan-y" style={{ height }} onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
        <defs>
          <linearGradient id={`pg${id}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
          <filter id={`gl${id}`} x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="1.4" />
          </filter>
        </defs>
        {[25, 50, 75].map((y) => (
          <line key={y} x1="0" x2="100" y1={y} y2={y} stroke="rgba(244,248,233,0.06)" strokeDasharray="1 2" vectorEffect="non-scaling-stroke" />
        ))}
        <polygon points={`0,100 ${line} 100,100`} fill={`url(#pg${id})`} />
        <polyline points={line} fill="none" stroke={color} strokeWidth="4" opacity="0.35" filter={`url(#gl${id})`} vectorEffect="non-scaling-stroke" />
        <polyline points={line} fill="none" stroke={color} strokeWidth="1.8" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
        <line x1={hx} x2={hx} y1="0" y2="100" stroke="rgba(244,248,233,0.55)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-moss-950" style={{ left: `${hx}%`, top: `${hy}%`, background: color, boxShadow: `0 0 12px ${up ? "#d4f53c" : "#f0552e"}` }} />
      <div
        className="pointer-events-none absolute -top-1 rounded-full bg-cream px-2 py-0.5 text-[11px] font-semibold text-moss-950 num whitespace-nowrap"
        style={hx > 55 ? { right: `${Math.max(0, 100 - hx - 6)}%` } : { left: `${Math.max(0, hx - 6)}%` }}
      >
        {fmtPrice(prices[h][1])} · {fmtDate(prices[h][0])}
      </div>
      <div className="pointer-events-none absolute right-0 top-3 text-[10px] text-muted num">{fmtPrice(max)}</div>
      <div className="pointer-events-none absolute right-0 bottom-1 text-[10px] text-muted num">{fmtPrice(min)}</div>
    </div>
  );
}
