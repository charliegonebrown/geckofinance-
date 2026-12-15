"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { buildScene, createSim, type Frame } from "../gecko/engine";
import { GeckoDrawing } from "../GeckoDrawing";

/** The gecko-tail "G" logo, resting, blinking now and then; tap Replay to watch it crawl in again. */
export function GeckoHero() {
  const scene = useMemo(() => buildScene(), []);
  const [frame, setFrame] = useState<Frame | null>(null);
  const [playing, setPlaying] = useState(false);
  const textRef = useRef<SVGTextElement>(null);
  const [textWidth, setTextWidth] = useState(scene.text.size * 6.2);
  const raf = useRef(0);

  // resting pose: run the simulation to the end instantly
  const rest = useMemo(() => {
    const sim = createSim(scene);
    while (!sim.done && sim.time < 20) sim.step(1 / 120);
    return sim.frame();
  }, [scene]);

  useEffect(() => {
    setFrame(rest);
    const measure = () => {
      const w = textRef.current?.getComputedTextLength?.();
      if (w && w > 0) setTextWidth(w);
    };
    measure();
    document.fonts?.ready.then(measure).catch(() => {});
  }, [rest]);

  // idle blink every few seconds
  useEffect(() => {
    if (playing) return;
    const id = setInterval(() => {
      const start = performance.now();
      const tick = (now: number) => {
        const t = (now - start) / 1000;
        const b = t < 0.18 ? Math.abs(1 - t / 0.09) : 1;
        setFrame((f) => (f ? { ...f, blink: b } : f));
        if (t < 0.18) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, 3800);
    return () => clearInterval(id);
  }, [playing]);

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const replay = () => {
    if (playing) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduced) return;
    setPlaying(true);
    const sim = createSim(scene);
    let last = performance.now();
    let acc = 0;
    const DT = 1 / 120;
    const loop = (now: number) => {
      acc += Math.min(0.05, (now - last) / 1000);
      last = now;
      while (acc >= DT) {
        sim.step(DT);
        acc -= DT;
      }
      setFrame(sim.frame());
      if (sim.done) setPlaying(false);
      else raf.current = requestAnimationFrame(loop);
    };
    raf.current = requestAnimationFrame(loop);
  };

  const { g, text } = scene;
  const left = g.cx - g.r - 18;
  const right = text.x + textWidth + 18;
  const top = 200;
  const bottom = text.baseline + 28;

  return (
    <div className="relative">
      <div className="overflow-hidden">
        <svg viewBox={`${left} ${top} ${right - left} ${bottom - top}`} className="w-full overflow-visible" role="img" aria-label="GeckoFinance logo: a gecko whose tail forms the G">
          <GeckoDrawing ref={textRef} scene={scene} frame={frame} left={left} right={right} tagline={false} />
        </svg>
      </div>
      <button
        onClick={replay}
        disabled={playing}
        className="mt-1 inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-xs text-muted transition hover:border-lime-300 hover:text-cream disabled:opacity-40"
      >
        <span aria-hidden>↻</span> {playing ? "Crawling…" : "Watch the gecko"}
      </button>
    </div>
  );
}
