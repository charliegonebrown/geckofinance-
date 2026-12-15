# 3-minute demo video outline

**0:00–0:25 · Problem**
- Gecko intro plays (load the site with `?intro` to replay it).
- Voice-over: “Solana wallets now mix memecoins, DeFi tokens and tokenized Apple or Tesla shares. Price apps tell you what they’re worth, not what you’re holding. Most long-tail tokens die, and a tokenized stock can trade away from the real share.”

**0:25–0:50 · Connect wallet**
- Click *Grade my wallet* → connect Phantom.
- Show the table: each holding tagged *Crypto* or *Tokenized stock*, USD value, green/amber/red grade, top flags.
- Point at the summary card: “% of my portfolio in low-grade assets” and “Biggest risk”.

**0:50–1:50 · Token grade + backtest proof**
- Click a crypto token (a mid-cap and then a fresh memecoin for contrast).
- Walk the six bars: each has a one-line reason; FDV/market cap shows hidden supply; holder concentration shows “not available” when CoinGecko has no data (never invented).
- Open *Sources*: every number traced to its CoinGecko endpoint and field.
- Show the backtest callout: “tokens with this score: X% median 90-day return, Y% died”, then open `/backtest`: buckets, sample sizes, dead tokens counted as −100%, the verdict, and what was left out and why.

**1:50–2:40 · Tokenized stock grade + premium/discount**
- From the wallet (or `/stocks`) open an xStock.
- “Company quality 5/6” from SEC 10-K data: ROE, free cash flow, margin, retained earnings, split-adjusted EPS growth, soft P/E signal, each with its value.
- Token health: premium/discount vs the real share (source labelled), and the $1k / $10k exit check from on-chain liquidity; issuer shown.

**2:40–3:00 · Close**
- “GeckoFinance: honest grades for what you hold, with evidence. Built on CoinGecko’s on-chain and RWA APIs, SEC EDGAR, and Solana.”
- Show the footer: *Not financial advice* + “Data provided by CoinGecko”.
