import { ResearchView } from "./ResearchView";

export const metadata = { title: "Research a company · GeckoFinance" };

export default async function ResearchPage({ searchParams }: { searchParams: Promise<{ ticker?: string }> }) {
  const { ticker } = await searchParams;
  const t = typeof ticker === "string" && /^[A-Za-z0-9.\-]{1,10}$/.test(ticker) ? ticker.toUpperCase() : "";
  return <ResearchView initialTicker={t} />;
}
