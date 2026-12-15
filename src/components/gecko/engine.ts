/**
 * Procedural gecko for the intro. The head follows a winding path; every point of the spine
 * is the same path, a fixed distance behind (follow-the-leader), so the body and tail make the
 * S-shaped wave of a real lizard. Feet stay planted until the body has moved past them, then
 * step, with diagonal pairs (front-left + back-right, front-right + back-left) taking turns.
 * When the gecko stops, its tail curls into the "G" of the wordmark.
 */
export type V = { x: number; y: number };
const v = (x: number, y: number): V => ({ x, y });
const add = (a: V, b: V) => v(a.x + b.x, a.y + b.y);
const sub = (a: V, b: V) => v(a.x - b.x, a.y - b.y);
const mul = (a: V, k: number) => v(a.x * k, a.y * k);
const len = (a: V) => Math.hypot(a.x, a.y);
const norm = (a: V) => {
  const l = len(a) || 1;
  return v(a.x / l, a.y / l);
};
const lerp = (a: V, b: V, t: number) => v(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

// ---------------------------------------------------------------- path

type Poly = { pts: V[]; cum: number[]; total: number };

function catmull(points: V[], per = 28): V[] {
  const out: V[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    for (let k = 0; k < per; k++) {
      const t = k / per;
      const t2 = t * t;
      const t3 = t2 * t;
      out.push(
        v(
          0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
          0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
        ),
      );
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

function poly(pts: V[]): Poly {
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + len(sub(pts[i], pts[i - 1])));
  return { pts, cum, total: cum[cum.length - 1] };
}

/** Point and forward tangent at arc length u (extends straight beyond either end). */
function at(p: Poly, u: number): { p: V; t: V } {
  const { pts, cum, total } = p;
  if (u <= 0) {
    const t = norm(sub(pts[1], pts[0]));
    return { p: add(pts[0], mul(t, u)), t };
  }
  if (u >= total) {
    const t = norm(sub(pts[pts.length - 1], pts[pts.length - 2]));
    return { p: add(pts[pts.length - 1], mul(t, u - total)), t };
  }
  let lo = 0;
  let hi = cum.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (cum[m] <= u) lo = m;
    else hi = m;
  }
  const f = (u - cum[lo]) / (cum[hi] - cum[lo] || 1);
  return { p: lerp(pts[lo], pts[hi], f), t: norm(sub(pts[hi], pts[lo])) };
}

// ---------------------------------------------------------------- body shape

export const BODY = 104; // head tip to hips; the tail starts here
const FRONT_HIP = 34;
const BACK_HIP = 92;

function halfWidth(s: number, L: number): number {
  if (s < 2) return 3 + s * 1.5;
  if (s < 12) return 6 + (s - 2) * 0.38; // head widens to the eyes
  if (s < 18) return 9.8;
  if (s < 27) return 9.8 - ((s - 18) / 9) * 3; // neck
  if (s < 38) return 6.8 + ((s - 27) / 11) * 4.6; // shoulders
  if (s < 70) return 11.4 + Math.sin(((s - 38) / 32) * Math.PI) * 1.3; // belly
  if (s < BODY) return 11.4 - ((s - 70) / (BODY - 70)) * 3.6; // hips
  const x = (s - BODY) / (L - BODY);
  return 7.8 * Math.pow(1 - x, 0.9) + 1.1 * x + 1.2 * Math.sin(Math.PI * Math.min(1, x * 2.2)) * (1 - x); // fat gecko tail, tapering
}

// ---------------------------------------------------------------- scene

export type Scene = {
  path: Poly;
  L: number; // total body length
  tailTarget: Poly; // where the tail ends up (the "G")
  g: { cx: number; cy: number; r: number };
  text: { x: number; baseline: number; size: number };
  crawlEnd: number; // seconds
};

const G_START = (-40 * Math.PI) / 180;
const G_SWEEP = (320 * Math.PI) / 180;

export function buildScene(): Scene {
  const way = [
    v(-160, 395),
    v(-20, 405),
    v(150, 418),
    v(330, 402),
    v(470, 360),
    v(500, 300),
    v(420, 268),
    v(290, 292),
    v(170, 318),
    v(112, 290),
    v(150, 262),
    v(196, 250),
    v(244, 243),
    v(300, 240),
  ];
  const base = poly(catmull(way));
  // lateral wiggle (lateral undulation), fading out before the final pose
  const wig = base.pts.map((p, i) => {
    const u = base.cum[i];
    const fade = clamp((base.total - 150 - u) / 120) * clamp((u + 80) / 120);
    const j = Math.min(base.pts.length - 1, i + 1);
    const k = Math.max(0, i - 1);
    const t = norm(sub(base.pts[j], base.pts[k]));
    const n = v(-t.y, t.x);
    return add(p, mul(n, Math.sin(u / 26) * 7 * fade));
  });
  const path = poly(wig);

  // the "G": its top-right terminal sits just below-left of where the tail starts
  const r = 30;
  const tailBase = at(path, path.total - BODY);
  const S = add(tailBase.p, v(-15, 22));
  const cx = S.x - r * Math.cos(G_START);
  const cy = S.y - r * Math.sin(G_START);
  const gAt = (th: number) => v(cx + r * Math.cos(th), cy + r * Math.sin(th));
  const dS = norm(v(Math.sin(G_START), -Math.cos(G_START))); // direction of travel when th decreases
  const back = mul(tailBase.t, -1); // from the hips toward the tail
  const conn: V[] = [];
  const P0 = tailBase.p;
  const P1 = add(P0, mul(back, 14));
  const P2 = sub(S, mul(dS, 14));
  const P3 = S;
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const a = (1 - t) ** 3;
    const b = 3 * (1 - t) ** 2 * t;
    const c = 3 * (1 - t) * t * t;
    const d = t ** 3;
    conn.push(v(a * P0.x + b * P1.x + c * P2.x + d * P3.x, a * P0.y + b * P1.y + c * P2.y + d * P3.y));
  }
  const arc: V[] = [];
  for (let i = 1; i <= 80; i++) arc.push(gAt(G_START - (G_SWEEP * i) / 80));
  const end = gAt(G_START - G_SWEEP);
  const bar: V[] = [];
  for (let i = 1; i <= 8; i++) bar.push(v(end.x - (r * 0.62 * i) / 8, end.y));
  const tailTarget = poly([...conn, ...arc, ...bar]);
  const L = BODY + tailTarget.total;

  const size = (2 * r * 0.97) / 0.71; // cap height of the font ~0.71em matches the G
  return { path, L, tailTarget, g: { cx, cy, r }, text: { x: cx + r + 4, baseline: cy + r + 0.5, size }, crawlEnd: 0 };
}

// ---------------------------------------------------------------- simulation

type Leg = { s: number; side: 1 | -1; front: boolean; foot: V; from: V; to: V; t: number; stepping: boolean; group: 0 | 1 };

export type Frame = {
  outline: string;
  legs: { hip: V; knee: V; foot: V; toes: V[] }[];
  eyes: { p: V; r: number }[];
  spots: { p: V; r: number }[];
  bands: { a: V; b: V }[];
  ridge: string;
  textA: number; // "ecko" opacity
  textB: number; // "Finance" opacity
  tag: number; // tagline opacity
  blink: number; // 1 = open
};

export function createSim(scene: Scene) {
  const { path, L, tailTarget } = scene;
  let head = 0; // arc length of the head along the path
  let time = 0;
  let stoppedAt = -1;
  const legs: Leg[] = [
    { s: FRONT_HIP, side: 1, front: true, group: 0 },
    { s: FRONT_HIP, side: -1, front: true, group: 1 },
    { s: BACK_HIP, side: 1, front: false, group: 1 },
    { s: BACK_HIP, side: -1, front: false, group: 0 },
  ].map((l) => ({ ...l, foot: v(0, 0), from: v(0, 0), to: v(0, 0), t: 0, stepping: false })) as Leg[];

  const curl = (d: number) => {
    // 0..1 progress of the tail curling into the G, rolling from the tail base to the tip
    if (stoppedAt < 0) return 0;
    const start = stoppedAt + 0.25;
    return ease(clamp((time - start - (d / (L - BODY)) * 0.35) / 0.75));
  };

  function spine(s: number): { p: V; t: V } {
    const a = at(path, head - s);
    if (s <= BODY) return a;
    const d = s - BODY;
    const q = curl(d);
    if (q <= 0) return a;
    const b = at(tailTarget, d);
    // tangent of the target points from base toward the tip; the spine tangent points toward the head
    return { p: lerp(a.p, b.p, q), t: norm(lerp(a.t, mul(b.t, -1), q)) };
  }

  function idealFoot(l: Leg): V {
    const { p, t } = spine(l.s);
    const n = v(-t.y, t.x);
    const reach = l.front ? 11 : -3;
    const spread = l.front ? 20 : 22;
    return add(add(p, mul(t, reach)), mul(n, spread * l.side));
  }

  for (const l of legs) l.foot = idealFoot(l);

  function step(dt: number) {
    time += dt;
    if (head < path.total) {
      // stop-and-go darting: bursts of speed with brief pauses, slowing to a stop at the end
      const burst = 0.25 + 0.75 * Math.pow(Math.abs(Math.sin(time * 2.6)), 0.7);
      const remaining = path.total - head;
      const brake = clamp(remaining / 90, 0.12, 1);
      head = Math.min(path.total, head + 600 * burst * brake * dt);
      if (head >= path.total - 0.01) {
        head = path.total;
        stoppedAt = time;
      }
    }
    const moving = stoppedAt < 0;
    for (const l of legs) {
      const ideal = idealFoot(l);
      if (l.stepping) {
        l.t += dt / 0.07;
        if (l.t >= 1) {
          l.stepping = false;
          l.foot = l.to;
        } else l.foot = lerp(l.from, l.to, ease(l.t));
      } else {
        const far = len(sub(l.foot, ideal));
        const otherStepping = legs.some((o) => o.stepping && o.group !== l.group);
        const threshold = moving ? 12 : 3;
        // diagonal pairs alternate, but a foot that has fallen far behind steps anyway
        if ((far > threshold && !otherStepping) || far > 24) {
          const { t } = spine(l.s);
          l.stepping = true;
          l.t = 0;
          l.from = l.foot;
          l.to = moving ? add(ideal, mul(t, 9)) : ideal; // land a little ahead
        }
      }
    }
  }

  function frame(): Frame {
    const N = Math.ceil(L / 2);
    const left: V[] = [];
    const right: V[] = [];
    const centers: { p: V; t: V; n: V; s: number }[] = [];
    for (let i = 0; i <= N; i++) {
      const s = (i / N) * L;
      const { p, t } = spine(s);
      const n = v(-t.y, t.x);
      let w = halfWidth(s, L);
      if (s > BODY) {
        // as the tail curls, it thickens to the stroke weight of the other letters
        const d = s - BODY;
        const q = curl(d);
        if (q > 0) {
          const x = d / (L - BODY);
          const letter = 6.4 - 1.1 * x;
          w = w + (Math.max(letter, x < 0.08 ? w : letter) - w) * q;
        }
      }
      left.push(add(p, mul(n, w)));
      right.push(sub(p, mul(n, w)));
      centers.push({ p, t, n, s });
    }
    const tip = add(centers[0].p, mul(centers[0].t, 3.2));
    const f = (p: V) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    const outline = `M${f(tip)} L${left.map(f).join(" L")} L${right.reverse().map(f).join(" L")} Z`;

    const legsOut = legs.map((l) => {
      const { p, t } = spine(l.s);
      const n = v(-t.y, t.x);
      const hip = add(p, mul(n, halfWidth(l.s, L) * 0.7 * l.side));
      const a = 13;
      // never draw a leg longer than it can reach
      const reachVec = sub(l.foot, hip);
      const foot = len(reachVec) > 2 * a ? add(hip, mul(norm(reachVec), 2 * a)) : l.foot;
      const dVec = sub(foot, hip);
      const d = Math.min(len(dVec), 2 * a * 0.98);
      const dir = norm(dVec);
      const perp = v(-dir.y, dir.x);
      const h = Math.sqrt(Math.max(0, a * a - (d / 2) * (d / 2)));
      // elbows point backward on the front legs, knees forward on the back legs
      const want = l.front ? mul(t, -1) : t;
      const sign = perp.x * want.x + perp.y * want.y >= 0 ? 1 : -1;
      const knee = add(add(hip, mul(dir, d / 2)), mul(perp, h * sign));
      const out = norm(sub(foot, knee));
      const toes = [-62, -31, 0, 31, 62].map((deg) => {
        const r = (deg * Math.PI) / 180;
        const dd = v(out.x * Math.cos(r) - out.y * Math.sin(r), out.x * Math.sin(r) + out.y * Math.cos(r));
        return add(foot, mul(dd, 6.5));
      });
      return { hip, knee, foot, toes };
    });

    const eyeC = centers[Math.round((11 / L) * N)];
    const eyes = [1, -1].map((side) => ({ p: add(eyeC.p, mul(eyeC.n, 7.6 * side)), r: 3.6 }));

    const spots: Frame["spots"] = [];
    for (let s = 40; s <= 96; s += 9) {
      const c = centers[Math.round((s / L) * N)];
      spots.push({ p: add(c.p, mul(c.n, (s / 9) % 2 < 1 ? 4.2 : -4.2)), r: 2.1 });
    }
    const bands: Frame["bands"] = [];
    for (let s = BODY + 10; s < L - 12; s += 15) {
      const c = centers[Math.round((s / L) * N)];
      const w = halfWidth(s, L) * 0.8;
      bands.push({ a: add(c.p, mul(c.n, w)), b: sub(c.p, mul(c.n, w)) });
    }
    const ridgePts = centers.filter((c) => c.s > 16 && c.s < BODY + 30).map((c) => c.p);
    const ridge = `M${ridgePts.map(f).join(" L")}`;

    const since = stoppedAt < 0 ? -1 : time - stoppedAt;
    const textA = since < 0 ? 0 : clamp((since - 0.75) / 0.45);
    const textB = since < 0 ? 0 : clamp((since - 1.05) / 0.5);
    const tag = since < 0 ? 0 : clamp((since - 1.6) / 0.5);
    const blinkT = since - 1.9;
    const blink = blinkT > 0 && blinkT < 0.18 ? Math.abs(1 - blinkT / 0.09) : 1;
    return { outline, legs: legsOut, eyes, spots, bands, ridge, textA, textB, tag, blink };
  }

  return {
    step,
    frame,
    get done() {
      return stoppedAt >= 0 && time - stoppedAt > 2.4;
    },
    get stopped() {
      return stoppedAt >= 0;
    },
    get time() {
      return time;
    },
  };
}
