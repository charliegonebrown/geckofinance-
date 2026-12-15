import type { ReactNode } from "react";
import type { GradeColor, Source } from "@/lib/tokenScore";

export const colorText: Record<GradeColor, string> = {
  green: "text-lime-300",
  amber: "text-grade-amber",
  red: "text-grade-red",
  gray: "text-muted",
};
export const colorBg: Record<GradeColor, string> = {
  green: "bg-lime-300",
  amber: "bg-grade-amber",
  red: "bg-grade-red",
  gray: "bg-muted",
};
export const colorRing: Record<GradeColor, string> = {
  green: "border-lime-300/50 bg-lime-300/10",
  amber: "border-grade-amber/60 bg-grade-amber/10",
  red: "border-grade-red/60 bg-grade-red/10",
  gray: "border-line bg-panel",
};
export const colorWord: Record<GradeColor, string> = { green: "Strong", amber: "Mixed", red: "Weak", gray: "Not graded" };

export function GradeRing({ score, color, size = 132, label, sublabel }: { score: number | null; color: GradeColor; size?: number; label?: string; sublabel?: string }) {
  const r = size / 2 - 9;
  const c = 2 * Math.PI * r;
  const frac = score == null ? 0 : Math.max(0, Math.min(100, score)) / 100;
  const stroke = { green: "#D4F53C", amber: "#F2B33D", red: "#F0552E", gray: "#8D957F" }[color];
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#1D2116" strokeWidth={9} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={stroke}
          strokeWidth={9}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - frac)}
          style={{ transition: "stroke-dashoffset 1s ease-out", filter: `drop-shadow(0 0 6px ${stroke}66)` }}
        />
      </svg>
      <div className="absolute text-center px-2">
        <div className={`num text-3xl font-bold ${colorText[color]}`}>{label ?? (score == null ? "–" : score)}</div>
        <div className="text-[11px] uppercase tracking-widest text-muted">{sublabel ?? colorWord[color]}</div>
      </div>
    </div>
  );
}

export function Pill({ color, children }: { color: GradeColor; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${colorRing[color]} ${colorText[color]}`}>{children}</span>;
}

export function Bar({ score }: { score: number | null }) {
  const color: GradeColor = score == null ? "gray" : score >= 70 ? "green" : score >= 40 ? "amber" : "red";
  return (
    <div className="h-2 w-full rounded-full bg-moss-800 overflow-hidden">
      <div className={`h-full rounded-full ${colorBg[color]} transition-all duration-700`} style={{ width: `${score ?? 0}%`, opacity: score == null ? 0.25 : 1 }} />
    </div>
  );
}

export function SourcesPanel({ sources, title = "Sources: where every number comes from" }: { sources: Source[]; title?: string }) {
  return (
    <details className="card p-4 group">
      <summary className="cursor-pointer select-none font-semibold text-sm flex items-center justify-between">
        {title}
        <span className="text-muted text-xs group-open:rotate-180 transition">▼</span>
      </summary>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="text-muted text-left">
            <tr>
              <th className="py-1 pr-3 font-medium">Number</th>
              <th className="py-1 pr-3 font-medium">Value</th>
              <th className="py-1 pr-3 font-medium">Endpoint</th>
              <th className="py-1 font-medium">Field</th>
            </tr>
          </thead>
          <tbody>
            {sources.map((s, i) => (
              <tr key={i} className="border-t border-line/60 align-top">
                <td className="py-1.5 pr-3">{s.label}</td>
                <td className="py-1.5 pr-3 num whitespace-nowrap">{s.value}</td>
                <td className="py-1.5 pr-3 num break-all text-muted">{s.endpoint}</td>
                <td className="py-1.5 num break-all text-lime-300/90">{s.field}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div className={`shimmer rounded-xl ${className}`} />;
}

export function ErrorBox({ message }: { message: string }) {
  return (
    <div className="card border-grade-red/50 p-5 text-sm">
      <div className="font-semibold text-grade-red mb-1">Couldn't load this</div>
      <div className="text-muted">{message}</div>
    </div>
  );
}

export function NotAdvice({ className = "" }: { className?: string }) {
  return (
    <p className={`text-xs text-muted ${className}`}>
      Research and screening tool only. <strong className="text-cream">Not financial advice.</strong> Grades summarise public data and can be wrong; do your own research.
    </p>
  );
}
