import { describe, expect, it } from "vitest";
import { emptyLedger, recordFact, subjectsOf, totals } from "@/lib/ledger";
import { MAX_QUESTS, emptyMinistry, isCurrentMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";

// Ministry Permits' record in the save (src/lib/ministry-record.js): cleaned on read, and two copies joined the same
// whichever comes first, so neither device's progress is lost.

const DAY = "2026-11-10";
const entry = (over = {}) => ({ s: 0, step: "", n: 0, at: DAY, done: "", cast: {}, c: {}, thanked: false, aside: false, ...over });
const talked = (ledger, device, person) => recordFact(ledger, { fact: { kind: "town.talked", data: { person } }, device, day: DAY, at: 1 });

function sample(device, over = {}) {
  return sanitizeMinistry({ ...emptyMinistry(), ledger: talked(emptyLedger(), device, "keeper:post"), ...over });
}

describe("cleaning", () => {
  it("keeps what is well formed and drops the rest", () => {
    expect(sanitizeMinistry(null)).toEqual(emptyMinistry());
    expect(sanitizeMinistry({ optIn: "maybe", optInAt: -4, invited: "soon", quests: { "bad id!": {}, ok: { s: 3, c: { ask: "x", "no good": "y" } } }, read: ["b", "a", "a", 4] })).toEqual({
      ...emptyMinistry(),
      quests: { ok: entry({ s: 3, at: "", c: { ask: "x" } }) },
      read: ["a", "b"],
    });
  });

  it("keeps a small plain record from a newer format as it is", () => {
    const newer = { v: 7, whatever: [1, 2] };
    expect(sanitizeMinistry(newer)).toEqual(newer);
    expect(isCurrentMinistry(newer)).toBe(false);
    expect(mergeMinistry(newer, sample("a"))).toEqual(newer);
    expect(mergeMinistry(sample("a"), newer)).toEqual(newer);
  });

  it("never lets go of an open or hand-written quest when there are too many", () => {
    const quests = { prologue: entry({ done: "2026-01-01" }), open: entry({ s: 2 }) };
    for (let i = 0; i < MAX_QUESTS + 20; i++) quests[`errand@${String(2000 + i)}-01-01`] = entry({ done: `${2000 + i}-01-01` });
    const kept = sanitizeMinistry({ quests }).quests;
    expect(kept.prologue && kept.open).toBeTruthy();
    expect(Object.keys(kept).length).toBe(MAX_QUESTS + 2);
    expect(kept["errand@2000-01-01"]).toBeUndefined();
  });
});

describe("joining two copies", () => {
  const a = sample("phone", {
    optIn: "accepted",
    optInAt: 100,
    invited: "2026-11-09",
    quests: { prologue: entry({ s: 3, step: "home", c: { companion: "no" } }), "word@2026-11-10": entry({ done: "2026-11-10" }) },
    letters: [{ id: "x|letter", key: "qLeftLetter", day: "2026-11-10", from: "walker:angler" }],
    read: ["x|letter"],
  });
  const b = sample("laptop", {
    optIn: "off",
    optInAt: 200,
    invited: "2026-11-10",
    quests: { prologue: entry({ s: 1, step: "appoint", thanked: true }), atoll: entry() },
    letters: [{ id: "y|letter", key: "qLeftLetter", day: "2026-11-09", from: "walker:hiker" }],
  });

  it("keeps the later answer, the earlier invitation, both devices' facts, every quest and letter", () => {
    const joined = mergeMinistry(a, b);
    expect(joined.optIn).toBe("off");
    expect(joined.invited).toBe("2026-11-09");
    expect(totals(joined.ledger, "town.talked", "keeper:post").count).toBe(2);
    expect(Object.keys(joined.quests).sort()).toEqual(["atoll", "prologue", "word@2026-11-10"]);
    expect(joined.quests.prologue).toMatchObject({ s: 3, step: "home", thanked: true, c: { companion: "no" } });
    expect(joined.letters.map((l) => l.id)).toEqual(["y|letter", "x|letter"]);
    expect(joined.read).toEqual(["x|letter"]);
  });

  it("is the same whichever comes first, and a copy joined with itself is unchanged", () => {
    expect(mergeMinistry(b, a)).toEqual(mergeMinistry(a, b));
    // (A join notes the day its Ledger buckets were folded to, so compare after one.)
    const once = mergeMinistry(a, a);
    expect(mergeMinistry(once, once)).toEqual(once);
    expect({ ...once, ledger: null }).toEqual({ ...a, ledger: null });
    expect(mergeMinistry(mergeMinistry(a, b), b)).toEqual(mergeMinistry(a, b));
  });

  it("prefers a finished quest, the earlier finish, then the later step", () => {
    const one = sample("p", { quests: { q: entry({ s: 4 }) } });
    const done = sample("q", { quests: { q: entry({ s: 1, done: "2026-11-12" }) } });
    const sooner = sample("r", { quests: { q: entry({ s: 1, done: "2026-11-11" }) } });
    expect(mergeMinistry(one, done).quests.q.done).toBe("2026-11-12");
    expect(mergeMinistry(done, sooner).quests.q.done).toBe("2026-11-11");
  });

  it("keeps a record when only one side has one", () => {
    expect(mergeMinistry(null, a)).toEqual(a);
    expect(mergeMinistry(a, undefined)).toEqual(a);
    expect(mergeMinistry(null, null)).toBe(null);
  });
});

describe("the garden's arrangement in the record", () => {
  const layout = (at, x) => ({ at, pieces: [{ id: "bench-1", piece: "bench", at: [x, 5], turn: 0 }], ground: { "0,0": "gravel" }, cottage: { colorway: "sage-cottage", gableTrim: "scallop", roof: "#CC2A5C" }, fence: "hedge" });

  it("is absent until the player arranges, and kept clean", () => {
    expect(sanitizeMinistry({ v: 1 }).home).toBe(undefined);
    const kept = sanitizeMinistry({ v: 1, home: layout(5, 16) }).home;
    expect(kept).toEqual(layout(5, 16));
    // On the path, a piece the game does not know, paint on the path, a colour not in the swatches: dropped.
    const messy = sanitizeMinistry({
      v: 1,
      home: {
        at: 9,
        pieces: [
          { id: "bench-1", piece: "bench", at: [10, 5], turn: 0 },
          { id: "rocket-1", piece: "rocket", at: [2, 2], turn: 0 },
          { id: "gnome-1", piece: "gnome", at: [3, 3], turn: 7 },
        ],
        ground: { "11,3": "gravel", "2,2": "lava", "1,1": "brick" },
        cottage: { colorway: "neon", roof: "#123456", door: "#ffc533" },
        fence: "laser",
      },
    }).home;
    expect(messy.pieces).toEqual([{ id: "gnome-1", piece: "gnome", at: [3, 3], turn: 3 }]);
    expect(messy.ground).toEqual({ "1,1": "brick" });
    expect(messy.cottage).toEqual({ colorway: "sand-cottage", gableTrim: "plain", door: "#FFC533" });
    expect(messy.fence).toBe("picket");
  });

  it("joins two devices by keeping the later arrangement whole, either way round", () => {
    const a = { v: 1, home: layout(5, 16) };
    const b = { v: 1, home: layout(7, 2) };
    expect(mergeMinistry(a, b).home).toEqual(layout(7, 2));
    expect(mergeMinistry(b, a).home).toEqual(layout(7, 2));
    expect(mergeMinistry(a, { v: 1 }).home).toEqual(layout(5, 16));
    const tie = { v: 1, home: layout(5, 2) };
    expect(mergeMinistry(a, tie).home).toEqual(mergeMinistry(tie, a).home);
  });
});

// Milestone 7's one save-shape change (the four-week rule, R4; docs/design/m7-compendium.md 6.4): the fact kind
// champion.beaten, appended to FACT_KINDS. Nothing writes it yet; a copy of the game with it keeps such a row through
// cleaning and joining, so a later copy that does write it never loses a champion to this one.
describe("milestone 7's champion.beaten", () => {
  const beaten = (ledger, device, province, at) => recordFact(ledger, { fact: { kind: "champion.beaten", data: { province } }, device, day: DAY, at });

  it("is kept through cleaning, and counted by province", () => {
    const ledger = beaten(beaten(emptyLedger(), "dev-a", "fondant-hills", 1), "dev-a", "fondant-hills", 2);
    const kept = sanitizeMinistry({ ...emptyMinistry(), ledger }).ledger;
    expect(kept).toEqual(ledger);
    expect(subjectsOf(kept, "champion.beaten").map((s) => s.subject)).toEqual(["fondant-hills"]);
  });

  it("is kept through joining, once per province whichever devices filed it", () => {
    const a = sanitizeMinistry({ ...emptyMinistry(), ledger: beaten(emptyLedger(), "dev-a", "fondant-hills", 1) });
    const b = sanitizeMinistry({ ...emptyMinistry(), ledger: beaten(beaten(emptyLedger(), "dev-b", "fondant-hills", 2), "dev-b", "lunar-dairy", 3) });
    const joined = mergeMinistry(a, b);
    expect(subjectsOf(joined.ledger, "champion.beaten").map((s) => s.subject)).toEqual(["fondant-hills", "lunar-dairy"]);
    expect(mergeMinistry(b, a)).toEqual(joined);
  });
});
