// How relationships move (src/people/warmth.js, docs/social-web-2.md): the steps on every tie, the three ends of a feud,
// and what the Gazette and gossip say when a tie moves.
import { describe, expect, it, vi } from "vitest";
import * as CONTENT from "@/chronicle/content";
import { dayIndex, dayKeyOf, residentKey, residentsOn } from "@/chronicle/chronicle";
import { RIVAL_BY_STEP, TIE_NEWS, linesFor } from "@/chronicle/sayings";
import * as WORDS from "@/chronicle/words";
import { MAX_LINE_LENGTH, blockedWords } from "@/dialogue/voice";
import { hashString } from "@/game/rng";
import { personalPaper, makeLens } from "@/chronicle/lens";
import { RELATION_TRACKS } from "@/lib/relations";
import { townDay } from "@/lib/town-day";
import { feudsOn, tiesOf, tiesOn, webOf } from "@/people/web";
import { webNoticesOn } from "@/people/web-news";
import { feudEnding, withStep } from "@/people/warmth";
import { crossBorderTiesOn, districtTiesOn, rosterOn } from "@/people/world-web";

const START = dayIndex(CONTENT.WEB_SINCE);
const DAYS = Array.from({ length: 365 * 4 }, (_, i) => dayKeyOf(START + i));
const tie = (kind, n = 0) => ({ id: `tie:a${n}|b${n}`, a: `a${n}`, b: `b${n}`, kind, since: "2027-01-01" });
const at = (t, offset, endings) => withStep(t, dayKeyOf(dayIndex(t.since) + offset), endings);
const SAMPLE = Array.from({ length: 800 }, (_, n) => n);
const FEUDS = [...new Map(DAYS.flatMap((day) => feudsOn(day)).map((feud) => [feud.id, feud])).values()];

describe("a tie's step", () => {
  it("is on its track, the same every time, on every tie in the world", () => {
    for (const day of DAYS.filter((_, i) => i % 41 === 0)) {
      const all = [...tiesOn(day), ...rosterOn(day).flatMap((entry) => districtTiesOn(entry.id, day)), ...crossBorderTiesOn(day)];
      expect(all.length).toBeGreaterThan(100);
      for (const one of all) {
        expect(RELATION_TRACKS[one.track], one.id).toContain(one.step);
      }
    }
  });

  it("starts friendly ties at acquaintance, and old friends at friend", () => {
    expect(at(tie("neighbour"), 0).step).toBe("acquaintance");
    expect(at(tie("kindred"), 0).step).toBe("acquaintance");
    expect(at(tie("old-friends"), 0).step).toBe("friend");
    expect(at(tie("rival"), 0)).toMatchObject({ track: "rival", step: "rival" });
  });

  it("reaches friend for most, in one to three seasons", () => {
    const ties = SAMPLE.map((n) => tie("kindred", n));
    expect(ties.filter((t) => at(t, 90).step !== "acquaintance")).toEqual([]);
    const friends = ties.filter((t) => at(t, 274).step !== "acquaintance").length / ties.length;
    expect(friends).toBeGreaterThan(0.7);
    expect(friends).toBeLessThan(0.9);
  });

  it("keeps close friends rare", () => {
    const ties = SAMPLE.map((n) => tie("old-friends", n));
    const close = ties.filter((t) => at(t, 3000).step === "close-friend").length / ties.length;
    expect(close).toBeGreaterThan(0.04);
    expect(close).toBeLessThan(0.17);
  });

  it("mellows a rivalry, and never moves backwards on any track", () => {
    const ties = SAMPLE.map((n) => tie("rival", n));
    expect(ties.filter((t) => at(t, 119).step !== "rival")).toEqual([]);
    expect(ties.filter((t) => at(t, 3000).step !== "rival").length / ties.length).toBeGreaterThan(0.7);
    for (const t of ties.slice(0, 200)) {
      let last = 0;
      for (let d = 0; d < 1500; d += 30) {
        const now = RELATION_TRACKS.rival.indexOf(at(t, d).step);
        expect(now).toBeGreaterThanOrEqual(last);
        last = now;
      }
    }
  });

  it("uses the rules of the day it began, so a retune dated later leaves it alone", async () => {
    vi.doMock("@/chronicle/content", async (original) => {
      const real = await original();
      return { ...real, WARM_RULES: [...real.WARM_RULES, real.era("2031-01-01", { ...real.WARM_RULES[0].items, reachFriend: 0, reachClose: 0 })] };
    });
    vi.resetModules();
    const later = await import("@/people/warmth");
    for (const t of SAMPLE.slice(0, 100).map((n) => tie("neighbour", n))) expect(later.withStep(t, "2032-01-01")).toEqual(withStep(t, "2032-01-01"));
    const fresh = { ...tie("neighbour", 1), since: "2031-06-01" };
    expect(later.withStep(fresh, "2036-01-01").step).toBe("acquaintance");
    vi.doUnmock("@/chronicle/content");
    vi.resetModules();
  });
});

describe("how a feud ends", () => {
  it("is one of three, the same every time, and some become friendships", () => {
    expect(FEUDS.length).toBeGreaterThan(20);
    const seen = new Set();
    for (const feud of FEUDS) {
      const end = feudEnding(feud);
      expect(["made-up", "forgotten", "settled"]).toContain(end.ending);
      expect(end).toEqual(feudEnding(feud));
      expect(end.on).toBe(dayIndex(feud.until));
      if (end.friends) expect(end.ending).toBe("made-up");
      seen.add(end.ending);
    }
    expect(seen.size).toBe(3);
    const many = Array.from({ length: 2000 }, (_, n) => feudEnding({ id: `feud:${n}`, since: "2027-01-01", until: "2027-02-01" }));
    expect(many.filter((end) => end.friends).length).toBeGreaterThan(200);
  });

  it("warms a step, leaves it, or makes old rivals, as it should", () => {
    const t = tie("rival", 9999);
    const end = (ending, friends = false) => [{ on: dayIndex(t.since) + 40, ending, friends }];
    expect(at(t, 39, end("made-up")).step).toBe("rival");
    expect(at(t, 41, end("made-up")).step).toBe("old-rival");
    expect(at(t, 41, end("forgotten")).step).toBe("rival");
    expect(at(t, 41, end("settled")).step).toBe("old-rival");
    expect(at(t, 41, end("made-up", true))).toMatchObject({ track: "warm", step: "friend" });
  });

  it("shows on the pair's tie afterwards, so a feud made friends stops counting as a rivalry in speech", () => {
    const friends = FEUDS.filter((feud) => feudEnding(feud).friends);
    expect(friends.length).toBeGreaterThan(0);
    for (const feud of friends) {
      const after = dayIndex(feud.until) + 1;
      const key = dayKeyOf(after);
      const tied = tiesOf(feud.a, key).find((t) => [t.a, t.b].includes(feud.b));
      if (tied) expect(tied.track, feud.id).toBe("warm");
    }
  });
});

describe("the Gazette and gossip notice", () => {
  const PAPERS = DAYS.map((day) => ({ day, items: webNoticesOn(day) }));

  it("friendships and mellowed rivalries, a line each, in the Ministry's voice", () => {
    const news = PAPERS.flatMap(({ day, items }) => items.filter((item) => item.kind === "tieNews").map((item) => ({ ...item, day })));
    expect(news.length).toBeGreaterThan(3);
    for (const item of news) {
      expect(blockedWords(item.text), item.text).toEqual([]);
      expect(item.text).not.toMatch(/\{\w+\}/);
      expect(item.day >= CONTENT.FEUD_NOTICES_SINCE).toBe(true);
    }
    for (const { items } of PAPERS) expect(items.filter((item) => item.kind === "tieNews").length).toBeLessThanOrEqual(1);
  });

  it("nothing before the first paper that carries the web", () => {
    expect(webNoticesOn("2026-11-12")).toEqual([]);
  });

  it("reaches a player's own copy unchanged", () => {
    const entry = PAPERS.find(({ items }) => items.some((item) => item.kind === "tieNews"));
    const [someone] = townDay(entry.day).residents;
    const paper = personalPaper(entry.day, makeLens({ friends: [residentKey(someone.id)] }));
    for (const item of entry.items) expect(paper.around).toContainEqual(item);
  });

  it("in what someone says, for a fortnight, naming the person", () => {
    let told = 0;
    for (const day of DAYS.filter((_, i) => i % 2 === 0)) {
      for (const resident of residentsOn(day)) {
        const web = webOf(resident, day);
        if (!web.news) continue;
        told += 1;
        const said = linesFor(resident, { town: residentsOn(day), day, words: WORDS, hash: hashString, web, temperament: "sunny" });
        expect(said.lines.tieNews).toContain(web.news.other.name);
      }
    }
    expect(told).toBeGreaterThan(0);
  });

  it("keep the voice rules in every new line", () => {
    const sets = [...Object.values(RIVAL_BY_STEP), ...Object.values(TIE_NEWS)];
    const lines = sets.flatMap((set) => CONTENT.itemsOn(set, "9999-12-31"));
    expect(lines.length).toBeGreaterThanOrEqual(8);
    const longest = "Bartholomew Birdwhistle";
    for (const text of lines) {
      expect(blockedWords(text), text).toEqual([]);
      expect(text, text).not.toMatch(/\byou(r)?\b/i);
      expect(text, text).not.toMatch(/\{player|\{name\}/);
      expect(text.replaceAll("{other}", longest).length, text).toBeLessThanOrEqual(MAX_LINE_LENGTH);
    }
    for (const list of [WORDS.FEUD_SETTLED, WORDS.FEUD_BECAME_FRIENDS, ...Object.values(WORDS.TIE_NOTICES)]) expect(list.length).toBeGreaterThanOrEqual(2);
  });
});
