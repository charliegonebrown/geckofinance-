import Link from "next/link";
import { MintSearch } from "@/components/MintSearch";
import { GeckoSvg } from "@/components/Gecko";
import { NotAdvice } from "@/components/ui";

const FEATURES = [
  {
    title: "Crypto token grade",
    body: "Liquidity, volume vs market cap, age, holder concentration, hidden supply and drawdown, each scored 0–100 with a one-line reason.",
    href: "/method",
  },
  {
    title: "Tokenized stock grade",
    body: "Company quality from SEC 10-K filings (X/6 rules) plus the token’s premium/discount to the real share and how easily you could exit.",
    href: "/stocks",
  },
  {
    title: "Research any company",
    body: "Look up any US-listed company, or type in a company’s numbers yourself, and set your own assumptions for what a share is worth.",
    href: "/research",
  },
  {
    title: "Backtest proof",
    body: "How did tokens with similar scores do 30 and 90 days later, dead tokens included? If the score doesn’t predict anything, we say so.",
    href: "/backtest",
  },
];

export default function Home() {
  return (
    <div className="space-y-16">
      <section className="grid gap-10 md:grid-cols-[1.2fr_1fr] items-center pt-6">
        <div className="space-y-6">
          <span className="inline-block rounded-full border border-line px-3 py-1 text-xs text-muted">Solana · crypto tokens + tokenized stocks</span>
          <h1 className="font-display text-5xl md:text-6xl font-bold leading-[1.02] tracking-tight">
            Know what you <span className="text-lime-300">really</span> hold.
          </h1>
          <p className="text-lg text-muted max-w-xl">
            Connect your Solana wallet and get an honest quality and risk grade for every token and tokenized stock in it, with backtest evidence for what scores like
            these have meant before.
          </p>
          <MintSearch big />
          <div className="flex flex-wrap gap-3">
            <Link href="/wallet" className="rounded-full bg-lime-300 px-6 py-3 font-semibold text-moss-950 hover:bg-lime-500 transition">
              Grade my wallet →
            </Link>
            <Link href="/stocks" className="rounded-full border border-line px-6 py-3 font-semibold hover:border-lime-300 transition">
              Browse tokenized stocks
            </Link>
          </div>
          <NotAdvice />
        </div>
        <div className="relative hidden md:block">
          <div className="absolute inset-0 rounded-full bg-lime-300/10 blur-3xl" />
          <div className="card relative p-6 rotate-[-2deg]">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-muted uppercase tracking-widest">Example layout</div>
                <div className="font-display text-xl font-bold">Your grade card</div>
              </div>
              <GeckoSvg className="w-24" />
            </div>
            <div className="mt-4 space-y-3 text-sm">
              {[
                ["Liquidity depth", 82, "bg-grade-green"],
                ["Holder concentration", 46, "bg-grade-amber"],
                ["FDV vs market cap", 22, "bg-grade-red"],
              ].map(([l, v, c]) => (
                <div key={l as string}>
                  <div className="flex justify-between text-xs text-muted">
                    <span>{l}</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-moss-800">
                    <div className={`h-2 rounded-full ${c}`} style={{ width: `${v}%` }} />
                  </div>
                </div>
              ))}
              <p className="text-[11px] text-muted pt-2">Illustration only. Real grades come from live CoinGecko data.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        {FEATURES.map((f, i) => (
          <Link key={f.title} href={f.href} className="card p-6 hover:border-lime-300/60 transition group" style={{ animationDelay: `${i * 80}ms` }}>
            <div className="font-display text-lg font-bold group-hover:text-lime-300 transition">{f.title}</div>
            <p className="mt-2 text-sm text-muted">{f.body}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}
