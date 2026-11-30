import { describe, expect, it } from "vitest";
import { dayIndex, dayKeyOf } from "@/lib/clock";
import { TRANSLATIONS } from "@/lib/strings";
import { PUTTINGTON, PUTTINGTON_SPOTS, spotsFor } from "@/lib/story-places";
import { districtFor } from "@/game/district-layout";
import { CLAIM_SOURCES, DAILY_SOURCES, GNOME_REGISTER } from "@/economy/sources";
import { emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { CAST, COUNT_CLAIMS, FIRST_SPOT, GLINT, KINDS, castOn, censusOpen, count, dayOf, dealDay, gazetteLine, gnomeMonday, nearOf, openedOn, placedFor, rangerOffer, registerOf, slipGnome } from "@/rpg/pastimes/gnomes";
import { whileOut } from "@/rpg/moments";

// The gnome census (docs/design/m5-pastimes.md 4): the day's deal, counting, the register, the pay.

const PROVINCES = ["pink-beak-atoll", "fondant-hills", "windmill-canton", "dairy-downs", "cinder-peaks"];
const fromWith = (ids) => [{ place: PUTTINGTON, spots: PUTTINGTON_SPOTS }, ...ids.map((id) => ({ place: id, spots: spotsFor(districtFor(id)) }))];
const FROM = fromWith(PROVINCES);
const kindOf = (place, spot) => FROM.find((p) => p.place === place).spots.find((s) => s.id === spot)?.kind;

const days = (from, n) => Array.from({ length: n }, (_, i) => dayKeyOf(dayIndex(from) + i));
const MONDAY = "2026-11-16";
const TUESDAY = "2026-11-17";

const playing = (extra = {}) => ({ ...emptyMinistry(), optIn: "accepted", quests: { prologue: { s: 5, step: "done", n: 0, at: 1, done: "2026-11-15", cast: {}, c: {} } }, ...extra });

describe("the cast", () => {
  it("has 24 gnomes, each with a name, pose, prop and note, and a registration claim", () => {
    expect(CAST).toHaveLength(24);
    expect(new Set(CAST).size).toBe(24);
    expect(Object.keys(GNOME_REGISTER)).toEqual([...CAST]);
    for (const id of CAST) for (const part of ["Name", "Pose", "Prop", "Note"]) expect(TRANSLATIONS.en[`gnome${part}_${id}`], `${part} ${id}`).toBeTruthy();
  });

  it("pays through the economy's own rows", () => {
    for (const source of COUNT_CLAIMS) expect(DAILY_SOURCES[source]?.most).toBe(10);
    expect(CLAIM_SOURCES.gnomereg).toMatchObject({ most: 25, ids: GNOME_REGISTER });
  });

  it("splits into two halves a week that take the days in turn", () => {
    const [mon, tue] = [castOn(MONDAY), castOn(TUESDAY)];
    expect(mon).toHaveLength(12);
    expect(new Set([...mon, ...tue]).size).toBe(24);
  });
});

describe("the day's deal", () => {
  it("is five gnomes, two in town and three in provinces, and six on Gnome Monday", () => {
    expect(gnomeMonday(MONDAY)).toBe(true);
    expect(gnomeMonday(TUESDAY)).toBe(false);
    const tue = dealDay(TUESDAY, FROM);
    expect(tue).toHaveLength(5);
    expect(tue.filter((g) => g.place === PUTTINGTON)).toHaveLength(2);
    expect(new Set(tue.filter((g) => g.place !== PUTTINGTON).map((g) => g.place)).size).toBe(3);
    const mon = dealDay(MONDAY, FROM);
    expect(mon).toHaveLength(6);
    expect(mon.filter((g) => g.place === PUTTINGTON)).toHaveLength(3);
  });

  it("is the same for everyone with the same provinces, whatever order they come in", () => {
    expect(dealDay(TUESDAY, fromWith([...PROVINCES].reverse()))).toEqual(dealDay(TUESDAY, FROM));
  });

  it("keeps a province's gnome spot when another province opens", () => {
    const fewer = dealDay(TUESDAY, fromWith(PROVINCES.slice(0, 3)));
    const more = dealDay(TUESDAY, FROM);
    const spotsIn = (deal) => Object.fromEntries(deal.map((g) => [g.place, g.spot]));
    for (const [place, spot] of Object.entries(spotsIn(more))) if (place in spotsIn(fewer) && place !== PUTTINGTON) expect(spotsIn(fewer)[place]).toBe(spot);
  });

  it("stands gnomes only at the right kinds of place, never twice in a day", () => {
    for (const day of days("2026-11-01", 40)) {
      const deal = dealDay(day, FROM);
      expect(new Set(deal.map((g) => g.gnome)).size).toBe(deal.length);
      for (const g of deal) {
        expect(KINDS, `${day} ${g.place}:${g.spot}`).toContain(kindOf(g.place, g.spot));
        expect(g.nudge).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("never stands a gnome in the same place two days running", () => {
    const list = days("2026-10-01", 120);
    for (let i = 1; i < list.length; i++) {
      const before = new Map(dealDay(list[i - 1], FROM).map((g) => [g.gnome, g.place]));
      for (const g of dealDay(list[i], FROM)) expect(before.get(g.gnome), `${list[i]} ${g.gnome}`).not.toBe(g.place);
    }
  });

  it("stands the census's first gnome on the Records Office steps", () => {
    const first = dealDay(TUESDAY, FROM, { first: true });
    expect(first.find((g) => g.place === PUTTINGTON).spot).toBe(FIRST_SPOT);
  });
});

describe("counting", () => {
  const today = TUESDAY;
  const state = playing();

  it("opens the day after the prologue ends, for a player who said yes", () => {
    expect(openedOn(state)).toBe("2026-11-16");
    expect(censusOpen(state, "2026-11-15")).toBe(false);
    expect(censusOpen(state, today)).toBe(true);
    expect(censusOpen({ ...state, optIn: "declined" }, today)).toBe(false);
    expect(dayOf({ ...state, quests: {} }, { today, from: FROM })).toEqual([]);
  });

  it("counts a gnome once a day, pays 10 and registers it once for 25", () => {
    const [g] = dayOf(state, { today, from: FROM });
    const first = count(state, { today, gnome: g.gnome, place: g.place, from: FROM });
    expect(first).toMatchObject({ again: false, fresh: true, claims: [["gnome_1", 10]], register: [`gnomereg:${g.gnome}`, 25], complete: false });
    expect(first.facts).toEqual([{ kind: "item.found", data: { item: `gnome:${g.gnome}` } }]);
    expect(first.state.gnomes.reg[g.gnome]).toEqual({ first: today, seen: 1, last: g.place });
    const again = count(first.state, { today, gnome: g.gnome, place: g.place, from: FROM });
    expect(again).toMatchObject({ again: true, claims: [], register: null, facts: [] });
    expect(again.state).toBe(first.state);
  });

  it("refuses a gnome that is not out today, or not in the place tapped", () => {
    const [g] = dayOf(state, { today, from: FROM });
    const absent = CAST.find((id) => !dayOf(state, { today, from: FROM }).some((d) => d.gnome === id));
    expect(count(state, { today, gnome: absent, place: PUTTINGTON, from: FROM })).toBe(null);
    expect(count(state, { today, gnome: g.gnome, place: "nowhere", from: FROM })).toBe(null);
  });

  it("completes the return with the last gnome, and pays one slot a gnome", () => {
    let s = state;
    const day = dayOf(s, { today, from: FROM });
    const taken = new Set();
    const outs = day.map((g) => {
      const out = count(s, { today, gnome: g.gnome, place: g.place, from: FROM, claimed: (source) => taken.has(source) });
      s = out.state;
      for (const [source] of out.claims) taken.add(source);
      return out;
    });
    expect(outs.map((o) => o.claims[0][0])).toEqual(COUNT_CLAIMS.slice(0, day.length));
    expect(outs.map((o) => o.complete)).toEqual([...Array(day.length - 1).fill(false), true]);
    expect(outs.at(-1).facts).toContainEqual({ kind: "pastime.finished", data: { pastime: "gnomes" } });
    expect(dayOf(s, { today, from: FROM }).every((g) => g.counted)).toBe(true);
  });

  it("counts a known gnome again another day, without registering it twice", () => {
    const [g] = dayOf(state, { today, from: FROM });
    const s = count(state, { today, gnome: g.gnome, place: g.place, from: FROM }).state;
    const later = days(today, 30).slice(1).find((day) => dayOf(s, { today: day, from: FROM }).some((d) => d.gnome === g.gnome));
    const there = dayOf(s, { today: later, from: FROM }).find((d) => d.gnome === g.gnome);
    const out = count(s, { today: later, gnome: g.gnome, place: there.place, from: FROM });
    expect(out).toMatchObject({ fresh: false, register: null });
    expect(out.state.gnomes.reg[g.gnome]).toEqual({ first: today, seen: 2, last: there.place });
  });

  it("keeps what it records through the save's cleaning and a join", () => {
    let s = state;
    for (const g of dayOf(s, { today, from: FROM }).slice(0, 3)) s = count(s, { today, gnome: g.gnome, place: g.place, from: FROM }).state;
    expect(sanitizeMinistry(s).gnomes).toEqual(s.gnomes);
    expect(mergeMinistry(s, state).gnomes).toEqual(s.gnomes);
    expect(registerOf(s)).toHaveLength(3);
  });
});

describe("in the world", () => {
  it("places each gnome tappable, glinting at Keen Eye's distance", () => {
    const day = dayOf(playing(), { today: TUESDAY, from: FROM });
    const placed = placedFor(day, 2);
    expect(placed).toHaveLength(day.length);
    expect(placed[0]).toMatchObject({ id: day[0].gnome, place: day[0].place, spot: day[0].spot, tap: true, glint: GLINT[2] });
    expect(placedFor(day, 9)[0].glint).toBe(GLINT.at(-1));
  });
});

describe("the Ranger and the slip", () => {
  const today = TUESDAY;

  it("on the census's first day, says the gnomes have moved again, once", () => {
    const state = playing();
    const first = rangerOffer(state, { today: "2026-11-16", from: FROM });
    expect(first).toMatchObject({ to: "walker:ranger", key: "gnomeRangerFirst", id: "gnome-first:2026-11-16" });
    expect(rangerOffer(state, { today: "2026-11-16", from: FROM, said: [first.id] })).toBe(null);
  });

  it("hints at the first gnome not yet counted, by its prop and the nearest named thing, never its own spot", () => {
    const state = playing();
    const day = dayOf(state, { today, from: FROM });
    const hint = rangerOffer(state, { today, from: FROM });
    expect(hint).toMatchObject({ key: "gnomeRangerHint", gnome: day[0].gnome, args: { prop: `gnomeProp_${day[0].gnome}` } });
    expect(TRANSLATIONS.en[hint.args.near]).toBeTruthy();
    const counted = count(state, { today, gnome: day[0].gnome, place: day[0].place, from: FROM }).state;
    expect(rangerOffer(counted, { today, from: FROM }).gnome).toBe(day[1].gnome);
    expect(rangerOffer(state, { today, from: FROM, said: [hint.id] })).toBe(null);
  });

  it("finds a named thing near every spot a gnome can stand", () => {
    for (const day of days("2026-11-01", 30)) for (const g of dealDay(day, FROM)) expect(nearOf(g.place, g.spot), `${g.place}:${g.spot}`).toBeTruthy();
    expect(nearOf(PUTTINGTON, "records")).not.toBe("townRecords");
  });

  it("puts a registered gnome on a returning player's slip after two weeks away, a province's first", () => {
    let state = playing();
    const day = dayOf(state, { today, from: FROM });
    for (const g of day) state = count(state, { today, gnome: g.gnome, place: g.place, from: FROM }).state;
    expect(slipGnome(state, day, 13)).toBe(null);
    expect(slipGnome(state, day, 20).place).not.toBe(PUTTINGTON);
    expect(slipGnome(playing(), day, 20)).toBe(null);
    const out = whileOut(state, { since: "2026-10-20", today, gnomes: day });
    expect(out.lines).toContainEqual({ tick: "gnome", key: "gnomeSlip", args: { place: slipGnome(state, day, 20).place } });
  });
});

describe("the Gazette's line", () => {
  it("runs now and then, for a player with a gnome registered, and is the same for a day", () => {
    let state = playing();
    expect(days("2026-11-16", 60).some((d) => gazetteLine(state, d))).toBe(false);
    const [g] = dayOf(state, { today: TUESDAY, from: FROM });
    state = count(state, { today: TUESDAY, gnome: g.gnome, place: g.place, from: FROM }).state;
    const lines = days("2026-11-16", 120).map((d) => gazetteLine(state, d));
    const ran = lines.filter(Boolean);
    expect(ran.length).toBeGreaterThan(15);
    expect(ran.length).toBeLessThan(50);
    for (const line of ran) expect(TRANSLATIONS.en[line.key], line.key).toBeTruthy();
    expect(new Set(ran.map((l) => l.key)).size).toBeGreaterThan(1);
    expect(gazetteLine(state, "2026-12-01")).toEqual(gazetteLine(state, "2026-12-01"));
  });
});

// M5-07: the count's claim is the first free slot, not the nth: a slot taken elsewhere is not paid twice.
describe("a count's claim", () => {
  it("takes the first slot not yet claimed", () => {
    const state = playing();
    const [g] = dayOf(state, { today: TUESDAY, from: FROM });
    const out = count(state, { today: TUESDAY, gnome: g.gnome, place: g.place, from: FROM, claimed: (s) => s === COUNT_CLAIMS[0] });
    expect(out.claims).toEqual([[COUNT_CLAIMS[1], 10]]);
    expect(count(state, { today: TUESDAY, gnome: g.gnome, place: g.place, from: FROM, claimed: () => true }).claims).toEqual([]);
  });
});
