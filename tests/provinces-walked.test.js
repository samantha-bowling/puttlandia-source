// The passport's "Provinces walked" (src/lib/provinces-walked.js): every province the map shows the player on the day,
// ticked once walked, changing as the map does (arrivals, the season's fair), with no list of its own to keep up.
import { describe, expect, it } from "vitest";
import { provincesWalked } from "@/lib/provinces-walked";
import { worldState } from "@/lib/world";

const november = new Date(Date.UTC(2026, 10, 28, 12));
const nextMay = new Date(Date.UTC(2027, 4, 20, 12));

describe("provinces walked", () => {
  it("lists the provinces the map shows, ticking the walked ones", () => {
    const walked = new Set(["fondant-hills", "pink-beak-atoll"]);
    const { list, walked: count, total } = provincesWalked({ now: november, seen: (id) => walked.has(id) });
    const shown = worldState(null, { now: november }).provinces.map((p) => p.id);
    expect(list.map((row) => row.id)).toEqual(shown);
    expect(total).toBe(shown.length);
    expect(count).toBe(2);
    expect(list.find((row) => row.id === "lunar-dairy").walked).toBe(false);
    for (const row of list) expect(row.name, row.id).toBeTruthy();
  });

  it("never lists a province the map keeps off it", () => {
    const all = worldState(null, { now: november }).all.map((p) => p.id);
    const { list } = provincesWalked({ now: november, seen: () => false });
    const hidden = all.filter((id) => !list.some((row) => row.id === id));
    expect(hidden.length).toBeGreaterThan(0);
  });

  it("follows the map as the season changes and provinces arrive", () => {
    const now = provincesWalked({ now: november, seen: () => false });
    const later = provincesWalked({ now: nextMay, seen: () => false });
    expect(now.list.some((row) => row.id === "harvest-fair-2026")).toBe(true);
    expect(later.list.some((row) => row.id === "harvest-fair-2026")).toBe(false);
    expect(later.list.filter((row) => /-fair-\d{4}$/.test(row.id))).toHaveLength(1);
    expect(later.list.map((row) => row.id)).toEqual(worldState(null, { now: nextMay }).provinces.map((p) => p.id));
  });
});
