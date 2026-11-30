import { describe, expect, it } from "vitest";
import { dayKeyOf, dayNumber, emptyLedger } from "@/rpg/ledger";
import { handleFact, rowsOf } from "@/rpg/runtime";
import { BOND_STEP_MERIT, bondMerit, trackOf } from "@/rpg/tracks";
import { BOND_STEPS, CARE_WAYS, COMPANION_POOL, NAMES, RETIRED_COMPANIONS, coatOf, kindOf } from "@/rpg/companions/pool";
import { COMPANION_ID, adopt, care, caredToday, companionsOf, dealAgain, dealNames, dealOffer, lovedChoice, mayAdopt, newCompanionId } from "@/rpg/companions/care";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { TRANSLATIONS } from "@/lib/strings";
import { ASSET_ID } from "@/game/polyfork";
import { favouriteTime } from "@/rpg/companions/routine";

// Companions (docs/rpg-design.md 12.2; docs/companions.md, the Companion Contract; milestone 2, step 2.7).

const DAY = "2026-11-11";
const nextDay = (day, n) => dayKeyOf(dayNumber(day) + n);
const en = TRANSLATIONS.en;
// A moment on the device's own clock, on a day at an hour.
const localAt = (day, hour) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d, hour);
};
const playing = (over = {}) => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } }, ...over });

function adopted(seed = "device-a", n = 0, id = "c00000001") {
  const state = playing();
  const offer = dealOffer(seed, n)[0];
  const name = dealNames(seed, offer)[0];
  return adopt(state, { offer, name, id, today: DAY, seed });
}

describe("the Companion Contract (docs/companions.md)", () => {
  it("keeps every entry in a class and a tier, at companion size, with a Polyfork asset and a stand-in", () => {
    for (const kind of [...COMPANION_POOL, ...RETIRED_COMPANIONS]) {
      expect(["home", "provincial", "fantasy"], kind.id).toContain(kind.class);
      expect(["common", "eccentric", "provincial", "royal", "fantasy", "story"], kind.id).toContain(kind.tier);
      // A fantasy creature is the Royal rank's own schedule (milestone 6: its own unlock row, its own Letters Patent),
      // and nothing else is.
      expect(kind.class === "fantasy", kind.id).toBe(kind.tier === "fantasy");
      expect(ASSET_ID.test(kind.asset), kind.id).toBe(true);
      expect(kind.size, kind.id).toBeGreaterThan(0.3);
      expect(kind.size, kind.id).toBeLessThanOrEqual(1);
      expect(kind.standIn.body, kind.id).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it("never reuses an id, a coat or a care choice within a kind, or a name", () => {
    const ids = [...COMPANION_POOL, ...RETIRED_COMPANIONS].map((k) => k.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const kind of COMPANION_POOL) {
      expect(new Set(kind.coats.map((c) => c.id)).size, kind.id).toBe(kind.coats.length);
      for (const way of CARE_WAYS) expect(new Set(kind.care[way].map((c) => c.id)).size, `${kind.id} ${way}`).toBe(3);
    }
    expect(new Set(NAMES).size).toBe(NAMES.length);
  });

  it("opens the Common tier with the five home animals the design names, then the owner's breeds (milestone 6)", () => {
    expect(COMPANION_POOL.filter((k) => k.tier === "common").map((k) => k.id)).toEqual(["dog", "cat", "rabbit", "duck", "hen", "xolo", "village-hen"]);
  });

  it("keeps the main-side list of kinds in step with the pool, append only", async () => {
    const { COMPANION_KINDS } = await import("@/lib/companion-kinds");
    expect(COMPANION_KINDS.map(({ id, asset, tier }) => [id, asset, tier])).toEqual(COMPANION_POOL.map(({ id, asset, tier }) => [id, asset, tier]));
  });

  it("has every word it shows: kinds, coats, lines, voices, care choices, reactions, names, steps and tricks", () => {
    const missing = [];
    const need = (key) => typeof en[key] === "string" || missing.push(key);
    for (const kind of COMPANION_POOL) {
      need(`compKind_${kind.id}`);
      need(`compGreet_${kind.id}`);
      kind.coats.forEach((coat) => need(coat.word));
      kind.lines.forEach(need);
      Object.values(kind.voice).forEach(need);
      expect(Object.keys(kind.care).sort(), kind.id).toEqual([...CARE_WAYS].sort());
      for (const way of CARE_WAYS) {
        expect(kind.care[way].length, `${kind.id} ${way}`).toBe(3);
        for (const choice of kind.care[way]) {
          need(choice.label);
          need(choice.thing);
        }
        need(`compLoved_${kind.id}_${way}`);
        need(`compPolite_${kind.id}_${way}`);
      }
    }
    NAMES.forEach((name) => need(`compName_${name}`));
    BOND_STEPS.forEach((step) => {
      need(step.name);
      need(step.line);
      if (step.trick) need(`compTrick_${step.trick}`);
    });
    expect(missing).toEqual([]);
  });

  it("has five bond steps, a trick for each after the first", () => {
    expect(BOND_STEPS.map((s) => en[s.name])).toEqual(["New arrival", "Settling in", "Firm friends", "Inseparable", "Kindred spirits"]);
    expect(BOND_STEPS[0].trick).toBe(null);
    expect(BOND_STEPS.slice(1).every((s) => s.trick)).toBe(true);
  });
});

describe("Form C", () => {
  it("deals three different animals, the same three each time for one player, others on asking again", () => {
    const a = dealOffer("device-a", 0);
    expect(a).toHaveLength(3);
    expect(new Set(a.map((o) => o.kind)).size).toBe(3);
    expect(dealOffer("device-a", 0)).toEqual(a);
    const seen = new Set();
    for (let n = 0; n < 12; n++) dealOffer("device-a", n).forEach((o) => seen.add(`${o.kind}/${o.coat}`));
    expect(seen.size).toBeGreaterThan(8);
    for (const offer of a) expect(coatOf(kindOf(offer.kind), offer.coat).id).toBe(offer.coat);
  });

  it("is open once the Clerk has asked, whatever the answer, and never to a player who has not said yes to the Ministry", () => {
    expect(mayAdopt(playing())).toBe(true);
    expect(mayAdopt(playing({ quests: { prologue: { s: 6, step: "namesAsk", c: { companion: "no" } } } }))).toBe(true);
    expect(mayAdopt(playing({ quests: { prologue: { s: 2, step: "homeAsk" } } }))).toBe(false);
    // Being asked is not answering: at the question itself, not yet.
    expect(mayAdopt(playing({ quests: { prologue: { s: 4, step: "companion" } } }))).toBe(false);
    expect(mayAdopt({ ...playing(), optIn: "declined" })).toBe(false);
  });

  it("deals three names on file, none already in the household", () => {
    const offer = dealOffer("device-a", 0)[0];
    const names = dealNames("device-a", offer);
    expect(names).toHaveLength(3);
    expect(new Set(names).size).toBe(3);
    expect(dealNames("device-a", offer, names).some((n) => names.includes(n))).toBe(false);
  });

  it("adopts only what the form offered, with one of its names", () => {
    const state = adopted();
    expect(companionsOf(state)).toEqual([{ id: "c00000001", kind: expect.any(String), coat: expect.any(String), name: expect.any(String), since: DAY }]);
    const seed = "device-a";
    const offer = dealOffer(seed, 0)[0];
    // A name not dealt, a kind not open, a coat it does not come in, a bad id: nothing changes.
    expect(adopt(playing(), { offer, name: "notAName", id: "c00000002", today: DAY, seed })).toEqual(playing());
    expect(adopt(playing(), { offer: { ...offer, kind: "dragon" }, name: dealNames(seed, offer)[0], id: "c00000002", today: DAY, seed })).toEqual(playing());
    expect(adopt(playing(), { offer: { ...offer, coat: "tartan" }, name: dealNames(seed, offer)[0], id: "c00000002", today: DAY, seed })).toEqual(playing());
    expect(adopt(playing(), { offer, name: dealNames(seed, offer)[0], id: "../x", today: DAY, seed })).toEqual(playing());
  });

  it("asks again as often as the player likes, and starts afresh after an adoption", () => {
    let state = dealAgain(dealAgain(playing()));
    expect(state.companions.deal).toBe(2);
    const offer = dealOffer("s", 2)[1];
    state = adopt(state, { offer, name: dealNames("s", offer)[0], id: "c00000009", today: DAY, seed: "s" });
    expect(state.companions.deal).toBe(0);
  });

  it("makes ids of the right shape", () => {
    for (let i = 0; i < 20; i++) expect(newCompanionId()).toMatch(COMPANION_ID);
  });
});

describe("care", () => {
  it("is Feed, Brush and Play, each once a day, and always gives", () => {
    let state = adopted();
    const id = "c00000001";
    const kind = kindOf(companionsOf(state)[0].kind);
    const now = localAt(DAY, favouriteTime(id) === "morning" ? 14 : 9);
    const feed = care(state, { id, way: "feed", choice: kind.care.feed[0].id, today: DAY, now });
    expect(feed.first).toBe(true);
    // `when`: the time of day it was cared for (a gentle routine reads it; out of its time there is no `rhythm`).
    expect(feed.fact).toEqual({ kind: "companion.cared", data: { companion: id, how: "feed", choice: kind.care.feed[0].id, loved: feed.loved, when: favouriteTime(id) === "morning" ? "afternoon" : "morning" } });
    state = feed.state;
    expect(care(state, { id, way: "feed", choice: kind.care.feed[1].id, today: DAY })).toBe(null);
    const brush = care(state, { id, way: "brush", choice: kind.care.brush[0].id, today: DAY });
    expect(brush.first).toBe(false);
    expect(caredToday(brush.state, id, DAY)).toEqual({ feed: true, brush: true });
    // The next day, everything again; yesterday is not kept.
    expect(caredToday(brush.state, id, nextDay(DAY, 1))).toEqual({});
    expect(care(brush.state, { id, way: "feed", choice: kind.care.feed[0].id, today: nextDay(DAY, 1) }).first).toBe(true);
  });

  it("refuses what is not one of its choices, or a companion not in the household", () => {
    const state = adopted();
    expect(care(state, { id: "c00000001", way: "feed", choice: "steak", today: DAY })).toBe(null);
    expect(care(state, { id: "c00000001", way: "walk", choice: "x", today: DAY })).toBe(null);
    expect(care(state, { id: "c99999999", way: "feed", choice: "biscuit", today: DAY })).toBe(null);
  });

  it("has one loved choice of each way, its own, and loves it whenever it is given", () => {
    const state = adopted();
    const entry = companionsOf(state)[0];
    for (const way of CARE_WAYS) {
      const loved = lovedChoice(entry, way);
      expect(kindOf(entry.kind).care[way].map((c) => c.id)).toContain(loved);
      expect(care(state, { id: entry.id, way, choice: loved, today: DAY }).loved).toBe(true);
    }
    // Likes are seeded by the companion, so two of a kind need not like the same things.
    const likes = new Set();
    for (let i = 0; i < 30; i++) likes.add(CARE_WAYS.map((way) => lovedChoice({ ...entry, id: `c0000${String(i).padStart(4, "0")}` }, way)).join());
    expect(likes.size).toBeGreaterThan(5);
  });
});

describe("Bond and Grade", () => {
  const caredDay = (state, id, day, loves) => {
    const entry = companionsOf(state)[0] || { id, kind: "dog" };
    let next = state;
    for (const way of CARE_WAYS) {
      const kind = kindOf(entry.kind);
      const choice = loves ? lovedChoice(entry, way) : kind.care[way].find((c) => c.id !== lovedChoice(entry, way)).id;
      // Away from its favourite time, so a gentle routine adds nothing here (tests/companion-routine.test.js has it).
      const out = care(next, { id, way, choice, today: day, now: localAt(day, favouriteTime(id) === "morning" ? 14 : 9) });
      next = handleFact(out.state, out.fact, { device: "a", now: Date.parse(`${day}T10:00:00Z`) });
    }
    return next;
  };

  it("files a care under the companion, the way, and what it loves", () => {
    const rows = rowsOf({ kind: "companion.cared", data: { companion: "c00000001", how: "feed", loved: true } });
    expect(rows.map((r) => r.data.companion)).toEqual(["c00000001", "c00000001:feed", "c00000001:feed:loved"]);
    expect(rowsOf({ kind: "companion.cared", data: { companion: "c00000001", how: "brush", loved: false } })).toHaveLength(2);
    // A subject that would pass for one of those rows is not filed at all.
    expect(rowsOf({ kind: "companion.cared", data: { companion: "c00000001:feed:loved", how: "feed" } })).toEqual([]);
    expect(rowsOf({ kind: "town.talked", data: { person: "a" } })).toHaveLength(1);
    // Only a real companion id gets the rows Bond weighs.
    expect(rowsOf({ kind: "companion.cared", data: { companion: "maple", how: "feed", loved: true } })).toHaveLength(1);
  });

  it("grows much faster for care it loves than care on autopilot, and never falls", () => {
    let loved = adopted();
    let plain = adopted();
    const id = "c00000001";
    for (let d = 0; d < 4; d++) {
      loved = caredDay(loved, id, nextDay(DAY, d), true);
      plain = caredDay(plain, id, nextDay(DAY, d), false);
    }
    expect(trackOf(loved.ledger, "bond", id).points).toBe(4 * 11);
    expect(trackOf(plain.ledger, "bond", id).points).toBe(4 * 5);
    expect(trackOf(loved.ledger, "bond", id).step).toBe(2);
    expect(trackOf(plain.ledger, "bond", id).step).toBe(1);
    // A month away loses nothing.
    expect(trackOf(caredDay(loved, id, nextDay(DAY, 40), false).ledger, "bond", id).points).toBe(4 * 11 + 5);
  });

  it("brings the first step on the first day of everything it loves", () => {
    const state = caredDay(adopted(), "c00000001", DAY, true);
    expect(trackOf(state.ledger, "bond", "c00000001").step).toBe(1);
  });

  it("pays Grade merit for each bond step, generous for the first companions and tapering after", () => {
    let state = adopted();
    for (let d = 0; d < 4; d++) state = caredDay(state, "c00000001", nextDay(DAY, d), true);
    expect(bondMerit(state.ledger)).toBe(2 * BOND_STEP_MERIT[0]);
    expect(trackOf(state.ledger, "grade").points).toBe(2 * BOND_STEP_MERIT[0]);
    expect(BOND_STEP_MERIT.every((m, i) => i === 0 || m <= BOND_STEP_MERIT[i - 1])).toBe(true);
    // A subject that is not a companion's id earns nothing for Grade, however much it is cared for.
    let odd = playing();
    for (let d = 0; d < 30; d++) odd = handleFact(odd, { kind: "companion.cared", data: { companion: "maple", how: "feed" } }, { device: "a", now: Date.parse(`${nextDay(DAY, d)}T10:00:00Z`) });
    expect(bondMerit(odd.ledger)).toBe(0);
  });
});

describe("the record", () => {
  it("keeps companions through cleaning, and drops what is malformed", () => {
    const state = adopted();
    const raw = JSON.parse(JSON.stringify(state));
    raw.companions.list.push({ id: "bad id", kind: "dog", coat: "golden", name: "biscuit", since: DAY });
    raw.companions.list.push({ id: "c00000002", kind: "<script>", coat: "golden", name: "biscuit", since: DAY });
    raw.companions.list.push({ id: "c00000001", kind: "cat", coat: "grey", name: "pip", since: DAY });
    raw.companions.care = { day: DAY, done: { c00000001: ["feed", "hack"], c00000077: ["feed"] } };
    const clean = sanitizeMinistry(raw);
    expect(clean.companions.list).toEqual(state.companions.list);
    expect(clean.companions.care).toEqual({ day: DAY, done: { c00000001: ["feed"] } });
  });

  it("joins two devices' households, keeping both adoptions and today's care from both", () => {
    const a = care(adopted("s", 0, "c0000000a"), { id: "c0000000a", way: "feed", choice: kindOf(adopted("s", 0, "c0000000a").companions.list[0].kind).care.feed[0].id, today: DAY }).state;
    const bBase = adopted("t", 1, "c0000000b");
    const b = { ...bBase, companions: { ...bBase.companions, deal: 3 } };
    const joined = mergeMinistry(a, b);
    expect(joined.companions.list.map((c) => c.id).sort()).toEqual(["c0000000a", "c0000000b"]);
    expect(joined.companions.deal).toBe(3);
    expect(joined.companions.care.done).toEqual({ c0000000a: ["feed"] });
    expect(mergeMinistry(b, a)).toEqual(joined);
    expect(mergeMinistry(joined, joined)).toEqual(joined);
  });

  it("has no companions until there are some", () => {
    expect(sanitizeMinistry(emptyMinistry()).companions).toBeUndefined();
    expect(mergeMinistry(emptyMinistry(), emptyMinistry()).companions).toBeUndefined();
  });
});
