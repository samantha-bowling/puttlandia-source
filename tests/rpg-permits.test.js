import { describe, expect, it } from "vitest";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { sanitizeSave, withPurchase } from "@/lib/save";
import { catalogueItem } from "@/economy/catalogue";
import { floorOf, priceOf } from "@/economy/prices";
import { PERMIT_ITEMS } from "@/economy/ministry-items";
import {
  FIRST_CHOICES, PERMITS, SURVEY, buyProblem, carriedOf, changeView, carry, chooseFirst, canChooseFirst, finePrintOf, issue, owns, ownedPermits,
  priceOfPermit, putBack, serialOf, walletSize,
} from "@/rpg/permits/index";

// Milestone 3, step 3.3: the permits' rules (src/rpg/permits/index.js), their record (src/lib/ministry-record.js) and
// their place in the Catalogue (src/economy/ministry-items.js).

const DAY = "2026-12-01";
const playing = (over = {}) => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, ...over });
const save = (over = {}) => ({ ...sanitizeSave({}, "a"), ...over });
// A player with plenty of coins: golf coins on the device, holes enough to have earned them.
const rich = () => sanitizeSave({ devices: { a: { coins: 5000, holes: 200 } } }, "a");

describe("permits in the economy", () => {
  it("are Catalogue items of the permit kind, priced in the economy (300, the Rangefinder 500), never below the price", () => {
    expect(PERMIT_ITEMS.map((row) => row.permit)).toEqual(SURVEY);
    for (const row of PERMIT_ITEMS) expect(catalogueItem(row.id)).toMatchObject({ kind: "permit", source: "ministry" });
    expect(SURVEY.map(priceOfPermit)).toEqual([300, 300, 300, 500]);
    expect(floorOf("permit")).toBe(300);
    expect(priceOf("permit", "typical")).toBe(300);
    expect(priceOfPermit("nonsense")).toBeNull();
  });
});

describe("the first permit", () => {
  it("is chosen once, from the survey permits open at Grade 1, by a player who said yes", () => {
    expect(FIRST_CHOICES).toEqual(["spirit-level", "pocket-watch"]);
    expect(canChooseFirst(emptyMinistry())).toBe(false);
    let state = playing();
    expect(chooseFirst(state, "rangefinder", { today: DAY })).toBe(state);
    state = chooseFirst(state, "pocket-watch", { today: DAY });
    expect(owns(state, save(), "pocket-watch")).toBe(true);
    expect(canChooseFirst(state)).toBe(false);
    expect(chooseFirst(state, "spirit-level", { today: DAY })).toBe(state);
  });
});

describe("buying a permit", () => {
  it("is open by grade, once, from the shop's opening, with coins enough", () => {
    const state = playing();
    expect(buyProblem(state, rich(), "rangefinder", { progress: { grade: 1 }, today: DAY })).toBe("locked");
    expect(buyProblem(state, rich(), "spirit-level", { progress: { grade: 1 }, today: "2026-11-20" })).toBe("closed");
    expect(buyProblem(state, save(), "spirit-level", { progress: { grade: 1 }, today: DAY })).toBe("short");
    expect(buyProblem(state, rich(), "spirit-level", { progress: { grade: 1 }, today: DAY })).toBeNull();
    const bought = withPurchase(rich(), { key: PERMITS["spirit-level"].item, price: 300 }, Date.parse(`${DAY}T10:00:00Z`));
    expect(owns(state, bought, "spirit-level")).toBe(true);
    expect(buyProblem(state, bought, "spirit-level", { progress: { grade: 1 }, today: DAY })).toBe("owned");
    expect(buyProblem(state, rich(), "constructor", { progress: { grade: 99 }, today: DAY })).toBe("unknown");
  });
});

describe("the ceremony and the wallet", () => {
  const given = (id) => chooseFirst(playing(), id, { today: DAY });

  it("issues a held permit once, with a serial of its own, into a free sleeve", () => {
    const s = save();
    let state = issue(given("spirit-level"), s, "spirit-level", { today: DAY, seed: "a", now: 5, progress: { grade: 1 } });
    expect(state.permits.issued["spirit-level"]).toEqual({ day: DAY, no: serialOf("a", "spirit-level") });
    expect(String(state.permits.issued["spirit-level"].no)).toMatch(/^\d{6}$/);
    expect(carriedOf(state, s, { grade: 1 })).toEqual(["spirit-level"]);
    expect(issue(state, s, "spirit-level", { today: DAY, seed: "a", now: 6 })).toBe(state);
    // Not held: nothing.
    expect(issue(playing(), s, "pocket-watch", { today: DAY, seed: "a", now: 5 })).toEqual(playing());
  });

  it("has a sleeve at Grade 1, two at 3, three at 6, and swaps when full", () => {
    expect([1, 2, 3, 5, 6, 30].map((grade) => walletSize({ grade }))).toEqual([1, 1, 2, 2, 3, 3]);
    let s = rich();
    for (const id of ["pocket-watch", "ordnance-survey"]) s = withPurchase(s, { key: PERMITS[id].item, price: 300 }, Date.parse(`${DAY}T10:00:00Z`));
    let state = given("spirit-level");
    for (const id of ["spirit-level", "pocket-watch", "ordnance-survey"]) state = issue(state, s, id, { today: DAY, seed: "a", now: 1, progress: { grade: 3 } });
    expect(carriedOf(state, s, { grade: 3 })).toEqual(["spirit-level", "pocket-watch"]);
    // Full: carrying needs something to put back.
    expect(carry(state, s, "ordnance-survey", { now: 2, progress: { grade: 3 } })).toBe(state);
    state = carry(state, s, "ordnance-survey", { drop: "spirit-level", now: 2, progress: { grade: 3 } });
    expect(carriedOf(state, s, { grade: 3 })).toEqual(["ordnance-survey", "pocket-watch"]);
    state = putBack(state, s, "pocket-watch", { now: 3, progress: { grade: 3 } });
    expect(carriedOf(state, s, { grade: 3 })).toEqual(["ordnance-survey"]);
    // A smaller wallet (a lower grade on this copy) carries only what fits; nothing held is lost.
    expect(carriedOf(state, s, { grade: 1 })).toEqual(["ordnance-survey"]);
    expect(ownedPermits(state, s)).toEqual(["spirit-level", "pocket-watch", "ordnance-survey"]);
    // A refunded or never-bought permit is not carried, whatever the record says.
    expect(carriedOf(state, save(), { grade: 3 })).toEqual([]);
  });

  it("offers the tee's Change key only when there is something else to carry, and sends it where that is (mobile sweep #21)", () => {
    const s = save(); // no coins
    const one = issue(given("spirit-level"), s, "spirit-level", { today: DAY, seed: "a", now: 5, progress: { grade: 1 } });
    // One permit held and carried, nothing else held, nothing affordable: no key.
    expect(changeView(one, s, { progress: { grade: 1 }, today: DAY })).toBeNull();
    // Coins enough for another permit open at this grade: the key, to the window.
    expect(changeView(one, rich(), { progress: { grade: 1 }, today: DAY })).toBe("window");
    // Another permit held but not issued yet: the window (its counter), coins or not, shop open or not.
    const two = withPurchase(rich(), { key: PERMITS["pocket-watch"].item, price: 300 }, Date.parse(`${DAY}T10:00:00Z`));
    expect(changeView(one, two, { progress: { grade: 1 }, today: "2026-11-01" })).toBe("window");
    // Issued and waiting in the drawer: the wallet.
    const both = issue(one, two, "pocket-watch", { today: DAY, seed: "a", now: 6, progress: { grade: 1 } });
    expect(changeView(both, two, { progress: { grade: 1 }, today: DAY })).toBe("wallet");
  });

  it("deals a line of fine print by the serial", () => {
    expect(finePrintOf(123456)).toMatch(/^permFine_[0-7]$/);
    expect(finePrintOf("nonsense")).toBe("permFine_0");
  });
});

describe("the permits record", () => {
  it("is cleaned to known shapes, at most three carried", () => {
    const raw = playing({ permits: { given: { "spirit-level": DAY, "Bad Id": DAY, x: "soon" }, issued: { "spirit-level": { day: DAY, no: 123456 }, "pocket-watch": { day: "never" } }, carried: ["spirit-level", "a-b", "c-d", "e-f", "spirit-level"], carriedAt: 7 } });
    expect(sanitizeMinistry(raw).permits).toEqual({ given: { "spirit-level": DAY }, issued: { "spirit-level": { day: DAY, no: 123456 } }, carried: ["spirit-level", "a-b", "c-d"], carriedAt: 7 });
    expect(sanitizeMinistry(playing()).permits).toBeUndefined();
    expect(sanitizeMinistry(playing({ permits: "lots" })).permits).toBeUndefined();
  });

  it("joins two devices: every permit from both, the earlier day and serial, the later wallet; the same either way", () => {
    const a = playing({ permits: { given: { "spirit-level": DAY }, issued: { "spirit-level": { day: DAY, no: 200000 } }, carried: ["spirit-level"], carriedAt: 5 } });
    const b = playing({ permits: { given: { "pocket-watch": "2026-12-02" }, issued: { "spirit-level": { day: "2026-11-30", no: 300000 }, "pocket-watch": { day: "2026-12-02", no: 111111 } }, carried: ["pocket-watch"], carriedAt: 9 } });
    const ab = mergeMinistry(a, b).permits;
    expect(ab).toEqual(mergeMinistry(b, a).permits);
    expect(ab.given).toEqual({ "spirit-level": DAY, "pocket-watch": "2026-12-02" });
    expect(ab.issued["spirit-level"]).toEqual({ day: "2026-11-30", no: 300000 });
    expect(ab.carried).toEqual(["pocket-watch"]);
    expect(mergeMinistry(a, playing()).permits).toEqual(sanitizeMinistry(a).permits);
    // What has shown itself once, from either.
    const seenA = playing({ permits: { ...a.permits, shown: ["ordnance-survey"] } });
    expect(mergeMinistry(seenA, b).permits.shown).toEqual(["ordnance-survey"]);
    expect(sanitizeMinistry(playing({ permits: { ...a.permits, shown: ["ordnance-survey", "Bad", "ordnance-survey"] } })).permits.shown).toEqual(["ordnance-survey"]);
    // A name every object has is a key like any other, never a lookup on the object's prototype.
    const odd = playing({ permits: { given: { constructor: DAY }, issued: {}, carried: [], carriedAt: 0 } });
    expect(mergeMinistry(odd, a).permits.given.constructor).toBe(DAY);
  });
});

describe("the survey permits on a hole", async () => {
  const { createWorld } = await import("@/game/physics");
  const { cloneWorld } = await import("@/game/caddie");
  const { rangeOf, spiritLevelGuide, surveyOf, watchOf } = await import("@/rpg/permits/survey");
  const { isOn } = await import("@/game/mechanisms");
  const base = { width: 10, length: 20, tee: { x: 0, z: -8 }, cup: { x: 0, z: 8 }, walls: [], blocks: [], water: [], obstacles: [] };

  // Decision 2 of the mobile review's close-out (owner, 2026-11-20, option B): a straight line to the first wall.
  const lineLength = (guide) => (guide?.length ? Math.hypot(guide.at(-1).x - base.tee.x, guide.at(-1).z - base.tee.z) : 0);

  it("the Spirit Level draws a straight line along the aim to the first wall, on a copy, and never moves the real ball", () => {
    const world = createWorld(base);
    const before = JSON.stringify(world);
    // Aimed across the lane at a side: the line ends where the ball's edge meets the rail.
    const across = spiritLevelGuide(cloneWorld(world), { angle: Math.PI / 2, power: 0.8 });
    const bank = across.at(-1);
    expect(bank.bank).toBe(true);
    expect(bank.x).toBeCloseTo(5 - 0.32, 2);
    expect(bank.z).toBeCloseTo(base.tee.z, 6);
    expect(across.filter((p) => p.bank)).toHaveLength(1);
    // Every dot on the straight line from the ball, evenly spaced.
    for (const p of across) expect(Math.abs(p.z - base.tee.z)).toBeLessThan(1e-9);
    const gaps = across.slice(1).map((p, i) => Math.hypot(p.x - across[i].x, p.z - across[i].z));
    expect(Math.max(...gaps.slice(0, -1)) - Math.min(...gaps.slice(0, -1))).toBeLessThan(1e-9);
    expect(JSON.stringify(world)).toBe(before);
    // No power, no line (the arrow is not drawn either); nothing to read, nothing drawn.
    expect(spiritLevelGuide(cloneWorld(world), { angle: 0.6, power: 0 })).toBeNull();
    expect(spiritLevelGuide(null, { angle: 0, power: 1 })).toBeNull();
  });

  it("the Spirit Level is the same line at every power, so it never shows how far a putt goes", () => {
    const world = createWorld(base);
    for (let angle = -3.1; angle <= 3.1; angle += 0.1) {
      const firm = spiritLevelGuide(cloneWorld(world), { angle, power: 1 });
      for (const power of [0.05, 0.2, 0.5, 0.8]) expect(spiritLevelGuide(cloneWorld(world), { angle, power })).toEqual(firm);
    }
  });

  it("the Spirit Level stops at the first wall of any kind: an interior wall, a planter, a timed wall while it is up; and passes over ponds and obstacles", () => {
    const wall = { ...base, cup: { x: 0, z: -9 }, walls: [{ x1: -5, z1: -2, x2: 5, z2: -2 }] };
    // The cup behind the ball, out of the way: aimed up the lane (+z), the first wall is the board.
    const board = spiritLevelGuide(cloneWorld(createWorld({ ...wall, tee: { x: -3, z: -6 } })), { angle: 0.3, power: 0.5 });
    expect(board.at(-1).z).toBeCloseTo(-2 - 0.28 - 0.45 / 2, 2);
    const planter = spiritLevelGuide(cloneWorld(createWorld({ ...base, cup: { x: 0, z: 9.6 }, tee: { x: -3, z: -8 }, blocks: [{ x: -3, z: -3, w: 2, d: 1 }] })), { angle: 0, power: 0.5 });
    expect(planter.at(-1).z).toBeCloseTo(-3.5 - 0.28, 2);
    // A pond and a gnome in the way: the line goes over them to the far rail.
    const over = spiritLevelGuide(cloneWorld(createWorld({ ...base, cup: { x: 4, z: 9.6 }, tee: { x: -3, z: -8 }, water: [{ x: -3, z: -3, w: 2, d: 1 }], obstacles: [{ id: "g", type: "gnome", x: -3, z: 0 }] })), { angle: 0, power: 0.5 });
    expect(over.at(-1).z).toBeCloseTo(10 - 0.32, 2);
    // A wall on a clock counts only while it is up.
    const timed = { ...base, cup: { x: 4, z: 9.6 }, tee: { x: -3, z: -8 }, walls: [{ x1: -5, z1: 0, x2: 5, z2: 0, timed: { period: 4, share: 0.5 } }] };
    const w = cloneWorld(createWorld(timed));
    const ends = spiritLevelGuide(w, { angle: 0, power: 0.5 }).at(-1).z;
    expect(isOn(timed.walls[0].timed, w.time)).toBe(true);
    expect(ends).toBeCloseTo(-0.28 - 0.45 / 2, 2);
    w.time = 2.5;
    expect(isOn(timed.walls[0].timed, w.time)).toBe(false);
    expect(spiritLevelGuide(w, { angle: 0, power: 0.5 }).at(-1).z).toBeCloseTo(10 - 0.32, 2);
  });

  it("the Spirit Level stops at a shaped hole's edge", () => {
    const shaped = { ...base, cup: { x: 0, z: 9 }, tee: { x: -3, z: -8 }, pads: [{ id: "a", x: -2.5, z: 0, w: 5, d: 20, y: 0 }, { id: "b", x: 2.5, z: 5, w: 5, d: 10, y: 0 }] };
    // Aimed across to the right at z -8: the second pad does not reach there, so the edge is at x 0.
    const guide = spiritLevelGuide(cloneWorld(createWorld(shaped)), { angle: Math.PI / 2, power: 0.6 });
    expect(guide.at(-1).bank).toBe(true);
    expect(guide.at(-1).x).toBeCloseTo(0 - 0.32, 2);
  });

  it("the Spirit Level never draws a line passing within 3.5 m of the cup, at any aim", () => {
    const world = createWorld(base);
    let drawn = 0;
    for (let angle = -3.14; angle <= 3.14; angle += 0.01) {
      const guide = spiritLevelGuide(cloneWorld(world), { angle, power: 0.7 });
      if (!guide) continue;
      drawn += 1;
      for (const p of guide) expect(Math.hypot(p.x - base.cup.x, p.z - base.cup.z)).toBeGreaterThanOrEqual(3.5);
    }
    expect(drawn).toBeGreaterThan(100);
    // Aimed at the cup: nothing; a ball already within 3.5 m of it: nothing, whichever way it aims.
    expect(spiritLevelGuide(cloneWorld(world), { angle: 0, power: 1 })).toBeNull();
    const close = createWorld({ ...base, tee: { x: 0, z: 6 } });
    for (let angle = -3.1; angle <= 3.1; angle += 0.2) expect(spiritLevelGuide(cloneWorld(close), { angle, power: 1 })).toBeNull();
    // A long line spreads its dots thinner and never passes the aim guide's cap.
    expect(lineLength(spiritLevelGuide(cloneWorld(world), { angle: 0.5, power: 1 }))).toBeGreaterThan(8);
    const long = spiritLevelGuide(cloneWorld(createWorld({ ...base, length: 90, tee: { x: -4, z: -44 }, cup: { x: 4, z: 44 } })), { angle: 0, power: 1 });
    expect(long.length).toBeLessThanOrEqual(110);
    expect(long.at(-1).bank).toBe(true);
  });

  it("the Pocket Watch counts to the next windmill's opening, and is quiet on a hole with nothing timed", () => {
    expect(watchOf(createWorld(base))).toBeNull();
    const world = createWorld({ ...base, obstacles: [{ id: "m", type: "windmill", x: 0, z: 0 }] });
    const now = watchOf(world);
    expect(now.kind).toBe("windmill");
    expect(now.seconds).toBeGreaterThanOrEqual(0);
    world.obstacles[0].bladeAngle += 0.4;
    expect(watchOf(world).kind).toBe("windmill");
  });

  it("the Rangefinder measures the ball to the cup; the survey draws only shapes, with the tee at the bottom", () => {
    expect(rangeOf(createWorld(base))).toBe(16);
    const sheet = surveyOf({ ...base, walls: [{ x1: -2, z1: 0, x2: 2, z2: 0 }] });
    expect(sheet.ball.y).toBeGreaterThan(sheet.cup.y);
    expect(sheet.walls).toHaveLength(1);
    expect(Object.keys(sheet)).not.toContain("route");
    expect(surveyOf(null)).toBeNull();
  });

  it("the Ordnance Survey is cut to the hole's shape and centred, with its labels inside the sheet (R5, 2026-11-20)", () => {
    // A hole wider than it is long, in a tall box: the sheet is cut down to it, and it sits centred.
    const wide = { ...base, width: 20, length: 10, tee: { x: -8, z: 3 }, cup: { x: 9, z: -3 } };
    const sheet = surveyOf(wide, wide.tee, { width: 340, height: 600, fit: true });
    expect(sheet.height).toBeLessThan(260);
    const lane = sheet.pads[0];
    expect(lane.x).toBeCloseTo(sheet.width - lane.x - lane.w, 6);
    expect(lane.y).toBeCloseTo(sheet.height - lane.y - lane.h, 6);
    // The cup by the right-hand edge: its label goes to its left, and nothing runs off the sheet.
    expect(sheet.labels.cup.anchor).toBe("end");
    expect(sheet.labels.cup.x - 96).toBeGreaterThanOrEqual(0);
    expect(sheet.labels.ball.anchor).toBe("start");
    expect(sheet.labels.ball.x + 96).toBeLessThanOrEqual(sheet.width);
    for (const label of Object.values(sheet.labels)) {
      expect(label.y).toBeGreaterThanOrEqual(20);
      expect(label.y).toBeLessThanOrEqual(sheet.height);
    }
    // A long, narrow lane in a wide box: cut in width too, with room left for each label inside it.
    const narrow = { ...base, width: 4, length: 20, tee: { x: 1.5, z: 8 }, cup: { x: 1.5, z: -8 } };
    const slim = surveyOf(narrow, narrow.tee, { width: 396, height: 520, fit: true });
    expect(slim.width).toBeLessThan(396);
    for (const [key, label] of Object.entries(slim.labels)) {
      const at = key === "cup" ? slim.cup : slim.ball;
      expect(label.anchor === "start" ? label.x + 96 <= slim.width : label.x - 96 >= 0, key).toBe(true);
      expect(Math.abs(label.x - at.x)).toBe(14);
    }
    // Without `fit`, the box is kept as asked.
    expect(surveyOf(wide, wide.tee, { width: 340, height: 600 }).height).toBe(600);
  });
});
