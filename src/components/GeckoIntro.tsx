"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { buildScene, createSim, type Frame } from "./gecko/engine";

const BODY_FILL = "#C6E23C";
const BODY_EDGE = "#2E3A12";
const LEG_FILL = "#B2CF35";
const PATTERN = "#6F8A22";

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
        <defs>
          <filter id="gk-shadow" x="-10%" y="-10%" width="120%" height="140%">
            <feDropShadow dx="0" dy="5" stdDeviation="4" floodColor="#000" floodOpacity="0.55" />
          </filter>
          <radialGradient id="gk-belly" cx="50%" cy="40%" r="70%">
            <stop offset="0%" stopColor="#DDF36A" />
            <stop offset="100%" stopColor={BODY_FILL} />
          </radialGradient>
        </defs>

        {/* wordmark: the tail is the G */}
        <text
          ref={textRef}
          x={text.x}
          y={text.baseline}
          fontSize={text.size}
          fontFamily="'Plus Jakarta Sans', Inter, system-ui, sans-serif"
          fontWeight={800}
          letterSpacing={-text.size * 0.035}
        >
          <tspan fill={BODY_FILL} opacity={frame?.textA ?? 0}>
            ecko
          </tspan>
          <tspan fill="#F4F8E9" opacity={frame?.textB ?? 0}>
            Finance
          </tspan>
        </text>
        <text
          x={(left + right) / 2}
          y={text.baseline + 62}
          textAnchor="middle"
          fontSize={text.size * 0.2}
          letterSpacing={text.size * 0.07}
          fill="#8D957F"
          fontFamily="Inter, system-ui, sans-serif"
          opacity={frame?.tag ?? 0}
        >
          HONEST GRADES FOR WHAT YOU HOLD
        </text>

        {frame && (
          <g filter="url(#gk-shadow)">
            {frame.legs.map((l, i) => (
              <g key={i}>
                <path d={`M${l.hip.x},${l.hip.y} L${l.knee.x},${l.knee.y}`} stroke={BODY_EDGE} strokeWidth={7.4} strokeLinecap="round" />
                <path d={`M${l.knee.x},${l.knee.y} L${l.foot.x},${l.foot.y}`} stroke={BODY_EDGE} strokeWidth={5.8} strokeLinecap="round" />
                <path d={`M${l.hip.x},${l.hip.y} L${l.knee.x},${l.knee.y}`} stroke={LEG_FILL} strokeWidth={5.6} strokeLinecap="round" />
                <path d={`M${l.knee.x},${l.knee.y} L${l.foot.x},${l.foot.y}`} stroke={LEG_FILL} strokeWidth={4.2} strokeLinecap="round" />
                {l.toes.map((t, j) => (
                  <g key={j}>
                    <path d={`M${l.foot.x},${l.foot.y} L${t.x},${t.y}`} stroke={LEG_FILL} strokeWidth={1.8} strokeLinecap="round" />
                    <circle cx={t.x} cy={t.y} r={1.9} fill="#DDF36A" stroke={BODY_EDGE} strokeWidth={0.6} />
                  </g>
                ))}
              </g>
            ))}
            <path d={frame.outline} fill="url(#gk-belly)" stroke={BODY_EDGE} strokeWidth={1.6} strokeLinejoin="round" />
            <path d={frame.ridge} fill="none" stroke="#E9FA9A" strokeWidth={1.6} strokeLinecap="round" opacity={0.45} />
            {frame.spots.map((s, i) => (
              <circle key={i} cx={s.p.x} cy={s.p.y} r={s.r} fill={PATTERN} opacity={0.75} />
            ))}
            {frame.bands.map((b, i) => (
              <path key={i} d={`M${b.a.x},${b.a.y} L${b.b.x},${b.b.y}`} stroke={PATTERN} strokeWidth={1.6} strokeLinecap="round" opacity={0.55} />
            ))}
            {frame.eyes.map((e, i) => (
              <g key={i}>
                <ellipse cx={e.p.x} cy={e.p.y} rx={e.r} ry={e.r * Math.max(0.12, frame.blink)} fill="#0A0B08" stroke={BODY_EDGE} strokeWidth={0.6} />
                {frame.blink > 0.5 && <circle cx={e.p.x + 1} cy={e.p.y - 1.1} r={1.05} fill="#F4F8E9" />}
              </g>
            ))}
          </g>
        )}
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
