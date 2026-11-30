import { describe, expect, it } from "vitest";
import golden from "./fixtures/chronicle-golden.json";
import { CITIZEN_POOL } from "@/game/citizens";
import * as CONTENT from "@/chronicle/content";
import * as WORDS from "@/chronicle/words";
import { ageOn, dayIndex, dayKeyOf, eventsOn, gazetteOn, rememberedOn, residentsOn } from "@/chronicle/chronicle";
import { blockedWords } from "@/dialogue/voice";
import { TRANSLATIONS } from "@/lib/strings";
import { everyone } from "@/people/registry";

const START = dayIndex(CONTENT.CHRONICLE_EPOCH);
function days(count, from = START) {
  return Array.from({ length: count }, (_, i) => dayKeyOf(from + i));
}
// Every paper and every event over the first `years`, worked out once.
function history(years) {
  const out = [];
  for (const key of days(Math.round(365 * years))) out.push({ key, events: eventsOn(key), residents: residentsOn(key) });
  return out;
}
const FIVE = history(5);

// The words a printed Gazette can never contain in an obituary: it says how someone lived, not how they died.
const HOW_THEY_DIED = ["died", "death", "dead", "illness", "ill", "hospital", "accident", "funeral", "killed", "passed away", "sick"];

describe("the Chronicle's calendar", () => {
  it("turns day keys into day numbers and back", () => {
    for (const key of ["2026-11-01", "2027-02-28", "2028-02-29", "2030-12-31"]) expect(dayKeyOf(dayIndex(key))).toBe(key);
    expect(dayIndex("2026-11-02") - dayIndex("2026-11-01")).toBe(1);
  });
});

describe("the town", () => {
  it("is the same for everyone on the same day", () => {
    expect(residentsOn("2027-03-14")).toEqual(residentsOn("2027-03-14"));
    expect(gazetteOn("2027-03-14")).toEqual(gazetteOn("2027-03-14"));
  });

  it("is already lived in on the first day, and keeps a steady population", () => {
    expect(residentsOn(CONTENT.CHRONICLE_EPOCH).length).toBeGreaterThanOrEqual(12);
    const sizes = FIVE.map((day) => day.residents.length);
    const slots = CONTENT.itemsOn(CONTENT.SLOTS, "9999-12-31").length;
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(slots - 8);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(slots);
    const mean = sizes.reduce((a, b) => a + b, 0) / sizes.length;
    expect(mean).toBeGreaterThan(slots * 0.8);
  });

  it("gets someone new every few days, and never goes three weeks without one", () => {
    const arrivals = FIVE.filter((day) => day.events.some((e) => e.kind === "arrival")).map((day) => dayIndex(day.key));
    const gaps = arrivals.slice(1).map((day, i) => day - arrivals[i]);
    expect(FIVE.length / arrivals.length).toBeGreaterThan(2.5);
    expect(FIVE.length / arrivals.length).toBeLessThan(6);
    expect(Math.max(...gaps)).toBeLessThanOrEqual(21);
  });

  it("marks a newcomer for their first week only", () => {
    for (const day of FIVE.slice(0, 120)) {
      for (const resident of day.residents) expect(resident.newcomer, `${day.key} ${resident.id}`).toBe(dayIndex(day.key) - resident.arrived < 7);
    }
  });

  it("never has two residents with the same name at once, nor a name someone in town already talks about", () => {
    for (const day of FIVE) {
      const names = day.residents.map((r) => r.name);
      expect(new Set(names).size, day.key).toBe(names.length);
      for (const resident of day.residents) expect(CONTENT.RESERVED_FIRST_NAMES).not.toContain(resident.first);
    }
  });

  it("keeps every name the fixed cast mentions out of the first-name list", () => {
    const firsts = new Set(CONTENT.itemsOn(CONTENT.FIRST_NAMES, "9999-12-31").map(([name]) => name));
    for (const person of everyone()) {
      for (const key of [...person.quips, ...person.topical.map(([, k]) => k)]) {
        for (const word of (TRANSLATIONS.en[key] || "").match(/\b[A-Z][a-z]+\b/g) || []) {
          if (firsts.has(word)) expect(CONTENT.RESERVED_FIRST_NAMES, `${key}: ${word}`).toContain(word);
        }
      }
    }
    for (const name of CONTENT.RESERVED_FIRST_NAMES) expect(firsts.has(name), name).toBe(false);
  });

  it("is made only of grown-ups in approved, everyday bodies", () => {
    const approved = new Set(CITIZEN_POOL.map((entry) => entry.id));
    for (const body of CONTENT.itemsOn(CONTENT.BODIES, "9999-12-31")) expect(approved.has(body), body).toBe(true);
    for (const day of FIVE.filter((_, i) => i % 7 === 0)) {
      for (const resident of day.residents) {
        expect(resident.age, resident.id).toBeGreaterThanOrEqual(18);
        expect(resident.old, resident.id).toBe(resident.age >= CONTENT.OLD_AGE);
        expect(["feminine", "masculine"]).toContain(resident.figure);
        expect(resident.build).toBeGreaterThanOrEqual(0.86);
        expect(resident.build).toBeLessThanOrEqual(1.18);
        expect(resident.likes).not.toContain(resident.puzzle);
      }
    }
  });

  it("ages people a town year a month", () => {
    const resident = residentsOn("2027-01-01")[0];
    const day = dayIndex("2027-01-01");
    expect(ageOn(resident, day + CONTENT.TOWN_YEAR_DAYS) - ageOn(resident, day)).toBe(1);
  });
});

describe("the end of a tenancy", () => {
  const obituaries = FIVE.flatMap((day) => day.events.filter((e) => e.kind === "obituary").map((e) => ({ ...e, key: day.key })));

  it("is rarely an obituary: between one a quarter and one a month, on average", () => {
    const perMonth = obituaries.length / 60;
    expect(perMonth).toBeGreaterThan(0.2);
    expect(perMonth).toBeLessThan(1.2);
  });

  it("is an obituary only for the old, after a life in town, and only ever a Chronicle resident", () => {
    for (const event of obituaries) {
      expect(event.age, event.resident.id).toBeGreaterThanOrEqual(CONTENT.OBITUARY_AGE);
      expect(dayIndex(event.key) - event.resident.arrived).toBeGreaterThanOrEqual(CONTENT.OBITUARY_MIN_DAYS);
      expect(event.resident.id).toMatch(/^[a-z0-9-]+#\d+$/);
    }
  });

  it("is a retirement only from seventy, and the town remembers the dead for a month", () => {
    for (const day of FIVE) for (const event of day.events.filter((e) => e.kind === "retire")) expect(event.age).toBeGreaterThanOrEqual(70);
    const first = obituaries[0];
    expect(first).toBeTruthy();
    const after = dayIndex(first.key);
    expect(rememberedOn(dayKeyOf(after)).map((r) => r.id)).not.toContain(first.resident.id);
    expect(rememberedOn(dayKeyOf(after + 1)).map((r) => r.id)).toContain(first.resident.id);
    expect(rememberedOn(dayKeyOf(after + CONTENT.REMEMBER_DAYS + 1)).map((r) => r.id)).not.toContain(first.resident.id);
  });
});

describe("the Gazette's Town Pages", () => {
  const papers = FIVE.filter((_, i) => i % 3 === 0).map((day) => gazetteOn(day.key));
  const texts = papers.flatMap((paper) => [...paper.comings, ...paper.around, ...paper.memoriam].map((item) => item.text));

  it("fill every slot in every line", () => {
    for (const text of texts) expect(text, text).not.toMatch(/\{\w+\}/);
  });

  it("are the Ministry: nothing from the blocklist, and a line that reads in one breath", () => {
    for (const text of texts) {
      expect(blockedWords(text), text).toEqual([]);
      expect(text.length, text).toBeLessThanOrEqual(320);
    }
  });

  it("print an obituary about how someone lived, never how they died", () => {
    const memoriam = FIVE.flatMap((day) => gazetteOn(day.key).memoriam);
    expect(memoriam.length).toBeGreaterThan(0);
    for (const item of memoriam) {
      expect(item.heading).toMatch(/^[A-Z][a-z]+ [A-Za-z]+, \d+$/);
      for (const word of HOW_THEY_DIED) expect(new RegExp(`\\b${word}\\b`, "i").test(item.text), `${word}: ${item.text}`).toBe(false);
    }
  });

  it("keep the news to a few items a day", () => {
    for (const paper of papers) expect(paper.around.filter((item) => item.kind === "life").length).toBeLessThanOrEqual(CONTENT.LIFE_PER_PAPER);
  });

  it("have words for every hobby, origin, place and piece of news there is", () => {
    for (const hobby of CONTENT.itemsOn(CONTENT.HOBBIES, "9999-12-31")) {
      expect(WORDS.HOBBIES[hobby]?.news.length, hobby).toBeGreaterThanOrEqual(2);
      expect(WORDS.HOBBIES[hobby]?.habit, hobby).toBeTruthy();
    }
    for (const origin of CONTENT.itemsOn(CONTENT.ORIGINS, "9999-12-31")) expect(WORDS.ORIGINS[origin], origin).toBeTruthy();
    for (const slot of CONTENT.itemsOn(CONTENT.SLOTS, "9999-12-31")) expect(WORDS.PLACES[slot.place], slot.id).toBeTruthy();
    for (const key of CONTENT.itemsOn(CONTENT.GENERAL_NEWS, "9999-12-31")) expect(WORDS.GENERAL_NEWS[key], key).toBeTruthy();
  });

  it("print exactly what they printed when recorded (tests/fixtures/chronicle-golden.json)", () => {
    const town = residentsOn(CONTENT.CHRONICLE_EPOCH).map((r) => `${r.id} ${r.name} ${r.body} ${r.figure} ${r.age}`);
    expect(town).toEqual(golden.town);
    for (const key of days(90)) {
      const paper = gazetteOn(key);
      const printed = { comings: paper.comings.map((i) => i.text), around: paper.around.map((i) => i.text), memoriam: paper.memoriam.map((i) => `${i.heading}: ${i.text}`) };
      expect(printed, key).toEqual(golden.papers[key] || { comings: [], around: [], memoriam: [] });
    }
  });
});

describe("new content", () => {
  // A copy of the content with something new in every list, dated a year after the epoch.
  const LATER = dayKeyOf(START + 365);
  const more = {
    ...CONTENT,
    SLOTS: [...CONTENT.SLOTS, CONTENT.era(LATER, [{ id: "lodging-7", kind: "lodging", place: "lodging" }])],
    BODIES: [...CONTENT.BODIES, CONTENT.era(LATER, ["merchant-6f606b"])],
    FIRST_NAMES: [...CONTENT.FIRST_NAMES, CONTENT.era(LATER, [["Zinnia", "f"], ["Barnaby", "m"]])],
    SURNAMES: [...CONTENT.SURNAMES, CONTENT.era(LATER, ["Pepperpot"])],
    HOBBIES: [...CONTENT.HOBBIES, CONTENT.era(LATER, ["marrows"])],
    TASTES: [...CONTENT.TASTES, CONTENT.era(LATER, ["kazoo"])],
  };

  it("changes nothing that happened before it", () => {
    for (const key of days(365).filter((_, i) => i % 5 === 0)) {
      expect(residentsOn(key, more), key).toEqual(residentsOn(key));
      expect(gazetteOn(key, { content: more }), key).toEqual(gazetteOn(key));
    }
  });

  it("is dated in order, with no list repeating an item", () => {
    for (const name of ["SLOTS", "BODIES", "FIRST_NAMES", "SURNAMES", "ORIGINS", "HOBBIES", "TASTES", "VOICES", "GENERAL_NEWS"]) {
      const list = CONTENT[name];
      for (let i = 1; i < list.length; i += 1) expect(list[i].since > list[i - 1].since, name).toBe(true);
      const items = CONTENT.itemsOn(list, "9999-12-31").map((item) => JSON.stringify(item?.id ?? (Array.isArray(item) ? item[0] : item)));
      expect(new Set(items).size, name).toBe(items.length);
    }
  });
});
