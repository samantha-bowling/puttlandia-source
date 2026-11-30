import { describe, expect, it } from "vitest";
import { emptyMinistry, mergeMinistry } from "@/lib/ministry-record";
import { FACT_KINDS } from "@/lib/facts";
import { handleFact } from "@/rpg/runtime";
import { dayNumber, recordFact, totals } from "@/rpg/ledger";
import { COOL_FADE_DAYS, REGARD_INPUTS, isStrained, regardOf } from "@/rpg/regard";
import { trackOf } from "@/rpg/tracks";

// Milestone 3 step 3.7 (docs/design/m3a-ground.md 5.1 and 5.3): Regard, worked out from the Ledger.

const A = "local:fondant-hills:sponge-champion";
const B = "local:fondant-hills:gingerbread-builder";
const FEUD = `feud:${A}|${B}|2026-12-01`;
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1 });
const at = (day) => ({ device: "a", now: Date.parse(`${day}T10:00:00Z`) });
const day = (n) => new Date(Date.parse("2026-12-01T00:00:00Z") + n * 86400000).toISOString().slice(0, 10);
const talk = (state, person, n, device = "a") => handleFact(state, { kind: "town.talked", data: { person } }, { ...at(day(n)), device });
const side = (state, person, n) => handleFact(state, { kind: "town.sided", data: { feud: FEUD, person } }, at(day(n)));

describe("Regard", () => {
  it("reads neutral for a stranger, warm for a friend, and gives exactly the three bands", () => {
    let state = playing();
    expect(regardOf(state.ledger, A, { day: day(0) })).toMatchObject({ band: "neutral", cool: 0, step: 0 });
    for (let n = 0; n < 16; n++) state = talk(state, A, n);
    expect(trackOf(state.ledger, "friendship", A).step).toBe(2);
    expect(regardOf(state.ledger, A, { day: day(16) })).toMatchObject({ band: "warm", step: 2 });
    expect(regardOf(state.ledger, "", { day: day(0) }).band).toBe("neutral");
    expect(regardOf(state.ledger, A, {}).band).toBe("warm");
  });

  it("files a side taken under that person, and the other side as against: theirs warms, the other cools", () => {
    let state = side(playing(), A, 0);
    expect(regardOf(state.ledger, B, { day: day(0) }).band).toBe("cool");
    expect(regardOf(state.ledger, A, { day: day(0) }).band).toBe("neutral");
    // A side that is not one of the feud's two people, or a bad feud id, is not filed at all.
    const other = handleFact(playing(), { kind: "town.sided", data: { feud: FEUD, person: "local:fondant-hills:kiosk" } }, at(day(0)));
    expect(totals(other.ledger, "town.sided").count).toBe(0);
    expect(regardOf(other.ledger, B, { day: day(0) }).band).toBe("neutral");
    expect(regardOf(handleFact(playing(), { kind: "town.sided", data: { feud: "feud:x", person: A } }, at(day(0))).ledger, B, { day: day(0) }).band).toBe("neutral");
  });

  it("lets coolness fade to neutral in about ten days, and never takes a friendship step away", () => {
    let state = playing();
    for (let n = 0; n < 16; n++) state = talk(state, B, n);
    state = side(state, A, 16);
    const strained = regardOf(state.ledger, B, { day: day(16) });
    expect(strained).toMatchObject({ band: "cool", step: 2 });
    expect(isStrained(strained)).toBe(true);
    let n = 16;
    while (regardOf(state.ledger, B, { day: day(n) }).band === "cool") n += 1;
    expect(n - 16).toBeGreaterThan(3);
    expect(n - 16).toBeLessThanOrEqual(COOL_FADE_DAYS);
    expect(regardOf(state.ledger, B, { day: day(n) })).toMatchObject({ band: "warm", step: 2 });
    for (let k = 16; k <= 30; k++) expect(regardOf(state.ledger, B, { day: day(k) }).step).toBe(2);
  });

  it("mends faster with warm facts on a cool person (they count double)", () => {
    let cool = side(playing(), A, 0);
    const alone = regardOf(cool.ledger, B, { day: day(1) }).cool;
    cool = talk(cool, B, 1);
    expect(regardOf(cool.ledger, B, { day: day(1) }).cool).toBeLessThan(alone - 1);
  });

  it("counts a fact on two devices once when the copies join", () => {
    const one = side(playing(), A, 0);
    const twice = mergeMinistry(one, one);
    expect(regardOf(twice.ledger, B, { day: day(1) })).toEqual(regardOf(one.ledger, B, { day: day(1) }));
  });

  it("keeps its inputs append-only and its fact kind at the end", () => {
    // Milestone 3's four first, in order; milestone 6's manners after them (tests/rpg-manners.test.js), then
    // milestone 5's favour (favour.done).
    expect(REGARD_INPUTS.map((input) => input.id).slice(0, 4)).toEqual(["talk", "gift", "sided-with", "sided-against"]);
    // town.sided, then milestone 6's rival kinds (step 6.8, as agreed), then milestone 5's favour.done.
    const sided = FACT_KINDS.findIndex((kind) => kind.id === "town.sided");
    expect(FACT_KINDS[sided]).toMatchObject({ id: "town.sided", subject: "person" });
    expect(FACT_KINDS.slice(sided + 1, sided + 4).map((kind) => kind.id)).toEqual(["rival.agreed", "rival.played", "favour.done"]);
    // Then milestone 7's champion.beaten, appended after them (its own line, so the three above read as they were).
    expect(FACT_KINDS.slice(sided + 4, sided + 5).map((kind) => kind.id)).toEqual(["champion.beaten"]);
    // Then milestone 5's ride.given (step 6), appended after it.
    expect(FACT_KINDS.slice(sided + 5, sided + 6).map((kind) => kind.id)).toEqual(["ride.given"]);
    // Then milestone 5's show.judged (the car show), appended after it.
    expect(FACT_KINDS.slice(sided + 6, sided + 7).map((kind) => kind.id)).toEqual(["show.judged"]);
    // Then rivals' "Not today", a fact since 2026-11-19 (it was a story mark a day), appended after it.
    expect(FACT_KINDS.slice(sided + 7).map((kind) => kind.id)).toEqual(["rival.declined"]);
    // Then milestone 5's favour, and 3.7's screens' puzzling gift after it.
    expect(REGARD_INPUTS.map((input) => input.id).slice(-4)).toEqual(["favour", "gift-puzzled", "friends-sided-with", "friends-sided-against"]);
    // An input added at the end (milestone 6's manners) moves Regard without changing the others.
    const extra = [...REGARD_INPUTS, { id: "rude", side: "cool", read: () => [{ day: dayNumber("2026-12-01"), amount: 5 }] }];
    expect(regardOf(playing().ledger, A, { day: "2026-12-01", inputs: extra }).band).toBe("cool");
  });
});

describe("Regard, the fixes of 3.7's screens", () => {
  it("never mends a coolness with a warm fact the same day, only from the day after", () => {
    // Signed against B on day 0, then chatted with B the same day: still cool. A chat the next day mends it (doubled).
    let state = side(playing(), A, 0);
    state = talk(state, B, 0);
    expect(regardOf(state.ledger, B, { day: day(0) }).band).toBe("cool");
    const next = talk(state, B, 1);
    expect(regardOf(next.ledger, B, { day: day(1) }).cool).toBeLessThan(regardOf(state.ledger, B, { day: day(1) }).cool);
  });

  it("weighs a side taken against someone by their temperament: a proper person minds more, a mischief one less", () => {
    const against = REGARD_INPUTS.find((input) => input.id === "sided-against");
    let ledger = playing().ledger;
    for (const who of ["keeper:records", "keeper:proshop", "keeper:clubhouse"]) ledger = recordFact(ledger, { fact: { kind: "town.sided", data: { person: `against|${who}` } }, device: "a", day: day(0), at: 1 });
    const amount = (who) => against.read(ledger, who).reduce((sum, e) => sum + e.amount, 0);
    expect(amount("keeper:clubhouse")).toBe(3);
    expect(amount("keeper:records")).toBe(4.5);
    expect(amount("keeper:proshop")).toBe(1.5);
  });
});
