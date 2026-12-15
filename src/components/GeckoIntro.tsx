"use client";

import { useEffect, useState } from "react";
import { GeckoSvg } from "./Gecko";

const WORD_A = "Gecko";
const WORD_B = "Finance";

/** Full-screen intro: a gecko crawls in, then the GeckoFinance wordmark appears. Shown once per session. */
export function GeckoIntro() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem("gf-intro") === "1";
      sessionStorage.setItem("gf-intro", "1");
    } catch {
      /* storage blocked: just show it */
    }
    if (new URLSearchParams(window.location.search).has("intro")) seen = false;
    if (seen) return;
    setShow(true);
    const t = setTimeout(() => setShow(false), 5100);
    return () => clearTimeout(t);
  }, []);

  if (!show) return null;
  const letters = [...WORD_A].map((c, i) => ({ c, i, accent: true })).concat([...WORD_B].map((c, i) => ({ c, i: i + WORD_A.length, accent: false })));

  return (
    <div className="intro" aria-hidden="false" role="dialog" aria-label="GeckoFinance intro" data-testid="intro">
      <div className="gecko-track">
        <div className="gecko-walker">
          <GeckoSvg className="w-full drop-shadow-[0_10px_30px_rgba(153,195,92,0.35)]" />
        </div>
      </div>
      <div className="relative flex flex-col items-center">
        <h1 className="wordmark" aria-label="GeckoFinance">
          {letters.map(({ c, i, accent }) => (
            <span key={i} style={{ animationDelay: `${2.5 + i * 0.07}s`, color: accent ? "var(--color-lime-300)" : "var(--color-cream)" }}>
              {c}
            </span>
          ))}
        </h1>
        <p className="tagline mt-4 text-muted text-sm tracking-[0.3em] uppercase">Honest grades for what you hold</p>
      </div>
      <button
        onClick={() => setShow(false)}
        className="absolute bottom-6 right-6 rounded-full border border-line px-4 py-1.5 text-xs text-muted hover:text-cream hover:border-lime-300 transition"
      >
        Skip
      </button>
    </div>
  );
}
