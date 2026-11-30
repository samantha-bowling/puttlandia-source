import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import { DAILY_SOURCES, RIDE_PAY } from "@/economy/sources";
import { FACT_KINDS } from "@/lib/facts";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { lineProblems } from "@/dialogue/voice";
import { personByKey } from "@/people/registry";
import { TEMPERAMENTS } from "@/people/temperament";
import { rowsOf } from "@/rpg/runtime";
import { TRACKS } from "@/rpg/tracks";
import { isOpen } from "@/rpg/unlocks";
import {
  BUS,
  FARE_PROVINCES,
  FIRST_PASSENGER,
  FRIENDLY,
  RIDE_CLAIMS,
  WELCOME_GATE,
  WRITTEN,
  along,
  arrive,
  drove,
  faresFor,
  faresOn,
  faresOpen,
  outOf,
  remarkOf,
  ridesOpen,
  settleOld,
  take,
  voiceOf,
  wishFor,
} from "@/rpg/pastimes/rides";

const DAY = "2026-11-20";
const NEXT = "2026-11-21";
const playing = (extra = {}) => ({ ...emptyMinistry(), optIn: "accepted", quests: { prologue: { s: 9, step: "", n: 0, at: "2026-11-01", done: "2026-11-02", cast: {}, c: {}, thanked: true, aside: false } }, ...extra });
const en = TRANSLATIONS.en;
const OPEN = ["windmill-canton", "pink-beak-atoll"];

describe("when rides open (question 4)", () => {
  it("opens at the Driving knack's first step, not before", () => {
    expect(ridesOpen({ knack: { driving: 0 } })).toBe(false);
    expect(ridesOpen({ knack: { driving: 1 } })).toBe(true);
    expect(isOpen("pastime:rides", { grade: 20 })).toBe(false);
  });
});

describe("the day's fares", () => {
  it("are the same for everyone with the same provinces open", () => {
    expect(faresOn(DAY, { open: OPEN })).toEqual(faresOn(DAY, { open: OPEN }));
  });

  it("go out to an open founding province and back, by townsfolk the record keeps", () => {
    for (let i = 1; i <= 28; i++) {
      const day = `2026-12-${String(i).padStart(2, "0")}`;
      const [one, two] = faresOn(day, { open: OPEN });
      expect(one.n).toBe(1);
      expect(two.n).toBe(2);
      expect(one.from).toBe("puttington");
      expect(OPEN).toContain(one.to);
      expect(two.from).toBe(one.to);
      expect(two.to).toBe("puttington");
      expect(two.who).not.toBe(one.who);
      for (const who of [one.who, two.who, two.friend].filter(Boolean)) {
        expect(who).toMatch(/^(keeper|walker):/);
        expect(personByKey(who)?.id).toBeTruthy();
      }
    }
  });

  it("go to the Welcome Gate and back with no province open", () => {
    const [one, two] = faresOn(DAY, { open: [] });
    expect(one.to).toBe(WELCOME_GATE);
    expect(two.from).toBe(WELCOME_GATE);
  });

  it("start with the Trainspotter, to Windmill Canton when it is open", () => {
    const [one] = faresOn(DAY, { open: OPEN, first: true });
    expect(one.who).toBe(FIRST_PASSENGER);
    expect(one.to).toBe("windmill-canton");
    expect(FARE_PROVINCES).toContain(WRITTEN[FIRST_PASSENGER]);
  });

  it("offer the return fare once fare 1 is done, or from the morning of a later day", () => {
    const fares = faresOn(DAY, { open: OPEN });
    let state = playing();
    expect(faresOpen(state, { today: DAY, fares }).map((f) => f.n)).toEqual([1]);
    state = take(state, { today: DAY, fare: fares[0] });
    expect(faresOpen(state, { today: DAY, fares })).toEqual([]);
    state = arrive(state, { today: DAY, fares }).state;
    expect(faresOpen(state, { today: DAY, fares }).map((f) => f.n)).toEqual([2]);
    const later = faresOn(NEXT, { open: OPEN });
    expect(faresOpen(state, { today: NEXT, fares: later }).map((f) => f.n)).toEqual([1, 2]);
  });
});

describe("the day's fares from the record (review R-01, R-02)", () => {
  it("keep fare 2 going from where fare 1 actually went, and never deal the Pirate Captain", () => {
    const fares = faresFor(playing(), DAY, OPEN);
    let state = take(playing(), { today: DAY, fare: fares[0] });
    state = arrive(state, { today: DAY, fares }).state;
    const again = faresFor(state, DAY, ["windmill-canton", "pink-beak-atoll", "fondant-hills"]);
    expect(again[1].from).toBe(fares[0].to);
    expect(again[1].who).not.toBe(fares[0].who);
    for (let i = 1; i <= 28; i++) {
      const day = `2026-12-${String(i).padStart(2, "0")}`;
      for (const f of faresOn(day, { open: OPEN })) expect([f.who, f.friend]).not.toContain("walker:pirate-captain");
    }
  });

  it("start with the Trainspotter only on the first day of rides", () => {
    expect(faresFor(playing(), DAY, OPEN)[0].who).toBe(FIRST_PASSENGER);
    let state = take(playing(), { today: DAY, fare: faresFor(playing(), DAY, OPEN)[0] });
    state = arrive(state, { today: DAY, fares: faresFor(state, DAY, OPEN) }).state;
    expect(faresFor(state, NEXT, OPEN)[0].who).not.toBe(FIRST_PASSENGER);
  });
});

describe("a fare", () => {
  const fares = faresOn(DAY, { open: OPEN });
  it("is taken once, driven, and set down with its remark, its pay and a Spare Part for the day's first", () => {
    let state = take(playing(), { today: DAY, fare: fares[0] });
    expect(outOf(state)).toMatchObject({ n: 1, who: fares[0].who, to: fares[0].to, secs: 0, worst: 0, scenic: false });
    expect(take(state, { today: DAY, fare: fares[0] })).toBe(null);
    state = drove(state, { secs: 40, worst: 0, scenic: true, wish: "pink-beak-atoll:2" });
    const out = arrive(state, { today: DAY, fares });
    expect(out.remark).toBe("scenic");
    expect(out.claims).toEqual([[RIDE_CLAIMS[0], DAY, RIDE_PAY]]);
    expect(out.parts).toBe(1);
    expect(out.entries).toEqual([{ id: `${DAY}.1`, who: fares[0].who, from: "puttington", to: fares[0].to, remark: "scenic" }]);
    expect(out.facts).toEqual([
      { kind: "ride.given", data: { person: fares[0].who, remark: "scenic" } },
      { kind: "pastime.finished", data: { pastime: "passengers", outcome: "scenic" } },
    ]);
    expect(outOf(out.state)).toBe(null);
    // The record keeps it as written, through cleaning and a join.
    const kept = sanitizeMinistry(out.state);
    expect(kept.rides.log).toEqual(out.state.rides.log);
    expect(mergeMinistry(kept, playing()).rides.log).toEqual(out.state.rides.log);
    // The return fare: no Spare Part (one a day), and the right place in the log.
    const back = arrive(take(out.state, { today: DAY, fare: fares[1] }), { today: DAY, fares, car: FRIENDLY });
    expect(back.parts).toBe(0);
    expect(back.claims[0][0]).toBe(RIDE_CLAIMS[1]);
    expect(back.entries[0]).toMatchObject({ from: fares[0].to, to: "puttington", remark: "smooth" });
    expect(back.facts[0].data.friendly).toBe(true);
  });

  it("writes what happened: jolted is Arrived; scenic only when smooth", () => {
    expect(remarkOf({ worst: 0, scenic: false })).toBe("smooth");
    expect(remarkOf({ worst: 0, scenic: true })).toBe("scenic");
    expect(remarkOf({ worst: 1, scenic: true })).toBe("arrived");
    const state = drove(drove(take(playing(), { today: DAY, fare: fares[0] }), { worst: 1 }), { scenic: true });
    expect(outOf(state).scenic).toBe(false);
  });

  it("let out early is Arrived and still paid", () => {
    const out = arrive(take(playing(), { today: DAY, fare: fares[0] }), { today: DAY, fares, early: true });
    expect(out.remark).toBe("arrived");
    expect(out.claims).toHaveLength(1);
  });

  it("brings a friend home in the school bus: two lines, one fare", () => {
    const withFriend = fares[1].friend;
    expect(withFriend).toBeTruthy();
    const state = arrive(take(playing(), { today: DAY, fare: fares[0] }), { today: DAY, fares }).state;
    const back = arrive(take(state, { today: DAY, fare: fares[1] }), { today: DAY, fares, car: BUS });
    expect(back.entries.map((e) => e.id)).toEqual([`${DAY}.2`, `${DAY}.3`]);
    expect(back.entries[1].who).toBe(withFriend);
    expect(back.claims).toHaveLength(1);
    expect(back.facts.filter((f) => f.kind === "ride.given")).toHaveLength(2);
    expect(sanitizeMinistry(back.state).rides.log.map((e) => e.id)).toContain(`${DAY}.3`);
  });

  it("left in the car overnight is settled as Arrived for its own day", () => {
    const state = take(playing(), { today: DAY, fare: fares[0] });
    expect(take(state, { today: NEXT, fare: faresOn(NEXT, { open: OPEN })[0] })).toBe(null);
    const { state: after, settled } = settleOld(state, NEXT, fares);
    expect(settled.remark).toBe("arrived");
    expect(settled.claims[0][1]).toBe(DAY);
    expect(outOf(after)).toBe(null);
    expect(settleOld(after, NEXT).settled).toBe(null);
  });
});

describe("the map's helpers", () => {
  it("deal the scenic wish from the greens near the straight way, never at either end", () => {
    const from = { x: 0, z: 0 };
    const to = { x: 400, z: 0 };
    const stops = [
      { id: "a:0", x: 200, z: 10 },
      { id: "b:0", x: 200, z: 300 },
      { id: "c:0", x: 395, z: 0 },
    ];
    const wish = wishFor({ day: DAY, n: 1, from, to, stops });
    expect(["a:0", "b:0"]).toContain(wish);
    expect(wishFor({ day: DAY, n: 1, from, to, stops: [stops[2]] })).toBe(null);
  });

  it("say how far along a fare is", () => {
    expect(along({ start: { x: 0, z: 0 }, at: { x: 50, z: 0 }, end: { x: 100, z: 0 } })).toBeCloseTo(0.5);
  });
});

describe("the warmth and the pay", () => {
  it("pays from two day slots", () => {
    expect(DAILY_SOURCES.ride_1.most).toBe(RIDE_PAY);
    expect(DAILY_SOURCES.ride_2.most).toBe(RIDE_PAY);
    expect(RIDE_PAY).toBe(80);
  });

  it("says the rate the code pays, never a number of its own", () => {
    for (const key of ["rideRate", "rideRateShort"]) {
      expect(TRANSLATIONS.en[key]).toContain("{rate}");
      expect(TRANSLATIONS.en[key]).not.toMatch(/\d/);
    }
  });

  it("files a ride under the passenger, and again as it went", () => {
    expect(FACT_KINDS.some((k) => k.id === "ride.given")).toBe(true);
    const rows = rowsOf({ kind: "ride.given", data: { person: "walker:angler", remark: "scenic", friendly: true } });
    expect(rows.map((r) => r.data.person)).toEqual(["walker:angler", "walker:angler|smooth", "walker:angler|scenic", "walker:angler|friendly"]);
    expect(rowsOf({ kind: "ride.given", data: { person: "a|b", remark: "smooth" } })).toEqual([]);
    const feeds = TRACKS.friendship.feeds.filter((f) => f.kind === "ride.given");
    expect(feeds.reduce((sum, f) => sum + f.weight, 0)).toBe(5);
  });
});

describe("the words", () => {
  const voices = [...Object.keys(WRITTEN).map(voiceOf), ...TEMPERAMENTS];
  it("give every passenger three things to say, a wish, a question and two kind answers", () => {
    for (const voice of voices) {
      for (const key of [1, 2, 3].map((i) => `rideSay_${voice}_${i}`).concat([`rideWish_${voice}`, `rideAsk_${voice}`, `rideYes_${voice}`, `rideNo_${voice}`])) {
        expect(en[key], key).toBeTruthy();
        expect(lineProblems(en[key]), key).toEqual([]);
      }
      expect(en[`rideWish_${voice}`]).toContain("{place}");
    }
    for (const remark of ["arrived", "smooth", "scenic"]) expect(en[`rideRemark_${remark}`]).toBeTruthy();
  });

  it("has every passenger's voice", () => {
    expect(voiceOf("walker:trainspotter")).toBe("trainspotter");
    expect(TEMPERAMENTS).toContain(voiceOf("keeper:post"));
  });
});

describe("pulling over (reconciliation O2)", async () => {
  const { CAMPER, LINES, PET_LINES, bandOf, camperCare, mayPullOver, momentOf } = await import("@/rpg/pastimes/pullover");
  const { KINDS } = await import("@/weather/weather");
  it("is offered once the car has stood still on the open road, driven by hand", () => {
    expect(mayPullOver({ stillFor: 3, near: null })).toBe(true);
    expect(mayPullOver({ stillFor: 2.9, near: null })).toBe(false);
    expect(mayPullOver({ stillFor: 5, near: { kind: "town" } })).toBe(false);
    expect(mayPullOver({ stillFor: 5, near: null, auto: true })).toBe(false);
  });

  it("has a line for every hour and weather, and a gesture for the companion", () => {
    for (const time of ["morning", "afternoon", "evening", "night"]) {
      for (const kind of KINDS) {
        for (let n = 0; n < 3; n++) {
          const words = momentOf({ day: DAY, time, kind, n, companion: "cabcdefgh", car: CAMPER });
          for (const key of [words.line, words.pet, words.camper]) expect(en[key], key).toBeTruthy();
        }
      }
    }
    for (const band of ["fine", "soft", "wet"]) {
      for (let i = 1; i <= PET_LINES; i++) expect(en[`pullPet_${band}_${i}`]).toContain("{name}");
      expect(LINES).toBeGreaterThan(0);
    }
    expect(bandOf("snow")).toBe("wet");
    expect(momentOf({ day: DAY, time: "night", kind: "fair" }).pet).toBeUndefined();
  });

  it("counts as the day's care only in the camper, with a companion, once", () => {
    expect(camperCare({ car: CAMPER, companion: "cabcdefgh" })).toEqual({ kind: "companion.cared", data: { companion: "cabcdefgh", how: "quiet", choice: "quiet", loved: false } });
    expect(camperCare({ car: "hatchback", companion: "cabcdefgh" })).toBe(null);
    expect(camperCare({ car: CAMPER, companion: null })).toBe(null);
    expect(camperCare({ car: CAMPER, companion: "cabcdefgh", caredToday: true })).toBe(null);
    // Filed under the companion alone: Bond's day of care, never a way of caring it loves.
    expect(rowsOf({ kind: "companion.cared", data: { companion: "cabcdefgh", how: "quiet", choice: "quiet", loved: false } }).map((r) => r.data.companion)).toEqual(["cabcdefgh"]);
  });
});

describe("the Pirate Captain's fare to Hazard's Mere", async () => {
  const { MERE, PIRATE, PIRATE_ONE_IN, faresOn: deal } = await import("@/rpg/pastimes/rides");
  const open = ["windmill-canton", "pink-beak-atoll", "fondant-hills", "lunar-dairy"];
  const days = Array.from({ length: 120 }, (_, i) => new Date(Date.UTC(2026, 11, 1) + i * 86400000).toISOString().slice(0, 10));

  it("never rides while the Mere is closed", () => {
    for (const day of days) for (const fare of deal(day, { open })) expect(fare.who, day).not.toBe(PIRATE);
  });

  it("is the first fare on about one day in five once the Mere is open, going to the Mere", () => {
    const his = days.filter((day) => deal(day, { open: [...open, MERE] })[0].who === PIRATE);
    expect(his.length).toBeGreaterThan(days.length / PIRATE_ONE_IN / 2);
    expect(his.length).toBeLessThan((days.length / PIRATE_ONE_IN) * 2);
    for (const day of his) {
      const [one, two] = deal(day, { open: [...open, MERE] });
      expect(one.to).toBe(MERE);
      expect(two.from).toBe(MERE);
      expect(two.who).not.toBe(PIRATE);
    }
  });

  it("leaves every other day's fares exactly as they were", () => {
    for (const day of days) {
      const before = deal(day, { open });
      const after = deal(day, { open: [...open, MERE] });
      if (after[0].who === PIRATE) continue;
      expect(after, day).toEqual(before);
    }
  });

  it("never takes the newcomer's first fare from the Trainspotter", () => {
    for (const day of days) expect(deal(day, { open: [...open, MERE], first: true })[0].who).toBe("walker:trainspotter");
  });
});

describe("the Driving knack settles a jostle faster", async () => {
  const { jostleNext, KNACK_SETTLE } = await import("@/rpg/pastimes/deliveries");
  it("settles a quarter faster for each step, and no faster than the top step", () => {
    const calm = (knack) => 2 - jostleNext(2, { dt: 0.2, knack });
    expect(calm(1) / calm(0)).toBeCloseTo(1 + KNACK_SETTLE, 5);
    expect(calm(3) / calm(0)).toBeCloseTo(1 + 3 * KNACK_SETTLE, 5);
    expect(calm(9)).toBeCloseTo(calm(3), 9);
    expect(calm(undefined)).toBeCloseTo(calm(0), 9);
  });
});
