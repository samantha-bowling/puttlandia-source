// Feuds at three scales (docs/social-web-2.md, section 6): a person's, Puttington against a province, province against
// province. Province rivalries come only from the contract (src/lib/relations.js).
import { afterEach, describe, expect, it, vi } from "vitest";
import * as CONTENT from "@/chronicle/content";
import { dayIndex, dayKeyOf, residentsOn } from "@/chronicle/chronicle";
import { LOCAL_FEUD, RELATION_TALK, SPAT_HOME, SPAT_LOCAL, SPAT_TOWN, linesFor } from "@/chronicle/sayings";
import * as WORDS from "@/chronicle/words";
import { contextOn } from "@/dialogue/context";
import { speak } from "@/dialogue/engine";
import { MAX_LINE_LENGTH, blockedWords } from "@/dialogue/voice";
import { hashString } from "@/game/rng";
import { PROVINCE_RELATIONS } from "@/lib/relations";
import { districtPeople } from "@/people/registry";
import { feudsOn, webOf } from "@/people/web";
import { webNoticesOn } from "@/people/web-news";
import { localLinesOn } from "@/people/web-lines";
import { districtFeudsOn, districtTiesOn, provinceRivalriesOn, rosterOn, spatsOn } from "@/people/world-web";

const START = dayIndex(CONTENT.WEB_SINCE);
const DAYS = Array.from({ length: 365 * 4 }, (_, i) => dayKeyOf(START + i));
const PAPERS = DAYS.map((day) => ({ day, items: webNoticesOn(day) }));
const items = (kind) => PAPERS.flatMap(({ day, items: list }) => list.filter((item) => item.kind === kind).map((item) => ({ ...item, day })));
const SPATS = [...new Map(DAYS.flatMap((day) => spatsOn(day)).map((spat) => [spat.id, spat])).values()];
const LONGEST = "Bartholomew Birdwhistle";

describe("Puttington against a province", () => {
  it("happens a few times a year, between 14 and 30 days, about something from the list", () => {
    expect(SPATS.length / 4).toBeGreaterThanOrEqual(2);
    expect(SPATS.length / 4).toBeLessThanOrEqual(4);
    const subjects = CONTENT.itemsOn(CONTENT.SPAT_SUBJECTS, "9999-12-31");
    for (const spat of SPATS) {
      const length = dayIndex(spat.until) - dayIndex(spat.since);
      expect(length, spat.id).toBeGreaterThanOrEqual(14);
      expect(length, spat.id).toBeLessThanOrEqual(30);
      expect(subjects).toContain(spat.subject);
      expect(WORDS.SPAT_SUBJECTS[spat.subject], spat.subject).toBeTruthy();
      expect(rosterOn(spat.since).find((entry) => entry.id === spat.b)?.founding, spat.id).toBe(true);
    }
    for (const day of DAYS) expect(spatsOn(day).length, day).toBeLessThanOrEqual(1);
  });

  it("has the Gazette report its start and its end, once each", () => {
    expect(items("spatStart").length).toBe(SPATS.length);
    expect(items("spatEnd").length).toBe(SPATS.length);
  });

  it("never starts before WEB_SINCE, on the same day for everyone", () => {
    expect(spatsOn(dayKeyOf(START - 1))).toEqual([]);
    expect(SPATS.every((spat) => spat.since >= CONTENT.WEB_SINCE)).toBe(true);
  });

  it("is on residents' lips: everyone from that province, and some of the rest", () => {
    const spat = SPATS[0];
    const day = spat.since;
    const town = residentsOn(day);
    expect(town.length).toBeGreaterThan(5);
    for (const resident of town) {
      const web = webOf(resident, day);
      if (resident.origin === spat.b) expect(web.spat?.home, resident.id).toBe(true);
      if (!web.spat) continue;
      const said = linesFor(resident, { town, day, words: WORDS, hash: hashString, web, temperament: "sunny" });
      expect(said.lines.spat).toContain(WORDS.SPAT_SUBJECTS[spat.subject]);
    }
    expect(DAYS.some((d) => residentsOn(d).some((r) => webOf(r, d).spat && !webOf(r, d).spat.home))).toBe(true);
  });
});

describe("a quarrel inside a province", () => {
  const live = DAYS.flatMap((day) => rosterOn(day).flatMap((entry) => districtFeudsOn(entry.id, day).map((feud) => ({ day, feud, entry }))));
  const FEUDS = [...new Map(live.map(({ feud }) => [feud.id, feud])).values()];

  it("is between its own rivals, 10 to 30 days, and shows on their tie", () => {
    expect(FEUDS.length).toBeGreaterThan(30);
    for (const { day, feud } of live) {
      expect(districtTiesOn(feud.district, day).find((t) => t.id === `tie:${feud.a}|${feud.b}`)?.kind, feud.id).toBe("feud");
      const length = dayIndex(feud.until) - dayIndex(feud.since);
      expect(length).toBeGreaterThanOrEqual(10);
      expect(length).toBeLessThanOrEqual(30);
      expect(feud.a.split(":")[1]).toBe(feud.b.split(":")[1]);
      expect(WORDS.DISTRICT_FEUD_SUBJECTS[feud.subject], feud.subject).toBeTruthy();
    }
  });

  it("keeps every province to one live quarrel, and every person to one feud", () => {
    for (const day of DAYS) {
      const [spat] = spatsOn(day);
      const people = new Set();
      for (const entry of rosterOn(day)) {
        const feuds = districtFeudsOn(entry.id, day);
        expect(feuds.length, `${day} ${entry.id}`).toBeLessThanOrEqual(1);
        if (spat?.b === entry.id) expect(feuds, `${day} ${entry.id}`).toEqual([]);
        for (const feud of feuds) {
          for (const end of [feud.a, feud.b]) {
            expect(people.has(end), `${day} ${end}`).toBe(false);
            people.add(end);
          }
        }
      }
      expect(feudsOn(day).length).toBeLessThanOrEqual(2);
    }
  });

  it("is in the mouths of the two people in it, and the Gazette prints only the founding four's", () => {
    const { day, feud } = live.find(({ entry }) => entry.founding);
    expect(localLinesOn(feud.a, day).lines.webFeud).toContain(WORDS.DISTRICT_FEUD_SUBJECTS[feud.subject]);
    for (const item of [...items("localFeudStart"), ...items("localFeudEnd")]) expect(item.text).not.toMatch(/\{\w+\}/);
    expect(items("localFeudStart").length).toBeGreaterThan(0);
    expect(items("localFeudStart").every((item) => rosterOn(item.day).some((entry) => entry.founding && item.text.includes(entry.name)))).toBe(true);
  });
});

describe("province rivalries, from the contract", () => {
  it("print in the Gazette, now and then, naming both provinces and how long", () => {
    const printed = items("provinceRivalry");
    expect(printed.length).toBeGreaterThanOrEqual(20);
    const [relation] = PROVINCE_RELATIONS;
    for (const item of printed) {
      expect(item.text).toContain(WORDS.RELATION_SUBJECTS[relation.subject]);
      expect(item.text).not.toMatch(/\{\w+\}/);
      expect(blockedWords(item.text), item.text).toEqual([]);
    }
  });

  it("are spoken of by the people of both provinces and residents who came from there", () => {
    const [relation] = PROVINCE_RELATIONS;
    for (const id of [relation.a, relation.b]) {
      const entry = rosterOn("2027-03-01").find((candidate) => candidate.id === id);
      for (const person of entry.people) expect(localLinesOn(person, "2027-03-01").lines.webRelation, person).toBeTruthy();
    }
    expect(DAYS.some((d) => residentsOn(d).some((r) => webOf(r, d).homeRivalry))).toBe(true);
  });

  it("have words for every subject in the contract", () => {
    for (const relation of PROVINCE_RELATIONS) expect(WORDS.RELATION_SUBJECTS[relation.subject], relation.id).toBeTruthy();
  });

  afterEach(() => {
    vi.doUnmock("@/lib/relations");
    vi.resetModules();
  });

  it("read the contract, and nothing else: a new rivalry shows up, a province left out goes quiet", async () => {
    vi.doMock("@/lib/relations", async (original) => {
      const real = await original();
      return { ...real, PROVINCE_RELATIONS: [{ id: "rel:fondant-hills|lunar-dairy", a: "fondant-hills", b: "lunar-dairy", kind: "rivalry", subject: "duck-race", since: "2001-01-01" }] };
    });
    vi.resetModules();
    const web = await import("@/people/world-web");
    const lines = await import("@/people/web-lines");
    expect(web.provinceRivalriesOn("2027-03-01").map(({ relation }) => relation.id)).toEqual(["rel:fondant-hills|lunar-dairy"]);
    expect(lines.localLinesOn("local:fondant-hills:bandmaster", "2027-03-01").lines.webRelation).toBeTruthy();
    expect(lines.localLinesOn("local:pink-beak-atoll:swimmer", "2027-03-01").lines.webRelation).toBeUndefined();
  });

  it("are in the contract as it is today", () => {
    expect(provinceRivalriesOn("2027-03-01").map(({ relation }) => relation.id)).toEqual(PROVINCE_RELATIONS.filter((rel) => rel.kind === "rivalry").map((rel) => rel.id));
  });
});

describe("what province people say, through the one dialogue call", () => {
  it("keeps the voice rules in every line, filled", () => {
    const longest = (phrases) => Object.values(phrases).reduce((p, q) => (p.length > q.length ? p : q));
    const sets = [[SPAT_HOME, WORDS.SPAT_SUBJECTS], [SPAT_TOWN, WORDS.SPAT_SUBJECTS], [SPAT_LOCAL, WORDS.SPAT_SUBJECTS], [RELATION_TALK, WORDS.RELATION_SUBJECTS], [LOCAL_FEUD, WORDS.DISTRICT_FEUD_SUBJECTS]];
    for (const [set, subjects] of sets) {
      for (const text of CONTENT.itemsOn(set, "9999-12-31")) {
        expect(blockedWords(text), text).toEqual([]);
        expect(text, text).not.toMatch(/\byou(r)?\b/i);
        const filled = text.replaceAll("{rival}", LONGEST).replaceAll("{province}", "Tumbleweed Territory").replaceAll("{subject}", longest(subjects));
        expect(filled.length, filled).toBeLessThanOrEqual(MAX_LINE_LENGTH);
      }
    }
    for (const lines of [WORDS.SPAT_STARTS, ...Object.values(WORDS.SPAT_ENDS), WORDS.RELATION_NOTICES, WORDS.LOCAL_FEUD_STARTS, WORDS.LOCAL_FEUD_ENDS]) expect(lines.length).toBeGreaterThanOrEqual(2);
  });

  it("is said by the engine on the day, and adds nothing without a day or before WEB_SINCE", () => {
    const entry = rosterOn("2027-03-01").find((candidate) => candidate.id === "windmill-canton");
    expect(localLinesOn(entry.people[0], "2026-11-12")).toEqual({ quips: [], lines: {} });
    const plain = districtPeople(entry.district);
    const today = districtPeople(entry.district, { day: "2027-03-01" });
    for (const [i, person] of today.entries()) {
      expect(person.quips.slice(0, plain[i].quips.length)).toEqual(plain[i].quips);
      expect(person.quips.length).toBeGreaterThan(plain[i].quips.length);
      let memory = {};
      const heard = new Set();
      for (let tap = 0; tap < person.quips.length; tap++) {
        const line = speak({ person: { ...person, topical: [] }, tags: contextOn("2027-03-01").tags, memory, today: "2027-03-01", translate: (key) => key });
        heard.add(line.key);
        memory = line.memory;
        expect(line.text).not.toMatch(/\{\w+\}/);
      }
      expect(heard.size).toBe(person.quips.length);
    }
  });
});
