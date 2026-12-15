import { NextResponse } from "next/server";
import { coinMood } from "@/lib/markets";
import { errorResponse, json } from "@/lib/http";

export const maxDuration = 30;

export async function GET(req: Request) {
  const u = new URL(req.url);
  const id = u.searchParams.get("id") ?? "";
  const name = (u.searchParams.get("name") ?? "").slice(0, 60);
  const symbol = (u.searchParams.get("symbol") ?? "").slice(0, 15);
  if (!/^[a-z0-9-]{2,80}$/.test(id)) return NextResponse.json({ error: "Bad coin id." }, { status: 400 });
  try {
    return json(await coinMood(id, name, symbol), 600);
  } catch (e) {
    return errorResponse(e);
  }
}
