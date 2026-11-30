import { describe, expect, it } from "vitest";
import { emptyMinistry, mergeMinistry } from "@/lib/ministry-record";
import { emptySave, mergeSaves, sanitizeSave, withDayClaim } from "@/lib/save";
import { claimedCoins } from "@/economy/wallet";
import { DAILY_SOURCES, DELIVERY_PAY } from "@/economy/sources";
import { FENCES, GROUND, HOME_PIECES, PLANTS, sanitizeGarden, sanitizeLayout } from "@/game/home-layout";
import { TOP_SPEED } from "@/game/overworld/car";
import { CAR_TOP_SPEED, notDrivenByHand } from "@/rpg/ui/Deliveries";
import { accept, decline, switchOff } from "@/rpg/runtime";
import { payFor } from "@/rpg/rewards";

// The fixes from milestone 2's independent review (2026-11-13), one test each. The review itself is summarised in
// docs/rpg-milestones.md, step 2.10.

const DAY = "2026-12-01";
const LATER = "2030-01-01";
const playing = (over = {}) => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, ...over });

describe("good time is only for driving yourself", () => {
  const at = (x, z, over = {}) => ({ x, z, heading: 0, speed: 10, auto: false, gentle: false, offRoad: false, ...over });

  it("marks the round for any drive the game does, gentle or not, and for being set down by the coach", () => {
    expect(notDrivenByHand(at(0, 0, { auto: true, gentle: true }), at(0, 0), 0.016)).toBe(true);
    expect(notDrivenByHand(at(0, 0, { auto: true }), at(0, 0), 0.016)).toBe(true);
    // Teleported: hundreds of metres in one frame.
    expect(notDrivenByHand(at(400, 0, { speed: 0 }), at(0, 0), 0.016)).toBe(true);
    // Driving flat out, even over a slow frame, is still driving.
    expect(notDrivenByHand(at(TOP_SPEED * 0.25, 0), at(0, 0), 0.25)).toBe(false);
    expect(notDrivenByHand(at(TOP_SPEED * 0.016, 0), at(0, 0), 0.016)).toBe(false);
    expect(notDrivenByHand(at(1, 1), null, 0.016)).toBe(false);
  });

  it("keeps its idea of the car's top speed the same as the car's", () => {
    expect(CAR_TOP_SPEED).toBe(TOP_SPEED);
  });
});

describe("a day's delivery pay through two devices", () => {
  const slot = (save, source) => save.claim_days?.[`${source}:${DAY.slice(0, 7)}`]?.[Number(DAY.slice(8)) - 1] || 0;

  it("counts a settled part-round and a finished round together at most the day's base, whichever device", () => {
    const finished = withDayClaim(sanitizeSave({}, "a"), "delivery", DAY, DELIVERY_PAY.delivered);
    const settled = withDayClaim(sanitizeSave({}, "b"), "delivery_part", DAY, 50);
    for (const joined of [mergeSaves(finished, settled), mergeSaves(settled, finished)]) {
      expect(slot(joined, "delivery")).toBe(150);
      expect(claimedCoins(joined, LATER)).toBe(150);
    }
    // Alone, a settlement pays its parcels; never more than the day's base.
    expect(claimedCoins(settled, LATER)).toBe(50);
    expect(claimedCoins(withDayClaim(emptySave(), "delivery_part", DAY, 9999), LATER)).toBe(DAILY_SOURCES.delivery_part.most);
    // With the top-ups of a First class beside it, the day is still worth 250 at most.
    let first = finished;
    first = withDayClaim(first, "delivery_second", DAY, 50);
    first = withDayClaim(first, "delivery_first", DAY, 50);
    expect(claimedCoins(mergeSaves(first, settled), LATER)).toBe(250);
  });
});

describe("names every object has", () => {
  it("are not a claim the wallet pays, so the balance stays a number", () => {
    const save = sanitizeSave({ claimed: { "quest:constructor": 5, "quest:toString": 5, "constructor:x": 5, "quest:prologue": 300 } }, "a");
    const coins = claimedCoins(save, LATER);
    expect(Number.isFinite(coins)).toBe(true);
    expect(payFor([{ type: "done", quest: "constructor" }])).toBe(0);
  });

  it("are not a piece, a ground, a fence or a plant, in a save or in someone else's tour link", () => {
    for (const table of [HOME_PIECES, GROUND, FENCES, PLANTS]) for (const name of ["constructor", "toString", "__proto__", "hasOwnProperty"]) expect(table[name]).toBeUndefined();
    const layout = sanitizeLayout({ at: 1, pieces: [{ id: "bench-1", piece: "constructor", at: [3, 3] }, { id: "bench-2", piece: "toString", at: [6, 6] }], fence: "toString", ground: { "3,3": "constructor" } });
    expect(layout?.pieces || []).toEqual([]);
    expect(layout?.fence).not.toBe("toString");
    expect(Object.values(layout?.ground || {})).not.toContain("constructor");
    expect(Object.keys(sanitizeGarden({ spots: { "bed-1:0": { plant: "constructor", day: DAY } } })?.spots || {})).toEqual([]);
  });
});

describe("joining two devices' records", () => {
  const round = (id, done, extra = {}) => ({ day: DAY, no: 1, stops: ["1", "2", "3"].map((n) => ({ n: `0${n}`, target: { kind: "poi", id: `${id}:${n}` }, who: "miller", fragile: false })), done, secs: 10, target: 100, worst: 0, finished: false, ...extra });

  it("keeps one of two different rounds with the same number whole, the same whichever comes first", () => {
    const a = playing({ deliveries: { day: DAY, n: 1, best: -1, round: round("a", ["01", "02"]) } });
    const b = playing({ deliveries: { day: DAY, n: 1, best: -1, round: round("b", ["03"]) } });
    const ab = mergeMinistry(a, b).deliveries.round;
    expect(ab).toEqual(mergeMinistry(b, a).deliveries.round);
    expect(ab.stops[0].target.id).toBe("a:1");
    expect(ab.done).toEqual(["01", "02"]);
    // The same round on both: the deliveries of both, as before.
    const same = mergeMinistry(a, playing({ deliveries: { day: DAY, n: 1, best: -1, round: round("a", ["03"]) } })).deliveries.round;
    expect(same.done).toEqual(["01", "02", "03"]);
  });

  it("never lets a later 'Not now' undo a yes or a switch-off", () => {
    const yes = accept(emptyMinistry(), 10);
    const notNow = decline(emptyMinistry(), 20);
    expect(mergeMinistry(yes, notNow).optIn).toBe("accepted");
    expect(mergeMinistry(notNow, yes).optIn).toBe("accepted");
    expect(mergeMinistry(switchOff(yes, 15), notNow).optIn).toBe("off");
    // A later switch-off still wins over a yes.
    expect(mergeMinistry(yes, switchOff(accept(emptyMinistry(), 5), 30)).optIn).toBe("off");
  });

  it("keeps the same letter when two copies of one letter differ, whichever comes first", () => {
    const letter = (text) => ({ id: "l-1", from: "post", day: DAY, key: `letter${text}` });
    const a = playing({ letters: [letter("a")] });
    const b = playing({ letters: [letter("b")] });
    expect(mergeMinistry(a, b).letters).toHaveLength(1);
    expect(mergeMinistry(a, b).letters).toEqual(mergeMinistry(b, a).letters);
  });
});
