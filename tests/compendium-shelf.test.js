import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PACKS } from "@/lib/chapters/packs";
import { describe, expect, it } from "vitest";
import { ContentsPage } from "@/rpg/ui/CensusContents";
import { emptyLedger, markStory } from "@/lib/ledger";
import { QUESTS } from "@/rpg/quests/data";
import { walkQuest } from "@/rpg/compendium/walk";
import { nextOpening, nextPlace, partsOf, shelfOf } from "@/rpg/compendium/shelf";

// Milestone 7, the shelf and the Census Book's contents (as built B11): what they show, worked out from progress.

const DEFS = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
const defs = (id) => DEFS[id] || null;
function played(ids) {
  let quests = {};
  let ledger = emptyLedger();
  for (const id of ids) {
    quests = walkQuest(DEFS[id], { quests, day: "2026-11-20" }).quests;
    if (DEFS[id].finish?.mark) ledger = markStory(ledger, DEFS[id].finish.mark);
  }
  return { optIn: "accepted", quests, ledger };
}

describe("the shelf", () => {
  it("shows Volume One being counted, then filed with its day", () => {
    const mid = shelfOf(played(["prologue", "atoll", "canton"]), { defs, day: "2026-11-20" });
    expect(mid[0]).toMatchObject({ id: "volume-one", number: 1, filed: false, open: true, done: 2, of: 4 });
    expect(mid[0].chapters.map((c) => c.done)).toEqual([true, false, true, false]);
    const all = shelfOf(played(["prologue", "atoll", "fondant", "canton", "dairy", "finale"]), { defs, day: "2026-11-20" });
    expect(all[0]).toMatchObject({ filed: true, filedOn: "2026-11-20", done: 4 });
    expect(all[0].finale).toMatchObject({ quest: "finale", title: "vo1FinaleTitle", done: true });
  });

  it("keeps a place for the next volume on the next day the schedule allows", () => {
    expect(nextOpening("2026-11-20")).toBe("2027-03-13");
    expect(nextOpening("2027-03-13")).toBe("2027-03-13");
    expect(nextOpening("2027-03-14")).toBe("2027-09-11");
    // No file for Volume Two yet: its place has no day, so the game names none it may not keep.
    expect(nextPlace([{ number: 1, filed: true, open: true }], "2026-11-20")).toEqual({ number: 2, opensOn: null });
    expect(nextPlace([{ number: 1, filed: true, open: true }, { number: 2, filed: false, open: false, opensOn: "2027-03-13" }])).toEqual({ number: 2, opensOn: "2027-03-13" });
  });

  it("lists the monthly parts by number, counted, open, in the pigeonhole or waiting for papers", () => {
    const packs = [{ province: "cinder-parish" }, { province: "far-shore" }, { province: "midnight-shire" }];
    const state = { optIn: "accepted", quests: { prologue: { done: "2026-11-01" }, "chapter-far-shore": { s: 0, step: "arrive", done: "" } }, ledger: markStory(emptyLedger(), "chapter:cinder-parish") };
    const parts = partsOf(state, { packs, defs: () => null, ctx: { open: (p) => p !== "midnight-shire" } });
    expect(parts).toEqual([
      { n: 1, province: "cinder-parish", status: "counted" },
      { n: 2, province: "far-shore", status: "open" },
      { n: 3, province: "midnight-shire", status: "papers" },
    ]);
    expect(partsOf(state, { packs: [] })).toEqual([]);
    // The game's own packs since the release (2026-11-23): the three open at launch and December's, in that order, then the rest.
    expect(partsOf(state).slice(0, 4).map((p) => p.province)).toEqual(["cinder-parish", "tumbleweed-territory", "upper-air", "tall-timbers"]);
    expect(partsOf(state).map((p) => p.n)).toEqual(PACKS.map((_, i) => i + 1));
  });
});

describe("the contents page, drawn", () => {
  const contents = (state) => ({ volumes: shelfOf(state, { defs, day: "2026-11-20" }), next: { number: 2, opensOn: "2027-03-13" }, parts: [], prologue: true, quests: state.quests });
  const draw = (state, folios, onGo = () => {}) =>
    renderToStaticMarkup(createElement(ContentsPage, { contents: contents(state), folios, folioOf: (p) => folios.findIndex((f) => f.place === p) + 1, onGo, withParts: true, puttington: "Puttington", lang: "en" }));

  it("lists Volume One's chapters with their stamps, the next volume and every other page, in words", () => {
    const folios = [{ place: "puttington" }, { place: "pink-beak-atoll", counted: "2026-11-05" }, { place: "cinder-parish", counted: "" }];
    const html = draw(played(["prologue", "atoll"]), folios);
    expect(html).toContain("VOLUME THE FIRST · THE CENSUS");
    expect(html).toContain("COUNTED");
    expect(html).toContain("Expected on 13 March, once Volume I is filed");
    expect(html).toContain("OTHER PLACES");
    expect(html).toContain("No monthly parts yet.");
    expect(html).not.toMatch(/cmp[A-Z]|censusC|\{[a-z]+\}/);
  });

  it("names no day for a next volume whose file does not exist yet", () => {
    const undated = renderToStaticMarkup(createElement(ContentsPage, { contents: { ...contents(played(["prologue", "atoll"])), next: { number: 2, opensOn: null } }, folios: [{ place: "puttington" }], folioOf: () => 1, onGo: () => {}, withParts: true, puttington: "Puttington", lang: "en" }));
    expect(undated).toContain("VOLUME THE SECOND · THE NEXT VOLUME");
    expect(undated).toContain("Once Volume I is filed. The Ministry will send word of the day.");
    expect(undated).not.toMatch(/Expected on|March|September/);
  });

  it("drops the condition once the volume before is filed", () => {
    const html = draw(played(["prologue", "atoll", "fondant", "canton", "dairy", "finale"]), [{ place: "puttington" }]);
    expect(html).toContain("FILED");
    expect(html).toContain("Expected on 13 March");
    expect(html).not.toContain("once Volume I is filed");
  });
});
