/** Synthetic fixtures shaped like the real API responses (field names from the docs). */

type F = { start?: string; end: string; val: number; accn: string; fy: number; fp: string; form: string; filed: string };

export function makeCompanyFacts({ strong }: { strong: boolean }) {
  const years = [2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025];
  const dur = (fn: (y: number, i: number) => number): F[] =>
    years.map((y, i) => ({ start: `${y}-01-01`, end: `${y}-12-31`, val: fn(y, i), accn: `acc-${y + 1}`, fy: y, fp: "FY", form: "10-K", filed: `${y + 1}-02-15` }));
  const inst = (fn: (y: number, i: number) => number): F[] =>
    years.map((y, i) => ({ end: `${y}-12-31`, val: fn(y, i), accn: `acc-${y + 1}`, fy: y, fp: "FY", form: "10-K", filed: `${y + 1}-02-15` }));
  const g = strong ? 1.1 : 0.97;
  const revenue = (_: number, i: number) => 1000e6 * Math.pow(1.08, i);
  const ni = (y: number, i: number) => (strong ? 0.2 : 0.03) * revenue(y, i);
  const equity = (y: number, i: number) => (strong ? 600e6 : 2000e6) * Math.pow(1.05, i);
  const eps = (_: number, i: number) => 2 * Math.pow(g, i);
  return {
    cik: 1,
    entityName: strong ? "Strong Co" : "Weak Co",
    facts: {
      "us-gaap": {
        Revenues: { units: { USD: dur(revenue) } },
        NetIncomeLoss: { units: { USD: dur(ni) } },
        StockholdersEquity: { units: { USD: inst(equity) } },
        RetainedEarningsAccumulatedDeficit: { units: { USD: inst((y, i) => (strong ? 0.8 : 0.2) * equity(y, i)) } },
        NetCashProvidedByUsedInOperatingActivities: { units: { USD: dur((y, i) => (strong ? 1.2 : 0.5) * ni(y, i) + (strong ? 0 : -60e6)) } },
        PaymentsToAcquirePropertyPlantAndEquipment: { units: { USD: dur((y, i) => 0.05 * revenue(y, i)) } },
        EarningsPerShareDiluted: { units: { "USD/shares": dur(eps) } },
        WeightedAverageNumberOfDilutedSharesOutstanding: { units: { shares: dur(() => 15e9) } },
        GrossProfit: { units: { USD: dur((y, i) => (strong ? 0.6 : 0.25) * revenue(y, i)) } },
        SellingGeneralAndAdministrativeExpense: { units: { USD: dur((y, i) => (strong ? 0.1 : 0.15) * revenue(y, i)) } },
        ResearchAndDevelopmentExpense: { units: { USD: dur((y, i) => 0.05 * revenue(y, i)) } },
        DepreciationDepletionAndAmortization: { units: { USD: dur((y, i) => 0.03 * revenue(y, i)) } },
        InterestExpense: { units: { USD: dur((y, i) => (strong ? 0.005 : 0.02) * revenue(y, i)) } },
        OperatingIncomeLoss: { units: { USD: dur((y, i) => (strong ? 0.28 : 0.05) * revenue(y, i)) } },
        LongTermDebtNoncurrent: { units: { USD: inst((y, i) => (strong ? 2 : 10) * ni(y, i)) } },
        Liabilities: { units: { USD: inst((y, i) => (strong ? 0.5 : 2.5) * equity(y, i)) } },
        TreasuryStockValue: { units: { USD: inst(() => 0) } },
        CashAndCashEquivalentsAtCarryingValue: { units: { USD: inst((y, i) => (strong ? 3 : 1) * ni(y, i)) } },
      },
    },
  };
}

export const MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN";
export const STOCK_MINT = "XsbEhLAtcf6HdfpFZ5xEMdqW8nfAvcsP5bdudRLJzJp";
export const NEW_IPO_MINT = "SPCXxcqXj6e5dJDVNovHN8744zkbTestFixtureMint";
export const OWNER = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";

export function tokenResponse(mint = MINT) {
  return {
    data: {
      id: `solana_${mint}`,
      type: "token",
      attributes: {
        address: mint,
        name: "Jupiter",
        symbol: "JUP",
        image_url: "https://example.com/jup.png",
        coingecko_coin_id: "jupiter-exchange-solana",
        total_supply: "9999979509.0",
        normalized_total_supply: "9999979509",
        price_usd: "0.5",
        fdv_usd: "5000000000",
        total_reserve_in_usd: "12000000",
        volume_usd: { h24: "40000000" },
        market_cap_usd: "1500000000",
      },
      relationships: { top_pools: { data: [{ id: "solana_POOL1", type: "pool" }] } },
    },
    included: [
      {
        id: "solana_POOL1",
        type: "pool",
        attributes: { address: "POOL1", name: "JUP / SOL", pool_created_at: "2024-01-31T15:00:00Z", reserve_in_usd: "8000000" },
      },
    ],
  };
}

export function infoResponse(mint = MINT, withHolders = true) {
  return {
    data: {
      id: `solana_${mint}`,
      type: "token",
      attributes: {
        address: mint,
        name: "Jupiter",
        symbol: "JUP",
        coingecko_coin_id: "jupiter-exchange-solana",
        gt_score: 92.6,
        holders: withHolders ? { count: 900000, distribution_percentage: { top_10: "41.2", "11_20": "6", "21_40": "4", rest: "48.8" }, last_updated: "2026-12-14T00:00:00Z" } : undefined,
        mint_authority: "no",
        freeze_authority: "no",
      },
    },
  };
}

export function poolsResponse() {
  return {
    data: [
      { id: "solana_POOL1", type: "pool", attributes: { address: "POOL1", name: "JUP / SOL", pool_created_at: "2024-01-31T15:00:00Z", reserve_in_usd: "8000000" } },
      { id: "solana_POOL2", type: "pool", attributes: { address: "POOL2", name: "JUP / USDC", pool_created_at: "2024-01-30T10:00:00Z", reserve_in_usd: "3000000" } },
    ],
  };
}

export function coinResponse() {
  return { id: "jupiter-exchange-solana", market_data: { ath: { usd: 2.0 }, ath_change_percentage: { usd: -75 }, market_cap: { usd: 1500000000 } } };
}
