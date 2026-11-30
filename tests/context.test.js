import { describe, expect, it } from "vitest";
import { contextOn } from "@/dialogue/context";
import { CHATTER_TAGS, chatterTags } from "@/dialogue/engine";
import { weatherOn } from "@/weather/weather";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";

describe("the context on a day", () => {
  it("is the chatter tags plus the day's weather and its whimsical day", () => {
    const now = new Date("2026-11-06T09:00:00Z");
    const player = { calendar: getDeterministicCalendar(now), save: { results: {}, days: [] }, profile: {}, now, hour: 9 };
    const context = contextOn("2026-11-06", player);
    const weather = weatherOn("2026-11-06");
    expect(context.weather).toEqual(weather);
    const extra = [...context.tags].filter((tag) => !chatterTags(player).has(tag));
    expect(extra).toEqual([`weather:${weather.kind}`, ...(weather.event ? [`whimsy:${weather.event}`] : [])]);
    for (const tag of context.tags) expect(CHATTER_TAGS).toContain(tag);
  });

  it("names a whimsical day when there is one", () => {
    let day = "2026-01-01";
    const start = Date.parse(`${day}T00:00:00Z`);
    for (let i = 0; i < 365 && !weatherOn(day).event; i++) day = new Date(start + i * 86400000).toISOString().slice(0, 10);
    expect(contextOn(day).tags.has(`whimsy:${weatherOn(day).event}`)).toBe(true);
  });
});
