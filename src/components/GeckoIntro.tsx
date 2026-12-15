"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { buildScene, createSim, type Frame } from "./gecko/engine";
import { GeckoDrawing } from "./GeckoDrawing";


/**
 * Full-screen intro: a gecko crawls in, stops on top of the wordmark, and its tail curls into
 * the "G" of "GeckoFinance". Shown once per session (add ?intro to the URL to replay it).
 */
export function GeckoIntro() {
  const [show, setShow] = useState(false);
  const [fading, setFading] = useState(false);
  const scene = useMemo(() => buildScene(), []);
  const [frame, setFrame] = useState<Frame | null>(null);
  const textRef = useRef<SVGTextElement>(null);
  const [textWidth, setTextWidth] = useState(scene.text.size * 6.2);

  useEffect(() => {
    let seen = false;
    try {
      seen = sessionStorage.getItem("gf-intro") === "1";
      sessionStorage.setItem("gf-intro", "1");
    } catch {
      /* storage blocked: just show it */
    }
    const params = new URLSearchParams(window.location.search);
    if (params.has("intro") || params.has("introAt")) seen = false;
    if (seen) return;
    setShow(true);
  }, []);

  useEffect(() => {
    if (!show) return;
    const sim = createSim(scene);
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const seek = new URLSearchParams(window.location.search).get("introAt"); // freeze at a given second (screenshots)
    const DT = 1 / 120;
    if (reduced || seek) {
      const until = seek ? Number(seek) : 999;
      while (sim.time < until && !(reduced && sim.done)) sim.step(DT);
      setFrame(sim.frame());
      if (reduced) {
        const t = setTimeout(() => setFading(true), 1400);
        return () => clearTimeout(t);
      }
      return;
    }
    let raf = 0;
    let last = performance.now();
    let acc = 0;
    let fadeTimer: ReturnType<typeof setTimeout> | null = null;
    const loop = (now: number) => {
      acc += Math.min(0.05, (now - last) / 1000);
      last = now;
      while (acc >= DT) {
        sim.step(DT);
        acc -= DT;
      }
      setFrame(sim.frame());
      if (sim.done) {
        if (!fadeTimer) fadeTimer = setTimeout(() => setFading(true), 200);
      } else raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      if (fadeTimer) clearTimeout(fadeTimer);
    };
  }, [show, scene]);

  useEffect(() => {
    if (!fading) return;
    const t = setTimeout(() => setShow(false), 650);
    return () => clearTimeout(t);
  }, [fading]);

  // measure the wordmark once the font is ready, to frame the scene
  useEffect(() => {
    if (!show) return;
    const measure = () => {
      const w = textRef.current?.getComputedTextLength?.();
      if (w && w > 0) setTextWidth(w);
    };
    measure();
    document.fonts?.ready.then(measure).catch(() => {});
  }, [show]);

  if (!show) return null;
  const { g, text } = scene;
  const left = g.cx - g.r - 26;
  const right = text.x + textWidth + 26;
  const top = 196;
  const bottom = text.baseline + 108;
  const viewBox = `${left} ${top} ${right - left} ${bottom - top}`;

  return (
    <div
      className="fixed inset-0 z-[100] grid place-items-center overflow-hidden bg-moss-950 transition-opacity duration-500"
      style={{ opacity: fading ? 0 : 1 }}
      role="dialog"
      aria-label="GeckoFinance intro"
      data-testid="intro"
    >
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(700px 380px at 50% 52%, rgba(164,198,57,0.22), rgba(51,64,26,0.12) 45%, transparent 75%)" }}
      />
      <svg viewBox={viewBox} className="relative w-[min(94vw,980px)] overflow-visible" aria-hidden>

        <GeckoDrawing ref={textRef} scene={scene} frame={frame} left={left} right={right} />
      </svg>
      <button
        onClick={() => setFading(true)}
        className="absolute bottom-6 right-6 rounded-full border border-line px-4 py-1.5 text-xs text-muted transition hover:border-lime-300 hover:text-cream"
      >
        Skip
      </button>
    </div>
  );
}
