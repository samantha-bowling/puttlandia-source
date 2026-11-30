import { describe, expect, it } from "vitest";
import { CHRONICLE_EPOCH } from "@/chronicle/content";
import { dayIndex, dayKeyOf, gazetteOn } from "@/chronicle/chronicle";
import { BACK_ISSUES, editionDate, emphasise, newcomerUnread, townPages } from "@/chronicle/pages";
import { PAGE } from "@/chronicle/words";
import { townDoors } from "@/lib/front-door";
import { residentKey } from "@/people/registry";

const START = dayIndex(CHRONICLE_EPOCH);
const DAYS = Array.from({ length: 120 }, (_, i) => dayKeyOf(START + i));
const ARRIVAL_DAY = DAYS.find((day) => gazetteOn(day).comings.some((item) => item.kind === "arrival"));
const QUIET_DAY = DAYS.find((day) => { const p = gazetteOn(day); return !p.comings.length && !p.around.length && !p.memoriam.length; });

describe("the Town Pages", () => {
  it("date an edition the way a paper would", () => {
    expect(editionDate("2026-11-06")).toBe("Friday 6 November");
  });

  it("show only the sections with something in them, and say so on a quiet day", () => {
    for (const day of DAYS.slice(0, 60)) {
      const edition = townPages(day);
      for (const section of edition.sections) expect(section.items.length).toBeGreaterThan(0);
      expect(edition.quiet).toBe(edition.sections.every((section) => section.id === "notices"));
      // The Notices run every day: at least the lost golden ball.
      expect(edition.sections.find((section) => section.id === "notices")?.items[0].kind).toBe("lostBall");
    }
    expect(QUIET_DAY).toBeTruthy();
    expect(townPages(QUIET_DAY).quiet).toBe(true);
    expect(PAGE.quiet.length).toBeGreaterThan(10);
  });

  it("set the person a line is about in bold, and only when the line starts with them", () => {
    expect(emphasise("Mavis Pocklington has a new hat.", "Mavis Pocklington")).toEqual([{ text: "Mavis Pocklington", bold: true }, { text: " has a new hat.", bold: false }]);
    expect(emphasise("Welcome to Mavis.", "Mavis Pocklington")).toEqual([{ text: "Welcome to Mavis.", bold: false }]);
  });

  it("go back a week at most, and never before the first edition", () => {
    const today = DAYS[60];
    let edition = townPages(today);
    expect(edition.later).toBe(null);
    let steps = 0;
    while (edition.earlier !== null) {
      edition = townPages(today, edition.earlier);
      steps += 1;
    }
    expect(steps).toBe(BACK_ISSUES);
    expect(townPages(today, 99).day).toBe(dayKeyOf(dayIndex(today) - BACK_ISSUES));
    const first = townPages(CHRONICLE_EPOCH);
    expect(first.earlier).toBe(null);
    expect(townPages(DAYS[2], 5).day).toBe(CHRONICLE_EPOCH);
  });

  it("offer to find a newcomer only on today's edition, and only if they are out in town", () => {
    const arrival = gazetteOn(ARRIVAL_DAY).comings.find((item) => item.kind === "arrival");
    const key = residentKey(arrival.id);
    const find = (edition) => edition.sections.flatMap((s) => s.items).find((item) => item.id === arrival.id)?.find;
    expect(find(townPages(ARRIVAL_DAY, 0, { out: new Set([key]) }))).toEqual({ key, label: `Find ${arrival.first} on the Big Loop` });
    expect(find(townPages(ARRIVAL_DAY, 0, { out: new Set() }))).toBe(null);
    const nextDay = dayKeyOf(dayIndex(ARRIVAL_DAY) + 1);
    expect(find(townPages(nextDay, 1, { out: new Set([key]) }))).toBe(null);
  });

  it("put a badge on the Gazette's sign for a newcomer until it is opened that day", () => {
    expect(newcomerUnread(ARRIVAL_DAY, null)).toBe(true);
    expect(newcomerUnread(ARRIVAL_DAY, ARRIVAL_DAY)).toBe(false);
    expect(newcomerUnread(QUIET_DAY, null)).toBe(false);
    expect(townDoors({ waiting: 0, weeklyDone: 3, weeklyTotal: 3, playedToday: true, newcomer: true })).toEqual([{ id: "gazette", newcomer: true }]);
    expect(townDoors({ waiting: 0, weeklyDone: 3, weeklyTotal: 3, playedToday: true, aceNews: true, newcomer: true })).toEqual([{ id: "gazette" }]);
  });
});

describe("the masthead's numbers", () => {
  it("count editions from the Chronicle's first day, and a volume is a town year", async () => {
    const { issueOn } = await import("@/chronicle/pages");
    expect(issueOn(CHRONICLE_EPOCH)).toBe(1);
    expect(townPages(CHRONICLE_EPOCH)).toMatchObject({ issue: 1, volume: 1 });
    const later = dayKeyOf(dayIndex(CHRONICLE_EPOCH) + 365);
    expect(townPages(later)).toMatchObject({ issue: 366, volume: 2 });
    expect(issueOn(later)).toBe(366);
  });
});

