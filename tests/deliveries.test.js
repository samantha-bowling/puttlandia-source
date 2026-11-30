import { describe, expect, it } from "vitest";
import {
  CLASS_CLAIMS,
  PARCELS,
  classOf,
  dealRound,
  deliver,
  drove,
  finish,
  goodTimeFor,
  jostleNext,
  levelOf,
  prologueRound,
  roundOf,
  roundsOpen,
  settleOld,
  signFor,
  GOOD_TIME,
} from "@/rpg/pastimes/deliveries";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { emptySave, withDayClaim } from "@/lib/save";
import { claimedCoins } from "@/economy/wallet";
import { DAILY_SOURCES, DELIVERY_PAY } from "@/economy/sources";
import { TRANSLATIONS } from "@/lib/strings";
import { RECIPIENTS, FRAGILE } from "@/rpg/pastimes/deliveries";

// Deliveries (docs/rpg-design.md 9; milestone 2, step 2.8; the owner's decisions of 2026-11-12).

const DAY = "2026-11-12";
// Day claims count once the shop is open (src/economy/config.js, SHOP_OPENS), like the daily bonus.
const PAID_DAY = "2026-12-01";
const PLACES = [{ kind: "town" }, ...["fondant-hills", "windmill-canton", "cinder-parish"].flatMap((p) => [0, 1, 2].map((i) => ({ kind: "poi", id: `${p}:${i}` })))];
const playing = (over = {}) => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 99, step: "done", done: true, at: DAY } }, ...over });
const signed = (target = 300, n = 0) => signFor(playing(), { today: DAY, round: dealRound({ seed: "device-a", day: DAY, n, places: PLACES }), target });

function run(state, { secs = 0, level = 0, fragileLevel = level } = {}) {
  let next = state;
  const round = roundOf(next, DAY);
  for (const stop of round.stops) {
    next = drove(next, { today: DAY, secs: secs / round.stops.length, level: stop.fragile ? fragileLevel : level });
    next = deliver(next, { today: DAY, n: stop.n });
  }
  return next;
}

describe("a round", () => {
  it("is three parcels and one fragile thing, spread over provinces, the same for one player and day", () => {
    const round = dealRound({ seed: "device-a", day: DAY, n: 0, places: PLACES });
    expect(round.stops).toHaveLength(PARCELS + 1);
    expect(round.stops.filter((s) => s.fragile)).toHaveLength(1);
    expect(round.stops.map((s) => s.n)).toEqual(["01", "02", "03", "04"]);
    expect(new Set(round.stops.map((s) => (s.target.kind === "town" ? "town" : s.target.id.split(":")[0]))).size).toBe(4);
    expect(dealRound({ seed: "device-a", day: DAY, n: 0, places: PLACES })).toEqual(round);
    expect(dealRound({ seed: "device-a", day: "2026-11-13", n: 0, places: PLACES })).not.toEqual(round);
    expect(new Set(round.stops.map((s) => s.who)).size).toBe(4);
  });

  it("goes only where the car can, and is null with nowhere to go", () => {
    expect(dealRound({ seed: "s", day: DAY, n: 0, places: [] })).toBe(null);
    const one = dealRound({ seed: "s", day: DAY, n: 0, places: [{ kind: "town" }] });
    expect(one.stops).toEqual([{ n: "01", target: { kind: "town" }, who: expect.any(String), fragile: false }]);
    expect(dealRound({ seed: "s", day: DAY, n: 0, places: [{ kind: "poi" }, { kind: "boat", id: "x" }] })).toBe(null);
  });

  it("is signed for once at a time, only by a player of the layer", () => {
    const state = signed();
    expect(roundOf(state, DAY).stops).toHaveLength(4);
    expect(signFor(state, { today: DAY, round: dealRound({ seed: "s", day: DAY, n: 1, places: PLACES }), target: 1 })).toBe(null);
    expect(signFor({ ...playing(), optIn: "declined" }, { today: DAY, round: dealRound({ seed: "s", day: DAY, n: 0, places: PLACES }) })).toBe(null);
  });

  it("delivers each stop once, and only stops on the round", () => {
    const state = signed();
    const once = deliver(state, { today: DAY, n: "01" });
    expect(roundOf(once, DAY).done).toEqual(["01"]);
    expect(deliver(once, { today: DAY, n: "01" })).toBe(null);
    expect(deliver(once, { today: DAY, n: "09" })).toBe(null);
  });

  it("only counts how the fragile thing travelled while it is aboard", () => {
    let state = signed();
    const fragile = roundOf(state, DAY).stops.find((s) => s.fragile);
    state = deliver(state, { today: DAY, n: fragile.n });
    state = drove(state, { today: DAY, secs: 10, level: 2 });
    expect(roundOf(state, DAY).worst).toBe(0);
    expect(roundOf(state, DAY).secs).toBe(10);
  });
});

describe("classes and pay (owner, 2026-11-12)", () => {
  it("First class is in good time and not a scratch; Second one of them; Delivered neither", () => {
    expect(classOf({ inTime: true, care: true })).toBe(2);
    expect(classOf({ inTime: true, care: false })).toBe(1);
    expect(classOf({ inTime: false, care: true })).toBe(1);
    expect(classOf({ inTime: false, care: false })).toBe(0);
  });

  it("pays 250 for First class, as three day claims", () => {
    const out = finish(run(signed(300), { secs: 200 }), { today: DAY });
    expect(out.cls).toBe(2);
    expect(out.pay).toBe(DELIVERY_PAY.first);
    expect(out.claims).toEqual(CLASS_CLAIMS);
    // The fragile thing came level: a favour may ask for that (src/rpg/asks.js, `carry`).
    expect(out.fact).toEqual({ kind: "pastime.finished", data: { pastime: "deliveries", outcome: "level" } });
  });

  it("makes a gentle drive (slow, level) Second class", () => {
    const out = finish(run(signed(300), { secs: 400 }), { today: DAY });
    expect(out.cls).toBe(1);
    expect(out.pay).toBe(DELIVERY_PAY.second);
    expect(out.judged).toEqual({ inTime: false, care: true, fragile: true, worst: 0 });
  });

  it("never counts a round driven for the player as in good time, even when the clock says so", () => {
    // A stop can be delivered at once (the car was parked there), so a gentle round can beat the clock.
    let state = signed(300);
    state = drove(state, { today: DAY, secs: 5, helped: true });
    const out = finish(run(state, { secs: 50 }), { today: DAY });
    expect(out.judged.inTime).toBe(false);
    expect(out.cls).toBe(1);
    expect(roundOf(drove(state, { today: DAY, helped: false }), DAY).helped).toBe(true);
  });

  it("is never failed: slow and rattled still pays Delivered", () => {
    const out = finish(run(signed(300), { secs: 900, fragileLevel: 2 }), { today: DAY });
    expect(out.cls).toBe(0);
    expect(out.pay).toBe(DELIVERY_PAY.delivered);
  });

  it("is not finished until every stop is delivered", () => {
    expect(finish(deliver(signed(), { today: DAY, n: "01" }), { today: DAY })).toBe(null);
  });

  it("pays a later, better round only the difference, once; a round that does not improve pays nothing and is not counted for Driving", () => {
    let first = finish(run(signed(300), { secs: 400 }), { today: DAY }); // Second class
    expect(first.pay).toBe(200);
    let state = signFor(first.state, { today: DAY, round: dealRound({ seed: "device-a", day: DAY, n: 1, places: PLACES }), target: 300 });
    const better = finish(run(state, { secs: 100 }), { today: DAY }); // First class
    expect(better.cls).toBe(2);
    expect(better.pay).toBe(50);
    expect(better.claims).toEqual([CLASS_CLAIMS[2]]);
    expect(better.fact.data.pastime).toBe("deliveries");
    state = signFor(better.state, { today: DAY, round: dealRound({ seed: "device-a", day: DAY, n: 2, places: PLACES }), target: 300 });
    const again = finish(run(state, { secs: 100 }), { today: DAY });
    expect(again.pay).toBe(0);
    expect(again.claims).toEqual([]);
    expect(again.fact.data.pastime).toBe("deliveries-again");
  });

  it("judges good time only once the map has set a target", () => {
    const out = finish(run(signed(0), { secs: 1 }), { today: DAY });
    expect(out.judged.inTime).toBe(false);
  });

  it("writes each day claim once, and the wallet counts at most the day's best class", () => {
    let save = emptySave();
    for (const [source, coins] of CLASS_CLAIMS) save = withDayClaim(save, source, PAID_DAY, coins);
    expect(withDayClaim(save, "delivery", PAID_DAY, 150)).toBe(save);
    expect(claimedCoins(save, "2030-01-01")).toBe(250);
    // A made-up amount pays no more than its source allows; a made-up source pays nothing.
    const greedy = withDayClaim(withDayClaim(emptySave(), "delivery", PAID_DAY, 99999), "deliveryx", PAID_DAY, 500);
    expect(claimedCoins(greedy, "2030-01-01")).toBe(DAILY_SOURCES.delivery.most);
    const base = emptySave();
    expect(withDayClaim(base, "Delivery!", PAID_DAY, 5)).toBe(base);
    expect(withDayClaim(base, "delivery", "12/11/2026", 5)).toBe(base);
    expect(withDayClaim(base, "delivery", PAID_DAY, 0)).toBe(base);
  });

  it("joins two devices' days without losing an upgrade", async () => {
    const { mergeSaves } = await import("@/lib/save");
    const morning = withDayClaim(emptySave(), "delivery", PAID_DAY, 150);
    const both = withDayClaim(withDayClaim(morning, "delivery_second", PAID_DAY, 50), "delivery_first", PAID_DAY, 50);
    expect(claimedCoins(mergeSaves(morning, both), "2030-01-01")).toBe(250);
    expect(claimedCoins(mergeSaves(both, both), "2030-01-01")).toBe(250);
  });
});

describe("a round left out, and the prologue's parcel", () => {
  it("is settled by the parcel the next day, never more than Delivered", () => {
    let state = signed();
    state = deliver(deliver(state, { today: DAY, n: "01" }), { today: DAY, n: "02" });
    const old = settleOld(state, "2026-11-13");
    expect(old).toMatchObject({ day: DAY, coins: 100, parcels: 2 });
    expect(old.state.deliveries.round).toBe(null);
    expect(settleOld(state, DAY)).toBe(null);
  });

  it("is one parcel to the Welcome Gate, paying nothing of its own", () => {
    let state = signFor(playing(), { today: DAY, round: prologueRound(DAY), target: 0 });
    state = deliver(state, { today: DAY, n: "01" });
    const out = finish(state, { today: DAY });
    expect(out.cls).toBe(null);
    expect(out.pay).toBe(0);
    expect(out.fact.data.pastime).toBe("deliveries");
    expect(roundOf(signFor(playing(), { today: DAY, round: prologueRound(DAY) }), DAY).stops[0].target).toEqual({ kind: "yard", id: "border-crossing" });
  });

  it("opens rounds from the prologue's parcel on", () => {
    expect(roundsOpen(playing())).toBe(true);
    expect(roundsOpen(playing({ quests: { prologue: { s: 2, step: "homeAsk" } } }))).toBe(false);
    expect(roundsOpen({ ...playing(), optIn: "declined" })).toBe(false);
  });
});

describe("the level and the clock", () => {
  it("never jostles a gentle drive, and settles back to level", () => {
    let j = 0;
    for (let i = 0; i < 60; i++) j = jostleNext(j, { dt: 0.05, lateral: 80, braking: 80, offRoad: true, speed: 30, auto: true });
    expect(j).toBe(0);
    for (let i = 0; i < 20; i++) j = jostleNext(j, { dt: 0.05, lateral: 80, speed: 30 });
    expect(levelOf(j)).toBeGreaterThan(0);
    for (let i = 0; i < 200; i++) j = jostleNext(j, { dt: 0.05 });
    expect(levelOf(j)).toBe(0);
  });

  it("sets good time a little under a gentle drive's time", () => {
    const legs = [1200, 800, 1500, 600];
    const gentle = legs.reduce((a, b) => a + b, 0) / GOOD_TIME.gentleSpeed + GOOD_TIME.perStop * legs.length;
    expect(goodTimeFor(legs)).toBe(Math.round(gentle * GOOD_TIME.share));
    expect(goodTimeFor(legs)).toBeLessThan(gentle);
  });
});

describe("the record", () => {
  it("keeps a round through cleaning and drops what is malformed", () => {
    const state = deliver(signed(), { today: DAY, n: "01" });
    const raw = JSON.parse(JSON.stringify(state));
    raw.deliveries.round.stops.push({ n: "99x", target: { kind: "poi", id: "x" }, who: "baker" }, { n: "05", target: { kind: "boat", id: "x" }, who: "baker" }, { n: "06", target: { kind: "poi", id: "<b>" }, who: "baker" });
    raw.deliveries.round.done.push("77");
    raw.deliveries.best = 9;
    const clean = sanitizeMinistry(raw);
    expect(clean.deliveries.round.stops).toEqual(state.deliveries.round.stops);
    expect(clean.deliveries.round.done).toEqual(["01"]);
    expect(clean.deliveries.best).toBe(2);
  });

  it("keeps a round driven for the player through cleaning and joining, and nothing but true", () => {
    const helped = drove(signed(), { today: DAY, helped: true });
    expect(roundOf(sanitizeMinistry(helped), DAY).helped).toBe(true);
    const odd = { ...helped, deliveries: { ...helped.deliveries, round: { ...helped.deliveries.round, helped: "yes" } } };
    expect(roundOf(sanitizeMinistry(odd), DAY).helped).toBeUndefined();
    expect(roundOf(mergeMinistry(signed(), helped), DAY).helped).toBe(true);
    expect(roundOf(mergeMinistry(helped, signed()), DAY).helped).toBe(true);
  });

  it("joins two devices: the later day, or on one day the stops done on either", () => {
    const a = deliver(signed(), { today: DAY, n: "01" });
    const b = drove(deliver(signed(), { today: DAY, n: "02" }), { today: DAY, secs: 40 });
    const joined = mergeMinistry(a, b);
    expect(joined.deliveries.round.done.sort()).toEqual(["01", "02"]);
    expect(joined.deliveries.round.secs).toBe(40);
    expect(mergeMinistry(b, a).deliveries).toEqual(joined.deliveries);
    const tomorrow = { ...a, deliveries: { ...a.deliveries, day: "2026-11-13", n: 0, best: -1, round: null } };
    expect(mergeMinistry(a, tomorrow).deliveries.day).toBe("2026-11-13");
  });

  it("has every word a round shows", () => {
    const en = TRANSLATIONS.en;
    const missing = [...RECIPIENTS, ...FRAGILE, "whoever"].flatMap((id) => [`delivWho_${id}`, `delivWhat_${id}`, `delivThanks_${id}`]).filter((k) => typeof en[k] !== "string");
    for (const id of FRAGILE) for (const k of [`delivBruised_${id}`, `delivRattled_${id}`]) if (typeof en[k] !== "string") missing.push(k);
    expect(missing).toEqual([]);
  });
});
