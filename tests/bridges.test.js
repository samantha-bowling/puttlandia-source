import { describe, expect, it } from "vitest";
import { mapOf, worldState, MAP_SCALE as S } from "@/lib/world";
import { BRIDGE_MODEL, ROAD_HALF_WIDTH, bridgeScale, createGround } from "@/game/overworld-ground";
import { emptyProgress, recordResult } from "@/lib/world-progress";
import { APPROVED_TERRAIN } from "@/lib/approved-terrain";

// The bridges against the lanes and the waters (the owner, 2026-11-27: planning doc bridges-review-2026-11-27). A lane
// goes over a river square to it, straight on and straight off its bridge; every bridge stands bank to bank; no lane
// runs on water off a deck; no landing is under or beside a deck; and away from its crossings a lane keeps its edge
// clear of the water. Every month to mid 2028, for a player with nothing open and one with everything.

const at = (month) => ({ now: new Date(`${month}-10T12:00:00Z`), extras: APPROVED_TERRAIN });
const months = ["2026-11", "2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05", "2027-06", "2027-07", "2027-08", "2027-09", "2027-10", "2027-11", "2027-12", "2028-06"];
let everything = emptyProgress();
for (let round = 0; round < 20; round++) {
  const state = worldState(everything, at("2028-01"));
  for (const province of state.all) if (province.state === "open") for (const poi of province.pois) if (poi.allStars === 0) for (const tier of [1, 2, 3]) everything = recordResult(everything, poi.id, tier, 1, 3).progress;
}
const players = [
  ["nothing open", emptyProgress()],
  ["everything open", everything],
];

// (The three left for later on 2026-11-27, the Millrace's, the Purl's and the Commons Cut's, were fixed the same day:
// the Millrace and the Purl re-laid before they arrive, and forks standing back over every water.)
const LATER = new Set();
const LATER_LANES = [];

const undirected = (a, b) => {
  const d = Math.abs(((a - b + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
  return Math.min(d, Math.PI - d);
};
const deck = (bridge) => {
  const scale = bridgeScale(bridge.span);
  const ux = Math.sin(bridge.yaw);
  const uz = Math.cos(bridge.yaw);
  return {
    half: (BRIDGE_MODEL.length * scale) / 2,
    width: (BRIDGE_MODEL.width * scale) / 2,
    along: (p) => (p.x - bridge.x) * ux + (p.z - bridge.z) * uz,
    side: (p) => (p.x - bridge.x) * uz - (p.z - bridge.z) * ux,
    end: (s, extra = 0) => ({ x: bridge.x + ux * s * ((BRIDGE_MODEL.length * scale) / 2 + extra), z: bridge.z + uz * s * ((BRIDGE_MODEL.length * scale) / 2 + extra) }),
  };
};

describe("bridges, lanes and waters", () => {
  for (const month of months) {
    for (const [who, progress] of players) {
      it(`${month}, ${who}: square crossings, bank to bank, every lane over water on a deck, landings clear, verges kept`, () => {
        const ground = createGround(mapOf(worldState(progress, at(month))));
        const { bridges, shapes, stops } = ground.waters;
        for (const bridge of bridges) {
          const d = deck(bridge);
          // Both ends of the deck on land.
          for (const s of [-1, 1]) {
            const end = d.end(s);
            expect(ground.outsideWaters(end.x, end.z), `${bridge.id} deck end`).toBeGreaterThan(0);
          }
          if (LATER.has(bridge.id)) continue;
          // Square to a river, give or take 40 degrees.
          const shape = shapes.find((w) => w.id === bridge.water);
          if (shape?.kind === "river") {
            let near = 0;
            shape.points.forEach((q, i) => {
              if (Math.hypot(q.x - bridge.x, q.z - bridge.z) < Math.hypot(shape.points[near].x - bridge.x, shape.points[near].z - bridge.z)) near = i;
            });
            const a = shape.points[Math.max(0, near - 1)];
            const b = shape.points[Math.min(shape.points.length - 1, near + 1)];
            expect(undirected(Math.atan2(b.x - a.x, b.z - a.z), bridge.yaw), `${bridge.id} across the river`).toBeGreaterThan((50 * Math.PI) / 180);
          }
          // The lane straight on and straight off: where it leaves the deck, within 15 degrees of it.
          const pts = bridge.edge.points;
          for (let k = 0; k < pts.length - 1; k++) {
            const [p, q] = [pts[k], pts[k + 1]];
            const out = (v) => Math.abs(d.along(v)) > d.half;
            if (out(p) !== out(q) && Math.abs(d.side(p)) < 20 * S) {
              expect(undirected(Math.atan2(q.x - p.x, q.z - p.z), bridge.yaw), `${bridge.id} lane off the deck`).toBeLessThan((15 * Math.PI) / 180);
            }
          }
          // No landing's jetty or berth on or beside the deck.
          for (const stop of stops.filter((s) => s.kind === "landing" || s.kind === "jetty")) {
            for (const p of [stop.shore, stop.berth].filter(Boolean)) {
              const onIt = Math.abs(d.along(p)) <= d.half && Math.abs(d.side(p)) <= d.width + 2 * S;
              expect(onIt, `${stop.id} by ${bridge.id}`).toBe(false);
            }
          }
        }
        // No twin decks: two bridges never overlap or stand side by side (the Purl's at3 and at3b, 2026-11-28). Lanes
        // that cross together share one deck; separate crossings of one water stand well apart.
        for (let i = 0; i < bridges.length; i++) {
          for (let j = i + 1; j < bridges.length; j++) {
            const [a, b] = [bridges[i], bridges[j]];
            const [da, db] = [deck(a), deck(b)];
            let touching = false;
            for (const t of [-1, -0.5, 0, 0.5, 1]) for (const u of [-1, 0, 1]) {
              const p = { x: b.x + Math.sin(b.yaw) * t * db.half + Math.cos(b.yaw) * u * db.width, z: b.z + Math.cos(b.yaw) * t * db.half - Math.sin(b.yaw) * u * db.width };
              if (Math.abs(da.along(p)) <= da.half + 3 * S && Math.abs(da.side(p)) <= da.width + 3 * S) touching = true;
            }
            expect(touching, `${a.id} and ${b.id} overlap or touch`).toBe(false);
            if (a.water === b.water) expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.id} and ${b.id} side by side`).toBeGreaterThan(12 * S);
          }
        }
        for (const road of ground.roads) {
          const later = LATER_LANES.includes(road.id);
          for (let k = 0; k < road.points.length; k++) {
            const p = road.points[k];
            const onDeck = bridges.some((bridge) => {
              const d = deck(bridge);
              return Math.abs(d.along(p)) <= d.half && Math.abs(d.side(p)) <= d.width;
            });
            // Over water only on a bridge.
            if (!later) expect(onDeck || ground.outsideWaters(p.x, p.z) > -0.5 * S, `${road.id} on the water off a deck`).toBe(true);
            // Off its crossings (a deck and its straight approach) and away from its ends, a lane's edge 5 m clear of the
            // water at least (laid 8 m clear wherever its ends and the greens leave room).
            const byCrossing = bridges.some((bridge) => {
              const d = deck(bridge);
              return Math.abs(d.along(p)) <= d.half + 16 * S && Math.abs(d.side(p)) <= 6 * S;
            });
            if (!later && !byCrossing && k > 1 && k < road.points.length - 2) {
              expect(ground.outsideWaters(p.x, p.z) - ROAD_HALF_WIDTH, `${road.id} beside the water`).toBeGreaterThan(5);
            }
          }
        }
      });
    }
  }
});
