import { CoinView } from "./CoinView";

export default async function CoinPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <CoinView id={id} />;
}
