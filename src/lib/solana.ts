/** Reads SPL token holdings (classic Token program and Token-2022) via Solana JSON-RPC. */

export const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
export const WSOL_MINT = "So11111111111111111111111111111111111111112";

export type Holding = { mint: string; amount: number; decimals: number; program: "token" | "token-2022" | "native" };

function rpcUrl() {
  return process.env.SOLANA_RPC_URL || "https://api.mainnet-beta.solana.com";
}

async function rpc<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(rpcUrl(), {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Solana RPC ${res.status}`);
  const j = await res.json();
  if (j.error) throw new Error(`Solana RPC error: ${j.error.message ?? JSON.stringify(j.error)}`);
  return j.result as T;
}

export async function getHoldings(owner: string): Promise<Holding[]> {
  const [classic, t22, sol] = await Promise.all([
    rpc<any>("getTokenAccountsByOwner", [owner, { programId: TOKEN_PROGRAM }, { encoding: "jsonParsed", commitment: "confirmed" }]),
    rpc<any>("getTokenAccountsByOwner", [owner, { programId: TOKEN_2022_PROGRAM }, { encoding: "jsonParsed", commitment: "confirmed" }]),
    rpc<any>("getBalance", [owner, { commitment: "confirmed" }]),
  ]);
  const byMint = new Map<string, Holding>();
  const add = (list: any[], program: Holding["program"]) => {
    for (const acc of list ?? []) {
      const info = acc?.account?.data?.parsed?.info;
      if (!info) continue;
      const amt = Number(info.tokenAmount?.uiAmountString ?? info.tokenAmount?.uiAmount ?? 0);
      if (!(amt > 0)) continue;
      const prev = byMint.get(info.mint);
      if (prev) prev.amount += amt;
      else byMint.set(info.mint, { mint: info.mint, amount: amt, decimals: info.tokenAmount?.decimals ?? 0, program });
    }
  };
  add(classic?.value, "token");
  add(t22?.value, "token-2022");
  const lamports = Number(sol?.value ?? 0);
  if (lamports > 0) {
    const prev = byMint.get(WSOL_MINT);
    if (prev) prev.amount += lamports / 1e9;
    else byMint.set(WSOL_MINT, { mint: WSOL_MINT, amount: lamports / 1e9, decimals: 9, program: "native" });
  }
  return [...byMint.values()];
}
