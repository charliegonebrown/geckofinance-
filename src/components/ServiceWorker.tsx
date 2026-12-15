"use client";
import { useEffect } from "react";

/** Registers /sw.js so the app can be installed (and packaged as an Android app). */
export function ServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
