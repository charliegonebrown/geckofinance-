import Link from "next/link";
import { GeckoHero } from "@/components/landing/GeckoHero";
import { Reveal } from "@/components/landing/Reveal";
import { Ticker } from "@/components/landing/Ticker";
import { IconWallet, IconBuilding, IconSearch, IconPulse, IconChart, IconSpark } from "@/components/Icons";

export const metadata = {
  title: "GeckoFinance: honest grades for everything you hold on Solana",
  description:
    "Grade every crypto token and tokenized stock in your Solana wallet, with the reasons, the sources and backtest evidence. A research tool, not financial advice.",
};

const FEATURES = [
  {
    Icon: IconSpark,
    title: "Crypto token grade",
    body: "Liquidity, trading activity, age, holder concentration, hidden supply and drawdown, each scored 0–100 with a one-line reason.",
    href: "/token/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    cta: "Try it on JUP",
  },
  {
    Icon: IconBuilding,
    title: "Tokenized stocks",
    body: "xStocks and more: is the company any good (from its SEC reports), does the token track the real share, and can you sell easily?",
    href: "/stocks",
    cta: "Browse stocks",
  },
  {
    Icon: IconWallet,
    title: "Your whole wallet",
    body: "Connect Phantom or Solflare (read-only). Every holding graded green, amber or red, with your biggest risk called out.",
    href: "/wallet",
    cta: "Grade my wallet",
  },
  {
    Icon: IconSearch,
    title: "Research any company",
    body: "Thousands of US companies, or type in the numbers yourself. Lasting-edge checks and a value calculator you control.",
    href: "/research",
    cta: "Research a company",
  },
  {
    Icon: IconPulse,
    title: "News & market mood",
    body: "Headlines that explain the moves, how people feel about each coin, and which coins rise and fall together.",
    href: "/markets",
    cta: "See markets",
  },
  {
    Icon: IconChart,
    title: "Proof, not promises",
    body: "We backtest the score, dead tokens included, and show the result even when it doesn’t predict anything.",
    href: "/backtest",
    cta: "See the backtest",
  },
];

const STEPS = [
  { n: "1", t: "Connect or paste", b: "Connect a Solana wallet, paste any token address, or pick a company. Nothing is signed." },
  { n: "2", t: "We pull the facts", b: "Live on-chain data from CoinGecko, yearly reports from the SEC, balances from Solana." },
  { n: "3", t: "You get a clear grade", b: "Green, amber or red, with the reason behind every number and a link to where it came from." },
];

const EXAMPLE = [
  { l: "Liquidity depth", v: 84, r: "$4.2M in trading pools: deep enough for normal trades." },
  { l: "Holder concentration", v: 46, r: "Top 10 wallets hold 52% of the supply." },
  { l: "Hidden future supply", v: 22, r: "Only a third of the tokens are in circulation yet." },
  { l: "Token age", v: 91, r: "First pool opened over a year ago." },
];

const FAQ = [
  { q: "Is this financial advice?", a: "No. GeckoFinance is a research and screening tool. Grades summarise public data, can be wrong or out of date, and know nothing about your situation." },
  {
    q: "Where does the data come from?",
    a: "Token prices, pools, holders and tokenized stocks from CoinGecko; company financials from the US SEC’s EDGAR database; wallet balances from Solana. Anything from elsewhere is labelled where it’s used.",
  },
  { q: "Do you take control of my wallet?", a: "No. We only read your public address to see what you hold. You never sign anything, and nothing is stored." },
  { q: "What do the colours mean?", a: "Green is strong, amber is mixed, red is weak. Tap any grade to see exactly which checks passed or failed and why." },
  { q: "Does a good grade mean the price will go up?", a: "No. The grade measures quality and risk. Our backtest page shows how past scores actually turned out, including when they didn’t help." },
];

export default function Landing() {
  return (
    <div className="-mt-4 md:-mt-8">
      {/* hero */}
      <section className="relative overflow-x-clip pt-10 pb-12 md:pt-16 md:pb-20">
        <div className="pointer-events-none absolute -top-24 left-1/2 h-[480px] w-[min(900px,100vw)] -translate-x-1/2 rounded-full bg-lime-500/15 blur-[110px]" />
        <div className="relative mx-auto max-w-3xl text-center">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-panel/60 px-3 py-1 text-xs text-muted">
              <span className="h-1.5 w-1.5 rounded-full bg-lime-300 animate-pulse" /> Built on CoinGecko · SEC EDGAR · Solana
            </span>
          </Reveal>
          <Reveal delay={80} className="mx-auto mt-6 max-w-xl">
            <GeckoHero />
          </Reveal>
          <Reveal delay={160}>
            <h1 className="mt-6 font-display text-4xl font-extrabold leading-[1.05] tracking-tight md:text-6xl">
              Honest grades for <span className="text-lime-300">everything</span> you hold.
            </h1>
          </Reveal>
          <Reveal delay={240}>
            <p className="mx-auto mt-4 max-w-xl text-base text-muted md:text-lg">
              Crypto tokens and tokenized stocks on Solana, graded in plain English, with the reasons, the sources, and evidence of how similar grades did before.
            </p>
          </Reveal>
          <Reveal delay={320}>
            <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link href="/home" className="btn-lime w-full px-7 py-3.5 text-base sm:w-auto">
                Open the app →
              </Link>
              <Link href="/wallet" className="w-full rounded-full border border-line px-7 py-3.5 text-base font-semibold transition hover:border-lime-300 sm:w-auto">
                Grade my wallet
              </Link>
            </div>
            <a
              href={APK_URL}
              download
              className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-full border border-lime-300/40 bg-lime-300/10 px-7 py-3.5 text-base font-semibold text-lime-300 transition hover:bg-lime-300/20 sm:w-auto"
            >
              <AndroidIcon /> Download Android app
            </a>
            <p className="mt-3 text-xs text-muted">Free · read-only · not financial advice · Android app 1.1 MB</p>
          </Reveal>
        </div>
      </section>

      <div className="-mx-4">
        <Ticker />
      </div>

      {/* app preview */}
      <section className="py-16 md:py-24">
        <Reveal className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">Your portfolio, finally explained.</h2>
          <p className="mt-3 text-muted">One tap shows what each asset really is: how healthy, how risky, and why.</p>
        </Reveal>
        <div className="relative mt-12 flex items-end justify-center gap-4 overflow-x-clip md:gap-8">
          <div className="pointer-events-none absolute bottom-0 left-1/2 h-64 w-[80%] -translate-x-1/2 rounded-full bg-lime-500/20 blur-[90px]" />
          <Reveal delay={0} className="relative hidden sm:block">
            <Phone src="/landing/app-coin.jpg" alt="Coin page with a glowing price chart" className="rotate-[-5deg] translate-y-6" />
          </Reveal>
          <Reveal delay={120} className="relative">
            <Phone src="/landing/app-home.jpg" alt="GeckoFinance home screen" className="float-slow" />
          </Reveal>
        </div>
      </section>

      {/* features */}
      <section className="py-10 md:py-16">
        <Reveal className="mb-8 text-center">
          <h2 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">Everything in one place</h2>
        </Reveal>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 3) * 90}>
              <Link href={f.href} className="card group flex h-full flex-col p-6 transition hover:-translate-y-1 hover:border-lime-300/40">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-lime-300/10 text-lime-300 transition group-hover:bg-lime-300 group-hover:text-moss-950">
                  <f.Icon className="h-6 w-6" />
                </span>
                <h3 className="mt-5 font-display text-lg font-bold">{f.title}</h3>
                <p className="mt-2 flex-1 text-sm text-muted">{f.body}</p>
                <span className="mt-4 text-sm font-semibold text-lime-300">{f.cta} →</span>
              </Link>
            </Reveal>
          ))}
        </div>
      </section>

      {/* how it works */}
      <section className="py-16 md:py-24">
        <Reveal className="mb-10 text-center">
          <h2 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">How it works</h2>
        </Reveal>
        <div className="grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <Reveal key={s.n} delay={i * 120}>
              <div className="card-glow h-full p-6">
                <div className="num grid h-10 w-10 place-items-center rounded-full bg-lime-300 text-lg font-bold text-moss-950">{s.n}</div>
                <h3 className="mt-4 font-display text-xl font-bold">{s.t}</h3>
                <p className="mt-2 text-sm text-cream/75">{s.b}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* example grade */}
      <section className="grid items-center gap-10 py-10 md:grid-cols-2 md:py-16">
        <Reveal>
          <h2 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">
            Every number has a <span className="text-lime-300">reason</span>.
          </h2>
          <p className="mt-4 text-muted">
            No black-box scores. Each part of a grade comes with one plain sentence explaining it, and a sources panel showing exactly which data field it came from. If
            something can’t be measured, we say “not available” instead of guessing.
          </p>
          <Link href="/method" className="mt-6 inline-block text-sm font-semibold text-lime-300">
            How the grades work →
          </Link>
        </Reveal>
        <Reveal delay={120}>
          <div className="card p-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs uppercase tracking-widest text-muted">Example grade</div>
                <div className="font-display text-xl font-bold">A Solana token</div>
              </div>
              <div className="text-right">
                <div className="num text-4xl font-bold text-grade-amber">64</div>
                <div className="text-[11px] uppercase tracking-widest text-muted">Mixed</div>
              </div>
            </div>
            <div className="mt-5 space-y-4">
              {EXAMPLE.map((e) => (
                <div key={e.l}>
                  <div className="flex justify-between text-sm">
                    <span>{e.l}</span>
                    <span className="num text-muted">{e.v}</span>
                  </div>
                  <div className="mt-1.5 h-2 rounded-full bg-moss-800">
                    <div className={`h-2 rounded-full ${e.v >= 70 ? "bg-lime-300" : e.v >= 40 ? "bg-grade-amber" : "bg-grade-red"}`} style={{ width: `${e.v}%` }} />
                  </div>
                  <p className="mt-1 text-xs text-muted">{e.r}</p>
                </div>
              ))}
            </div>
            <p className="mt-5 text-[11px] text-muted">Illustration. Real grades use live data.</p>
          </div>
        </Reveal>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl py-16 md:py-24">
        <Reveal className="mb-8 text-center">
          <h2 className="font-display text-3xl font-extrabold tracking-tight md:text-4xl">Questions</h2>
        </Reveal>
        <div className="space-y-3">
          {FAQ.map((f, i) => (
            <Reveal key={f.q} delay={i * 60}>
              <details className="card group p-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {f.q}
                  <span className="icon-btn h-8 w-8 shrink-0 text-lime-300 transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm text-muted">{f.a}</p>
              </details>
            </Reveal>
          ))}
        </div>
      </section>

      {/* final CTA */}
      <section className="pb-6">
        <Reveal>
          <div className="card-glow relative overflow-hidden px-6 py-12 text-center md:py-16">
            <h2 className="font-display text-3xl font-extrabold tracking-tight md:text-5xl">Know what you really hold.</h2>
            <p className="mx-auto mt-3 max-w-md text-cream/75">Free, read-only, and honest about what it doesn’t know.</p>
            <Link href="/home" className="btn-lime mt-8 inline-block px-8 py-3.5 text-base">
              Open GeckoFinance →
            </Link>
            <div className="mt-4">
              <a href={APK_URL} download className="inline-flex items-center gap-2 text-sm font-semibold text-lime-300 hover:underline">
                <AndroidIcon /> Or get the Android app (.apk)
              </a>
              <p className="mx-auto mt-2 max-w-sm text-xs text-muted">
                Not from the Play Store yet, so Android will ask you to allow installs from your browser. That’s expected.
              </p>
            </div>
          </div>
        </Reveal>
      </section>
    </div>
  );
}

const APK_URL = "/GeckoFinance.apk";

function AndroidIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
      <path d="M17.6 9.48l1.84-3.18a.38.38 0 0 0-.66-.38l-1.87 3.23A11.4 11.4 0 0 0 12 8.15c-1.77 0-3.43.4-4.91 1l-1.87-3.23a.38.38 0 0 0-.66.38L6.4 9.48A10.8 10.8 0 0 0 1 18h22a10.8 10.8 0 0 0-5.4-8.52zM7 15.25a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5zm10 0a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5z" />
    </svg>
  );
}

function Phone({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    <div className={`relative w-[230px] md:w-[270px] rounded-[42px] border border-cream/10 bg-ink p-2.5 shadow-[0_30px_80px_rgba(0,0,0,0.7)] ${className}`}>
      <div className="absolute left-1/2 top-4 z-10 h-5 w-20 -translate-x-1/2 rounded-full bg-ink" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} className="block w-full rounded-[34px]" loading="lazy" />
    </div>
  );
}
