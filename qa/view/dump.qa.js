// Writes a handful of shaped holes for qa/view/shaped.html to draw: one of each kind worth looking at.
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { generateHole } from "@/game/generator";
import { composeHole } from "@/game/composer";

it("dumps shaped holes to look at", () => {
  const holes = [];
  const want = { pipe: 1, climb: 1, sidehill: 1, fork: 1 };
  for (let i = 0; i < 60 && Object.values(want).some((n) => n > 0); i++) {
    const hole = generateHole(`VIEW-${i}`, { layout: "route", band: i % 2 ? "feature" : "testing" });
    const fresh = (hole.tags || []).filter((tag) => want[tag] > 0);
    if (!fresh.length) continue;
    for (const tag of fresh) want[tag] -= 1;
    holes.push(hole);
  }
  // A hole for each kind of mechanism, through the signatures that use them.
  for (const id of ["milk-geyser", "phantom-walls", "tide-flats", "gear-turnstile", "maglev-magnet", "wave-machine", "raked-garden", "updraft", "tumbleweed", "log-flume", "marshmallow-banks"]) {
    const made = composeHole(`SIGNATURE-${id}`, { band: "testing", course: { version: 1, signature: { beat: id } } });
    if (made) holes.push({ ...made.hole, seed: made.hole.seed || id, par: made.rating.par, rating: made.rating, signature: id });
  }
  writeFileSync(new URL("../out/shaped-holes.json", import.meta.url), JSON.stringify(holes));
  console.log(holes.map((h) => `${h.signature || h.seed} ${h.shape} ${h.tags} ${h.pads.map((p) => p.y.toFixed(2)).join(",")}`).join("\n"));
}, 600000);
