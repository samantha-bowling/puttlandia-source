import { describe, expect, it } from "vitest";
import { emptyLedger, markStory } from "@/lib/ledger";
import { emptyMinistry, mergeMinistry, sanitizeMinistry, withRibbonCut } from "@/lib/ministry-record";
import { ribbonDue, setsOnRecord } from "@/rpg/ui/Papers";
import { PAPER_MARKS, PROLOGUE_MARK, papersOf, paperSets } from "@/lib/papers";
import { allProvinces, unlockStars, worldState } from "@/lib/world";
import { emptyProgress } from "@/lib/world-progress";
import { QUESTS } from "@/rpg/quests/data";
import { PACKS } from "@/lib/chapters/packs";

// Milestone 3 step 3.6 (docs/design/m3a-ground.md 4.4): survey papers, the toll gates' second key, read on main's side.

const NOW = new Date("2026-12-01T12:00:00Z");
const saveWith = (...marks) => ({ ministry: { ...emptyMinistry(), ledger: marks.reduce((l, m) => markStory(l, m), emptyLedger()) } });
// The frontier as it stands: provinces not yet arrived are no gates (the province calendar, owner 2026-11-20).
const frontier = (state) => state.all.filter((p) => p.kind === "frontier" && !p.visiting && p.arrived !== false);

describe("survey papers", () => {
  it("are one set per chapter finished, only once the prologue is done", () => {
    expect(papersOf(null)).toBe(0);
    expect(papersOf({})).toBe(0);
    expect(papersOf(saveWith("volume-one:atoll"))).toBe(0);
    expect(papersOf(saveWith(PROLOGUE_MARK))).toBe(0);
    expect(papersOf(saveWith(PROLOGUE_MARK, "volume-one:atoll"))).toBe(1);
    // The four founding chapters, and one set per pack's chapter (every pack pinned since 2026-11-23).
    expect(papersOf(saveWith(PROLOGUE_MARK, ...PAPER_MARKS, "volume-one:filed"))).toBe(PAPER_MARKS.length);
    expect(PAPER_MARKS.length).toBe(4 + PACKS.length);
    expect(paperSets(saveWith(PROLOGUE_MARK, "volume-one:dairy", "volume-one:atoll")).map((s) => s.mark)).toEqual(["volume-one:atoll", "volume-one:dairy"]);
  });

  it("count every chapter mark in the quest data, and never the prologue's", () => {
    // Every founding chapter's mark; not the prologue's, and not the volume's own (the finale's, which closes the volume
    // and opens no gate: the case above counts four with it).
    const marks = Object.values(QUESTS).map((q) => q.finish?.mark).filter((m) => m && m !== PROLOGUE_MARK && m !== "volume-one:filed" && m.startsWith("volume-one:"));
    for (const mark of marks) expect(PAPER_MARKS, mark).toContain(mark);
    expect(PAPER_MARKS).not.toContain(PROLOGUE_MARK);
  });
});

describe("the gates with papers", () => {
  it("open exactly as before with none", () => {
    const before = worldState(emptyProgress(), { now: NOW });
    expect(worldState(emptyProgress(), { now: NOW, papers: 0 })).toEqual(before);
    expect(frontier(before).every((p) => !p.openedBy)).toBe(true);
  });

  it("open the next locked gates in order, one set each", () => {
    const none = frontier(worldState(emptyProgress(), { now: NOW }));
    const firstLocked = none.findIndex((p) => p.state === "locked");
    expect(firstLocked).toBeGreaterThanOrEqual(0);
    const one = frontier(worldState(emptyProgress(), { now: NOW, papers: 1 }));
    expect(one.map((p) => p.state)).toEqual(none.map((p, k) => (k === firstLocked ? "open" : p.state)));
    expect(one[firstLocked].openedBy).toBe("papers");
    expect(one.slice(0, firstLocked).every((p) => !p.openedBy)).toBe(true);
    const two = frontier(worldState(emptyProgress(), { now: NOW, papers: 2 }));
    expect(two.slice(0, firstLocked + 2).every((p) => p.state === "open")).toBe(true);
    expect(two.filter((p) => p.openedBy === "papers").length).toBe(2);
  });

  it("are never spent on a gate the stars open: a set waits for the next locked one", () => {
    expect(unlockStars(0)).toBeLessThan(unlockStars(1));
    const all = allProvinces({ now: NOW });
    expect(all.length).toBeGreaterThan(0);
    // Huge numbers are bounded and bad values read as none.
    expect(worldState(emptyProgress(), { now: NOW, papers: "x" })).toEqual(worldState(emptyProgress(), { now: NOW }));
    expect(frontier(worldState(emptyProgress(), { now: NOW, papers: 1e9 })).every((p) => p.state === "open")).toBe(true);
  });

  it("never spend a set on a province the player already has kept open: it opens the next one", () => {
    const [first, second] = frontier(worldState(emptyProgress(), { now: NOW })).filter((p) => p.state === "locked");
    // A beta player's keep (welcoming no longer keeps one open, owner 2026-11-23).
    const progress = { ...emptyProgress(), kept: { on: "2026-11-21", ids: [first.id] } };
    const none = frontier(worldState(progress, { now: NOW }));
    expect(none.find((p) => p.id === first.id).state).toBe("open");
    expect(none.find((p) => p.id === second.id).state).toBe("locked");
    const one = frontier(worldState(progress, { now: NOW, papers: 1 }));
    expect(one.find((p) => p.id === first.id)).not.toHaveProperty("paperSet");
    expect(one.find((p) => p.id === second.id)).toMatchObject({ state: "open", openedBy: "papers", paperSet: 1 });
  });

  it("say which set each gate took, in order", () => {
    const two = frontier(worldState(emptyProgress(), { now: NOW, papers: 2 }));
    expect(two.filter((p) => p.paperSet).map((p) => p.paperSet)).toEqual([1, 2]);
    expect(frontier(worldState(emptyProgress(), { now: NOW })).some((p) => p.paperSet)).toBe(false);
  });
});

describe("where each set went", () => {
  const world = {
    all: [
      { id: "pink-beak-atoll", name: "Pink-Beak Atoll", pois: [{ id: "pink-beak-atoll:1" }] },
      { id: "marshmallow-lakes", name: "Marshmallow Lakes", openedBy: "papers", paperSet: 1, state: "open", pois: [{ id: "marshmallow-lakes:1" }] },
      { id: "cinder-parish", name: "Cinder Parish", paperSet: 2, openedBy: "papers", state: "open", pois: [] },
    ],
  };
  const sets = [{ mark: "volume-one:atoll" }, { mark: "volume-one:fondant" }, { mark: "volume-one:dairy" }];

  it("reads the gate each set opened, or none yet", () => {
    expect(setsOnRecord(sets, world)).toEqual([
      { n: 1, mark: "volume-one:atoll", chapter: "Pink-Beak Atoll", province: { id: "marshmallow-lakes", name: "Marshmallow Lakes", firstHole: "marshmallow-lakes:1" }, how: "opened" },
      { n: 2, mark: "volume-one:fondant", chapter: "", province: { id: "cinder-parish", name: "Cinder Parish", firstHole: null }, how: "opened" },
      { n: 3, mark: "volume-one:dairy", chapter: "", province: null, how: null },
    ]);
    expect(setsOnRecord([], world)).toEqual([]);
  });

  it("cuts a ribbon only at a gate papers opened, once", () => {
    expect(ribbonDue(world, {})?.id).toBe("marshmallow-lakes");
    expect(ribbonDue(world, { "marshmallow-lakes": "2026-11-15" })?.id).toBe("cinder-parish");
    expect(ribbonDue(world, { "marshmallow-lakes": "2026-11-15", "cinder-parish": "2026-11-16" })).toBeNull();
    expect(ribbonDue({ all: [] }, {})).toBeNull();
    let rec = withRibbonCut(emptyMinistry(), "marshmallow-lakes", "2026-11-15");
    rec = withRibbonCut(rec, "marshmallow-lakes", "2026-11-20");
    expect(rec.ribbons).toEqual({ "marshmallow-lakes": "2026-11-15" });
    expect(withRibbonCut(rec, "Bad Id", "2026-11-15")).toBe(rec);
    expect(withRibbonCut(rec, "cinder-parish", "today")).toBe(rec);
  });

  it("keeps the ribbons' days in the record: cleaned, and the earlier day on a join", () => {
    const raw = { ...emptyMinistry(), ribbons: { "marshmallow-lakes": "2026-11-15", "Bad Id": "2026-11-15", "cinder-parish": 7 } };
    expect(sanitizeMinistry(raw).ribbons).toEqual({ "marshmallow-lakes": "2026-11-15" });
    expect(sanitizeMinistry(emptyMinistry()).ribbons).toBeUndefined();
    const a = { ...emptyMinistry(), ribbons: { "marshmallow-lakes": "2026-11-15" } };
    const b = { ...emptyMinistry(), ribbons: { "marshmallow-lakes": "2026-11-12", "cinder-parish": "2026-11-16" } };
    expect(mergeMinistry(a, b).ribbons).toEqual({ "cinder-parish": "2026-11-16", "marshmallow-lakes": "2026-11-12" });
    expect(mergeMinistry(a, b).ribbons).toEqual(mergeMinistry(b, a).ribbons);
  });
});

describe("a round in a province papers opened (milestone 3 review, 3.9)", () => {
  it("announces the next hole, as the map the player sees", async () => {
    const { settleRound } = await import("@/lib/round");
    const { sanitizeSave } = await import("@/lib/save");
    const save = { ...sanitizeSave({}, "a"), ...saveWith(PROLOGUE_MARK, "volume-one:atoll") };
    const opened = frontier(worldState(emptyProgress(), { now: NOW, papers: papersOf(save) })).find((p) => p.openedBy === "papers");
    expect(opened).toBeTruthy();
    const first = opened.pois[0];
    const out = settleRound({
      mode: "world",
      hole: { world: { poiId: first.id, tier: 1, provinceId: opened.id }, name: "x" },
      strokes: 3,
      par: 3,
      seed: 1,
      obstaclesHit: 0,
      save,
      worldProgress: emptyProgress(),
      calendar: { specialEvent: { coinMultiplier: 1 } },
      now: NOW.getTime(),
    });
    expect(out.result.world.news.holeOpened).toBe(true);
  });
});

