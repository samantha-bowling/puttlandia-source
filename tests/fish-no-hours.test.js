// No fish waits for a time of day (the owner, 2026-11-27): the town keeps one fair afternoon and has no day and night,
// so every fish bites by weather and season only. The founding and Hazard's fish and the frontier lakes' are written
// without an hour; a generated province's, whose stored positions may name one (FISH_WHENS, append only), are read
// back without it.
import { describe, expect, it } from "vitest";
import { contextOn } from "@/dialogue/context";
import { holdsIn } from "@/lib/conditions";
import { FISH_FIELDS, FISH_WHENS, dealSix, fishPositions } from "@/lib/fish-gen";
import { FOUNDING_FISH, biteFor, bitingToday, fishById, fishOf, noHours } from "@/rpg/pastimes/fishing";
import { PROVINCE_FISH } from "@/rpg/pastimes/province-fish";

const tagsOf = (when) => when.flatMap((c) => (Array.isArray(c) ? c : [c]));
const hours = (f) => tagsOf(f.when).filter((t) => t.startsWith("time:"));

describe("no fish waits for a time of day", () => {
  it("has no hour in any founding, Hazard's or frontier lake's fish", () => {
    for (const f of FOUNDING_FISH) expect(hours(f), f.id).toEqual([]);
    for (const f of Object.values(PROVINCE_FISH).flat()) expect(hours(f), f.id).toEqual([]);
  });

  it("reads a generated fish dealt an hour without it, so it bites whatever the hour", () => {
    const province = "brambleford";
    const positions = fishPositions(dealSix(province, { weather: ["fog"] }));
    const whenAt = 3; // the when field of a fish's seven
    const night = FISH_WHENS.findIndex((w) => w.length === 1 && w[0] === "time:night");
    const morning = FISH_WHENS.findIndex((w) => w.length === 1 && w[0] === "time:morning");
    expect(night).toBeGreaterThan(0);
    // The first fish stored as a night fish, the second as a morning one: positions as an old pack may hold them.
    const stored = positions.map((n, i) => (i === whenAt ? night : i === FISH_FIELDS + whenAt ? morning : n));
    const pack = { province, fish: stored };
    const water = `${province}:pond`;
    const six = fishOf(water, { pack });
    expect(six).toHaveLength(6);
    expect(six[0].when).toEqual([]);
    expect(six[1].when).toEqual([]);
    expect(fishById(`${province}:1`, { pack }).when).toEqual([]);
    for (const f of six) expect(hours(f), f.id).toEqual([]);
    // Bites at noon and at midnight alike, and the day's dealing and every cast are the same at any hour.
    const day = "2026-12-14";
    for (const hour of [0, 6, 12, 18, 23]) {
      const { tags } = contextOn(day, { hour });
      expect(holdsIn(tags, six[0].when), `hour ${hour}`).toBe(true);
    }
    // Dealt among the day's fish on some days, as any any-time fish is (four of the six are about).
    const month = Array.from({ length: 31 }, (_, d) => `2026-12-${String(d + 1).padStart(2, "0")}`);
    expect(month.some((on) => bitingToday(water, on, { pack }).some((f) => f.id === `${province}:1`))).toBe(true);
    const cast = (hour, n) => biteFor({ seed: "no-hours", day, water, n, tags: contextOn(day, { hour }).tags, pack });
    for (let n = 0; n < 200; n++) expect(cast(23, n), `cast ${n}`).toEqual(cast(9, n));
  });

  it("drops an hour from a condition, and an any-of entry an hour would always meet", () => {
    const f = Object.freeze({ id: "x", when: Object.freeze(["time:night", "weather:fog", ["time:evening", "weather:fair"], ["weather:showers", "weather:downpour"]]) });
    expect(noHours(f).when).toEqual(["weather:fog", ["weather:showers", "weather:downpour"]]);
    const any = Object.freeze({ id: "y", when: Object.freeze([]) });
    expect(noHours(any)).toBe(any);
  });
});
