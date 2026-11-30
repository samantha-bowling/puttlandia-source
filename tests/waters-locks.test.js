import { describe, expect, it } from "vitest";
import { mapOf, worldState } from "@/lib/world";
import { createGround } from "@/game/overworld-ground";
import { emptyProgress, recordResult } from "@/lib/world-progress";
import { APPROVED_TERRAIN } from "@/lib/approved-terrain";
import { LOCK_MODEL, WORLD_WATERS, outsideWater } from "@/lib/waters";
import { docksOf, waterRoute } from "@/game/overworld/boat";

// The canal locks (the owner, 2026-11-24): one where a canal or channel meets a river (the Commons Cut and the Sound
// Channel), never anywhere else; drawn for everyone from the day its canal arrives, in the same place every month
// after; wholly on the canal, clear of the river it opens onto; and on the boat's way through, the gates open.

const at = (month) => ({ now: new Date(`${month}-10T12:00:00Z`), extras: APPROVED_TERRAIN });
const groundOf = (progress, month) => createGround(mapOf(worldState(progress, at(month))));
const locked = WORLD_WATERS.filter((w) => w.lock);
const months = ["2026-11", "2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-08", "2028-06"];
let everything = emptyProgress();
for (let round = 0; round < 20; round++) {
  const state = worldState(everything, at("2028-01"));
  for (const province of state.all) if (province.state === "open") for (const poi of province.pois) if (poi.allStars === 0) for (const tier of [1, 2, 3]) everything = recordResult(everything, poi.id, tier, 1, 3).progress;
}
const r = (v) => Math.round(v * 100) / 100;
// A point `s` metres along a river's line (negative: from its end), and its way there: as the waterside reads it.
const along = (shape, want) => {
  const pts = shape.points;
  let total = 0;
  for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
  const s = Math.max(0, Math.min(total, want < 0 ? total + want : want));
  let walked = 0;
  for (let i = 1; i < pts.length; i++) {
    const p = pts[i - 1];
    const q = pts[i];
    const len = Math.hypot(q.x - p.x, q.z - p.z);
    if (walked + len >= s || i === pts.length - 1) {
      const t = len ? Math.max(0, Math.min(1, (s - walked) / len)) : 0;
      return { x: p.x + (q.x - p.x) * t, z: p.z + (q.z - p.z) * t, ux: len ? (q.x - p.x) / len : 1, uz: len ? (q.z - p.z) / len : 0 };
    }
    walked += len;
  }
  return null;
};
const grounds = Object.fromEntries(months.flatMap((m) => [[`${m}/empty`, groundOf(emptyProgress(), m)], [`${m}/full`, groundOf(everything, m)]]));

describe("the canal locks", () => {
  it("are only on the Commons Cut and the Sound Channel", () => {
    expect(locked.map((w) => w.id).sort()).toEqual(["commons-cut", "sound-channel"]);
  });

  it("each stands from its canal's month, never before, in the same place whatever comes after or is open", () => {
    const place = {};
    for (const [key, ground] of Object.entries(grounds)) {
      const month = key.split("/")[0];
      const want = locked.filter((w) => w.arrives <= month).map((w) => `${w.id}-lock`).sort();
      expect(ground.waters.locks.map((l) => l.id).sort(), key).toEqual(want);
      for (const lock of ground.waters.locks) {
        const here = [r(lock.x), r(lock.z), r(lock.s), lock.face, lock.into];
        place[lock.id] ??= here;
        expect(here, `${lock.id} ${key}`).toEqual(place[lock.id]);
      }
    }
  });

  it("stand wholly on their canal, clear of every other water and every bridge, where they are drawn", () => {
    const ground = grounds["2028-06/full"];
    for (const lock of ground.waters.locks) {
      const canal = ground.waters.shapes.find((s) => s.id === lock.water);
      const into = ground.waters.shapes.find((s) => s.id === lock.into);
      const length = (LOCK_MODEL.length * 2 * canal.half * LOCK_MODEL.over) / LOCK_MODEL.span;
      expect(outsideWater(canal, lock.x, lock.z), lock.id).toBeLessThan(-canal.half * 0.8);
      // Both ends of the lock, along the canal, are clear of every other water.
      const drawn = along(canal, lock.s);
      for (const end of [-1, 1]) {
        const x = lock.x + drawn.ux * end * (length / 2);
        const z = lock.z + drawn.uz * end * (length / 2);
        for (const other of ground.waters.shapes) if (other !== canal) expect(outsideWater(other, x, z), `${lock.id} end ${end} in ${other.id}`).toBeGreaterThan(0);
      }
      // Drawn where it says it is (the waterside reads `s` along the canal's line), its gates (+z) toward the river.
      expect(Math.hypot(drawn.x - lock.x, drawn.z - lock.z), lock.id).toBeLessThan(0.01);
      const turn = Math.atan2(drawn.ux, drawn.uz) + lock.face;
      const gates = { x: lock.x + Math.sin(turn) * length, z: lock.z + Math.cos(turn) * length };
      const back = { x: lock.x - Math.sin(turn) * length, z: lock.z - Math.cos(turn) * length };
      expect(outsideWater(into, gates.x, gates.z), lock.id).toBeLessThan(outsideWater(into, back.x, back.z));
      // Near the mouth: no further back than a couple of the lock's own lengths past the river's edge.
      expect(outsideWater(into, lock.x, lock.z), lock.id).toBeLessThan(length * 2);
      for (const bridge of ground.waters.bridges) expect(Math.hypot(bridge.x - lock.x, bridge.z - lock.z), `${lock.id} by ${bridge.id}`).toBeGreaterThan(length + bridge.span / 2);
    }
  });

  it("are on the boat's way to the landings beyond them", () => {
    const ground = grounds["2027-04/empty"];
    const docks = docksOf(ground);
    const home = docks.find((d) => d.id === "mere-jetty");
    for (const lock of ground.waters.locks) {
      const canal = ground.waters.shapes.find((s) => s.id === lock.water);
      const dock = docks.find((d) => d.id === `${lock.water}-landing`);
      expect(dock, lock.id).toBeTruthy();
      const route = waterRoute(ground, home.berth, dock.berth);
      expect(route, lock.id).toBeTruthy();
      // The route passes through the lock: some leg of it comes within the canal's half width of the lock's middle.
      let nearest = Infinity;
      for (let i = 1; i < route.length; i++) {
        const a = route[i - 1];
        const b = route[i];
        const ex = b.x - a.x;
        const ez = b.z - a.z;
        const t = Math.max(0, Math.min(1, ((lock.x - a.x) * ex + (lock.z - a.z) * ez) / (ex * ex + ez * ez || 1)));
        nearest = Math.min(nearest, Math.hypot(a.x + ex * t - lock.x, a.z + ez * t - lock.z));
      }
      expect(nearest, lock.id).toBeLessThan(canal.half);
      // Through it along the canal, between the gates, not across its walls: the leg nearest the lock runs within 30
      // degrees of the canal's way there.
      const drawn = along(canal, lock.s);
      const legs = route.slice(1).map((b, i) => ({ a: route[i], b }));
      const near = legs.reduce((best, leg) => {
        const ex = leg.b.x - leg.a.x;
        const ez = leg.b.z - leg.a.z;
        const t = Math.max(0, Math.min(1, ((lock.x - leg.a.x) * ex + (lock.z - leg.a.z) * ez) / (ex * ex + ez * ez || 1)));
        const d = Math.hypot(leg.a.x + ex * t - lock.x, leg.a.z + ez * t - lock.z);
        return d < best.d ? { d, ex, ez } : best;
      }, { d: Infinity });
      const cos = Math.abs(near.ex * drawn.ux + near.ez * drawn.uz) / (Math.hypot(near.ex, near.ez) || 1);
      expect(cos, lock.id).toBeGreaterThan(Math.cos(Math.PI / 6));
    }
  });
});
