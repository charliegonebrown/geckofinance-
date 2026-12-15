"use client";

import dynamic from "next/dynamic";

// Rendered client-side only: the button reads wallet state that doesn't exist on the server.
export const WalletButton = dynamic(async () => (await import("@solana/wallet-adapter-react-ui")).WalletMultiButton, {
  ssr: false,
  loading: () => <div className="h-9 w-32 sm:h-[42px] sm:w-40 rounded-full bg-moss-800 animate-pulse" />,
});
