import { describe, expect, it } from "vitest";
import { emptyLedger, recordFact } from "@/lib/ledger";
import { trackOf } from "@/rpg/tracks";
import { VISIT_STEP, VISIT_WINDOWS, visitorAt, visitorsOf, visitsOn } from "@/rpg/visits";

// Friends who visit the garden (src/rpg/visits.js, docs/home.md 6.3): only friends, at most two a day, one at a time,
// the same on every device.

const DAY = "2026-11-10";
function befriend(ledger, person) {
  let out = ledger;
  for (let n = 0; n < 60 && trackOf(out, "friendship", person).step < VISIT_STEP; n += 1) {
    const day = new Date(Date.parse(`${DAY}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
    out = recordFact(out, { fact: { kind: "town.talked", data: { person } }, device: "d", day, at: Date.parse(`${day}T12:00:00Z`) });
  }
  return out;
}

describe("who calls", () => {
  it("is a friend or closer, with a body to walk in", () => {
    expect(visitorsOf(emptyLedger())).toEqual([]);
    let ledger = befriend(emptyLedger(), "walker:angler");
    ledger = recordFact(ledger, { fact: { kind: "town.talked", data: { person: "keeper:records" } }, device: "d", day: "2026-12-30", at: Date.parse("2026-12-30T12:00:00Z") });
    expect(visitorsOf(ledger)).toEqual(["walker:angler"]);
    // A Chronicle resident has no body to walk in with yet.
    expect(visitorsOf(befriend(emptyLedger(), "resident:flat-post-2"))).toEqual([]);
  });
});

describe("when they call", () => {
  const friends = ["walker:angler", "keeper:post", "walker:hiker"];
  it("is at most twice a day, one window each, never the same friend twice", () => {
    let days = 0;
    let visits = 0;
    for (let n = 0; n < 120; n += 1) {
      const day = new Date(Date.parse(`${DAY}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
      const list = visitsOn(day, friends, "dev");
      expect(list.length).toBeLessThanOrEqual(2);
      expect(new Set(list.map((v) => v.key)).size).toBe(list.length);
      list.forEach((visit) => {
        const window = VISIT_WINDOWS.find(([from, to]) => visit.from >= from && visit.to <= to);
        expect(window, JSON.stringify(visit)).toBeTruthy();
      });
      for (let h = 0; h < 24; h += 1) expect(list.filter((v) => h >= v.from && h < v.to).length).toBeLessThanOrEqual(1);
      days += list.length ? 1 : 0;
      visits += list.length;
    }
    // Most days somebody calls; not every window has someone.
    expect(days).toBeGreaterThan(80);
    expect(visits).toBeLessThan(240);
  });

  it("is the same every time it is asked, and nobody without friends", () => {
    expect(visitsOn(DAY, friends, "dev")).toEqual(visitsOn(DAY, friends, "dev"));
    expect(visitsOn(DAY, [], "dev")).toEqual([]);
    const first = visitsOn(DAY, friends, "dev")[0];
    if (first) expect(visitorAt(DAY, first.from, friends, "dev")).toBe(first.key);
    expect(visitorAt(DAY, 3, friends, "dev")).toBe(null);
  });
});
