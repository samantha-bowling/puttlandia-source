import { describe, expect, it } from "vitest";
import { mapOf, worldState } from "@/lib/world";
import { emptyProgress } from "@/lib/world-progress";
import { createGround } from "@/game/overworld-ground";
import { atSameGreen, greenIdOf } from "@/lib/green-ids";
import { BACK_LEGS_FIXED, arrivesAt, atBackPlace, dealRound, deliver, drove, finish, goodTimeFor, legsFor, needsFloor, roundOf, signFor } from "@/rpg/pastimes/deliveries";
import { placesFrom } from "@/rpg/ui/Deliveries";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { november } from "./world-helpers.js";

// A back place (`<province>:3` to `:5`) is delivered at the green that holds it (owner, 2026-11-26, option b): the map
// knows a green by its front place's id, so the ground resolves a back place to it for its pin, its route and "Drive me
// to", and a round's stop there is delivered when the car pulls up at that green. Dealt rounds do not change.

const DAY = "2026-12-04";
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 99, step: "done", done: true, at: DAY } } });
const ground = createGround(mapOf(worldState(emptyProgress(), november)));
// The map's errands as the layer is given them (src/routes/world.jsx, src/game/overworld.js), on the bare ground.
const errands = {
  whereIs: (target) => ground.whereIs(target),
  wayLength(from, target) {
    const points = from && ground.routeTo({ x: from.x, z: from.z }, target);
    if (!points?.length) return null;
    let length = Math.hypot(points[0].x - from.x, points[0].z - from.z);
    for (let i = 1; i < points.length; i++) length += Math.hypot(points[i].x - points[i - 1].x, points[i].z - points[i - 1].z);
    return length;
  },
};

describe("a place's green by its id", () => {
  it("is its own for a front place and the championship, the front place's for a back one", () => {
    expect(greenIdOf("fondant-hills:0")).toBe("fondant-hills:0");
    expect(greenIdOf("fondant-hills:2")).toBe("fondant-hills:2");
    expect(greenIdOf("fondant-hills:3")).toBe("fondant-hills:0");
    expect(greenIdOf("fondant-hills:4")).toBe("fondant-hills:1");
    expect(greenIdOf("fondant-hills:5")).toBe("fondant-hills:2");
    expect(greenIdOf("fondant-hills:boss")).toBe("fondant-hills:boss");
    expect(greenIdOf("harvest-fair-2026:4")).toBe("harvest-fair-2026:1");
    expect(greenIdOf("town")).toBe("town");
    expect(atSameGreen("pink-beak-atoll:5", "pink-beak-atoll:2")).toBe(true);
    expect(atSameGreen("pink-beak-atoll:5", "pink-beak-atoll:1")).toBe(false);
    expect(atSameGreen("pink-beak-atoll:5", "lunar-dairy:2")).toBe(false);
  });
});

describe("a back place on the map", () => {
  it("resolves to its green's stop: the same pin, the same route, the same set-down", () => {
    for (const province of ["fondant-hills", "windmill-canton", "pink-beak-atoll", "lunar-dairy"]) {
      for (const back of [3, 4, 5]) {
        const id = `${province}:${back}`;
        const front = { kind: "poi", id: `${province}:${back - 3}` };
        const at = ground.whereIs({ kind: "poi", id });
        expect(at, id).not.toBeNull();
        expect(at).toEqual(ground.whereIs(front));
        expect(ground.stopAt({ kind: "poi", id })).toEqual(ground.stopAt(front));
        const route = ground.routeTo(ground.townGate, { kind: "poi", id });
        expect(route?.length, id).toBeGreaterThan(1);
        expect(route).toEqual(ground.routeTo(ground.townGate, front));
        expect(errands.wayLength(ground.townGate, { kind: "poi", id })).toBe(errands.wayLength(ground.townGate, front));
      }
    }
    // Still nowhere for a place the map does not have.
    expect(ground.whereIs({ kind: "poi", id: "nowhere:4" })).toBeNull();
    expect(ground.routeTo(ground.townGate, { kind: "poi", id: "nowhere:4" })).toBeNull();
  });
});

describe("a round with a back place on it", () => {
  const round = {
    no: 1,
    day: DAY,
    stops: [
      { n: "01", target: { kind: "poi", id: "fondant-hills:4" }, who: "baker", fragile: false },
      { n: "02", target: { kind: "poi", id: "windmill-canton:0" }, who: "miller", fragile: false },
      { n: "03", target: { kind: "town" }, who: "editor", fragile: false },
      { n: "04", target: { kind: "poi", id: "pink-beak-atoll:5" }, who: "cake", fragile: true },
    ],
  };
  const signed = (target = 0) => signFor(playing(), { today: DAY, round, target });

  it("is delivered at the green that holds it, and nowhere else", () => {
    const back = round.stops[0].target;
    // The map reports a green by its front place's id.
    expect(arrivesAt({ kind: "poi", id: "fondant-hills:1" }, back)).toBe(true);
    expect(arrivesAt({ kind: "poi", id: "fondant-hills:4" }, back)).toBe(true);
    for (const other of ["fondant-hills:0", "fondant-hills:2", "fondant-hills:boss", "windmill-canton:1"]) expect(arrivesAt({ kind: "poi", id: other }, back), other).toBe(false);
    expect(arrivesAt({ kind: "town" }, back)).toBe(false);
    expect(arrivesAt({ kind: "town" }, { kind: "town" })).toBe(true);
    expect(arrivesAt(null, back)).toBe(false);
    // A front place is still delivered only at its own green.
    expect(arrivesAt({ kind: "poi", id: "windmill-canton:0" }, round.stops[1].target)).toBe(true);
    expect(arrivesAt({ kind: "poi", id: "windmill-canton:3" }, round.stops[1].target)).toBe(true);
    expect(arrivesAt({ kind: "poi", id: "windmill-canton:1" }, round.stops[1].target)).toBe(false);
  });

  it("can be finished: pulling up at each stop's green delivers it", () => {
    let state = signed(300);
    for (const stop of round.stops) {
      // The green the car pulls up at, as the map would say: the stop's green's front id.
      const near = stop.target.kind === "poi" ? { kind: "poi", id: greenIdOf(stop.target.id) } : stop.target;
      const here = roundOf(state, DAY).stops.find((s) => !roundOf(state, DAY).done.includes(s.n) && arrivesAt(near, s.target));
      expect(here?.n).toBe(stop.n);
      state = deliver(state, { today: DAY, n: here.n });
    }
    state = drove(state, { today: DAY, secs: 120 });
    const done = finish(state, { today: DAY });
    expect(done).not.toBeNull();
    expect(done.judged.inTime).toBe(true);
  });

  it("counts every stop in the good time, back places included", () => {
    const legs = legsFor(round, errands, ground.townGate);
    expect(legs).toHaveLength(round.stops.length);
    for (const leg of legs) expect(Number.isFinite(leg)).toBe(true);
    // Without the back places (as before they had a pin) the target was shorter.
    const front = { ...round, stops: round.stops.filter((s) => !atBackPlace(s.target)) };
    expect(goodTimeFor(legs)).toBeGreaterThan(goodTimeFor(legsFor(front, errands, ground.townGate)));
  });

  it("dealt before the fix is judged against a floor at the finish: never shorter, only up to the cutoff, and no join undoes it", () => {
    expect(atBackPlace(round.stops[0].target)).toBe(true);
    expect(atBackPlace(round.stops[1].target)).toBe(false);
    expect(atBackPlace(round.stops[2].target)).toBe(false);
    expect(BACK_LEGS_FIXED).toBe("2026-11-27");
    const frontOnly = { ...round, stops: round.stops.filter((s) => !atBackPlace(s.target)) };
    // All four delivered, 150 seconds on the road, on `day`.
    const finishedOn = (day, target, stops = round) => {
      let state = signFor(playing(), { today: day, round: { ...stops, day }, target });
      for (const stop of stops.stops) state = deliver(state, { today: day, n: stop.n });
      return drove(state, { today: day, secs: 150 });
    };
    // Only a round with a back place, dealt on or before the cutoff.
    expect(needsFloor({ ...round, day: DAY })).toBe(false); // DAY is after the cutoff
    expect(needsFloor({ ...round, day: "2026-11-26" })).toBe(true);
    expect(needsFloor({ ...round, day: BACK_LEGS_FIXED })).toBe(true);
    expect(needsFloor({ ...round, day: "2026-11-28" })).toBe(false);
    expect(needsFloor({ ...frontOnly, day: "2026-11-26" })).toBe(false);
    expect(needsFloor({ ...round, day: "2026-11-26", prologue: true })).toBe(false);
    expect(needsFloor(null)).toBe(false);

    const DEALT = "2026-11-26";
    const short = finishedOn(DEALT, 120);
    // No floor, or a shorter one: judged against its own 120, so not in time.
    for (const floor of [0, 60, 120, NaN, undefined]) {
      const out = finish(short, { today: DEALT, floor });
      expect(out.goodTime, String(floor)).toBe(120);
      expect(out.judged.inTime).toBe(false);
    }
    // A longer floor: judged against it, and in time. The record's own target is not changed.
    const floored = finish(short, { today: DEALT, floor: 180.4 });
    expect(floored.goodTime).toBe(180);
    expect(floored.judged.inTime).toBe(true);
    expect(floored.state.deliveries.round.target).toBe(120);
    // The floor worked out from Puttington's gate with every leg is longer than one without the back places.
    const floor = goodTimeFor(legsFor(round, errands, ground.townGate).filter(Number.isFinite));
    expect(floor).toBeGreaterThan(goodTimeFor(legsFor(frontOnly, errands, ground.townGate)));
    // A round dealt after the cutoff is judged against its own target, whatever floor is passed.
    const later = "2026-11-28";
    const after = finish(finishedOn(later, 120), { today: later, floor: 600 });
    expect(after.goodTime).toBe(120);
    expect(after.judged.inTime).toBe(false);
    // A round with no back place is never floored.
    const plain = finish(finishedOn(DEALT, 120, frontOnly), { today: DEALT, floor: 600 });
    expect(plain.goodTime).toBe(120);
    // A join with a copy holding a shorter target (the join keeps the smaller) cannot undo it: the floor is worked out
    // at the finish, never stored.
    const longer = finishedOn(DEALT, 400);
    const joined = sanitizeMinistry(mergeMinistry(sanitizeMinistry(longer), sanitizeMinistry(short)));
    expect(joined.deliveries.round.target).toBe(120);
    expect(finish(joined, { today: DEALT, floor: 180 })).toMatchObject({ goodTime: 180, judged: { inTime: true } });
  });
});

describe("dealt rounds", () => {
  const PLACES = [{ kind: "town" }, ...["fondant-hills", "windmill-canton", "cinder-parish"].flatMap((p) => [0, 1, 2, 3, 4, 5].map((i) => ({ kind: "poi", id: `${p}:${i}` })))];

  it("are unchanged: the same seed deals the same stops, back places and all", () => {
    const stops = (seed, n, parcels) => dealRound({ seed, day: DAY, n, places: PLACES, parcels }).stops.map((s) => [s.n, s.target.kind === "town" ? "town" : s.target.id, s.who, s.fragile]);
    expect(stops("device-a", 0, 3)).toEqual([
      ["01", "fondant-hills:1", "librarian", false],
      ["02", "cinder-parish:1", "baker", false],
      ["03", "windmill-canton:4", "organist", false],
      ["04", "town", "cake", true],
    ]);
    expect(stops("device-b", 1, 3)).toEqual([
      ["01", "cinder-parish:2", "miller", false],
      ["02", "town", "cobbler", false],
      ["03", "windmill-canton:3", "organist", false],
      ["04", "fondant-hills:5", "teapot", true],
    ]);
    expect(stops("device-a", 2, 6)).toEqual([
      ["01", "windmill-canton:5", "beekeeper", false],
      ["02", "fondant-hills:2", "captain", false],
      ["03", "cinder-parish:1", "organist", false],
      ["04", "town", "botanist", false],
      ["05", "windmill-canton:2", "twins", false],
      ["06", "windmill-canton:3", "miller", false],
      ["07", "windmill-canton:0", "teapot", true],
    ]);
    expect(dealRound({ seed: "device-a", day: DAY, n: 0, places: PLACES })).toEqual(dealRound({ seed: "device-a", day: DAY, n: 0, places: PLACES }));
  });

  it("still go to back places by their own id (the manifest says the hole)", () => {
    const world = { provinces: [{ state: "open", pois: [0, 1, 2, 3, 4, 5].map((i) => ({ id: `p:${i}`, state: "open" })).concat({ id: "p:boss", boss: true, state: "open" }) }] };
    expect(placesFrom(world)).toEqual([{ kind: "town" }, ...[0, 1, 2, 3, 4, 5].map((i) => ({ kind: "poi", id: `p:${i}` }))]);
  });
});
