import { topCoins, fearGreed } from "@/lib/markets";
import { errorResponse, json } from "@/lib/http";

export const maxDuration = 30;

export async function GET() {
  try {
    const [coins, fng] = await Promise.all([topCoins(30), fearGreed().catch(() => null)]);
    return json({ coins, fearGreed: fng, fetchedAt: new Date().toISOString() }, 300);
  } catch (e) {
    return errorResponse(e);
  }
}
