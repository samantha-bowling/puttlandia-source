import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";
import { PUTTINGTON, PUTTINGTON_SPOTS } from "@/lib/story-places";
import { emptyMinistry, mergeMinistry } from "@/lib/ministry-record";
import { dayIndex, dayKeyOf } from "@/lib/clock";
import { TEMPERAMENTS } from "@/people/temperament";
import { feudsOn } from "@/people/web";
import { districtFeudsOn } from "@/people/world-web";
import { remember } from "@/rpg/ledger";
import { feudIdOf } from "@/rpg/conversation/feuds";
import { keptOutQuest, sideQuestOf } from "@/rpg/sides";
import { ASKS, askCondition } from "@/rpg/asks";
import { FACT_FIELDS } from "@/rpg/quests/engine";
import {
  SIDE_ASKS_FROM,
  canDo,
  favourById,
  favourOf,
  feudById,
  giversOn,
  handOver,
  isMet,
  noteFact,
  offersFor,
  pin,
  sideOutcome,
  sideThanks,
} from "@/rpg/pastimes/favours";
import { sideQuestOf as markOf } from "@/rpg/side-marks";

const EN = TRANSLATIONS.en;
const FROM = [{ place: PUTTINGTON, spots: PUTTINGTON_SPOTS }];
const days = (from, n) => Array.from({ length: n }, (_, i) => dayKeyOf(dayIndex(from) + i));
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", quests: { prologue: { s: 9, step: "", n: 0, at: "2026-11-01", done: "2026-11-02", cast: {}, c: {}, thanked: true, aside: false } } });

// Every choice favour dealt in town over a span: [favour].
function sideFavours(from, n) {
  const out = [];
  for (const day of days(from, n)) for (const { person } of giversOn(day)) {
    const favour = favourOf(day, person);
    if (favour?.ask.ask === "side") out.push(favour);
  }
  return out;
}

describe("choice favours (m5 5.3)", () => {
  const dealt = sideFavours(SIDE_ASKS_FROM, 15);

  it("the side ask is a kind of its own, on the board's fact", () => {
    expect(ASKS.side.fact).toBe("town.sided");
    expect(askCondition({ ask: "side", feud: "feud:x" })).toEqual({ fact: "town.sided", feud: "feud:x" });
    expect(FACT_FIELDS["town.sided"]).toEqual(["feud", "person"]);
  });

  it("is dealt while Puttington has a feud, by someone in neither side", () => {
    expect(dealt.length).toBeGreaterThan(0);
    for (const favour of dealt) {
      const feud = feudById(favour.ask.feud);
      expect(feud).toBeTruthy();
      expect([feud.a, feud.b]).not.toContain(favour.person);
      expect(dayIndex(feud.until) - dayIndex(favour.day)).toBeGreaterThanOrEqual(2);
      expect(favour.pay).toBe(40);
      expect(favour.note).toMatch(/^favAsk_side_[a-z]+_[123]$/);
      expect(favourById(favour.id)).toEqual(favour);
    }
  });

  it("deals nothing new before it opens, so older notes read as they did", () => {
    expect(sideFavours("2026-11-01", 18).length).toBe(0);
  });

  it("is offered only while the board still asks", () => {
    const favour = dealt[0];
    expect(canDo(favour, { from: FROM })).toBe(false);
    expect(canDo(favour, { from: FROM, board: () => true })).toBe(true);
  });

  it("is met by a side signed, by keeping out, or by the feud ending", () => {
    const favour = dealt[0];
    const feud = feudById(favour.ask.feud);
    const today = favour.day;
    let state = pin(playing(), favour.id, 1).state;
    const pinned = () => state.favours.pinned[0];
    expect(isMet(state, pinned(), today)).toBe(false);
    // Signed (the board's fact).
    const signed = noteFact(state, { kind: "town.sided", data: { feud: feudIdOf(feud), person: feud.b } }, today);
    expect(signed.met).toEqual([favour.id]);
    // Kept out: no fact, remembered with a side; the board stops asking.
    const out = { ...state, ledger: remember(state.ledger, feud.a, { day: today, quest: keptOutQuest(feud), choice: "out", at: 1 }) };
    expect(isMet(out, out.favours.pinned[0], today)).toBe(true);
    expect(sideOutcome(out, favour)).toBe("out");
    const handed = handOver(out, favour.id, { today });
    expect(handed.claims).toEqual([["favour_a", today, 40]]);
    expect(handed.favour.thanks).toBe(`favThanksOut_side_${favour.temperament}`);
    expect(offersFor(out, { today, dealt: [] }).map((o) => o.key)).toEqual([`favThanksOut_side_${favour.temperament}`]);
    // Signed, remembered as the board remembers it.
    const sided = { ...state, ledger: remember(state.ledger, feud.b, { day: today, quest: markOf(feudIdOf(feud)), choice: "signed", at: 1 }) };
    expect(sideOutcome(sided, favour)).toBe("signed");
    // The feud over before anything was done: it comes down anyway.
    expect(isMet(state, pinned(), feud.until)).toBe(true);
    expect(sideThanks(favour, sideOutcome(state, favour))).toBe("favThanksOver_side");
  });

  it("finds a feud from its id alone", () => {
    for (const feud of feudsOn("2026-11-20")) expect(feudById(feudIdOf(feud))).toEqual(feud);
    expect(feudById("feud:nobody|nobody|2026-11-20")).toBe(null);
    expect(feudById("nonsense")).toBe(null);
    for (const feud of districtFeudsOn("fondant-hills", "2027-02-20")) expect(feudById(feudIdOf(feud))).toEqual(feud);
    expect(districtFeudsOn("fondant-hills", "2027-02-20").length).toBe(1);
  });

  it("has every word in English", () => {
    for (const sort of TEMPERAMENTS) {
      for (let n = 1; n <= 3; n++) expect(EN[`favAsk_side_${sort}_${n}`], `${sort} ${n}`).toMatch(/\{subject\}/);
      expect(EN[`favThanks_side_${sort}`]).toBeTruthy();
      expect(EN[`favThanksOut_side_${sort}`]).toBeTruthy();
    }
    for (const key of ["favThanksOver_side", "favDo_side", "favSideKey", "sideNoteFrom", "sideNoteWarn"]) expect(EN[key], key).toBeTruthy();
  });
});

describe("choice favours: one at a time", () => {
  it("at most one person a place asks it a day", () => {
    for (const day of days(SIDE_ASKS_FROM, 12)) {
      const asking = giversOn(day).map(({ person }) => favourOf(day, person)).filter((x) => x?.ask.ask === "side");
      expect(asking.length, day).toBeLessThanOrEqual(1);
    }
  });

  it("is not offered while a note about the same feud is pinned", () => {
    const all = sideFavours(SIDE_ASKS_FROM, 12);
    const [a, b] = all;
    expect(a.ask.feud).toBe(b.ask.feud);
    const state = pin(playing(), a.id, 1).state;
    const can = { from: FROM, board: () => true };
    expect(offersFor(state, { today: b.day, dealt: [b], can }).filter((o) => o.id.startsWith("fav-offer"))).toEqual([]);
    expect(offersFor(playing(), { today: b.day, dealt: [b], can }).map((o) => o.id)).toEqual([`fav-offer|${b.id}`]);
  });

  // Final review M5F-03: two devices each pin a note for one feud; the join keeps both; one signature meets both.
  it("pays once a feud, even when a join has pinned two notes for it", () => {
    const [a, b] = sideFavours(SIDE_ASKS_FROM, 12);
    expect(a.ask.feud).toBe(b.ask.feud);
    let joined = mergeMinistry(pin(playing(), a.id, 1).state, pin(playing(), b.id, 2).state);
    expect(joined.favours.pinned.map((p) => p.id).sort()).toEqual([a.id, b.id].sort());
    const feud = feudById(a.ask.feud);
    const today = b.day;
    joined = noteFact(joined, { kind: "town.sided", data: { feud: feudIdOf(feud), person: feud.a } }, today).state;
    const taken = new Set();
    const first = handOver(joined, a.id, { today, claimed: (source) => taken.has(source) });
    first.claims.forEach(([source]) => taken.add(source));
    const second = handOver(first.state, b.id, { today, claimed: (source) => taken.has(source) });
    expect(first.claims.length).toBe(1);
    expect(second.claims).toEqual([]);
    // Both notes come down, the second thanked all the same.
    expect(second.state.favours.pinned).toEqual([]);
    expect(second.facts.length).toBe(1);
  });
});
