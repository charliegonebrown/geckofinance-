import { GradeView } from "./GradeView";

export default async function TokenPage({ params }: { params: Promise<{ mint: string }> }) {
  const { mint } = await params;
  return <GradeView mint={mint} />;
}
