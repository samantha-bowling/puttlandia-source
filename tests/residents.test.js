import { describe, expect, it } from "vitest";
import { CITIZEN_POOL } from "@/game/citizens";
import * as CONTENT from "@/chronicle/content";
import { dayIndex, dayKeyOf, rememberedOn, residentsOn } from "@/chronicle/chronicle";
import { BODY_ROLES, HAIR_COLOURS, SKIN_TONES, WARDROBE, hairColour, outfitFor, paramsFor } from "@/chronicle/looks";
import { GOSSIP, HOBBY, HOBBY_LABELS, NEWCOMER, REMEMBERING, VOICE } from "@/chronicle/sayings";
import { CHATTER_TAGS, chatterTags, nextLine, pruneChatter, sanitizeChatter } from "@/dialogue/engine";
import { MAX_LINE_LENGTH, voiceProblems } from "@/dialogue/voice";
import { RESIDENTS_OUT, RESIDENTS_OUT_LOW, RESIDENTS_OUT_PHONE, residentKey, townResidents } from "@/people/registry";

const START = dayIndex(CONTENT.CHRONICLE_EPOCH);
const DAYS = Array.from({ length: 180 }, (_, i) => dayKeyOf(START + i));
// The game's own UI colours (tailwind.config.js): residents never wear them.
const UI = ["#F0527A", "#FFC533", "#12B886", "#1F1B4D", "#FFF8E7", "#BDF0DC", "#CFE6FF", "#FFD0DB", "#E5DCFF", "#087A56", "#D99700"];

describe("residents out in town", () => {
  it("are a few a day, newcomers first, under keys the device store keeps", () => {
    expect(RESIDENTS_OUT_LOW).toBeLessThan(RESIDENTS_OUT_PHONE);
    expect(RESIDENTS_OUT_PHONE).toBeLessThan(RESIDENTS_OUT);
    for (const day of DAYS) {
      const out = townResidents(day);
      expect(out.length, day).toBeLessThanOrEqual(RESIDENTS_OUT);
      expect(out.length, day).toBeGreaterThan(0);
      const town = residentsOn(day);
      const newcomers = town.filter((r) => r.newcomer).length;
      out.forEach((entry, i) => {
        const resident = town.find((r) => r.id === entry.resident);
        if (i < Math.min(newcomers, RESIDENTS_OUT)) expect(resident.newcomer, `${day} ${entry.key}`).toBe(true);
        expect(entry.key).toBe(residentKey(resident.id));
        expect(Object.keys(sanitizeChatter({ [entry.key]: { cycle: 0, heard: [], last: null, topical: {} } }))).toEqual([entry.key]);
      });
      expect(new Set(out.map((e) => e.key)).size).toBe(out.length);
    }
  });

  it("are the same for everyone on the same day", () => {
    expect(townResidents("2027-01-15")).toEqual(townResidents("2027-01-15"));
  });
});

describe("a resident's look", () => {
  const people = DAYS.filter((_, i) => i % 10 === 0).flatMap((day) => residentsOn(day));

  it("uses only approved bodies whose zones have been sorted, as a grown-up", () => {
    const approved = new Set(CITIZEN_POOL.map((entry) => entry.id));
    for (const body of CONTENT.itemsOn(CONTENT.BODIES, "9999-12-31")) {
      expect(approved.has(body), body).toBe(true);
      expect(BODY_ROLES[body], body).toBeTruthy();
    }
    for (const resident of people) {
      const params = paramsFor(resident, resident.age);
      expect(["adult", "old"]).toContain(params.age);
      expect(params.age).toBe(resident.age >= CONTENT.OLD_AGE ? "old" : "adult");
      expect(params.figure).toBe(resident.figure);
    }
  });

  it("dresses from the wardrobe, never in the UI's colours, and every colour is a colour", () => {
    const all = [...WARDROBE.statement, ...WARDROBE.support, ...WARDROBE.neutral, ...WARDROBE.leather];
    for (const colour of all) expect(UI, colour).not.toContain(colour.toUpperCase());
    expect(WARDROBE.statement.length + WARDROBE.support.length + WARDROBE.neutral.length).toBeGreaterThanOrEqual(40);
    for (const resident of people) {
      for (const [knob, value] of Object.entries(paramsFor(resident, resident.age))) {
        if (typeof value === "string" && value.startsWith("#")) {
          expect(value, `${resident.id} ${knob}`).toMatch(/^#[0-9A-Fa-f]{6}$/);
          expect(UI).not.toContain(value.toUpperCase());
        }
      }
    }
  });

  it("gives a statement colour to a statement zone and a skin tone from the range", () => {
    for (const resident of people) {
      const roles = BODY_ROLES[resident.body];
      const params = paramsFor(resident, resident.age);
      const outfit = outfitFor(resident);
      for (const zone of roles.statement || []) expect(params[zone]).toBe(outfit.statement);
      for (const zone of roles.skin) expect(SKIN_TONES).toContain(params[zone]);
      if (roles.colourways) expect(roles.colourways).toContain(params.colorway);
    }
    const statements = new Set(people.map((r) => outfitFor(r).statement));
    expect(statements.size).toBeGreaterThan(10);
  });

  it("keeps the same clothes for life, while the hair greys", () => {
    const resident = people[0];
    expect(outfitFor(resident)).toEqual(outfitFor({ ...resident }));
    for (const base of HAIR_COLOURS) {
      expect(hairColour(base, 40)).toBe(base);
      expect(hairColour(base, 70)).not.toBe(base);
      expect(hairColour(base, 85)).toBe(hairColour(HAIR_COLOURS[0], 85));
    }
  });
});

describe("what residents say", () => {
  it("fills every line, keeps the voice rules, and never names the player", () => {
    for (const day of DAYS.filter((_, i) => i % 3 === 0)) {
      for (const entry of townResidents(day)) {
        expect(voiceProblems(entry, (key) => entry.lines[key])).toEqual([]);
        for (const [key, text] of Object.entries(entry.lines)) {
          expect(text, `${day} ${entry.key} ${key}`).not.toMatch(/\{\w+\}/);
          expect(text.length).toBeLessThanOrEqual(MAX_LINE_LENGTH);
        }
        expect(entry.cheeky).toBe(null);
        expect(entry.clean).toBe(true);
        for (const [tag] of entry.topical) expect(CHATTER_TAGS).toContain(tag);
      }
    }
  });

  it("has something for every voice and hobby, and no template the bubble cannot hold", () => {
    for (const voice of CONTENT.itemsOn(CONTENT.VOICES, "9999-12-31")) expect(VOICE[voice]?.length, voice).toBeGreaterThanOrEqual(2);
    for (const hobby of CONTENT.itemsOn(CONTENT.HOBBIES, "9999-12-31")) {
      expect(HOBBY[hobby], hobby).toBeTruthy();
      expect(HOBBY_LABELS[hobby], hobby).toBeTruthy();
    }
    for (const text of [...NEWCOMER, ...REMEMBERING, ...GOSSIP, ...Object.values(HOBBY), ...Object.values(VOICE).flat()]) {
      expect(text.length, text).toBeLessThanOrEqual(MAX_LINE_LENGTH - 20);
      expect(text).not.toMatch(/\{player|\{name\}/);
    }
  });

  it("lets a newcomer say their arrival line first, once a day", () => {
    const day = DAYS.find((d) => townResidents(d).some((e) => e.topical.some(([, k]) => k === "new")));
    const entry = townResidents(day).find((e) => e.topical.some(([, k]) => k === "new"));
    const tags = chatterTags({ calendar: null, save: {}, profile: {}, now: new Date(`${day}T12:00:00Z`) });
    const first = nextLine({ person: entry, tags, memory: {}, seed: "x", today: day });
    expect(first.quip).toBe("new");
    const second = nextLine({ person: entry, tags, memory: first.memory, seed: "x", today: day });
    expect(second.quip).not.toBe("new");
  });

  it("speaks of the dead only through the remembering lines, and only while the town remembers", () => {
    for (const day of DAYS) {
      const remembered = rememberedOn(day);
      for (const entry of townResidents(day)) {
        const gone = entry.topical.find(([, k]) => k === "gone");
        expect(Boolean(gone), `${day} ${entry.key}`).toBe(remembered.length > 0);
        if (gone) expect(remembered.some((r) => entry.lines.gone.includes(r.first))).toBe(true);
      }
    }
  });
});

describe("the device's memory of what was said", () => {
  it("forgets residents who are not in town, and keeps everyone else", () => {
    const memory = { "keeper:post": { cycle: 0 }, "walker:hiker": { cycle: 0 }, "resident:lodging-1-3": { cycle: 0 }, "resident:flat-post-2": { cycle: 0 } };
    const kept = pruneChatter(memory, new Set(["resident:flat-post-2"]));
    expect(Object.keys(kept).sort()).toEqual(["keeper:post", "resident:flat-post-2", "walker:hiker"]);
  });
});
