import { describe, expect, it } from "vitest";
import {
  LEDGER_FORMAT,
  MEMORIES_PER_PERSON,
  RECENT_DAYS,
  dayKeyOf,
  dayNumber,
  emptyLedger,
  foldLedger,
  hasStory,
  markStory,
  memoriesOf,
  mergeLedgers,
  monthOf,
  recordFact,
  remember,
  sanitizeLedger,
  subjectsOf,
  totals,
} from "@/rpg/ledger";

// The Ledger (src/rpg/ledger.js, docs/rpg-design.md 15.1).

const talk = (person) => ({ kind: "town.talked", data: { person } });
const round = (result) => ({ kind: "round.finished", data: { result } });

function addDays(day, n) {
  return dayKeyOf(dayNumber(day) + n);
}

describe("days and months", () => {
  it("count from the epoch, and back", () => {
    expect(dayNumber("2026-11-01")).toBe(0);
    expect(dayNumber("2026-11-10")).toBe(9);
    expect(dayKeyOf(dayNumber("2028-02-29"))).toBe("2028-02-29");
    expect(monthOf(dayNumber("2026-11-30"))).toBe(0);
    expect(monthOf(dayNumber("2026-12-01"))).toBe(1);
    expect(monthOf(dayNumber("2027-11-01"))).toBe(12);
    expect(() => dayNumber("10 November")).toThrow();
    expect(() => dayNumber("2026-13-01")).toThrow();
    expect(() => dayNumber("2026-02-30")).toThrow();
    expect(dayNumber("2026-10-31")).toBe(-1);
  });
});

describe("recording", () => {
  it("counts a fact by kind and subject, per day, without touching the ledger it was given", () => {
    const start = emptyLedger();
    let ledger = recordFact(start, { fact: talk("walker:angler"), device: "a", day: "2026-11-10", at: 1 });
    ledger = recordFact(ledger, { fact: talk("walker:angler"), device: "a", day: "2026-11-10", at: 2 });
    ledger = recordFact(ledger, { fact: talk("walker:angler"), device: "a", day: "2026-11-11", at: 3 });
    expect(start).toEqual(emptyLedger());
    expect(totals(ledger, "town.talked", "walker:angler")).toEqual({ count: 3, days: 2, first: "2026-11-10", last: "2026-11-11" });
    expect(totals(ledger, "town.talked", "keeper:post")).toEqual({ count: 0, days: 0, first: null, last: null });
    expect(totals(ledger, "town.talked").count).toBe(3);
  });

  it("does not count a day before the epoch (a device whose clock is wrong)", () => {
    const ledger = recordFact(emptyLedger(), { fact: talk("a"), device: "a", day: "2025-01-01", at: 1 });
    expect(totals(ledger, "town.talked").count).toBe(0);
  });

  it("refuses an unknown kind and a missing device", () => {
    expect(() => recordFact(emptyLedger(), { fact: { kind: "nope", data: {} }, device: "a", day: "2026-11-10" })).toThrow();
    expect(() => recordFact(emptyLedger(), { fact: talk("x"), day: "2026-11-10" })).toThrow();
  });

  it("lists everyone a kind of fact was about", () => {
    let ledger = emptyLedger();
    for (const person of ["walker:angler", "keeper:post", "walker:angler"]) ledger = recordFact(ledger, { fact: talk(person), device: "a", day: "2026-11-10", at: 1 });
    expect(subjectsOf(ledger, "town.talked").map((s) => [s.subject, s.count])).toEqual([
      ["keeper:post", 1],
      ["walker:angler", 2],
    ]);
  });
});

describe("folding", () => {
  let ledger = emptyLedger();
  const first = "2026-11-02";
  for (let d = 0; d < 200; d++) {
    ledger = recordFact(ledger, { fact: talk("walker:angler"), device: "a", day: addDays(first, d), at: d + 1 });
    if (d % 3 === 0) ledger = recordFact(ledger, { fact: round("Par"), device: "a", day: addDays(first, d), at: d + 1 });
  }
  const today = addDays(first, 199);
  const folded = foldLedger(ledger, today);

  it("keeps the totals exactly", () => {
    for (const [kind, subject] of [["town.talked", "walker:angler"], ["round.finished", "Par"], ["round.finished", undefined]]) {
      expect(totals(folded, kind, subject)).toEqual(totals(ledger, kind, subject));
    }
  });

  it("keeps only the recent days day by day, a few months, and the rest as lifetime totals", () => {
    const bucket = folded.devices.a;
    const today_ = dayNumber(today);
    expect(bucket.recent.every((r) => r[0] > today_ - RECENT_DAYS)).toBe(true);
    expect(new Set(bucket.months.map((r) => r[0])).size).toBeLessThanOrEqual(3);
    expect(bucket.life.length).toBeGreaterThan(0);
  });

  it("is the same done twice", () => {
    expect(foldLedger(folded, today)).toEqual(folded);
  });

  it("drops names nothing uses any more", () => {
    let small = recordFact(emptyLedger(), { fact: talk("a"), device: "a", day: "2026-11-02", at: 1 });
    small = foldLedger(small, "2026-11-02");
    expect(small.devices.a.names).toEqual(["a"]);
  });
});

describe("merging", () => {
  const day = "2026-11-10";
  let phone = emptyLedger();
  let laptop = emptyLedger();
  phone = recordFact(phone, { fact: talk("walker:angler"), device: "phone", day, at: 10 });
  laptop = recordFact(laptop, { fact: talk("walker:angler"), device: "laptop", day, at: 20 });

  it("adds each device's record, once", () => {
    const merged = mergeLedgers(phone, laptop);
    expect(totals(merged, "town.talked", "walker:angler").count).toBe(2);
    expect(totals(mergeLedgers(merged, merged), "town.talked").count).toBe(2);
    expect(mergeLedgers(phone, laptop)).toEqual(mergeLedgers(laptop, phone));
  });

  it("keeps the newer copy of a device's own record", () => {
    const older = phone;
    const newer = recordFact(phone, { fact: talk("keeper:post"), device: "phone", day, at: 30 });
    expect(totals(mergeLedgers(older, newer), "town.talked").count).toBe(2);
    expect(totals(mergeLedgers(newer, older), "town.talked").count).toBe(2);
  });

  it("joins memories and story marks", () => {
    let a = remember(emptyLedger(), "walker:angler", { day, quest: "first-meeting", choice: "curious" });
    a = markStory(a, "chapter|pink-beak-atoll|1");
    let b = remember(emptyLedger(), "walker:angler", { day: "2026-11-11", quest: "the-cow", choice: "warm" });
    b = markStory(b, "prologue");
    const merged = mergeLedgers(a, b);
    expect(memoriesOf(merged, "walker:angler").map((m) => m.quest)).toEqual(["first-meeting", "the-cow"]);
    expect(hasStory(merged, "prologue") && hasStory(merged, "chapter|pink-beak-atoll|1")).toBe(true);
  });

  it("keeps only each person's last few memories", () => {
    let ledger = emptyLedger();
    for (let d = 0; d < MEMORIES_PER_PERSON + 5; d++) ledger = remember(ledger, "keeper:post", { day: addDays("2026-11-02", d), quest: `q${d}`, choice: "warm" });
    const kept = memoriesOf(ledger, "keeper:post");
    expect(kept).toHaveLength(MEMORIES_PER_PERSON);
    expect(kept.at(-1).quest).toBe(`q${MEMORIES_PER_PERSON + 4}`);
  });
});

describe("a ledger from a newer copy of the game", () => {
  const newer = { v: LEDGER_FORMAT + 1, devices: {}, memories: {}, story: [], somethingNew: true };

  it("is kept as it is and never written", () => {
    expect(sanitizeLedger(newer)).toEqual(newer);
    expect(recordFact(newer, { fact: talk("a"), device: "a", day: "2026-11-10", at: 1 })).toBe(newer);
    expect(foldLedger(newer, "2026-11-10")).toBe(newer);
    expect(mergeLedgers(emptyLedger(), newer)).toEqual(newer);
  });
});

describe("cleaning what was stored", () => {
  it("drops anything malformed and keeps the rest", () => {
    const raw = {
      v: 1,
      devices: {
        good: { at: 5, names: ["walker:angler"], recent: [[9, 6, 0, 2], [9, 999, 0, 1], [9, 6, 7, 1], ["x"]], months: [], life: [] },
        "bad id!": { at: 1, names: [], recent: [], months: [], life: [] },
      },
      memories: { "walker:angler": [[9, "q", "warm", 5], "junk", [9, "old", "shape"]] },
      story: ["prologue", 7, "prologue"],
    };
    const clean = sanitizeLedger(raw);
    expect(Object.keys(clean.devices)).toEqual(["good"]);
    expect(clean.devices.good.recent).toEqual([[9, 6, 0, 2]]);
    expect(clean.memories["walker:angler"]).toEqual([[9, "q", "warm", 5]]);
    expect(clean.story).toEqual(["prologue"]);
    expect(sanitizeLedger(null)).toEqual(emptyLedger());
    expect(sanitizeLedger("nonsense")).toEqual(emptyLedger());
  });

  it("survives a round trip through JSON", () => {
    let ledger = recordFact(emptyLedger(), { fact: talk("walker:angler"), device: "a", day: "2026-11-10", at: 1 });
    ledger = remember(ledger, "walker:angler", { day: "2026-11-10", quest: "q", choice: "warm", at: 7 });
    expect(sanitizeLedger(JSON.parse(JSON.stringify(ledger)))).toEqual(ledger);
  });
});

describe("the size budget", () => {
  // A keen player for two years: about 45 facts a day across talking, golf, care, pastimes and finds, among 60
  // people, 2 companions and 30 holes' worth of places, folded as the layer folds it (each day it is played).
  function keenPlayer(days, devices = ["phone"]) {
    let ledger = emptyLedger();
    const people = Array.from({ length: 60 }, (_, i) => `local:province-${i % 12}:resident-${i}`);
    const results = ["Par", "Birdie", "Bogey", "Par", "Eagle", "Ace", "Double", "Scenic"];
    for (let d = 0; d < days; d++) {
      const day = addDays("2026-11-16", d);
      const device = devices[d % devices.length];
      const add = (fact) => (ledger = recordFact(ledger, { fact, device, day, at: d + 1 }));
      for (let i = 0; i < 12; i++) add(talk(people[(d * 7 + i * 5) % people.length]));
      for (let i = 0; i < 10; i++) add(round(results[(d + i) % results.length]));
      for (let i = 0; i < 6; i++) add({ kind: "companion.cared", data: { companion: `companion-${i % 2}` } });
      for (let i = 0; i < 6; i++) add({ kind: "pastime.finished", data: { pastime: ["deliveries", "fishing", "postcards"][i % 3] } });
      for (let i = 0; i < 6; i++) add({ kind: "photo.taken", data: { subject: `subject-${(d + i) % 40}` } });
      for (let i = 0; i < 5; i++) add({ kind: "town.visited", data: { building: `building-${i}` } });
      ledger = foldLedger(ledger, day);
      if (d % 5 === 0) ledger = remember(ledger, people[d % people.length], { day, quest: `quest-${d % 30}`, choice: "warm" });
      if (d % 30 === 0) ledger = markStory(ledger, `chapter|${d}`);
    }
    return ledger;
  }

  it("keeps two years of a keen player under 64 KB", () => {
    const size = JSON.stringify(keenPlayer(730)).length;
    expect(size).toBeLessThan(64 * 1024);
  });

  it("keeps two years across two devices under 100 KB", () => {
    const size = JSON.stringify(keenPlayer(730, ["phone", "laptop"])).length;
    expect(size).toBeLessThan(100 * 1024);
  });
});

describe("the review's findings (2026-11-10)", () => {
  const day = "2026-11-10";

  it("joins two tabs of one device without losing either tab's facts", () => {
    let base = emptyLedger();
    for (let i = 0; i < 5; i++) base = recordFact(base, { fact: talk("walker:angler"), device: "phone", day, at: 10 });
    const tab1 = recordFact(base, { fact: talk("keeper:post"), device: "phone", day, at: 100 });
    const tab2 = recordFact(base, { fact: round("Par"), device: "phone", day, at: 101 });
    const joined = mergeLedgers(tab1, tab2);
    expect(totals(joined, "town.talked", "keeper:post").count).toBe(1);
    expect(totals(joined, "round.finished").count).toBe(1);
    expect(totals(joined, "town.talked", "walker:angler").count).toBe(5);
  });

  it("joins the account's copy with a fresh one under the same device id", () => {
    let account = emptyLedger();
    for (let d = 0; d < 10; d++) account = recordFact(account, { fact: talk("walker:angler"), device: "phone", day: addDays("2026-11-02", d), at: d + 1 });
    const fresh = recordFact(emptyLedger(), { fact: talk("keeper:post"), device: "phone", day, at: 999 });
    const joined = mergeLedgers(account, fresh);
    expect(totals(joined, "town.talked").count).toBe(11);
  });

  it("never counts a day twice when one copy has folded it away and the other has not", () => {
    let fresh = emptyLedger();
    for (let d = 0; d < 40; d++) fresh = recordFact(fresh, { fact: talk("a"), device: "phone", day: addDays("2026-11-02", d), at: d + 1 });
    const idle = foldLedger(fresh, addDays("2026-11-02", 120));
    const joined = mergeLedgers(fresh, idle);
    expect(totals(joined, "town.talked").count).toBe(40);
    expect(totals(mergeLedgers(idle, fresh), "town.talked").count).toBe(40);
  });

  const rand = (seed) => () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  const randomLedger = (r, devices) => {
    let ledger = emptyLedger();
    const n = Math.floor(r() * 30);
    for (let i = 0; i < n; i++) {
      ledger = recordFact(ledger, { fact: talk(`p${Math.floor(r() * 4)}`), device: devices[Math.floor(r() * devices.length)], day: addDays("2026-11-02", Math.floor(r() * 90)), at: Math.floor(r() * 1000) });
    }
    return r() < 0.5 ? foldLedger(ledger, addDays("2026-11-02", 100)) : ledger;
  };

  it("joins the same whichever copy comes first, and a copy with itself changes nothing", () => {
    for (let trial = 0; trial < 40; trial++) {
      const r = rand(trial + 1);
      const a = randomLedger(r, ["phone", "laptop"]);
      const b = randomLedger(r, ["phone", "laptop"]);
      expect(mergeLedgers(a, b)).toEqual(mergeLedgers(b, a));
      expect(mergeLedgers(a, a)).toEqual(mergeLedgers(a, emptyLedger()));
      const joined = mergeLedgers(a, b);
      expect(mergeLedgers(joined, a)).toEqual(joined);
    }
  });

  it("lands between the larger copy and the two copies' sum, never above", () => {
    for (let trial = 0; trial < 40; trial++) {
      const r = rand(trial + 100);
      const a = randomLedger(r, ["phone"]);
      const b = randomLedger(r, ["phone"]);
      for (const person of ["p0", "p1", "p2", "p3"]) {
        const ca = totals(a, "town.talked", person).count;
        const cb = totals(b, "town.talked", person).count;
        const c = totals(mergeLedgers(a, b), "town.talked", person).count;
        expect(c).toBeGreaterThanOrEqual(Math.max(ca, cb));
        expect(c).toBeLessThanOrEqual(ca + cb);
      }
    }
  });

  it("lets a newer copy of the same history win completely", () => {
    for (let trial = 0; trial < 20; trial++) {
      const r = rand(trial + 200);
      const older = randomLedger(r, ["phone"]);
      let newer = older;
      for (let i = 0; i < 10; i++) newer = recordFact(newer, { fact: talk(`p${i % 4}`), device: "phone", day: addDays("2026-11-02", 95 + i), at: 5000 + i });
      for (const person of ["p0", "p1", "p2", "p3"]) {
        expect(totals(mergeLedgers(older, newer), "town.talked", person).count).toBe(totals(newer, "town.talked", person).count);
      }
    }
  });

  it("joins different devices in any order and any grouping", () => {
    for (let trial = 0; trial < 20; trial++) {
      const r = rand(trial + 300);
      const [a, b, c] = [["phone"], ["laptop"], ["tablet"]].map((devices) => randomLedger(r, devices));
      expect(mergeLedgers(mergeLedgers(a, b), c)).toEqual(mergeLedgers(a, mergeLedgers(b, c)));
    }
  });

  it("cleans fields of the wrong type instead of throwing", () => {
    const bad = [
      { devices: { x: { names: [], recent: "zz" } } },
      { story: "abc" },
      { devices: "nope", memories: 4 },
      { devices: { x: { names: "ab", recent: [[1, 6, 0, 1]], months: {}, life: 3 } } },
      { devices: { x: null }, memories: { a: "x" } },
      [],
    ];
    for (const raw of bad) {
      const clean = sanitizeLedger(raw);
      expect(clean.v).toBe(LEDGER_FORMAT);
      expect(() => totals(clean, "town.talked")).not.toThrow();
    }
  });

  it("reads a ledger it cannot understand as empty, and never throws doing so", () => {
    for (const ledger of [{ v: 2, devices: "bad" }, { v: 2, devices: { x: { recent: "?" } } }, null, "x", { v: 1 }]) {
      expect(totals(ledger, "town.talked")).toEqual({ count: 0, days: 0, first: null, last: null });
      expect(subjectsOf(ledger, "town.talked")).toEqual([]);
      expect(memoriesOf(ledger, "a")).toEqual([]);
      expect(hasStory(ledger, "prologue")).toBe(false);
    }
  });

  it("keeps memories in the order they were made, and trims the oldest", () => {
    let ledger = remember(emptyLedger(), "keeper:post", { day, quest: "q", choice: "z", at: 1 });
    ledger = remember(ledger, "keeper:post", { day, quest: "q", choice: "a", at: 2 });
    expect(memoriesOf(ledger, "keeper:post").map((m) => m.choice)).toEqual(["z", "a"]);
    for (let i = 0; i < MEMORIES_PER_PERSON; i++) ledger = remember(ledger, "keeper:post", { day, quest: "q", choice: `c${i}`, at: 10 + i });
    const kept = memoriesOf(ledger, "keeper:post").map((m) => m.choice);
    expect(kept).toHaveLength(MEMORIES_PER_PERSON);
    expect(kept.at(-1)).toBe(`c${MEMORIES_PER_PERSON - 1}`);
    expect(kept).not.toContain("z");
  });

  it("refuses counts too large to be real", () => {
    const hostile = { v: 1, devices: { x: { at: 1, names: ["a"], recent: [[9, 6, 0, 1e300]], months: [], life: [[0, 0, Number.MAX_SAFE_INTEGER, 1, 1, 1]] } } };
    const clean = sanitizeLedger(hostile);
    expect(totals(clean, "town.talked").count).toBe(0);
    expect(totals(clean, "round.finished").count).toBe(0);
  });

  it("folds duplicate rows and names in stored data into one", () => {
    const raw = { v: 1, devices: { x: { at: 1, names: ["a", "a"], recent: [[9, 6, 0, 2], [9, 6, 1, 3], [9, 6, 0, 2]], months: [], life: [] } } };
    const clean = sanitizeLedger(raw);
    expect(clean.devices.x.names).toEqual(["a"]);
    expect(totals(clean, "town.talked", "a")).toMatchObject({ count: 3, days: 1 });
  });

  it("joins ledgers missing their parts, and two newer formats the same way round", () => {
    expect(() => mergeLedgers({ v: 1, devices: {} }, emptyLedger())).not.toThrow();
    const n1 = { v: 2, a: 1 };
    const n2 = { v: 2, b: 2 };
    expect(mergeLedgers(n1, n2)).toEqual(mergeLedgers(n2, n1));
  });
});
