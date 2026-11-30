import { describe, expect, it } from "vitest";
import { emptyLedger, mergeLedgers, recordFact } from "@/rpg/ledger";
import { emptyProgress, recordResult } from "@/lib/world-progress";
import { CHAMPION_MERIT, cardMatched, championMerit, championsDue, championsOf, epilogueIdOf, provinceOfEpilogue } from "@/rpg/champions";
import { progressOf } from "@/rpg/progress";
import { trackOf } from "@/rpg/tracks";
import { isOpen } from "@/rpg/unlocks";
import { CITIZEN_POOL } from "@/game/citizens";
import { lineProblems } from "@/dialogue/voice";
import { DISTRICT_SPOTS } from "@/lib/story-places";
import { TRANSLATIONS } from "@/lib/strings";
import { personByKey } from "@/people/registry";
import { temperamentOf } from "@/people/temperament";
import { FOUNDING_CHAMPIONS, LOOP_SPOTS, championByKey, championOfPlaced, championsPlaced, quipOn } from "@/rpg/champion-people";
import { speakerName } from "@/rpg/ui/Scene";
import { getPlaced, resetPlaced, setPlaced } from "@/lib/placed";

// Milestone 7, champions as epilogues (docs/design/m7-compendium.md 6, J): who counts as a champion beaten, and what it
// opens. The epilogue quests themselves follow milestone 4's contract (they play at a district spot).

const beat = (ledger, province, device = "a", day = "2026-12-01") => recordFact(ledger, { fact: { kind: "champion.beaten", data: { province } }, device, day, at: 1 });
const withBoss = (province, strokes) => {
  let world = emptyProgress();
  world = recordResult(world, `${province}:boss`, 1, strokes, 5).progress;
  return world;
};
const done = { s: 4, step: "", n: 0, at: "2026-12-01", done: "2026-12-01" };

describe("champions beaten (6.4, J3 to J5)", () => {
  it("names a province's epilogue, and back", () => {
    expect(epilogueIdOf("fondant-hills")).toBe("champion-fondant-hills");
    expect(provinceOfEpilogue("champion-fondant-hills")).toBe("fondant-hills");
    expect(provinceOfEpilogue("chapter-fondant-hills")).toBeNull();
  });

  it("matches the card at par or better, never over par (owner, 2026-11-14)", () => {
    expect(cardMatched(withBoss("fondant-hills", 5), "fondant-hills")).toBe(true);
    expect(cardMatched(withBoss("fondant-hills", 3), "fondant-hills")).toBe(true);
    expect(cardMatched(withBoss("fondant-hills", 6), "fondant-hills")).toBe(false);
    expect(cardMatched(emptyProgress(), "fondant-hills")).toBe(false);
  });

  it("is due only with both the epilogue done and the card matched, in either order (J3)", () => {
    const world = withBoss("fondant-hills", 5);
    expect(championsDue({ quests: {}, world, ledger: emptyLedger() })).toEqual([]);
    expect(championsDue({ quests: { "champion-fondant-hills": done }, world: emptyProgress(), ledger: emptyLedger() })).toEqual([]);
    expect(championsDue({ quests: { "champion-fondant-hills": done }, world, ledger: emptyLedger() })).toEqual(["fondant-hills"]);
    expect(championsDue({ quests: { "champion-fondant-hills": { ...done, done: "" } }, world, ledger: emptyLedger() })).toEqual([]);
    expect(championsDue({ quests: { "champion-fondant-hills": done }, world, ledger: beat(emptyLedger(), "fondant-hills") })).toEqual([]);
  });

  it("counts a champion once, however often filed or on however many devices (J4)", () => {
    let ledger = beat(emptyLedger(), "fondant-hills");
    ledger = beat(ledger, "fondant-hills", "a", "2026-12-02");
    const other = beat(emptyLedger(), "fondant-hills", "b");
    const joined = mergeLedgers(ledger, other);
    expect(championsOf(joined)).toEqual(["fondant-hills"]);
    expect(championMerit(joined)).toBe(CHAMPION_MERIT);
    expect(championsOf(beat(joined, "lunar-dairy"))).toEqual(["fondant-hills", "lunar-dairy"]);
    expect(story(joined)).toEqual([]);
  });

  it("gives Grade 150 merit a champion, and progressOf's champions opens Royal companions at Grade 1 (J5)", () => {
    const before = trackOf(emptyLedger(), "grade").points;
    const ledger = beat(emptyLedger(), "pink-beak-atoll");
    expect(trackOf(ledger, "grade").points - before).toBe(CHAMPION_MERIT);
    const progress = progressOf({ ledger });
    expect(progress.champions).toBe(1);
    expect(progress.grade).toBeLessThan(15);
    expect(isOpen("companions:royal", progress)).toBe(true);
    expect(isOpen("companions:royal", progressOf({ ledger: emptyLedger() }))).toBe(false);
    expect(isOpen("companions:fantasy", progress)).toBe(true);
  });
});

function story(ledger) {
  return ledger.story;
}

// --- The founding champions, the layer's own people (owner, 2026-11-17) ---

describe("the founding champions (6.2)", () => {
  const all = Object.values(FOUNDING_CHAMPIONS);
  it("are four new people, one a founding province, nobody in the registry or the web (J1)", () => {
    expect(Object.keys(FOUNDING_CHAMPIONS).sort()).toEqual(["fondant-hills", "lunar-dairy", "pink-beak-atoll", "windmill-canton"]);
    for (const c of all) {
      expect(personByKey(c.key)).toBeNull();
      expect(CITIZEN_POOL.some((b) => b.id === c.body), c.body).toBe(true);
      expect(DISTRICT_SPOTS[c.province].some((s) => s.id === c.spot), c.spot).toBe(true);
      expect(championByKey(c.key)).toBe(c);
      expect(speakerName(c.key, "en")).toBe(TRANSLATIONS.en[c.name]);
      expect(temperamentOf(c.key)).toBe(c.temperament);
    }
  });
  it("say lines that pass the voice rules, the same one all day", () => {
    for (const c of all) {
      for (const q of c.quips) expect(lineProblems(TRANSLATIONS.en[q]), q).toEqual([]);
      expect(quipOn(c, "2026-12-01")).toBe(quipOn(c, "2026-12-01"));
      expect(c.quips).toContain(quipOn(c, "2026-12-02"));
    }
  });
  it("stand at their spot always, and up to two whose epilogue is done take a turn on the Big Loop", () => {
    const home = championsPlaced("2026-12-01");
    expect(home).toHaveLength(4);
    expect(home.every((e) => e.figure && e.tap && e.place !== "puttington")).toBe(true);
    const done = new Set(Object.keys(FOUNDING_CHAMPIONS));
    for (const day of ["2026-12-01", "2026-12-02", "2027-03-13"]) {
      const loop = championsPlaced(day, done).filter((e) => e.place === "puttington");
      expect(loop).toHaveLength(2);
      expect(new Set(loop.map((e) => e.spot)).size).toBe(2);
      for (const e of loop) expect(LOOP_SPOTS).toContain(e.spot);
      expect(championsPlaced(day, done)).toEqual(championsPlaced(day, done));
      expect(championOfPlaced(loop[0].id)).toBeTruthy();
    }
    expect(championsPlaced("2026-12-01", new Set(["lunar-dairy"])).filter((e) => e.place === "puttington").map((e) => e.id)).toEqual(["night-milkman@loop"]);
  });
  it("go through setPlaced as people, with their body kept", () => {
    resetPlaced();
    setPlaced("t", championsPlaced("2026-12-01"));
    expect(getPlaced().every((e) => e.figure?.id)).toBe(true);
    setPlaced("t", [{ id: "x", place: "lunar-dairy", spot: "pasture", figure: { id: "Not A Body" } }]);
    expect(getPlaced()[0].figure).toBeUndefined();
    resetPlaced();
  });
});

describe("the honours board (6.5)", () => {
  it("has a panel for each epilogue done, oldest first, and the player's line once the card is matched", async () => {
    const { boardOf } = await import("@/rpg/ui/HonoursBoard");
    const done = (day) => ({ s: 2, step: "", n: 0, at: day, done: day });
    const state = { optIn: "accepted", ledger: beat(emptyLedger(), "lunar-dairy", "a", "2027-02-03"), quests: { "champion-lunar-dairy": done("2027-01-05"), "champion-fondant-hills": done("2026-12-20") } };
    const panels = boardOf(state);
    expect(panels.map((p) => p.province)).toEqual(["fondant-hills", "lunar-dairy"]);
    expect(panels[0]).toMatchObject({ championship: "The Sugar Tax Audit", since: 1983, matched: null });
    expect(panels[1].matched).toEqual({ year: "2027", on: "2027-02-03" });
    expect(panels[1].champion).toBe("The Night Milkman");
    expect(boardOf({ ...state, optIn: "declined" })).toEqual([]);
  });
});
