import { describe, expect, it } from "vitest";
import {
  MAX_DEVICES,
  MAX_LIFE_ROWS,
  MAX_MEMORY_PEOPLE,
  MAX_NAMES,
  MAX_STORY,
  NEWER_RECORD_BYTES,
  dayKeyOf,
  dayNumber,
  emptyLedger,
  foldLedger,
  keepNewer,
  markStory,
  memoriesOf,
  mergeLedgers,
  recordFact,
  remember,
  sanitizeLedger,
  subjectsOf,
  totals,
} from "@/lib/ledger";
import { mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";
import { FACT_KINDS } from "@/lib/facts";
import { sanitizeSave } from "@/lib/save";

// The Ledger's ceilings and what a newer copy of the game may leave in a save (planning doc engines-adversarial-review,
// findings E2 and E3).

const talk = (person) => ({ kind: "town.talked", data: { person } });
const TALK = FACT_KINDS.findIndex((kind) => kind.id === "town.talked");
const code = FACT_KINDS[TALK]?.code ?? TALK;
const day = (n) => dayKeyOf(dayNumber("2026-11-10") + n);

// A stored bucket with `count` names, each counted on one recent day (name i on day i % 30).
function storedBucket(count, { at = 1, base = 40, prefix = "p" } = {}) {
  const names = Array.from({ length: count }, (_, i) => `${prefix}${String(i).padStart(5, "0")}`);
  return { at, fold: 0, names, recent: names.map((_, i) => [base + (i % 30), code, i, 1]), months: [], life: [] };
}

function bytes(value) {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

describe("a record from a newer copy of the game", () => {
  const huge = (v) => ({ v, filler: "x".repeat(5 * 1024 * 1024) });

  it("is kept only as plain JSON within the limit", () => {
    expect(keepNewer({ v: 9, a: [1, "b", null, true, { c: 2 }] })).toEqual({ v: 9, a: [1, "b", null, true, { c: 2 }] });
    expect(keepNewer(huge(9))).toBeNull();
    expect(keepNewer({ v: 9, when: new Date() })).toBeNull();
    expect(keepNewer({ v: 9, n: Infinity })).toBeNull();
    expect(keepNewer({ v: 9, f: () => 1 })).toBeNull();
    let deep = { v: 9 };
    for (let i = 0; i < 40; i++) deep = { v: 9, deep };
    expect(keepNewer(deep)).toBeNull();
    const atLimit = { v: 9, s: "" };
    atLimit.s = "y".repeat(NEWER_RECORD_BYTES - bytes(atLimit));
    expect(bytes(atLimit)).toBe(NEWER_RECORD_BYTES);
    expect(keepNewer(atLimit)).toEqual(atLimit);
    expect(keepNewer({ ...atLimit, s: `${atLimit.s}y` })).toBeNull();
  });

  it("a 5 MB ministry record claiming format 999 does not survive sanitizeSave", () => {
    const save = sanitizeSave({ ministry: huge(999) }, "dev1");
    expect(save.ministry).toBeUndefined();
    expect(bytes(save)).toBeLessThan(64 * 1024);
    expect(sanitizeMinistry(huge(999))).toBeNull();
  });

  it("a 5 MB ledger claiming format 999 is read as an empty one", () => {
    expect(sanitizeLedger(huge(999))).toEqual(emptyLedger());
    const save = sanitizeSave({ ministry: { v: 999, ledger: huge(999) } }, "dev1");
    expect(bytes(save)).toBeLessThan(64 * 1024);
  });

  it("joining with a dropped one keeps the other, in either order", () => {
    const ours = sanitizeMinistry({ v: 1 });
    expect(mergeMinistry(huge(999), ours)).toEqual(mergeMinistry(ours, null));
    expect(mergeMinistry(ours, huge(999))).toEqual(mergeMinistry(ours, null));
    expect(mergeMinistry(huge(999), huge(998))).toBeNull();
    const small = { v: 999, x: 1 };
    expect(mergeMinistry(huge(999), small)).toEqual(small);
    expect(mergeMinistry(small, huge(999))).toEqual(small);
    expect(mergeMinistry({ v: 999, x: 1 }, { v: 999, x: 2 })).toEqual(mergeMinistry({ v: 999, x: 2 }, { v: 999, x: 1 }));
  });
});

describe("the Ledger's ceilings", () => {
  it("keeps the most recently written device buckets", () => {
    const devices = {};
    for (let i = 0; i < MAX_DEVICES + 8; i++) devices[`d${String(i).padStart(2, "0")}`] = storedBucket(1, { at: 1000 + i });
    const clean = sanitizeLedger({ v: 1, devices, memories: {}, story: [] });
    const ids = Object.keys(clean.devices);
    expect(ids).toHaveLength(MAX_DEVICES);
    expect(ids).not.toContain("d00");
    expect(ids).toContain(`d${MAX_DEVICES + 7}`);
    // A device writing now is never the one dropped.
    const written = recordFact(clean, { fact: talk("me"), device: "fresh", day: day(0), at: 5000 });
    expect(Object.keys(written.devices)).toHaveLength(MAX_DEVICES);
    expect(written.devices.fresh).toBeTruthy();
  });

  it("keeps the most recently used names in a bucket, with their rows", () => {
    const clean = sanitizeLedger({ v: 1, devices: { a: storedBucket(MAX_NAMES + 30) }, memories: {}, story: [] });
    expect(clean.devices.a.names).toHaveLength(MAX_NAMES);
    // Every row still names a name in the table.
    for (const r of clean.devices.a.recent) expect(r[2]).toBeLessThan(MAX_NAMES);
    // Exactly at the limit nothing goes.
    expect(sanitizeLedger({ v: 1, devices: { a: storedBucket(MAX_NAMES) } }).devices.a.names).toHaveLength(MAX_NAMES);
    // Recording a new name past the limit keeps the new one.
    const full = sanitizeLedger({ v: 1, devices: { a: storedBucket(MAX_NAMES, { base: 0 }) } });
    const after = recordFact(full, { fact: talk("newcomer"), device: "a", day: dayKeyOf(40), at: 2 });
    expect(after.devices.a.names).toHaveLength(MAX_NAMES);
    expect(after.devices.a.names).toContain("newcomer");
  });

  it("keeps at most MAX_LIFE_ROWS lifetime rows, the most recently counted", () => {
    // Three kinds a name, so the rows pass their ceiling before the names pass theirs.
    const kinds = [0, 1, 2];
    const stored = (rows) => {
      const names = Array.from({ length: Math.ceil(rows / 3) }, (_, i) => `l${String(i).padStart(5, "0")}`);
      const life = Array.from({ length: rows }, (_, r) => [kinds[r % 3], Math.floor(r / 3), 1, 1, r, r]);
      return sanitizeLedger({ v: 1, devices: { a: { at: 1, fold: 0, names, recent: [], months: [], life } } });
    };
    const over = stored(MAX_LIFE_ROWS + 60);
    expect(over.devices.a.life).toHaveLength(MAX_LIFE_ROWS);
    expect(over.devices.a.names).not.toContain("l00000");
    expect(over.devices.a.names).toContain(`l${String(Math.ceil((MAX_LIFE_ROWS + 60) / 3) - 1).padStart(5, "0")}`);
    expect(stored(MAX_LIFE_ROWS).devices.a.life).toHaveLength(MAX_LIFE_ROWS);
  });

  it("keeps the people remembered most recently", () => {
    const memories = {};
    for (let i = 0; i < MAX_MEMORY_PEOPLE + 10; i++) memories[`person${String(i).padStart(4, "0")}`] = [[40, "q", "c", 100 + i]];
    const clean = sanitizeLedger({ v: 1, devices: {}, memories, story: [] });
    expect(Object.keys(clean.memories)).toHaveLength(MAX_MEMORY_PEOPLE);
    expect(clean.memories.person0000).toBeUndefined();
    const added = remember(clean, "someone-new", { day: day(0), quest: "q", choice: "c", at: 99999 });
    expect(Object.keys(added.memories)).toHaveLength(MAX_MEMORY_PEOPLE);
    expect(memoriesOf(added, "someone-new")).toHaveLength(1);
  });

  it("keeps at most MAX_STORY story marks, and markStory stops there", () => {
    const story = Array.from({ length: MAX_STORY + 20 }, (_, i) => `mark${String(i).padStart(4, "0")}`);
    const clean = sanitizeLedger({ v: 1, devices: {}, memories: {}, story });
    expect(clean.story).toHaveLength(MAX_STORY);
    expect(markStory(clean, "one-more").story).toHaveLength(MAX_STORY);
    const below = sanitizeLedger({ v: 1, story: story.slice(0, MAX_STORY - 1) });
    expect(markStory(below, "one-more").story).toHaveLength(MAX_STORY);
  });

  it("lets an older copy's rival no give way when the list is full, so a chapter is still counted (2026-11-19)", () => {
    const noes = Array.from({ length: 50 }, (_, i) => `rival:no|${20000 + i}|keeper:garage`);
    const rest = Array.from({ length: MAX_STORY - 50 }, (_, i) => `mark${String(i).padStart(4, "0")}`);
    const full = sanitizeLedger({ v: 1, story: [...rest, ...noes] });
    expect(full.story).toHaveLength(MAX_STORY);
    const next = markStory(full, "chapter:cinder-parish");
    expect(next.story).toHaveLength(MAX_STORY);
    expect(next.story).toContain("chapter:cinder-parish");
    expect(next.story.filter((k) => k.startsWith("rival:no|"))).toHaveLength(49);
    // Full of marks that never give way: nothing is pushed out.
    const kept = sanitizeLedger({ v: 1, story: Array.from({ length: MAX_STORY }, (_, i) => `mark${String(i).padStart(4, "0")}`) });
    expect(markStory(kept, "chapter:cinder-parish")).toBe(kept);
  });

  it("gives way oldest day first, the same on a new mark and in a join", () => {
    const rest = Array.from({ length: MAX_STORY - 3 }, (_, i) => `mark${String(i).padStart(4, "0")}`);
    const noes = ["rival:no|9|keeper:x", "rival:no|10|keeper:x", "rival:no|5|keeper:y"];
    const full = sanitizeLedger({ v: 1, story: [...rest, ...noes] });
    expect(markStory(full, "chapter:a").story.filter((k) => k.startsWith("rival:no|")).sort()).toEqual(["rival:no|10|keeper:x", "rival:no|9|keeper:x"]);
    const joined = mergeLedgers(full, sanitizeLedger({ v: 1, story: ["chapter:a", "chapter:b"] }));
    expect(joined.story.filter((k) => k.startsWith("rival:no|"))).toEqual(["rival:no|10|keeper:x"]);
  });

  it("keeps a rival's no filed as a fact through cleaning (an older copy meeting the kind)", () => {
    const ledger = recordFact(emptyLedger(), { fact: { kind: "rival.declined", data: { person: "keeper:garage" } }, device: "a", day: "2026-12-05", at: 1 });
    expect(subjectsOf(sanitizeLedger(JSON.parse(JSON.stringify(ledger))), "rival.declined").map((s) => s.subject)).toEqual(["keeper:garage"]);
  });

  it("joins two full lists by giving way first, so Volume One's marks are never cut (2026-11-19)", () => {
    const a = sanitizeLedger({ v: 1, story: [...Array.from({ length: MAX_STORY - 2 }, (_, i) => `rival:no|${i}|keeper:garage`), "volume-one:filed", "volume-one:atoll"] });
    const b = sanitizeLedger({ v: 1, story: Array.from({ length: 30 }, (_, i) => `chapter:p${i}`) });
    const one = mergeLedgers(a, b);
    expect(one.story).toHaveLength(MAX_STORY);
    expect(one.story).toEqual(expect.arrayContaining(["volume-one:filed", "volume-one:atoll", "chapter:p0", "chapter:p29"]));
    expect(mergeLedgers(b, a)).toEqual(one);
  });

  it("drops an overlong story mark", () => {
    expect(sanitizeLedger({ v: 1, story: ["ok", "z".repeat(121)] }).story).toEqual(["ok"]);
  });
});

describe("days across devices", () => {
  it("count a day once however many devices played it", () => {
    let ledger = emptyLedger();
    for (const device of ["a", "b", "c"]) ledger = recordFact(ledger, { fact: talk("walker:angler"), device, day: day(0), at: 1 });
    ledger = recordFact(ledger, { fact: talk("walker:angler"), device: "b", day: day(1), at: 2 });
    expect(totals(ledger, "town.talked", "walker:angler")).toMatchObject({ count: 4, days: 2 });
    expect(subjectsOf(ledger, "town.talked")[0]).toMatchObject({ subject: "walker:angler", days: 2 });
  });

  it("take the most days any device folded into a month or a lifetime, never the sum", () => {
    let ledger = emptyLedger();
    for (const device of ["a", "b"]) for (let i = 0; i < 3; i++) ledger = recordFact(ledger, { fact: talk("x"), device, day: day(i), at: i + 1 });
    const later = foldLedger(ledger, day(60));
    expect(totals(later, "town.talked", "x")).toMatchObject({ count: 6, days: 3 });
    const much = foldLedger(ledger, day(400));
    expect(totals(much, "town.talked", "x")).toMatchObject({ count: 6, days: 3 });
  });
});

describe("joining at the ceilings", () => {
  function crowded(prefix, offset) {
    const devices = {};
    for (let i = 0; i < 24; i++) devices[`${prefix}${i}`] = storedBucket(40, { at: offset + i * 7, prefix });
    const memories = {};
    for (let i = 0; i < 260; i++) memories[`${prefix}-p${i}`] = [[40, "q", "c", offset + i]];
    const story = Array.from({ length: 350 }, (_, i) => `${prefix}-s${i}`);
    return sanitizeLedger({ v: 1, devices, memories, story });
  }

  it("gives the same answer in either order, within every ceiling", () => {
    const a = crowded("a", 100);
    const b = crowded("b", 103);
    const ab = mergeLedgers(a, b);
    expect(ab).toEqual(mergeLedgers(b, a));
    expect(Object.keys(ab.devices)).toHaveLength(MAX_DEVICES);
    expect(Object.keys(ab.memories)).toHaveLength(MAX_MEMORY_PEOPLE);
    expect(ab.story).toHaveLength(MAX_STORY);
    // Joining again changes nothing.
    expect(mergeLedgers(ab, a)).toEqual(ab);
    expect(mergeLedgers(ab, ab)).toEqual(ab);
  });

  it("gives the same answer in either order when two copies of one bucket pass the name ceiling together", () => {
    const left = sanitizeLedger({ v: 1, devices: { a: storedBucket(MAX_NAMES - 10, { prefix: "x" }) } });
    const right = sanitizeLedger({ v: 1, devices: { a: storedBucket(MAX_NAMES - 10, { prefix: "y", at: 2 }) } });
    const joined = mergeLedgers(left, right);
    expect(joined).toEqual(mergeLedgers(right, left));
    expect(joined.devices.a.names).toHaveLength(MAX_NAMES);
  });
});
