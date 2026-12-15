import { topCoins, coinLinks } from "@/lib/markets";
import { errorResponse, json } from "@/lib/http";

export const maxDuration = 60;

export async function GET() {
  try {
    const coins = await topCoins(10);
    return json(await coinLinks(coins), 3600);
  } catch (e) {
    return errorResponse(e);
  }
}
