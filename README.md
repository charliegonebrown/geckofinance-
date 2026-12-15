# GeckoFinance (TokenGrade)

**Connect your Solana wallet and get an honest quality and risk grade for everything you hold: crypto tokens _and_ tokenized stocks (xStocks etc.). Each crypto grade comes with backtest evidence of how similar scores performed.**

Built for the CoinGecko × Superteam **“Long Tail”** Solana hackathon, Trading & Financial Markets track.

> ⚠️ **Research and screening tool, not financial advice.** Grades summarise public data, can be wrong or stale, and know nothing about your situation. The app says this on every page.

Data provided by [CoinGecko](https://www.coingecko.com/en/api). Company financials from [SEC EDGAR](https://www.sec.gov/edgar).

![Intro](docs/screenshots/intro.jpg)

---

## What it does

| Page | What you get |
| --- | --- |
| `/` | **Landing page**: the gecko-tail logo (tap to watch it crawl), live price ticker, app preview, features, how it works, an example grade, FAQ. |
| `/home` | App home: market mood, Bitcoin, quick actions, mint search, top growing coins, top movers. |
| `/token/[mint]` | Auto-detects the asset type. **Crypto:** 0–100 grade from 6 components, each with a plain-English reason, a sources panel tracing every number to its CoinGecko field, and backtest evidence for the score bucket. **Tokenized stock:** company quality X/6 from SEC 10-Ks, premium/discount vs the real share, $1k/$10k exit check, issuer, holders. |
| `/wallet` | Connect Phantom/Solflare (or paste any address). Every SPL / Token-2022 holding is classified (tokenized stock vs crypto), priced and graded. Summary: % of portfolio in low-grade assets and the biggest risk. |
| `/stocks` | Every tokenized stock with a Solana mint (from CoinGecko’s RWA endpoints) with price, liquidity, volume, holders, issuer and a liquidity rating. |
| `/research` | Research **any US-listed company** (every ticker in SEC's list, thousands of companies): description, sector, the 6 business checks, the 11 lasting-edge checks, 10 years of key figures, and a valuation calculator where every assumption (growth, years, required return, long-term growth, safety cushion, shares, cash, debt, price) can be changed, with Careful/Base/Hopeful presets. Or enter a company's numbers yourself (any company, any country) and get the same checks on one year of data. |
| `/backtest` | Run the point-in-time backtest **in your browser with your own CoinGecko key** (Quick 40 / Standard 120 / Large 250 tokens, progress bar, cancel, download JSON). Published results from `data/backtest.json` show above it when present. The key is only used for that run and never stored on the server. |
| `/markets`, `/markets/[id]` | **Markets.** Each coin has its own page with a draggable price chart (1 day to 1 year), a community-mood bar, headlines and links. **Top crypto: news & mood.** Top 10 coins by market cap (stablecoins and wrapped copies skipped), today's Fear & Greed index (alternative.me), CoinGecko community sentiment votes per coin, the latest headlines per coin with a rough keyword tone (CoinGecko News API on paid plans; Cointelegraph/CoinDesk RSS on the free plan, labelled), and which coins move together (90-day daily-return correlations from CoinGecko price history). |
| `/method` | The scoring rules in plain English. |

Grades are colour-coded green / amber / red.

## Setup (judges: this is all you need)

```bash
git clone https://github.com/charliegonebrown/geckofinance-.git
cd geckofinance-
npm install
cp .env.example .env.local     # then put your CoinGecko key in it (free Demo key works)
npm run rwa-index              # one-time: builds data/rwa-index.json (tokenized-stock list), ~10 min on a Demo key
npm run dev                    # http://localhost:3000
```

The repo ships a committed `data/rwa-index.json` once it has been built, so judges can skip `npm run rwa-index`.

Environment variables (server-side only; nothing is exposed to the browser):

| Variable | Required | Notes |
| --- | --- | --- |
| `COINGECKO_API_KEY` | yes | Free **Demo** key or an Analyst+ **Pro** key. |
| `COINGECKO_PLAN` | no | `demo` (default): `api.coingecko.com`, `x-cg-demo-api-key` header, calls spaced for ~30/min. `pro`: `pro-api.coingecko.com`, `x-cg-pro-api-key`, adds top holders and the megafilter backtest universe. |
| `SOLANA_RPC_URL` | no | Defaults to the public mainnet RPC (rate-limited). A free Helius key (`https://mainnet.helius-rpc.com/?api-key=…`) is better for the wallet view. |
| `SEC_USER_AGENT` | no | Defaults to `TokenGrade odusanyaseyi73@gmail.com`, as SEC requires. |

Other commands:

```bash
npm test             # 38 unit + integration tests, Pro and Demo plans (mocked APIs, no key needed)
npm run rwa-index    # rebuilds data/rwa-index.json
npm run backtest     # regenerates data/backtest.json (Demo key: ~10–15 min; Pro: ~2–3k calls, ~5–8 min)
npm run build        # production build
```

**Deploy to Vercel:** import the repo, add `COINGECKO_API_KEY`, `COINGECKO_PLAN` (and optionally `SOLANA_RPC_URL`) in Project → Settings → Environment Variables, deploy. API routes set `maxDuration = 60`.

## How the CoinGecko API is used

All calls go through server-side API routes (`src/app/api/*`) via `src/lib/coingecko.ts`. Calls are spaced to about 8/second (Analyst allows 500/min), retried on 429, and cached in memory and in Next’s data cache (2 minutes to 6 hours depending on the endpoint).

| Endpoint | Used for |
| --- | --- |
| `GET /onchain/networks/solana/tokens/{address}?include=top_pools` | Price, FDV, market cap, total pool reserves (liquidity), 24h volume, CoinGecko coin id, top pools with `pool_created_at` |
| `GET /onchain/networks/solana/tokens/{address}/info` | Holder distribution (`holders.distribution_percentage.top_10`), holder count, mint/freeze authority, GT score |
| `GET /onchain/networks/solana/tokens/{address}/top_holders?holders=10` | Fallback for top-10 holder share when `/info` has no distribution (Pro plan only) |
| `GET /onchain/networks/solana/tokens/{address}/pools` | Earliest `pool_created_at` (token age) |
| `GET /onchain/networks/solana/pools/{pool}/ohlcv/day` | All-time-high fallback for unlisted tokens; daily price/volume history for the backtest (paged with `before_timestamp`, 6-month windows) |
| `GET /onchain/networks/solana/tokens/multi/{addresses}` | Batch prices/liquidity for wallet holdings and tokenized stocks (50 per call); token supply for the backtest |
| `GET /onchain/pools/megafilter` | Backtest universe on Pro: Solana pools sampled by pool age, with no liquidity filter so dead pools are included |
| `GET /onchain/networks/solana/pools` | Backtest universe on the free Demo plan (today's top pools by transactions and volume; survivorship-biased, labelled as such) |
| `GET /simple/price?ids={token ids}` | Fallback token price when a tokenized stock has no indexed Solana pool price (CoinGecko coin price, labelled) |
| `GET /coins/markets` | Top coins for the News & mood page |
| `GET /coins/{id}/market_chart` | 90 days of daily prices to work out which coins move together |
| `GET /news?coin_id=` | Per-coin headlines on paid plans |
| `GET /coins/{id}` | `market_data.ath`, `ath_change_percentage`, `market_cap` for listed tokens |
| `GET /rwas/markets?asset_type=stock` | List of tokenized stocks (the underlying stock, ticker, image) |
| `GET /rwas/{id}?tokens=true` | Each tokenized stock’s tokens with `platforms.solana` mint and `issuer_details` |

**Free Demo key vs Pro.** Everything works on a free Demo key, with these differences: requests are spaced for ~30/min; the wallet view grades the 4 largest crypto and 3 largest stock holdings per load (tap any other row to grade it); the tokenized-stock list comes from the `data/rwa-index.json` snapshot built by `npm run rwa-index`; the top-holders fallback is skipped; and the backtest universe is today's top pools instead of megafilter, so it understates deaths (the results page says so).

**Data that isn’t available, and what we did instead (no faked data):**

- **Holder concentration:** when CoinGecko returns no distribution or top holders, the component shows “not available” and is left out of the weighted average.
- **Underlying share reference price:** the RWA endpoints give the *tokenized* price only, with no reference price for the real share. The premium/discount and P/E rule use a public quote source (Yahoo Finance chart API, then Stooq as fallback), **labelled “not CoinGecko” in the UI and sources panel**.
- **Backing type:** not in the RWA endpoints, so the app shows “Not provided by CoinGecko’s API”.
- **Historical liquidity, holders and circulating supply:** not available point-in-time, so the backtest leaves those components out (see below).

## How Solana is used

- `@solana/wallet-adapter` (Phantom, Solflare) to get the connected public key. The wallet is read-only: nothing is signed.
- Holdings are read **server-side** with JSON-RPC `getTokenAccountsByOwner` for both the classic Token program and **Token-2022** (xStocks are Token-2022 mints), plus `getBalance` for native SOL (priced as wSOL).
- Mints are matched against CoinGecko’s RWA token list (`platforms.solana`) to decide **tokenized stock vs crypto**, then graded with the right method.

## Scoring

### Crypto tokens (0–100)

Weights and curves live in [`src/lib/config.ts`](src/lib/config.ts). Each component is 0–100 with a one-line reason. The overall grade is a weighted average over the components **that have data**.

| Component | Weight | Input (CoinGecko field) | Scoring |
| --- | --- | --- | --- |
| Liquidity depth | 25 | `total_reserve_in_usd` | log scale: $10k → 0, $1M → 70, $10M+ → 100 |
| Volume / market cap | 15 | `volume_usd.h24` ÷ `market_cap_usd` (FDV if no mcap) | 3–50% healthy; < 0.2% “almost no trading”; > 100% flagged as wash-trading-like |
| Token age | 15 | earliest `pool_created_at` | < 30 days flagged; 2 years+ → 100 |
| Holder concentration | 15 | `holders.distribution_percentage.top_10` | ≤ 20% → 100, 50% → 50, 90% → 0 |
| FDV / market cap | 15 | `fdv_usd` ÷ `market_cap_usd` | 1x → 100, 2x → 60, 5x → 20, 10x → 0 |
| Drawdown from ATH | 15 | `/coins` `ath_change_percentage`, else pool OHLCV max close | within 20% → 100, −80% → 25, −99% → 0 |

Mint and freeze authority are shown as flags, not scored. Green ≥ 70, amber 40–69, red < 40.

### Tokenized stocks

**Company quality X/6** from SEC EDGAR `companyfacts` (full-year 10-K values only; latest filing wins so restatements are used):

1. 5-year average ROE ≥ 15% (net income ÷ average equity)
2. Free cash flow (operating cash flow − capex) positive in ≥ 80% of years (up to 10)
3. Net margin ≥ 10% (latest fiscal year)
4. Retained earnings > 50% of shareholders’ equity
5. EPS growth ≥ 7%/yr over up to 10 years. **Split-adjusted:** newer 10-Ks restate older EPS; for years only in pre-split filings, the split factor is detected from overlapping periods.
6. *Valuation (soft):* P/E below its own 5-year median P/E

These rules came from the author’s own backtest of US stocks (2014–2026): profitability rules helped, while debt rules and DCF did not, so there is no DCF. Ticker → CIK via `https://www.sec.gov/files/company_tickers.json`. SEC requests are server-side, carry the required User-Agent, are spaced to < 10/second and cached for 24h.

**Company overview:** sector (mapped from the SEC SIC industry code in `data.sec.gov/submissions`), SEC industry, exchange, and a two-sentence description from Wikipedia (labelled as such).

**Buffett's rules of thumb (separate X/11 checklist):** from Mary Buffett & David Clark, *Warren Buffett and the Interpretation of Financial Statements*, computed from 10-K data (ratios = 5-year averages, debt tests = latest year): gross margin ≥ 40%; SG&A ≤ 30% of gross profit; R&D ≤ 30% of gross profit; depreciation ≤ 10% of gross profit; interest ≤ 15% of operating income; net margin ≥ 20%; EPS positive and rising over 10 years; long-term debt ≤ 4 years of net earnings; total liabilities ÷ (equity + treasury stock) < 0.80; more cash than debt; capex ≤ 25% of net earnings. Thresholds live in `BUFFETT` in `src/lib/config.ts`. Kept separate from the backtested 6/6 grade.

**Intrinsic value & margin of safety (info only, not scored):** two-stage discounted free cash flow. Start from the average of the last 3 years' free cash flow (10-K), grow at the split-adjusted EPS growth rate (capped at 15%) for 5 years, fade to 3% by year 10, then 3% forever, discount at 10%, add cash and subtract total debt from the latest 10-K balance sheet, divide by diluted shares. "Buy below" = intrinsic value × (1 − 30% margin of safety). All settings are in `DCF` in `src/lib/config.ts`. It is kept out of the X/6 grade because the author's own backtest found DCF didn't improve picks.

**Token health:** premium/discount of the token vs the underlying share; exit check for $1k and $10k (constant-product price-impact estimate from on-chain pool liquidity: good ≤ 1%, fair ≤ 3%, else poor); issuer and backing shown, not scored.

Display: “Company quality X/6” plus “Token health: premium/discount %, liquidity rating”. Green 5–6, amber 3–4, red 0–2.

## Backtest: method and limitations

Script: [`scripts/backtest.ts`](scripts/backtest.ts) → [`data/backtest.json`](data/backtest.json). Pure maths in [`src/lib/backtestCore.ts`](src/lib/backtestCore.ts) (unit-tested).

1. **Universe:** Solana pools from `/onchain/pools/megafilter` in pool-age bands (14 days to 18 months), sorted newest-first in each band, with **no liquidity or volume filter**, so pools that later died are included.
2. **Dates:** every 14 days over the last ~6 months.
3. **Point-in-time score:** at each date, only tokens trading then are scored, using only candles up to that date: token age, drawdown from the *prior* peak, and 7-day volume vs FDV.
4. **Outcomes:** 30- and 90-day forward returns from daily closes. A token that stops trading for 14+ days or loses 95%+ is **died = −100%**.
5. **Buckets** 0–20 … 80–100: median 30/90-day return, % that lost over 50%, % that died, sample size, plus the Spearman correlation and a plain verdict. If the score doesn’t predict anything, the page says so.

**Limitations:** liquidity, holder concentration and FDV/market cap have no historical series in the API, so the backtest score uses 3 of the 6 components; FDV uses today’s supply (small look-ahead if supply changed); the same token appears at several dates (observations are not independent); pools CoinGecko no longer indexes can’t be sampled; dates under 90 days old have no 90-day outcome yet.

> The repo ships with `data/backtest.json` in a “not run” state rather than made-up numbers. Run `npm run backtest` with your key and commit the result.

## Project layout

```
src/lib/config.ts        all weights and thresholds
src/lib/tokenScore.ts    pure crypto scoring
src/lib/tokenData.ts     CoinGecko on-chain data → crypto grade
src/lib/rwa.ts           CoinGecko RWA → Solana tokenized-stock index
src/lib/sec.ts           SEC EDGAR client (UA, rate limit, cache)
src/lib/secRules.ts      10-K series, split-adjusted EPS, 6 quality rules
src/lib/prices.ts        underlying share price (labelled non-CoinGecko)
src/lib/stockGrade.ts    tokenized-stock grade
src/lib/solana.ts        RPC holdings (Token + Token-2022 + SOL)
src/lib/portfolio.ts     wallet grading + summary
src/lib/backtestCore.ts  backtest maths
scripts/backtest.ts      backtest runner
tests/                   node:test suites with documented-shape fixtures
```

## Screenshots

The screenshots below were rendered with the test fixtures (mocked API responses), not live market data.

| Crypto token | Tokenized stock |
| --- | --- |
| ![Crypto](docs/screenshots/crypto.jpg) | ![Stock](docs/screenshots/stock.jpg) |

| Home | Coin |
| --- | --- |
| ![Home](docs/screenshots/home.jpg) | ![Coin](docs/screenshots/coin.jpg) |

## Demo video

Outline: [`docs/demo-video.md`](docs/demo-video.md).

## Attribution

- **Data provided by [CoinGecko](https://www.coingecko.com/en/api)** (on-chain/GeckoTerminal, coins and RWA endpoints).
- Company financials: **[SEC EDGAR](https://www.sec.gov/edgar)** XBRL companyfacts.
- Underlying share prices: Yahoo Finance chart API / Stooq (labelled in the app).
- The gecko is an original drawing made for this project.
