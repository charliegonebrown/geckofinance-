import { test } from "node:test";
import assert from "node:assert/strict";
import { buildScene, createSim } from "../src/components/gecko/engine";

test("gecko crawls in, stops, and finishes with its tail curled into the G", () => {
  const scene = buildScene();
  const sim = createSim(scene);
  let stoppedAt = -1;
  let maxLeg = 0;
  while (!sim.done && sim.time < 15) {
    sim.step(1 / 120);
    if (sim.stopped && stoppedAt < 0) stoppedAt = sim.time;
    for (const l of sim.frame().legs) maxLeg = Math.max(maxLeg, Math.hypot(l.foot.x - l.hip.x, l.foot.y - l.hip.y));
  }
  assert.ok(sim.done, "animation finishes");
  assert.ok(stoppedAt > 2 && stoppedAt < 4.5, `crawl lasts a few seconds (${stoppedAt.toFixed(2)}s)`);
  assert.ok(maxLeg <= 26.01, "legs never stretch beyond their length");
  const f = sim.frame();
  assert.equal(f.textA, 1);
  assert.equal(f.textB, 1);
  // the tail tip ends at the inner end of the G's bar
  const tipTarget = scene.tailTarget.pts.at(-1)!;
  assert.ok(Math.abs(tipTarget.x - (scene.g.cx + scene.g.r * 0.38)) < 1 && Math.abs(tipTarget.y - scene.g.cy) < 1);
});
