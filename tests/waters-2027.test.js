import { describe, expect, it } from "vitest";
import { mapOf, worldState } from "@/lib/world";
import { createGround } from "@/game/overworld-ground";
import { BUILT_IN_FRONTIER_IDS, emptyProgress, recordResult } from "@/lib/world-progress";
import { APPROVED_TERRAIN } from "@/lib/approved-terrain";
import { WORLD_WATERS, outsideWater } from "@/lib/waters";
import { WATER_COURSES } from "@/lib/water-courses";
import { docksOf, waterRoute } from "@/game/overworld/boat";

// The May to December 2027 waters (the owner, 2026-11-25: the plan in planning doc waterways-2027-draft, its names, and a
// boat-only jetty where no lane everyone has comes near), and every dock rowed to by every kind of player: one with
// nothing open, one with everything, and a beta player who kept every built-in province (theirs on the map, with
// their lanes, before their months; only built-ins can be kept: src/lib/world-progress.js `kept`).

const at = (month) => ({ now: new Date(`${month}-10T12:00:00Z`), extras: APPROVED_TERRAIN });
const keptAll = { ...emptyProgress(), kept: { on: "2026-11-20", ids: [...BUILT_IN_FRONTIER_IDS] } };
let everything = emptyProgress();
for (let round = 0; round < 20; round++) {
  const state = worldState(everything, at("2028-01"));
  for (const province of state.all) if (province.state === "open") for (const poi of province.pois) if (poi.allStars === 0) for (const tier of [1, 2, 3]) everything = recordResult(everything, poi.id, tier, 1, 3).progress;
}
const players = { "nothing open": emptyProgress(), everything, "kept every province": keptAll };
const months = ["2026-11", "2027-01", "2027-03", "2027-05", "2027-06", "2027-07", "2027-08", "2027-09", "2027-10", "2027-11", "2027-12", "2028-03"];
const r = (v) => Math.round(v * 10) / 10;

describe("the 2027 waters", () => {
  it("arrive one a month from May to December, with their provinces", () => {
    const by = Object.fromEntries(WORLD_WATERS.filter((w) => w.arrives >= "2027-05" && w.arrives <= "2027-12").map((w) => [w.id, w.arrives]));
    expect(by).toEqual({
      "holding-pattern": "2027-05",
      "toasting-pond": "2027-06",
      "soggy-fen": "2027-07",
      "fen-creek": "2027-07",
      "tuesday-brook": "2027-08",
      "unclaimed-creek": "2027-09",
      moonpool: "2027-10",
      "the-purl": "2027-11",
      "sleigh-run": "2027-12",
    });
  });

  it("store a boat-only jetty only where no lane-side landing holds still for every player", () => {
    const boatOnly = Object.entries(WATER_COURSES).filter(([, c]) => c.boatOnly).map(([id]) => id).sort();
    // The north-east pair never has a lane every player shares; the Unclaimed Creek's lanes are the Midnight Shire's,
    // which shift with the province's paths, so it may land either way. The Millrace's is boat-only too since lanes keep
    // clear of the water (the owner, 2026-11-27: no lane passes it for a player with everything open in March 2027).
    // The Purl's too, re-laid the same day so lanes cross it squarely (it was boat-only for a new player already).
    expect(boatOnly).toEqual(expect.arrayContaining(["holding-pattern", "toasting-pond", "millrace"]));
    for (const id of boatOnly) expect(["holding-pattern", "toasting-pond", "unclaimed-creek", "millrace", "the-purl"], id).toContain(id);
  });
});

describe("every dock", () => {
  for (const [who, progress] of Object.entries(players)) {
    it(`is rowed to from Hazard's jetty in every month, for a player with ${who}`, () => {
      for (const month of months) {
        const ground = createGround(mapOf(worldState(progress, at(month))));
        const docks = docksOf(ground);
        const home = docks.find((d) => d.id === "mere-jetty");
        for (const dock of docks) if (dock !== home) expect(waterRoute(ground, home.berth, dock.berth), `${dock.id} in ${month}`).not.toBeNull();
      }
    });
  }

  it("at a boat-only jetty stands in the same place for every kind of player, its car at the nearest lane", () => {
    const place = {};
    for (const [who, progress] of Object.entries(players)) {
      for (const month of months.filter((m) => m >= "2027-05")) {
        const ground = createGround(mapOf(worldState(progress, at(month))));
        // (Stored boat-only: a landing can also be boat-only for one player alone, its car parked far off for them.)
        for (const dock of docksOf(ground).filter((d) => WATER_COURSES[d.water]?.boatOnly)) {
          const here = JSON.stringify([dock.bank, dock.seat, dock.berth].map((q) => [r(q.x), r(q.z)]));
          place[dock.id] ??= here;
          expect(here, `${dock.id} for ${who} in ${month}`).toBe(place[dock.id]);
          expect(dock.park, dock.id).toBeTruthy();
        }
      }
    }
    expect(Object.keys(place).sort()).toEqual(Object.entries(WATER_COURSES).filter(([, c]) => c.boatOnly).map(([id]) => `${id}-landing`).sort());
  });
});

describe("the waters and the map round them", () => {
  it("never run through a province's landmark, for any player, in any month", () => {
    for (const [who, progress] of Object.entries(players)) {
      for (const month of months) {
        const ground = createGround(mapOf(worldState(progress, at(month))));
        for (const mark of ground.landmarks) {
          for (const shape of ground.waters.shapes.filter((s) => WORLD_WATERS.find((w) => w.id === s.id)?.arrives >= "2027-05")) {
            expect(outsideWater(shape, mark.x, mark.z), `${mark.id} in ${shape.id} for ${who} in ${month}`).toBeGreaterThan(mark.radius);
          }
        }
      }
    }
  });

  it("park each landing's car where the car finds that landing, not another stop or a hole", () => {
    // As src/game/overworld/car.js finds what the car is beside: a green within NEAR_GREEN first, then the nearest stop.
    const NEAR_GREEN = 15;
    for (const [who, progress] of Object.entries(players)) {
      for (const month of months) {
        const ground = createGround(mapOf(worldState(progress, at(month))));
        for (const stop of ground.waters.stops.filter((s) => s.kind === "landing" && WORLD_WATERS.find((w) => w.id === s.water)?.arrives)) {
          const green = ground.greens.find((g) => Math.hypot(g.x - stop.park.x, g.z - stop.park.z) < NEAR_GREEN);
          expect(green?.id || null, `${stop.id} for ${who} in ${month}`).toBeNull();
          const nearest = ground.waters.stops.reduce((b, s) => (Math.hypot(s.park.x - stop.park.x, s.park.z - stop.park.z) < b.d ? { d: Math.hypot(s.park.x - stop.park.x, s.park.z - stop.park.z), id: s.id } : b), { d: Infinity, id: null });
          expect(nearest.id, `${stop.id} for ${who} in ${month}`).toBe(stop.id);
        }
      }
    }
  });
});

