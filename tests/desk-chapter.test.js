import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ChapterGalley, { GalleyTray } from "@/components/game/desk/Chapter";
import { describe, expect, it } from "vitest";
import { lineProblems } from "@/dialogue/voice";
import { districtFor } from "@/game/district-layout";
import { PACKS, cleanPack } from "@/lib/chapters/index";
import { READ_WITH_CARE, frontierChapters, frontierDecisions, frontierProvinces } from "@/lib/desk-chapter";
import { BUDGET, HERO_ROLES, alternativesFor, askSlots, budgetOf, liveHero, speakingRoles, chapterDecision, chapterOf, dealFor, draftReleases, galleyChecks, galleyOf, galleyTray, heroBlock, namesFor, packLine, passes, queuedCandidates, readChapterMark, withHero } from "@/lib/desk-chapter";
import { deskDecisions } from "@/lib/desk";
import { TRANSLATIONS } from "@/lib/strings";

// Milestone 7 step 9 (docs/design/m7-compendium.md 4.7): the chapter in a province's own entry on the desk's Places
// area. Pure, main's side; the screen is src/components/game/desk/Chapter.jsx.

const district = districtFor("cinder-parish");
const dealt = (rounds = {}) => dealFor({ province: "cinder-parish", theme: "volcano", approved: "2026-11-14", district, before: [], rounds });

describe("the chapter on the desk (4.7)", () => {
  it("cleans the owner's mark: rounds for known parts, one-line hero lines within length", () => {
    const m = readChapterMark({ status: "done", data: { rounds: { meet: 2, nonsense: 4, trouble: -1, champion: 1e9 }, hero: { custom: "  A custom\n with a break ", lines: { greeter: "Hello.", villain: "No." } } } });
    expect(m.rounds).toEqual({ meet: 2, champion: 99 });
    expect(m.hero.custom).toBe("A custom with a break");
    expect(m.hero.lines).toEqual({ greeter: "Hello." });
    expect(m.done).toBe(true);
    expect(readChapterMark(null)).toEqual({ rounds: {}, hero: { custom: "", lines: {} }, done: false });
  });

  it("reads the whole dealt chapter in words, every line within the voice rules", () => {
    const { pack } = dealt();
    const names = namesFor(pack, district, "Cinder Parish");
    const galley = galleyOf(pack, names);
    expect(galley.title).not.toMatch(/\{|chd/);
    for (const beat of galley.beats) {
      expect(beat.lines.length, beat.beat).toBeGreaterThan(0);
      for (const line of beat.lines) {
        expect(line.text, line.key).not.toMatch(/\{[a-zA-Z]+\}|^chd/);
        expect(lineProblems(line.text), line.text).toEqual([]);
      }
    }
    expect(galley.postcard).toHaveLength(3);
    expect(galley.champion.tale).toHaveLength(3);
  });

  it("puts the owner's hero lines in place of the dealt ones, once each", () => {
    const { pack } = dealt();
    const names = namesFor(pack, district, "Cinder Parish");
    const galley = galleyOf(pack, names, { custom: "Every kettle is named.", lines: { greeter: "Welcome, from the owner." } });
    expect(galley.custom).toBe("Every kettle is named.");
    const greeter = galley.beats.flatMap((b) => b.lines).filter((l) => l.role === "greeter");
    expect(greeter[0].text).toBe("Welcome, from the owner.");
    expect(greeter[0].hero).toBe(true);
    expect(greeter.slice(1).every((l) => !l.hero)).toBe(true);
  });

  it("offers alternatives from the house-voice lists, never the draft itself", () => {
    const { pack } = dealt();
    const names = namesFor(pack, district, "Cinder Parish");
    const custom = alternativesFor(pack, "custom", names);
    expect(custom.length).toBeGreaterThan(1);
    expect(custom).not.toContain(names.custom);
    for (const role of HERO_ROLES) for (const alt of alternativesFor(pack, role, names)) expect(alt).not.toMatch(/\{[a-zA-Z]+\}/);
  });

  it("marks the margin: plays through pending, the rest passing for a clean deal, and a bad hero line ringed", () => {
    const { pack, problems } = dealt();
    const names = namesFor(pack, district, "Cinder Parish");
    const hero = { custom: "", lines: {} };
    const galley = galleyOf(pack, names, hero);
    const marks = galleyChecks({ pack, problems, galley, before: [], hero });
    expect(marks.find((m) => m.id === "plays").pending).toBe(true);
    expect(marks.filter((m) => !m.pending).every((m) => m.ok), JSON.stringify(marks)).toBe(true);
    const bad = { custom: "", lines: { greeter: "Have a pint." } };
    expect(galleyChecks({ pack, problems, galley: galleyOf(pack, names, bad), before: [], hero: bad }).find((m) => m.id === "voices").ok).toBe(false);
  });

  it("keeps every dealt chapter within the budget, at any round (G1)", () => {
    for (let r = 0; r < 12; r += 1) {
      const { pack } = dealt({ arrive: r, meet: r, custom: r, trouble: r, counted: r });
      const b = budgetOf(pack, galleyOf(pack, namesFor(pack, district, "Cinder Parish")));
      expect(b.minutes, JSON.stringify(b)).toBeGreaterThanOrEqual(BUDGET.min);
      expect(b.minutes).toBeLessThanOrEqual(BUDGET.max);
    }
  });

  it("writes a pack line that reads back as the pack, and hero lines under ch<n> keys", () => {
    const { pack } = dealt();
    const hero = { custom: "Every kettle is named.", lines: { custodian: "Mind the warm bits." } };
    const withLines = withHero(pack, hero);
    expect(withLines.hero).toEqual({ custom: true, lines: ["custodian"], beat: null });
    const line = packLine(withLines).trim().replace(/,$/, "");
    expect(cleanPack(JSON.parse(line))).toEqual(withLines);
    expect(heroBlock(12, hero)).toEqual(['  ch12Custom: "Every kettle is named.",', '  ch12Line_custodian: "Mind the warm bits.",']);
  });
});

describe("the galley tray (the backlog)", () => {
  const now = new Date("2026-11-20T12:00:00Z");
  const entries = [
    { id: "a", province: "x-a", name: "A", month: "2026-12" },
    { id: "b", province: "x-b", name: "B", month: "2027-01" },
    { id: "c", province: "x-c", name: "C", month: "2027-02" },
  ];
  const done = (key) => ({ kind: "chapter", key, status: "done", data: {} });
  it("says how far ahead the finished chapters run, and turns pink for a draft arriving within six weeks", () => {
    expect(galleyTray(entries, [], now)).toMatchObject({ through: "", drafts: ["2026-12", "2027-01", "2027-02"], warn: "2026-12" });
    const two = galleyTray(entries, [done("a"), done("b")], now);
    expect(two.through).toBe("2027-01");
    expect(two.warn).toBe("");
    expect(galleyTray(entries, [done("b")], now).through).toBe("");
  });
});

describe("the outbox carries the chapter with the terrain line", () => {
  const candidate = { id: "c1", assetId: "picnic-meadow-terrain-1a2b3c", kit: "", title: "Picnic Meadow terrain", name: "", theme: "garden", round: 0, status: "approved", releases: "2026-12", inGame: false };
  it("adds the pack line and the hero lines as the province's chapter decision, landed once its pack is in PACKS", () => {
    const own = { kind: "chapter", key: candidate.assetId, status: "done", data: { rounds: {}, hero: { custom: "Every daisy is counted.", lines: {} } } };
    // Until the frontier's eleven are passed for press, a terrain's pack waits (they come first in PACKS).
    expect(chapterDecision(candidate, [candidate], [own], { packs: [] })).toBeNull();
    const frontier = frontierProvinces().map((f) => ({ kind: "chapter", key: f.id, status: "done", data: {} }));
    const marks = [...frontier, own];
    const rows = deskDecisions({ candidates: [candidate], marks, game: { terrain: [], overrides: {}, citizens: [], packs: [] } });
    expect(rows.slice(0, 11).map((r) => r.id)).toEqual(frontierProvinces().map((f) => `chapter:${f.id}`));
    expect(rows[11].id).toBe(`province:${candidate.assetId}`);
    const row = rows[12];
    expect(row.id).toBe(`chapter:x-${candidate.assetId}`);
    expect(row.heading).toBe("PROVINCES");
    expect(row.lines.some((l) => l.includes("PACKS in src/lib/chapters/packs.js"))).toBe(true);
    expect(row.lines.some((l) => /ch12Custom: "Every daisy is counted\./.test(l))).toBe(true);
    const ch = chapterDecision(candidate, [candidate], marks, { packs: [] });
    const packs = [...frontierChapters(marks, { packs: [] }).map((f) => f.pack), ch.pack];
    const landed = deskDecisions({ candidates: [candidate], marks, game: { terrain: [], overrides: {}, citizens: [], packs } });
    expect(landed.find((r) => r.id === `chapter:x-${candidate.assetId}`).landed).toBe(true);
  });

  it("keeps the chapter its own decision, so a terrain line landing first never loses its pack (review 1)", () => {
    const own = { kind: "chapter", key: candidate.assetId, status: "done", data: { rounds: {}, hero: { custom: "Every daisy is counted.", lines: {} } } };
    const marks = [...frontierProvinces().map((f) => ({ kind: "chapter", key: f.id, status: "done", data: {} })), own];
    const terrain = [{ assetId: candidate.assetId }];
    const rows = deskDecisions({ candidates: [candidate], marks, game: { terrain, overrides: {}, citizens: [], packs: [] } });
    expect(rows.find((r) => r.id === `province:${candidate.assetId}`).landed).toBe(true);
    const chapter = rows.find((r) => r.id === `chapter:x-${candidate.assetId}`);
    expect(chapter.landed).toBe(false);
    expect(chapter.lines.some((l) => l.includes("PACKS in src/lib/chapters/packs.js"))).toBe(true);
    // A landed terrain with no pack yet is still queued: it keeps its place, and its part number with it.
    const landed = { ...candidate, inGame: true };
    expect(queuedCandidates([landed], null, { packs: [] }).map((c) => c.id)).toEqual(["c1"]);
    expect(queuedCandidates([landed], null, { packs: [{ province: `x-${candidate.assetId}` }] })).toEqual([]);
  });

  it("sends a chapter only when passed for press, or as its dealt draft from the 24th of the month before (review 2)", () => {
    const frontier = frontierProvinces().map((f) => ({ kind: "chapter", key: f.id, status: "done", data: {} }));
    const draft = { kind: "chapter", key: candidate.assetId, status: "draft", data: { rounds: {}, hero: { custom: "Every daisy is counted.", lines: {} } } };
    expect(chapterDecision(candidate, [candidate], [...frontier, draft], { packs: [], now: new Date("2026-11-20T12:00:00Z") })).toBeNull();
    const late = chapterDecision(candidate, [candidate], [...frontier, draft], { packs: [], now: new Date("2026-11-24T00:00:00Z") });
    expect(late.lines.some((l) => l.includes("PACKS"))).toBe(true);
    // The draft goes as dealt: the unfinished hero line stays on the desk.
    expect(late.lines.some((l) => l.includes("Custom"))).toBe(false);
    expect(late.pack.hero).toEqual({ custom: false, lines: [], beat: null });
    expect(draftReleases("2027-01", new Date("2026-12-23T23:59:00Z"))).toBe(false);
    expect(draftReleases("2027-01", new Date("2026-12-24T00:00:00Z"))).toBe(true);
    expect(draftReleases("", new Date())).toBe(false);
  });

  it("holds back a chapter whose deal has problems or whose checks fail", () => {
    const ch = chapterOf(candidate, [candidate], [], { packs: [] });
    expect(passes(ch, "Picnic Meadow")).toBe(true);
    expect(passes({ ...ch, problems: [{ part: "trouble", text: "no greeter" }] }, "Picnic Meadow")).toBe(false);
    expect(passes({ ...ch, mark: { ...ch.mark, hero: { custom: "Have a pint on me.", lines: {} } } }, "Picnic Meadow")).toBe(false);
  });

  it("has the release's packs in the game: the three open at launch, then December's (owner, 2026-11-22)", () => {
    expect(PACKS.slice(0, 4).map((p) => p.province)).toEqual(["cinder-parish", "tumbleweed-territory", "upper-air", "tall-timbers"]);
    // Then the owner's drafts as dealt (2026-11-23): the seven monthly built-ins in frontier order, the three approved
    // provinces, then the two retuned ones (2026-11-24).
    expect(PACKS.slice(4).map((p) => p.province)).toEqual([...frontierProvinces().map((f) => f.id).filter((id) => !PACKS.slice(0, 4).some((p) => p.province === id)), "x-airport-terrain-0871f3", "x-chronos-hearth-terrain-764465", "x-christmas-village-terrain-662c58", "x-countryside-railway-terrain-421c5b", "x-medieval-village-terrain-60051b"]);
    expect(TRANSLATIONS.en.deskChapterPress).toBeTypeOf("string");
  });
});

// --- The screen renders (the server render, no browser): the galley, the hero slots, the tray ---

describe("the chapter's screen", () => {
  it("draws the galley with every beat, the margin and the hero slots", () => {
    const { pack, problems } = dealt();
    const chapter = { pack, problems, district, before: [], n: 12, mark: readChapterMark(null) };
    const html = renderToStaticMarkup(createElement(ChapterGalley, { chapter, assetKey: "cinder-parish", provinceName: "Cinder Parish", onMark: () => {}, marksLive: true, lang: "en" }));
    for (const beat of ["arrive", "meet", "custom", "trouble", "counted"]) expect(html).toContain(`galley-${beat}`);
    expect(html).toContain("Monthly Part No. 12");
    expect(html).toContain("Passed for press");
    expect(html).not.toMatch(/\{[a-zA-Z]+\}|chdCard_|deskChapter/);
  });
  it("draws the tray with how far ahead it runs", () => {
    const html = renderToStaticMarkup(createElement(GalleyTray, { entries: [{ id: "a", province: "x-a", name: "Kettle Lakes", month: "2026-12" }], marks: [], now: new Date("2026-11-20T00:00:00Z"), picked: null, onPick: () => {}, lang: "en" }));
    expect(html).toContain("Kettle Lakes");
    expect(html).toContain("No chapter hero-touched yet.");
  });
});

describe("the built-in frontier provinces' chapters (step 8)", () => {
  it("lists the eleven in frontier order, each dealt clean after the ones before it", () => {
    const list = frontierProvinces();
    expect(list).toHaveLength(11);
    const chapters = frontierChapters([], { packs: [] });
    expect(chapters.map((c) => c.n)).toEqual(list.map((_, i) => i + 1));
    // With the release's four in PACKS, the desk deals the other seven from part 5; with every built-in pinned (2026-11-23), none.
    expect(frontierChapters([], { packs: PACKS.slice(0, 4) }).map((c) => c.n)).toEqual([5, 6, 7, 8, 9, 10, 11]);
    expect(frontierChapters([])).toEqual([]);
    for (const c of chapters) expect(c.problems, c.province.id).toEqual([]);
  });
  it("sends only passed chapters, and only in order", () => {
    const list = frontierProvinces();
    const done = (id) => ({ kind: "chapter", key: id, status: "done", data: {} });
    expect(frontierDecisions([done(list[1].id)], { packs: [] })).toEqual([]);
    expect(frontierDecisions([done(list[0].id), done(list[2].id)], { packs: [] }).map((d) => d.id)).toEqual([`chapter:${list[0].id}`]);
  });
});

describe("the two provinces read with care (4.8)", () => {
  it("marks the Far Shore's and Blossom Prefecture's galleys, and no other", () => {
    expect(READ_WITH_CARE).toEqual(["far-shore", "blossom-prefecture"]);
    const draw = (province) => {
      const d = districtFor(province);
      const pack = dealFor({ province, theme: "general", approved: "2026-11-14", district: d, before: [] }).pack;
      const chapter = { pack, problems: [], district: d, before: [], n: 1, mark: readChapterMark(null) };
      return renderToStaticMarkup(createElement(ChapterGalley, { chapter, assetKey: province, provinceName: province, onMark: () => {}, marksLive: true, lang: "en" }));
    };
    for (const province of READ_WITH_CARE) expect(draw(province)).toContain("Read with care.");
    expect(draw("cinder-parish")).not.toContain("galley-care");
  });
});

describe("hero lines for someone who no longer speaks (review of the sweep)", () => {
  it("are left out of the pack, the strings and the checks", () => {
    const { pack } = dealt();
    const silent = HERO_ROLES.find((role) => !speakingRoles(pack).includes(role));
    expect(silent, "a role that says nothing in this deal").toBeTruthy();
    const hero = { custom: "", lines: { greeter: "Hello there.", [silent]: "Nobody hears this, darling." } };
    expect(withHero(pack, hero).hero.lines).toEqual(["greeter"]);
    expect(heroBlock(1, liveHero(pack, hero)).join("\n")).not.toContain(`Line_${silent}`);
    const galley = galleyOf(pack, namesFor(pack, district, "Cinder Parish"), hero);
    const voices = galleyChecks({ pack, galley, before: [], hero }).find((c) => c.id === "voices");
    expect(voices.ok).toBe(true);
  });
});

describe("Ask for help in the galley (4.7)", () => {
  it("is in every chapter's galley, closed, with its own contents line", () => {
    const d = districtFor("cinder-parish");
    const pack = dealFor({ province: "cinder-parish", theme: "general", approved: "2026-11-14", district: d, before: [] }).pack;
    const chapter = { pack, problems: [], district: d, before: [], n: 1, mark: readChapterMark(null) };
    const html = renderToStaticMarkup(createElement(ChapterGalley, { chapter, assetKey: "cinder-parish", provinceName: "Cinder Parish", onMark: () => {}, marksLive: true, lang: "en" }));
    expect(html).toContain('data-testid="desk-ask"');
    expect(html).toContain('aria-expanded="false"');
  });
});

describe("Ask for help's slots (B18)", () => {
  it("are the galley's own: the custom, each speaker's dealt line and offers, and only lines that can be heard", () => {
    const pack = dealFor({ province: "cinder-parish", theme: "general", approved: "2026-11-14", district, before: [] }).pack;
    const names = namesFor(pack, district, "Cinder Parish");
    const silent = HERO_ROLES.find((role) => !speakingRoles(pack).includes(role));
    const slots = askSlots(pack, names, { custom: "My custom.", lines: { greeter: "My hello.", [silent]: "Never heard." } });
    expect(slots[0]).toMatchObject({ draft: galleyOf(pack, names).custom, mine: "My custom." });
    expect(slots[0].alternatives).toEqual(alternativesFor(pack, "custom", names));
    expect(slots.length).toBe(1 + speakingRoles(pack).length);
    expect(slots.map((s) => s.mine)).not.toContain("Never heard.");
    expect(slots.find((s) => s.mine === "My hello.")).toBeTruthy();
  });
});
