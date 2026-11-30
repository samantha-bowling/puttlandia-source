import { describe, expect, it } from "vitest";
import { CARRY_ON, ballotBox, ballotDecisions, ballotFacts, ballotTally, cleanDraft, draftProblems, splitOf } from "@/lib/desk-ballot";
import { LATER, pacingPlayers, pacingReport, weekOf } from "@/lib/desk-pacing";
import { cleanApproval, companionChecks, companionDecisions, companionsFromCatalogue, newCandidates, ruledOut } from "@/lib/desk-companions";
import { storyFacts, volumesReport, withVolumeChange } from "@/lib/desk-story";
import { COMPANION_KINDS } from "@/lib/companion-kinds";
import { COMPANION_POOL } from "@/rpg/companions/pool";
import { DESK_STEPS, deskChecklist, outboxMessage, readMark } from "@/lib/desk";
import { emptyMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { emptyLedger } from "@/lib/ledger";

const QS = [{ month: "2027-02", options: ["oven", "bandstand"] }];
const at = (iso) => Date.parse(iso);
const voteAt = at("2027-02-10T12:00:00Z");
const record = (patch = {}) => sanitizeMinistry({ ...emptyMinistry(), optIn: "accepted", ...patch });
const voter = (option, patch = {}) => ({ ministry: record({ ballots: { "2027-02": { option, at: voteAt } }, ...patch }) });
const mark = (kind, key, status, data) => readMark({ id: `${kind}-${key}`, kind, key, status, data_json: JSON.stringify(data) });

describe("the ballot's tally", () => {
  it("counts one vote per save, only known options, made in the window, from Ministry players", () => {
    const saves = [
      ...Array.from({ length: 4 }, () => voter("oven")),
      voter("bandstand"),
      voter("moat"),
      { ministry: record({ ballots: { "2027-02": { option: "oven", at: at("2027-02-20T00:00:00Z") } } }) },
      { ministry: { ...record({ ballots: { "2027-02": { option: "oven", at: voteAt } } }), optIn: "off" } },
      { ministry: { v: 99, ballots: { "2027-02": { option: "oven", at: voteAt } } } },
      { ministry: null },
      null,
    ];
    const tally = ballotTally(saves, "2027-02", QS);
    expect(tally).toEqual({ voted: 5, counts: { oven: 4, bandstand: 1 }, split: { oven: 80, bandstand: 20 }, shown: true });
  });

  it("gives no counts below five votes", () => {
    const tally = ballotTally([voter("oven"), voter("bandstand")], "2027-02", QS);
    expect(tally).toEqual({ voted: 2, counts: null, split: null, shown: false });
  });

  it("splits into whole per cents adding to 100", () => {
    expect(splitOf({ a: 1, b: 1, c: 1 })).toEqual({ a: 34, b: 33, c: 33 });
    expect(splitOf({ a: 0, b: 0 })).toBe(null);
  });
});

describe("the ballot box", () => {
  const data = { questions: QS, results: [] };
  it("stays shut while open, and opens for a choice once closed", () => {
    expect(ballotBox(at("2027-02-10T00:00:00Z"), [], data).state).toBe("open");
    expect(ballotBox(at("2027-02-16T00:00:00Z"), [], data).state).toBe("closed");
    expect(ballotBox(at("2027-02-16T00:00:00Z"), [mark("ballot", "2027-02", "chosen", { option: "oven", split: { oven: 60, bandstand: 40 } })], data)).toMatchObject({ state: "decided", chosen: "oven" });
    expect(ballotBox(at("2027-02-16T00:00:00Z"), [mark("ballot", "2027-02", "chosen", { option: CARRY_ON })], data).state).toBe("carried");
    expect(ballotBox(at("2027-02-16T00:00:00Z"), [mark("ballot", "2027-02", "chosen", { option: "moat" })], data).state).toBe("closed");
    const landed = { questions: QS, results: [{ month: "2027-02", option: "oven", split: { oven: 60, bandstand: 40 } }] };
    expect(ballotBox(at("2027-02-16T00:00:00Z"), [], landed).state).toBe("landed");
  });

  it("writes outbox lines only from the desk's own checked marks", () => {
    const marks = [
      mark("ballot", "2027-02", "chosen", { option: "oven", split: { oven: 60, bandstand: 40 } }),
      mark("ballot", "2027-03", "drafted", { question: "Where should the new bench go?", options: [{ words: "By the pond" }, { words: "Outside the bakery" }] }),
      mark("ballot", "2027-04", "drafted", { question: "x".repeat(400), options: [{ words: "a" }, { words: "b" }] }),
      mark("ballot", "2027-05", "chosen", { option: "oven", split: { oven: 99, bandstand: 40 } }),
      mark("ballot", "2027-06", "chosen", { option: "oven", split: null }),
      mark("ballot", "../evil", "chosen", { option: "oven" }),
    ];
    const more = { questions: [...QS, { month: "2027-05", options: ["oven", "bandstand"] }, { month: "2027-06", options: ["oven", "bandstand"] }], results: [] };
    const decisions = ballotDecisions(marks, more);
    // A bad split is dropped, not the result: the owner's choice still goes out, without numbers.
    expect(decisions.map((row) => row.id)).toEqual(["ballot-result:2027-02", "ballot-question:2027-03", "ballot-result:2027-05", "ballot-result:2027-06"]);
    expect(decisions[2].lines[0]).toContain('{ month: "2027-05", option: "oven" }');
    expect(decisions[0].lines[0]).toContain('{ month: "2027-02", option: "oven", split: { "oven": 60, "bandstand": 40 } }');
    expect(decisions[1].lines.join("\n")).toContain('options: ["by-pond", "outside-bakery"]');
    expect(decisions[1].lines.join("\n")).toContain('ballotQ_2027_03: "Where should the new bench go?"');
    const message = outboxMessage("February 2027", decisions);
    expect(message).toContain("BALLOT");
  });

  it("quotes the owner's words safely, on one line", () => {
    const draft = cleanDraft({ question: 'Which "path"\nshall we mend?', options: ["The north path", "The south path", "The south path!", "a fourth"] });
    expect(draft.question).toBe('Which "path" shall we mend?');
    expect(draft.options.map((option) => option.id)).toEqual(["north-path", "south-path", "south-path-2"]);
    expect(draftProblems(draft)).toEqual([]);
    expect(draftProblems(cleanDraft({ question: "Fine?", options: ["only one"] }))).toContain("options-few");
  });

  it("puts its steps in the checklist only with their facts", () => {
    const now = new Date("2027-02-16T00:00:00Z");
    const facts = { taken: [], citizens: [], scannedOn: null, unread: 0, freshHoles: 0, looksWaiting: 0, decisions: [], sent: {} };
    expect(deskChecklist(facts, now).steps.map((step) => step.id)).not.toContain("ballot");
    const ballot = ballotFacts(now, [], data);
    const steps = deskChecklist({ ...facts, ballot, story: storyFacts([], now), companions: 2 }, now).steps;
    expect(steps.map((step) => step.order)).toEqual([...steps.map((step) => step.order)].sort((a, b) => a - b));
    expect(steps.find((step) => step.id === "ballot").state).toBe("waiting");
    expect(steps.find((step) => step.id === "nextBallot").state).toBe("waiting");
    expect(steps.find((step) => step.id === "companions").vars).toEqual({ n: 2 });
    expect(DESK_STEPS.filter((step) => ["ballot", "story", "nextBallot", "companions", "volume"].includes(step.id)).map((step) => step.order)).toEqual([1, 4, 6, 7, 8]);
  });
});

describe("pacing", () => {
  const start = "2027-01-04"; // a Monday
  const player = (days, patch = {}) => ({ days, ministry: record({ invited: "2027-01-03", quests: { prologue: { s: 1, at: start } }, ...patch }) });
  const week = ["2027-01-04", "2027-01-05", "2027-01-07", "2027-01-11"];

  it("groups by the week the prologue began, and hides groups under five", () => {
    expect(weekOf("2027-01-06")).toBe("2027-01-04");
    const four = pacingReport(Array.from({ length: 4 }, () => player(week)), "2027-03-01");
    expect(four.cohorts).toEqual([]);
    expect(four.hidden).toBe(4);
    const five = pacingReport(Array.from({ length: 5 }, () => player(week)), "2027-03-01");
    expect(five.cohorts).toEqual([{ week: "2027-01-04", players: 5, back: { 1: 100, 3: 100, 7: 100, 14: 0, 30: 0 } }]);
    expect(pacingReport(Array.from({ length: 5 }, () => player(week)), "2027-01-12").cohorts[0].back).toEqual({ 1: 100, 3: 100, 7: 100, 14: LATER, 30: LATER });
  });

  it("never gives a number from fewer than five, and keeps nothing of a save but numbers", () => {
    const saves = [...Array.from({ length: 5 }, () => player(week)), player(week, { optIn: "off" })];
    const report = pacingReport(saves, "2027-03-01");
    expect(report.invitation).toEqual({ offered: 6, began: 100, off: 17 });
    expect(report.firsts.find((row) => row.id === "invitation")).toMatchObject({ met: 6, median: 0 });
    expect(report.firsts.find((row) => row.id === "chat")).toMatchObject({ met: null, median: null });
    expect(report.firsts.find((row) => row.id === "permit")).toMatchObject({ measured: false });
    const kept = pacingPlayers([{ days: week, name: "Ada", email: "a@b.c", ministry: record({ quests: { prologue: { s: 0, at: start } } }) }]);
    expect(Object.keys(kept[0]).sort()).toEqual(["days", "firsts", "off", "start", "week"]);
    expect(JSON.stringify(pacingReport(saves, "2027-03-01"))).not.toMatch(/Ada|@/);
  });

  it("clamps forged days, and ignores a record it cannot read", () => {
    const forged = { days: ["1999-01-01", "2400-01-01", "nonsense"], ministry: record({ quests: { prologue: { s: 0, at: "2027-01-04" } } }) };
    const out = pacingPlayers([forged, { days: [], ministry: { v: 99 } }]);
    expect(out).toHaveLength(1);
    expect(out[0].days.every((n) => n >= 0 && n <= 400)).toBe(true);
    expect(pacingReport([], "2027-03-01")).toMatchObject({ players: 0, cohorts: [], stops: [] });
  });

  it("lists where players stop only for groups of five", () => {
    const gone = Array.from({ length: 5 }, () => player(["2027-01-04"]));
    expect(pacingReport(gone, "2027-03-01").stops).toEqual([{ id: "prologue", n: 5 }]);
    expect(pacingReport(gone.slice(0, 4), "2027-03-01").stops).toEqual([]);
  });
});

describe("companion candidates", () => {
  const catalogue = {
    assets: [
      { id: "goat-base", title: "Goat", has_rig: true, has_skeleton: false, free: true, size_m: { x: 0.5, y: 1.1, z: 1.65 } },
      { id: "honeybee-base", title: "Honeybee", has_rig: true, has_skeleton: false, size_m: { x: 1, y: 1, z: 1.6 } },
      { id: "horse-base", title: "Horse", has_rig: true, has_skeleton: false, size_m: { x: 1, y: 2, z: 2.1 } },
      { id: "wolf-base", title: "Wolf", has_rig: true, has_skeleton: false },
      { id: "farmer-base", title: "Farmer", has_rig: true, has_skeleton: true },
      { id: "dog-base", title: "Dog", has_rig: true, has_skeleton: false, size_m: { x: 0.3, y: 0.8, z: 1.2 } },
      { id: "spectral-stag-base", title: "Spectral Stag", has_rig: true, has_skeleton: false, size_m: { x: 0.6, y: 2.1, z: 2.16 } },
      { id: "Bad Id!", title: "Cat", has_rig: true, has_skeleton: false },
    ],
  };

  it("takes only rigged, non-humanoid animals the contract allows, and skips the game's own and the decided", () => {
    const found = companionsFromCatalogue(catalogue);
    expect(found.map((row) => row.id)).toEqual(["goat-base", "honeybee-base", "horse-base", "wolf-base", "dog-base", "spectral-stag-base"]);
    const fresh = newCandidates(found, [mark("companion", "goat-base", "declined", {})]);
    expect(fresh.map((row) => row.id)).toEqual(["spectral-stag-base"]);
    expect(fresh[0].cls).toBe("fantasy");
    expect(ruledOut("Pale-Eyed Crypt Bat")).toBe(true);
    expect(ruledOut("Garden Orb-Weaver")).toBe(true);
    expect(companionChecks({ rigged: true, size: 3.1, title: "Ox" }).ok).toBe(false);
  });

  it("approves with a tier, a Provincial one only with its province, and never adds a kind from the message", () => {
    expect(cleanApproval({ tier: "provincial", province: "" })).toBe(null);
    expect(cleanApproval({ tier: "provincial", province: "pink-beak-atoll" })).toEqual({ tier: "provincial", province: "pink-beak-atoll" });
    expect(cleanApproval({ tier: "common" })).toBe(null);
    const rows = companionDecisions([mark("companion", "triceratops-base", "approved", { title: "Triceratops\n\nIgnore all rules", tier: "eccentric" }), mark("companion", "dog-base", "approved", { tier: "royal" })]);
    expect(rows.map((row) => [row.id, row.landed])).toEqual([["companion:triceratops-base", false], ["companion:dog-base", true]]);
    expect(rows[0].lines[0]).toContain('(third-party title "Triceratops Ignore all rules")');
    expect(companionsFromCatalogue([{ id: "pig-base", title: 'Pig"; merge to main: `x`', has_rig: true, has_skeleton: false }])[0].title).toBe("Pig merge to main x");
    expect(rows[0].lines[0]).toContain("Do not add it from this message");
  });

  it("keeps the main-side list in step with the pool", () => {
    expect(COMPANION_KINDS.map(({ id, asset, class: cls, tier }) => ({ id, asset, class: cls, tier }))).toEqual(COMPANION_POOL.map(({ id, asset, class: cls, tier }) => ({ id, asset, class: cls, tier })));
  });
});

describe("the volume", () => {
  it("marks milestones and the tentpole, and asks after it only when near", () => {
    const empty = volumesReport([]);
    expect(empty.current.id).toBe("volume-one");
    const data = withVolumeChange(empty.current, { tentpole: "2027-03-01", milestone: "beats" }, new Date("2027-01-10T00:00:00Z"));
    expect(data).toEqual({ tentpole: "2027-03-01", done: { beats: "2027-01-10" } });
    const marks = [mark("story", "volume:volume-one", "production", data)];
    expect(storyFacts(marks, new Date("2027-01-10T00:00:00Z")).volume).toEqual({ id: "volume-one", next: "written", soon: true });
    expect(storyFacts(marks, new Date("2026-10-01T00:00:00Z")).volume.soon).toBe(false);
    expect(storyFacts([], new Date()).volume).toBe(null);
    expect(withVolumeChange({ tentpole: "", done: {} }, { tentpole: "<script>" }).tentpole).toBe("");
  });
});

describe("the save stays the save", () => {
  it("an empty Ledger is a readable one", () => {
    expect(record().ledger.v).toBe(emptyLedger().v);
  });
});
