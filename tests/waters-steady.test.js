import { describe, expect, it } from "vitest";
import { mapOf, worldState } from "@/lib/world";
import { GREEN_RADIUS, createGround } from "@/game/overworld-ground";
import { emptyProgress, recordResult, withBetaKept } from "@/lib/world-progress";
import pinned from "./fixtures/waters-map-2026-11.json";
import pinnedBanks from "./fixtures/waters-banks-2026-11.json";
import { waterById } from "@/lib/waters";

// The nation's waters stay where they are (the provinces and waters review, 2026-11-23): the same stops under the same
// ids, at the same places, Hazard's jetty, plaque and the Mere's shore unmoved, whatever the season's fair, the month's
// visitor at the Border Crossing, or what a player has open. Their ids and places are what a stop is known by.

const at = (y, m, d = 10) => ({ now: new Date(Date.UTC(y, m - 1, d)) });
// The waters there at launch, held still here. The waters that arrive later with their provinces (the owner,
// 2026-11-23; src/lib/waters.js `arrives`) are left out of these pictures, which they would otherwise join month by
// month, and are held still from their own month in tests/waters-arrivals.test.js.
const launch = (id) => !waterById(id)?.arrives;
const round = (p) => p && [Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10];
function picture(progress, options) {
  const ground = createGround(mapOf(worldState(progress, options)));
  return {
    stops: ground.waters.stops
      .filter((stop) => launch(stop.water))
      .map((stop) => ({ id: stop.id, bank: round(stop.bank), seat: round(stop.seat), ...(stop.plaque ? { plaque: round(stop.plaque) } : {}) }))
      .sort((a, b) => a.id.localeCompare(b.id)),
    shapes: ground.waters.shapes.filter((shape) => launch(shape.id)).map((shape) =>
      shape.kind === "lake" ? { id: shape.id, lobes: shape.lobes.map((l) => [round(l), Math.round(l.r * 10) / 10]) } : { id: shape.id, ends: [round(shape.points[0]), round(shape.points.at(-1))], n: shape.points.length }
    ),
    ground,
  };
}
const months = Array.from({ length: 26 }, (_, i) => {
  const y = 2026 + Math.floor((10 + i) / 12);
  const m = ((10 + i) % 12) + 1;
  return [`${y}-${String(m).padStart(2, "0")}`, at(y, m)];
});
// The bridges too, and which are covered (the boating network, 2026-11-23): a bridge that came and went with what a
// player has open would be a bridge some players drive over and others do not.
const strip = ({ stops, shapes, ground }) => ({ stops, shapes, bridges: ground.waters.bridges.filter((b) => launch(b.water)).map((b) => `${b.id}:${b.covered ? b.colorway : "plain"}`).sort() });
const first = strip(picture(emptyProgress(), at(2026, 11)));
// Every point, as main drew it before the waters were made steady (2026-11-23): nothing moved when this came in.
const r = (v) => Math.round(v * 100) / 100;
const detail = (ground) => ({
  shapes: ground.waters.shapes.filter((s) => launch(s.id)).map((s) => (s.kind === "lake" ? { id: s.id, lobes: s.lobes.map((l) => [r(l.x), r(l.z), r(l.r)]) } : { id: s.id, half: r(s.half), points: s.points.map((p) => [r(p.x), r(p.z)]) })),
  bridges: ground.waters.bridges.filter((b) => launch(b.water)).map((b) => [b.id, r(b.x), r(b.z), b.covered ? b.colorway : null]).sort(),
  // The jetty and the bridges' stops (the bank stops came after the pin, 2026-11-23, and are pinned on their own below).
  stops: ground.waters.stops.filter((s) => s.kind !== "bank" && launch(s.water)).map((s) => [s.id, r(s.bank.x), r(s.bank.z), ...(s.plaque ? [r(s.plaque.x), r(s.plaque.z)] : [])]).sort(),
});
// The Duckway's two bank stops (the owner, 2026-11-23), where they were first drawn: park, seat and cast.
const banks = (ground) =>
  ground.waters.stops
    .filter((s) => s.kind === "bank")
    .map((s) => [s.id, r(s.park.x), r(s.park.z), r(s.seat.x), r(s.seat.z), r(s.cast.x), r(s.cast.z)])
    .sort((a, b) => a[0].localeCompare(b[0]));
const { _note, ...asMainDrewThem } = pinned;
// The Duckway's upper bank stop may shift a little once an arriving water's fork has stood back from its bridge (the
// owner, 2026-11-27, for the Commons Cut's summer-fair crossing; measured to 2028: up to 1.2 m, its car up to 15 m
// along the same lane): its seat, bank and cast within 2 m of where they are pinned, its car within 30 m. Every other
// stop, bridge and point exactly.
const NUDGED = "duckway-bank-upper";
const within = (a, b, m) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= m;
const steadyStrip = (now, was) => {
  const nudged = (x) => ({ ...x, stops: x.stops.filter((stop) => stop.id !== NUDGED) });
  expect(nudged(now)).toEqual(nudged(was));
  const [n, w] = [now, was].map((x) => x.stops.find((stop) => stop.id === NUDGED));
  expect(Boolean(n), NUDGED).toBe(Boolean(w));
  if (n) for (const key of ["bank", "seat"]) expect(within(n[key], w[key], 2), `${NUDGED} ${key}`).toBe(true);
};
const steadyBanks = (now, was) => {
  expect(now.filter((b) => b[0] !== NUDGED)).toEqual(was.filter((b) => b[0] !== NUDGED));
  const [n, w] = [now, was].map((x) => x.find((b) => b[0] === NUDGED));
  expect(within([n[1], n[2]], [w[1], w[2]], 30), `${NUDGED} park`).toBe(true);
  expect(within([n[3], n[4]], [w[3], w[4]], 2), `${NUDGED} seat`).toBe(true);
  expect(within([n[5], n[6]], [w[5], w[6]], 2), `${NUDGED} cast`).toBe(true);
};

describe("the nation's waters", () => {
  it("have a jetty at the Mere and bridges on the Duckway", () => {
    expect(first.stops.map((s) => s.id)).toContain("mere-jetty");
    expect(first.stops.filter((s) => s.id.startsWith("duckway-bridge-")).length).toBeGreaterThan(0);
  });

  it("keep the Duckway two bridges to fish from, the Great Duck Race's checkpoints, and the network joined", () => {
    const ground = createGround(mapOf(worldState(emptyProgress(), at(2026, 11, 23))));
    expect(ground.waters.stops.filter((s) => s.water === "duckway" && s.kind === "bridge").length).toBeGreaterThanOrEqual(2);
    // Every channel of the Ring runs into water at both ends.
    for (const shape of ground.waters.shapes.filter((s) => s.ring)) expect(shape.joined, shape.id).toEqual([true, true]);
  });

  it("have the Duckway's two bank stops, an upper and a lower, where they are pinned", () => {
    const now = banks(createGround(mapOf(worldState(emptyProgress(), at(2026, 11, 23)))));
    expect(now.map((b) => b[0])).toEqual(["duckway-bank-lower", "duckway-bank-upper"]);
    expect(now).toEqual(pinnedBanks.banks);
  });

  it("cover crossings with the owner's covered bridge only where nobody fishes and the lane goes across, the same every month", () => {
    const covered = (ground) => ground.waters.bridges.filter((b) => b.covered && launch(b.water)).map((b) => `${b.id}:${b.colorway}`).sort();
    const now = createGround(mapOf(worldState(emptyProgress(), at(2026, 11, 23))));
    const fished = new Set(now.waters.stops.map((s) => s.id));
    // Covered only where it makes sense (the owner, 2026-11-24, replacing 2026-11-23's "the ways onto the island,
    // always"): never on the Duckway (the race's bridges and the lock), never where another lane meets the bridge, and
    // only on a lane that runs straight on and straight off. Since forks stand back from bridges (the owner,
    // 2026-11-24), Buttermilk Creek's crossing is a lane on its own and covered; Tumbleweed Wash's has the town's fork
    // close by and Cinder Run's a lane near its end, so they stay open. Since crossings are laid square (the owner,
    // 2026-11-27: planning doc bridges-review-2026-11-27), Cinder Run's lane is on its own past both portals, as Buttermilk
    // Creek's is, and the owner chose to cover it too.
    for (const bridge of now.waters.bridges.filter((b) => b.covered)) expect(bridge.water, bridge.id).not.toBe("duckway");
    for (const id of ["buttermilk-creek-bridge-17_-2", "cinder-run-bridge--19_2"]) expect(now.waters.bridges.find((b) => b.id === id)?.covered, id).toBe(true);
    for (const id of ["tumbleweed-wash-bridge-0_12"]) {
      expect(now.waters.bridges.find((b) => b.id === id)?.covered, id).toBe(false);
    }
    for (const bridge of now.waters.bridges.filter((b) => b.covered)) expect(fished.has(bridge.id), bridge.id).toBe(false);
    for (const [, options] of months) expect(covered(createGround(mapOf(worldState(emptyProgress(), options))))).toEqual(covered(now));
  });

  // A bridge lands on one lane, its fork well past its end (the owner, 2026-11-24: "does the bridge make sense when it
  // forks three different ways?"; the town's fork had stood on the end of Tumbleweed Wash's bridge), every month.
  it("keep every fork back from a bridge's ends, whatever the month", () => {
    for (const [month, options] of months) {
      const ground = createGround(mapOf(worldState(emptyProgress(), options)));
      // Over the launch waters; a water that arrives later keeps its lanes as they are (#341: nothing launched moves when it
      // arrives), so a fork by one of its bridges is the waterways work's to settle.
      for (const bridge of ground.waters.bridges.filter((b) => launch(b.water))) {
        for (const k of [bridge.first, bridge.last]) {
          const end = bridge.edge.points[k];
          const near = Math.min(...ground.junctions.map((j) => Math.hypot(j.x - end.x, j.z - end.z)));
          expect(near, `${month} ${bridge.id}`).toBeGreaterThan(12);
        }
      }
    }
  });

  // The Duckway rises clear of the lanes (the owner, 2026-11-24): no bridge over its spring, no lane near it.
  it("let the Duckway rise clear of every lane, with no bridge at its spring", () => {
    const ground = createGround(mapOf(worldState(emptyProgress(), at(2026, 11, 23))));
    const head = ground.waters.shapes.find((s) => s.id === "duckway").points[0];
    for (const edge of ground.roads) for (const p of edge.points || []) expect(Math.hypot(p.x - head.x, p.z - head.z)).toBeGreaterThan(12);
    for (const bridge of ground.waters.bridges.filter((b) => b.water === "duckway")) expect(Math.hypot(bridge.x - head.x, bridge.z - head.z), bridge.id).toBeGreaterThan(40);
  });

  it("are exactly as pinned, every river point and bridge (re-recorded for the boating network, and for straight crossings, the Duckway's spring and forks back from bridges 2026-11-24, by approval)", () => {
    expect(detail(createGround(mapOf(worldState(emptyProgress(), at(2026, 11, 23)))))).toEqual(asMainDrewThem);
  });

  for (const [month, options] of months) {
    it(`are the same in ${month}, whatever the fair and the visitor, with every fair green clear of the lanes`, () => {
      const now = picture(emptyProgress(), options);
      steadyStrip(strip(now), first);
      expect(detail(now.ground)).toEqual(asMainDrewThem);
      steadyBanks(banks(now.ground), pinnedBanks.banks);

      for (const green of now.ground.greens) expect(now.ground.distRoad(green.x, green.z), green.id).toBeGreaterThan(GREEN_RADIUS + 3);
    });
  }

  it("are the same whatever a player has open: papers, a beta player's kept provinces, the whole frontier", () => {
    steadyStrip(strip(picture(emptyProgress(), { ...at(2026, 11), papers: 3 })), first);
    let kept = emptyProgress();
    for (const id of ["fondant-hills:0", "windmill-canton:0", "pink-beak-atoll:0", "lunar-dairy:0"]) kept = recordResult(kept, id, 1, 1, 3).progress;
    kept = withBetaKept(kept, { days: ["2026-11-17"], today: "2026-11-21" });
    expect(kept.kept.ids.length).toBeGreaterThan(0);
    steadyStrip(strip(picture(kept, at(2026, 11))), first);
    const later = at(2028, 3);
    let all = emptyProgress();
    for (let r = 0; r < 16; r++) {
      const state = worldState(all, later);
      for (const province of state.provinces) if (province.state === "open") for (const poi of province.pois) if (poi.allStars === 0) for (const tier of [1, 2, 3]) all = recordResult(all, poi.id, tier, 1, 3).progress;
    }
    expect(worldState(all, later).all.every((p) => p.state === "open")).toBe(true);
    steadyStrip(strip(picture(all, later)), first);
  });
});
