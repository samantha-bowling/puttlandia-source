import { describe, expect, it } from "vitest";
import { emptyMinistry } from "@/lib/ministry-record";
import { t } from "@/lib/i18n";
import { feudsOn } from "@/people/web";
import { handleFact } from "@/rpg/runtime";
import { dayNumber, memoriesOf, remember } from "@/rpg/ledger";
import { districtFeudEventsOn } from "@/people/world-web";
import { feudEnding } from "@/people/warmth";
import { sideQuestOf } from "@/rpg/side-marks";
import { regardOf } from "@/rpg/regard";
import { feudIdOf, feudTopics } from "@/rpg/conversation/feuds";
import { ENDING_DAYS, ENDING_LINES, boardAsks, endingOffers, keptOutQuest, liveFeudFor, petitionsOf, sideSigned, weeksQuarrel } from "@/rpg/sides";

// Milestone 3 step 3.7 (docs/design/m3a-ground.md 5.3): the parish notice board.

const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1 });
// A day with a live feud in Puttington.
function feudDay() {
  for (let i = 0; i < 120; i++) {
    const day = new Date(Date.parse("2026-11-16T00:00:00Z") + i * 86400000).toISOString().slice(0, 10);
    const [feud] = feudsOn(day);
    if (feud) return { day, feud };
  }
  return null;
}

describe("the notice board", () => {
  const found = feudDay();

  it("finds the live feud a person is in, and nobody else's", () => {
    expect(found).toBeTruthy();
    const { day, feud } = found;
    expect(liveFeudFor(feud.a, day)).toEqual(feud);
    expect(liveFeudFor(feud.b, day)).toEqual(feud);
    expect(liveFeudFor("keeper:nobody", day)).toBeNull();
  });

  it("pins two petitions with a slogan each, written for every subject", () => {
    const { feud } = found;
    const [a, b] = petitionsOf(feud);
    expect([a.person, b.person]).toEqual([feud.a, feud.b]);
    for (const subject of ["marrowShow", "hedge", "bench", "bunting", "gnome", "pie", "noticeboard", "goodBench", "sweeping", "sunnySpot", "waving", "unknown"]) {
      for (const { slogan } of petitionsOf({ a: "x", b: "y", subject })) expect(t(slogan, "en"), slogan).not.toBe(slogan);
    }
  });

  it("asks once a feud: not after a side is signed, here or in a conversation", () => {
    const { day, feud } = found;
    let state = playing();
    expect(boardAsks(state.ledger, feud)).toBe(true);
    state = handleFact(state, { kind: "town.sided", data: { feud: feudIdOf(feud), person: feud.a } }, { device: "a", now: Date.parse(`${day}T10:00:00Z`) });
    expect(boardAsks(state.ledger, feud)).toBe(false);
    // The side signed warms nothing at once, the other cools.
    expect(regardOf(state.ledger, feud.b, { day }).band).toBe("cool");
  });

  it("keeping out is remembered as a conversation remembers it: neither asks again", () => {
    const { day, feud } = found;
    const ledger = remember(playing().ledger, feud.a, { day, quest: keptOutQuest(feud), choice: "out", at: 1 });
    expect(boardAsks(ledger, feud)).toBe(false);
    expect(feudTopics({ person: feud.a, ledger, feuds: [feud], nameOf: () => "Someone" })).toEqual([]);
  });
});

describe("when a feud ends, and the week's quarrel", () => {
  const at = (day) => ({ device: "a", now: Date.parse(`${day}T10:00:00Z`) });
  const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
  // A Puttington feud and its two ends, for one ending and the other.
  function endedFeud(ending) {
    for (let i = 0; i < 400; i++) {
      const day = addDays("2026-11-16", i);
      for (const feud of feudsOn(day)) if (feud.since === day && feudEnding(feud).ending === ending) return feud;
    }
    return null;
  }

  it("remembers a side with the person, so it outlasts the Ledger's recent days", () => {
    const feud = endedFeud("made-up");
    const state = handleFact(playing(), { kind: "town.sided", data: { feud: feudIdOf(feud), person: feud.a } }, at(feud.since));
    expect(memoriesOf(state.ledger, feud.a).some((m) => m.quest === sideQuestOf(feudIdOf(feud)))).toBe(true);
    expect(sideSigned(state.ledger, feud)).toBe(feud.a);
    expect(boardAsks(state.ledger, feud)).toBe(false);
    // A hostile feud id leaves no memory.
    const odd = handleFact(playing(), { kind: "town.sided", data: { feud: "constructor", person: feud.a } }, at(feud.since));
    expect(memoriesOf(odd.ledger, feud.a)).toEqual([]);
  });

  it("thanks from the side signed, a let-go line from the other when they made up, each once", () => {
    const feud = endedFeud("made-up");
    expect(feud).toBeTruthy();
    let state = handleFact(playing(), { kind: "town.sided", data: { feud: feudIdOf(feud), person: feud.a } }, at(feud.since));
    // While it runs: nothing.
    expect(endingOffers(state, feud.since)).toEqual([]);
    const offers = endingOffers(state, feud.until);
    expect(offers.map((o) => o.to)).toEqual([feud.a, feud.b]);
    expect(offers[0].text).toMatch(/./);
    expect(offers[0].text).not.toMatch(/^sideEnd_/);
    // Said once: the thanks is remembered and not offered again; the other's still is.
    state = handleFact(state, { kind: "town.talked", data: { person: feud.a, offer: offers[0].id } }, at(feud.until));
    expect(endingOffers(state, feud.until).map((o) => o.to)).toEqual([feud.b]);
    // A week on, the lines have passed.
    expect(endingOffers(state, addDays(feud.until, ENDING_DAYS))).toEqual([]);
    expect(endingOffers({ ...state, optIn: "declined" }, feud.until)).toEqual([]);
  });

  it("no let-go line when they did not make up, and nothing for a feud with no side taken", () => {
    const feud = endedFeud("forgotten") || endedFeud("settled");
    const state = handleFact(playing(), { kind: "town.sided", data: { feud: feudIdOf(feud), person: feud.b } }, at(feud.since));
    expect(endingOffers(state, feud.until).map((o) => o.to)).toEqual([feud.b]);
    expect(endingOffers(playing(), feud.until)).toEqual([]);
  });

  it("has every ending line written", () => {
    for (const [set, n] of Object.entries(ENDING_LINES)) for (let i = 1; i <= n; i++) expect(t(`sideEnd_${set}_${i}`, "en")).not.toBe(`sideEnd_${set}_${i}`);
  });

  it("lists one quarrel a week, the same all week, and drops it once a side is taken", () => {
    const { day } = feudDay();
    let week = null;
    for (let i = 0; i < 120 && !week; i++) {
      const d = addDays(day, i);
      if (dayNumber(d) % 7 === 0 && weeksQuarrel(playing().ledger, d)) week = d;
    }
    expect(week).toBeTruthy();
    const feud = weeksQuarrel(playing().ledger, week);
    for (let i = 1; i < 7; i++) {
      const d = addDays(week, i);
      const stillOn = feudsOn(d).some((f) => f.id === feud.id);
      expect(weeksQuarrel(playing().ledger, d)?.id ?? null, d).toBe(stillOn ? feud.id : null);
    }
    const state = handleFact(playing(), { kind: "town.sided", data: { feud: feudIdOf(feud), person: feud.a } }, at(week));
    expect(weeksQuarrel(state.ledger, week)).toBeNull();
  });

  it("never mistakes one feud of a pair for another, however long the keys", () => {
    const a = "local:pink-beak-atoll:arcade-attendant-with-a-long-name";
    const b = "local:pink-beak-atoll:tribunal-clerk-with-a-long-name";
    const first = { a, b, subject: "bench", since: "2026-12-01", until: "2026-12-20" };
    const later = { ...first, since: "2027-03-01", until: "2027-03-20" };
    expect(feudIdOf(first).length).toBeGreaterThan(80);
    expect(keptOutQuest(first)).not.toBe(keptOutQuest(later));
    expect(sideQuestOf(feudIdOf(first))).not.toBe(sideQuestOf(feudIdOf(later)));
    expect(sideQuestOf(feudIdOf(first)).length).toBeLessThanOrEqual(80);
    const state = handleFact(playing(), { kind: "town.sided", data: { feud: feudIdOf(first), person: a } }, at("2026-12-02"));
    expect(sideSigned(state.ledger, first)).toBe(a);
    expect(sideSigned(state.ledger, later)).toBeNull();
    expect(boardAsks(state.ledger, later)).toBe(true);
  });

  it("finds a district feud's ending too", () => {
    let found = null;
    for (let i = 0; i < 400 && !found; i++) {
      const d = addDays("2026-11-16", i);
      for (const feud of districtFeudEventsOn(d).ending) if (feudEnding(feud).ending === "made-up") found = feud;
    }
    expect(found).toBeTruthy();
    const state = handleFact(playing(), { kind: "town.sided", data: { feud: feudIdOf(found), person: found.b } }, at(found.since));
    expect(endingOffers(state, found.until).map((o) => o.to)).toEqual([found.b, found.a]);
  });
});
