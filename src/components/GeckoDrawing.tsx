"use client";

import { forwardRef } from "react";
import type { Frame, Scene } from "./gecko/engine";

export const BODY_FILL = "#C6E23C";
const BODY_EDGE = "#2E3A12";
const LEG_FILL = "#B2CF35";
const PATTERN = "#6F8A22";

/** Draws one frame of the gecko + wordmark (used by the intro and the landing page). */
export const GeckoDrawing = forwardRef<SVGTextElement, { scene: Scene; frame: Frame | null; left: number; right: number; tagline?: boolean }>(function GeckoDrawing(
  { scene, frame, left, right, tagline = true },
  textRef,
) {
  const { text } = scene;
  return (
    <>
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
          fontFamily="'Plus Jakarta Sans', 'Inter Display', Inter, system-ui, sans-serif"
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
        {tagline && <text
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
        </text>}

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
    </>
  );
});
