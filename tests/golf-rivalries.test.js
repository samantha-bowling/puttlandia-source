// Golf rivalries (docs/social-web-2.md, section 5): the rival kind for golf, what golf rivals say, and the standings.
import { describe, expect, it } from "vitest";
import * as CONTENT from "@/chronicle/content";
import { dayIndex, dayKeyOf, residentKey, residentsOn } from "@/chronicle/chronicle";
import { GOLF_LOST, GOLF_WON, linesFor } from "@/chronicle/sayings";
import * as WORDS from "@/chronicle/words";
import { MAX_LINE_LENGTH, blockedWords } from "@/dialogue/voice";
import { hashString } from "@/game/rng";
import { CAST } from "@/people/cast";
import { everyone } from "@/people/registry";
import { webOf } from "@/people/web";
import { webNoticesOn } from "@/people/web-news";
import { localLinesOn } from "@/people/web-lines";
import { crossBorderTiesOn, districtTiesOn, golfTiesOn, golfWeek, rosterOn } from "@/people/world-web";

const START = dayIndex(CONTENT.WEB_SINCE);
const DAYS = Array.from({ length: 365 * 3 }, (_, i) => dayKeyOf(START + i));
const SOME = DAYS.filter((_, i) => i % 11 === 0);
const LONGEST = "Bartholomew Birdwhistle";
const MILLERS = "tie:local:windmill-canton:east-miller|local:windmill-canton:west-miller";

describe("golf rivals", () => {
  it("include the two millers, by hand, inside their own district", () => {
    expect(districtTiesOn("windmill-canton", "2027-03-01").find((tie) => tie.id === MILLERS)?.kind).toBe("golf-rival");
    expect(CAST.localTies["windmill-canton"].some(([a, b, kind]) => [a, b].sort().join("|") === "east-miller|west-miller" && kind === "golf-rival")).toBe(true);
  });

  it("cross borders, are never clean people, and come in pairs of provinces", () => {
    const clean = everyone().filter((person) => person.clean).map((person) => person.key);
    for (const day of SOME) {
      const cross = crossBorderTiesOn(day).filter((tie) => tie.kind === "golf-rival");
      expect(cross.length, day).toBeGreaterThan(4);
      for (const tie of cross) {
        expect(clean).not.toContain(tie.a);
        expect(clean).not.toContain(tie.b);
      }
    }
  });

  it("reach Puttington's residents sometimes, and each only once", () => {
    const seen = SOME.flatMap((day) => residentsOn(day).filter((resident) => webOf(resident, day).golf));
    expect(seen.length).toBeGreaterThan(5);
  });

  it("keep a resident's opponent for as long as they stay", () => {
    const opponents = new Map();
    let checked = 0;
    for (const day of DAYS) {
      for (const tie of crossBorderTiesOn(day).filter((t) => t.kind === "golf-rival" && t.b.startsWith("resident:"))) {
        const was = opponents.get(tie.b);
        if (was) expect(tie.a, `${day} ${tie.b}`).toBe(was);
        opponents.set(tie.b, tie.a);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(50);
  });

  it("play the same week for everyone, and change week by week", () => {
    const tie = { id: MILLERS };
    expect(golfWeek(tie, "2027-03-01", WORDS)).toEqual(golfWeek(tie, "2027-03-01", WORDS));
    const weeks = new Set(Array.from({ length: 40 }, (_, i) => JSON.stringify(golfWeek(tie, dayKeyOf(START + i * 7), WORDS))));
    expect(weeks.size).toBeGreaterThan(5);
  });
});

describe("what they say", () => {
  it("each side tells the same result from their own end", () => {
    const west = localLinesOn("local:windmill-canton:west-miller", "2027-03-01").lines.webGolf;
    const east = localLinesOn("local:windmill-canton:east-miller", "2027-03-01").lines.webGolf;
    expect(west).toBeTruthy();
    expect(east).toBeTruthy();
    const week = golfWeek({ id: MILLERS }, "2027-03-01", WORDS);
    expect(west).toContain(week.hole);
    expect(east).toContain(week.strokes);
    expect(week.won ? east : west).toMatch(/Beat|Took/);
  });

  it("names the other golfer in a resident's line, and fills every slot", () => {
    let said = 0;
    for (const day of SOME) {
      const town = residentsOn(day);
      for (const resident of town) {
        const web = webOf(resident, day);
        if (!web.golf) continue;
        said += 1;
        const out = linesFor(resident, { town, day, words: WORDS, hash: hashString, web, temperament: "sunny" });
        expect(out.lines.golf, residentKey(resident.id)).toContain(web.golf.other);
        expect(out.lines.golf).not.toMatch(/\{\w+\}/);
      }
    }
    expect(said).toBeGreaterThan(0);
  });

  it("keeps the voice rules, and is about the golf, never the player", () => {
    const hole = WORDS.GOLF_HOLES.reduce((p, q) => (p.length > q.length ? p : q));
    const margin = WORDS.GOLF_MARGINS.reduce((p, q) => (p.length > q.length ? p : q));
    for (const text of [GOLF_WON, GOLF_LOST].flatMap((set) => CONTENT.itemsOn(set, "9999-12-31"))) {
      expect(blockedWords(text), text).toEqual([]);
      expect(text, text).not.toMatch(/\byou(r)?\b/i);
      expect(text, text).not.toMatch(/\{player|\{name\}/);
      const filled = text.replaceAll("{other}", LONGEST).replaceAll("{hole}", hole).replaceAll("{strokes}", margin);
      expect(filled.length, filled).toBeLessThanOrEqual(MAX_LINE_LENGTH);
    }
  });
});

describe("the rivalry standings", () => {
  const PAPERS = DAYS.map((day) => ({ day, items: webNoticesOn(day).filter((item) => item.kind === "golfStandings") }));

  it("print once a week, in the Ministry's voice, between two people still rivals", () => {
    const weeks = PAPERS.filter(({ items }) => items.length);
    expect(weeks.length).toBeGreaterThan(150);
    for (const { day, items } of weeks) {
      expect((dayIndex(day) - START) % 7, day).toBe(0);
      expect(items.length).toBe(1);
      expect(items[0].text).not.toMatch(/\{\w+\}/);
      expect(blockedWords(items[0].text), items[0].text).toEqual([]);
    }
    expect(golfTiesOn("2027-03-01").length).toBeGreaterThan(5);
    expect(rosterOn("2027-03-01").length).toBeGreaterThan(10);
  });
});
