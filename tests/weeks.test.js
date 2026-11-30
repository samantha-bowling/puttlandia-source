// The game's week (src/lib/game-data/calendar.js; planning doc engines-adversarial-review, A1): Monday to Sunday, always
// seven days, the same week the rest of the world means. Until 2026-11-10 it was counted from 1 January, so the weekly
// tour changed on whatever day the year began on, and every year ended on a week one or two days long.
import { describe, expect, it } from "vitest";
import { REMIX_MODES, SEASONAL_THEMES, getDeterministicCalendar, mondayOfWeek, weekOf } from "@/lib/game-data/calendar";
import { weeklyHoleSeeds } from "@/lib/holes";

const DAY = 86400000;
const on = (key, hour = 12) => new Date(`${key}T${String(hour).padStart(2, "0")}:00:00Z`);

describe("the week", () => {
  it("is the week the calendar on the wall shows", () => {
    const known = {
      "2026-11-09": [2026, 46],
      "2026-11-15": [2026, 46],
      "2026-11-16": [2026, 47],
      "2026-12-27": [2026, 52],
      "2026-12-28": [2026, 53],
      "2026-12-31": [2026, 53],
      "2027-01-01": [2026, 53],
      "2027-01-03": [2026, 53],
      "2027-01-04": [2027, 1],
      "2024-12-30": [2025, 1],
      "2021-01-03": [2020, 53],
      "2028-01-02": [2027, 52],
      "2028-01-03": [2028, 1],
      "2032-12-31": [2032, 53],
    };
    for (const [key, [year, week]] of Object.entries(known)) {
      for (const hour of [0, 12, 23]) {
        const found = weekOf(on(key, hour));
        expect([found.year, found.week], `${key} ${hour}h`).toEqual([year, week]);
      }
    }
  });

  it("runs Monday to Sunday and is always seven days, New Year included, for twelve years", () => {
    let seed = null;
    let length = 0;
    const lengths = new Set();
    for (let i = 0; i < 366 * 12; i++) {
      const date = new Date(Date.UTC(2026, 0, 5) + i * DAY); // a Monday
      const calendar = getDeterministicCalendar(date);
      if (calendar.weeklySeed !== seed) {
        if (seed) lengths.add(length);
        expect(date.getUTCDay(), `${calendar.dateKey} starts ${calendar.weeklySeed}`).toBe(1);
        seed = calendar.weeklySeed;
        length = 0;
      }
      length += 1;
    }
    expect([...lengths]).toEqual([7]);
  });

  it("names the week the same all week, and the tour's three holes with it", () => {
    const monday = getDeterministicCalendar(on("2026-12-28", 0));
    for (let d = 0; d < 7; d++) {
      const day = getDeterministicCalendar(new Date(Date.UTC(2026, 11, 28 + d, 23)));
      expect(day.weeklySeed).toBe("WEEKLY-2026-W53");
      expect(day.weekKey).toBe("2026-W53");
      expect(weeklyHoleSeeds(day)).toEqual(weeklyHoleSeeds(monday));
      expect(day.activeTheme).toBe(monday.activeTheme);
    }
    expect(getDeterministicCalendar(on("2027-01-04")).weeklySeed).toBe("WEEKLY-2027-W01");
  });

  it("finds a week's Monday from its name, which is how a weekly challenge link finds its week", () => {
    for (let i = 0; i < 53 * 12; i++) {
      const calendar = getDeterministicCalendar(new Date(Date.UTC(2026, 0, 5) + i * 7 * DAY));
      const [, year, week] = /^WEEKLY-(\d{4})-W(\d{2})$/.exec(calendar.weeklySeed);
      const monday = mondayOfWeek(Number(year), Number(week));
      expect(monday.getUTCDay()).toBe(1);
      expect(getDeterministicCalendar(monday).weeklySeed).toBe(calendar.weeklySeed);
    }
    // A week that year never had names some other week: a link to it is not this week's.
    expect(getDeterministicCalendar(mondayOfWeek(2027, 53)).weeklySeed).toBe("WEEKLY-2028-W01");
  });
});

describe("what takes turns", () => {
  it("gives every province its week in turn, never the same one two weeks running, across every New Year", () => {
    let last = null;
    const seen = [];
    for (let i = 0; i < 53 * 12; i++) {
      const theme = getDeterministicCalendar(new Date(Date.UTC(2026, 0, 5) + i * 7 * DAY)).activeTheme.id;
      expect(theme).not.toBe(last);
      last = theme;
      seen.push(theme);
    }
    // Strictly in turn: each province once in every run of as many weeks as there are provinces.
    for (let i = 0; i + SEASONAL_THEMES.length <= seen.length; i++) expect(new Set(seen.slice(i, i + SEASONAL_THEMES.length)).size).toBe(SEASONAL_THEMES.length);
  });

  it("gives every remix its day in turn, never the same one two days running, across every New Year", () => {
    let last = null;
    for (let i = 0; i < 366 * 12; i++) {
      const remix = getDeterministicCalendar(new Date(Date.UTC(2026, 0, 1) + i * DAY)).activeRemix.id;
      expect(remix).not.toBe(last);
      last = remix;
    }
    expect(new Set([0, 1, 2].map((d) => getDeterministicCalendar(new Date(Date.UTC(2026, 11, 30 + d))).activeRemix.id)).size).toBe(REMIX_MODES.length);
  });

  it("keeps the day's event on its weekday", () => {
    expect(getDeterministicCalendar(on("2026-11-20")).specialEvent.id).toBe("windmill-friday");
    expect(getDeterministicCalendar(on("2027-01-01")).specialEvent.id).toBe("windmill-friday");
    expect(getDeterministicCalendar(on("2026-11-22")).specialEvent.id).toBe("sunday-silly-par");
  });
});
