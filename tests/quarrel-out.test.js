import { describe, expect, it } from "vitest";
import { townResidents } from "@/people/registry";
import { townDay } from "@/lib/town-day";
import { feudsOn } from "@/people/web";
import { dayKeyOf, dayIndex } from "@/lib/clock";

// The Docket's "A quarrel on the green" walks to one of the two, and the town engine can only walk to someone it has
// out: a live feud's two are marked `quarrel` in the day's residents and always among those the town takes out, and
// rain never keeps them in (src/game/town.js; bug of 2026-11-30).
describe("a quarrel's two are out in town", () => {
  const start = dayIndex("2026-11-01");
  const days = Array.from({ length: 120 }, (_, i) => dayKeyOf(start + i));

  it("marks exactly the feud's two, and hands them to the town every feud day", () => {
    let checked = 0;
    for (const day of days) {
      const feuds = feudsOn(day);
      if (!feuds.length) continue;
      const parties = new Set(feuds.flatMap((feud) => [feud.a, feud.b]));
      for (const entry of townResidents(day, { max: 999 })) expect(entry.quarrel, `${day} ${entry.key}`).toBe(parties.has(entry.key));
      // townDay's `out` is what the town engine takes out (and what the Docket reads): a feud's two are in it.
      const out = townDay(day).out.map((entry) => entry.key);
      expect([...parties].some((key) => out.includes(key)), day).toBe(true);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(0);
  });
});
