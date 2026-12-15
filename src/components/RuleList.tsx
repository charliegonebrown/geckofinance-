import type { Rule } from "@/lib/secRules";
import { RULE_PLAIN, BUFFETT_PLAIN } from "./plain";

/** A list of pass/fail checks with plain-English titles and the technical rule underneath. */
export function RuleList({ rules, kind }: { rules: Rule[]; kind: "business" | "edge" }) {
  return (
    <ul className="divide-y divide-line/60">
      {rules.map((r) => {
        const title = kind === "business" ? RULE_PLAIN[r.id]?.title : BUFFETT_PLAIN[r.id];
        const why = kind === "business" ? RULE_PLAIN[r.id]?.why : undefined;
        return (
          <li key={r.id} className="py-2.5 grid grid-cols-[22px_1fr_auto] gap-2 items-start">
            <span className={`leading-none text-base ${r.pass == null ? "text-muted" : r.pass ? "text-grade-green" : "text-grade-red"}`}>
              {r.pass == null ? "–" : r.pass ? "✓" : "✗"}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-medium">
                {title ?? r.label}
                {r.soft && <span className="ml-1.5 rounded bg-moss-800 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-muted">soft</span>}
              </div>
              {why && <div className="text-xs text-cream/80">{why}</div>}
              <div className="text-[11px] text-muted">
                {r.label}. {r.detail}
              </div>
            </div>
            <div className="num text-sm text-right whitespace-nowrap">{r.value}</div>
          </li>
        );
      })}
    </ul>
  );
}

export function countPass(rules: Rule[]) {
  return { passed: rules.filter((r) => r.pass === true).length, total: rules.length };
}
