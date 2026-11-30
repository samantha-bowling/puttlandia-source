import { describe, expect, it } from "vitest";
import { cleanMonth, dayIndex, formatDate, daysBetween, dayKey, dayKeyOf, hasArrived, localHour, monthEnd, monthKey, monthStart, nextMonth, seasonFor } from "@/lib/clock";
import { seasonFor as worldSeason } from "@/lib/world";

const at = (iso) => new Date(iso);

describe("the clock", () => {
  it("names days and months in UTC", () => {
    expect(dayKey(at("2026-11-07T23:59:59Z"))).toBe("2026-11-07");
    expect(dayKey(Date.UTC(2026, 0, 1))).toBe("2026-01-01");
    expect(monthKey(at("2026-12-31T23:59:59Z"))).toBe("2026-12");
  });

  it("turns day keys into day numbers and back", () => {
    expect(dayIndex("1970-01-01")).toBe(0);
    expect(dayIndex("1970-01-02")).toBe(1);
    for (const key of ["2024-02-29", "2026-03-29", "2026-11-01", "2027-01-01"]) expect(dayKeyOf(dayIndex(key))).toBe(key);
    expect(daysBetween("2026-12-31", "2027-01-01")).toBe(1);
    expect(daysBetween("2026-03-01", "2026-02-27")).toBe(-2);
  });

  it("cleans, steps and arrives months", () => {
    expect(cleanMonth("2026-07")).toBe("2026-07");
    expect(cleanMonth("2026-13")).toBe(null);
    expect(cleanMonth("")).toBe(null);
    expect(nextMonth("2026-09")).toBe("2026-10");
    expect(nextMonth("2026-12")).toBe("2027-01");
    expect(hasArrived("2026-12", at("2026-11-30T23:59:59Z"))).toBe(false);
    expect(hasArrived("2026-12", at("2026-12-01T00:00:00Z"))).toBe(true);
    expect(hasArrived(null, at("2000-01-01T00:00:00Z"))).toBe(true);
    expect(monthStart("2026-12")).toBe(Date.UTC(2026, 11, 1));
    expect(dayKey(monthEnd("2026-11"))).toBe("2026-11-30");
    expect(dayKey(monthEnd("2028-02"))).toBe("2028-02-29");
  });

  it("knows the season, its year and when it ends", () => {
    const cases = [
      ["2026-09-01T00:00:00Z", "harvest", 2026, "2026-11-30"],
      ["2026-11-30T23:00:00Z", "harvest", 2026, "2026-11-30"],
      ["2026-12-01T00:00:00Z", "frost", 2026, "2027-02-28"],
      ["2027-02-15T00:00:00Z", "frost", 2026, "2027-02-28"],
      ["2028-02-29T00:00:00Z", "frost", 2027, "2028-02-29"],
      ["2027-03-01T00:00:00Z", "blossom", 2027, "2027-05-31"],
      ["2027-08-31T00:00:00Z", "summer", 2027, "2027-08-31"],
    ];
    for (const [iso, key, year, ends] of cases) {
      const season = seasonFor(at(iso));
      expect([season.key, season.year, dayKey(season.ends)]).toEqual([key, year, ends]);
      const world = worldSeason(at(iso));
      expect([world.key, world.year, world.ends.getTime()]).toEqual([key, year, season.ends.getTime()]);
    }
  });

  it("reads the hour off the device's own clock", () => {
    const now = new Date(2026, 10, 7, 8, 30);
    expect(localHour(now)).toBe(8);
  });

  it("writes dates in British English, in UTC, as the screens always have", () => {
    expect(formatDate(monthStart("2027-02"), { day: "numeric", month: "long", year: "numeric" })).toBe("1 February 2027");
    expect(formatDate(monthStart("2027-02"), { day: "numeric", month: "long" })).toBe("1 February");
    expect(formatDate(monthStart("2027-02"), { month: "long", year: "numeric" })).toBe("February 2027");
    expect(formatDate(monthStart("2027-09"), { month: "short" })).toBe("Sept");
    expect(formatDate(new Date("2026-11-07T00:00:00Z"), { day: "numeric", month: "short" })).toBe("7 Nov");
  });
});