import { describe, expect, it } from "vitest";
import { canHold, firstDayFor, holdsNow } from "@/lib/conditions";
import { contextOn } from "@/dialogue/context";
import { weatherOn } from "@/weather/weather";
import { dayIndex, dayKeyOf } from "@/lib/clock";

// holdsNow and canHold (reconciliation 4.2): one vocabulary with the topical lines (contextOn's tags).
const DAY = "2026-11-20";
const days = (n) => Array.from({ length: n }, (_, i) => dayKeyOf(dayIndex(DAY) + i));

describe("holdsNow", () => {
  it("holds for no condition, and by the hour for the time of day", () => {
    expect(holdsNow([], { day: DAY })).toBe(true);
    expect(holdsNow(undefined, { day: DAY })).toBe(true);
    expect(holdsNow(["time:night"], { day: DAY, hour: 23 })).toBe(true);
    expect(holdsNow(["time:night"], { day: DAY, hour: 12 })).toBe(false);
    expect(holdsNow(["time:evening"], { day: DAY, hour: 18 })).toBe(true);
  });

  it("reads the day's weather and season, every entry needed and any of a list", () => {
    const kind = weatherOn(DAY).kind;
    expect(holdsNow([`weather:${kind}`], { day: DAY })).toBe(true);
    expect(holdsNow([["weather:nothing-like-this", `weather:${kind}`]], { day: DAY })).toBe(true);
    expect(holdsNow([`weather:${kind}`, "time:night"], { day: DAY, hour: 12 })).toBe(false);
    const season = [...contextOn(DAY).tags].find((t) => t.startsWith("season:"));
    expect(holdsNow([season], { day: DAY })).toBe(true);
  });
});

describe("canHold", () => {
  it("can always have the time of day, and the day's own weather", () => {
    expect(canHold(["time:night"], { day: DAY })).toBe(true);
    expect(canHold([`weather:${weatherOn(DAY).kind}`, "time:morning"], { day: DAY })).toBe(true);
  });

  it("looks ahead the days it is given, and never further", () => {
    const later = days(30).map((d) => weatherOn(d).kind).find((kind) => kind !== weatherOn(DAY).kind);
    const firstDay = days(30).find((d) => weatherOn(d).kind === later);
    const ahead = dayIndex(firstDay) - dayIndex(DAY) + 1;
    expect(canHold([`weather:${later}`], { day: DAY, days: ahead })).toBe(true);
    expect(canHold([`weather:${later}`], { day: DAY, days: ahead - 1 })).toBe(false);
    expect(firstDayFor([`weather:${later}`], { day: DAY, days: 30 })).toBe(firstDay);
  });

  it("never holds a tag that no day has", () => {
    expect(canHold(["weather:raining-frogs"], { day: DAY, days: 60 })).toBe(false);
    expect(firstDayFor(["weather:raining-frogs"], { day: DAY, days: 7 })).toBe(null);
  });
});
