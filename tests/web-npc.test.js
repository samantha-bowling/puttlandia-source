// The social web and the NPC system together: lines made by the web, said through the one dialogue call, with the
// device's real memory, by the people the town actually shows. tests/web.test.js holds the web to its own rules.
import { describe, expect, it } from "vitest";
import * as CONTENT from "@/chronicle/content";
import { dayIndex, dayKeyOf, rememberedOn, residentKey, residentsOn } from "@/chronicle/chronicle";
import { NO_LENS, makeLens, personalPaper } from "@/chronicle/lens";
import { contextOn } from "@/dialogue/context";
import { pruneChatter, sanitizeChatter, speak } from "@/dialogue/engine";
import { voiceProblems } from "@/dialogue/voice";
import { townDay } from "@/lib/town-day";
import { allLocals, everyone, townResidents } from "@/people/registry";
import { feudsOn, otherEnd, temperamentOf, tiesOf } from "@/people/web";

const START = dayIndex(CONTENT.CHRONICLE_EPOCH);
const DAYS = Array.from({ length: 365 * 3 }, (_, i) => dayKeyOf(START + i));
const FEUD_DAYS = DAYS.filter((day) => feudsOn(day).length);
const WEB_LINES = ["gossip", "rival", "feud", "feudTemper", "feudHeard"];
const roundTrip = (memory) => sanitizeChatter(JSON.parse(JSON.stringify(memory)));
const speakers = (day) => [...townResidents(day, { max: 60 }), ...townDay(day).voices.filter((voice) => voice.lines && !voice.lines.empty)];

describe("the web and the people registry", () => {
  it("know everyone by the same key", () => {
    for (const person of everyone()) expect(tiesOf(person.key, "2027-03-01").length, person.key).toBeGreaterThanOrEqual(2);
    for (const person of [...everyone(), ...allLocals()]) expect(["sunny", "proper", "shy", "prickly", "mischief"]).toContain(temperamentOf(person.key));
    for (const day of DAYS.filter((_, i) => i % 11 === 0)) {
      const town = new Set(residentsOn(day).map((resident) => residentKey(resident.id)));
      for (const entry of townResidents(day)) {
        expect(town.has(entry.key), `${day} ${entry.key}`).toBe(true);
        for (const tie of tiesOf(entry.key, day)) {
          const other = otherEnd(tie, entry.key);
          if (other.startsWith("resident:")) expect(town.has(other), `${day} ${tie.id}`).toBe(true);
        }
      }
    }
  });

  it("give a speaker the same temperament through the day's context as directly", () => {
    for (const entry of townResidents("2027-03-01")) expect(contextOn("2027-03-01", { person: entry.key }).temperament).toBe(temperamentOf(entry.key));
  });
});

describe("the web through the one dialogue call", () => {
  it("says every line, filled in and in the speaker's own name, with the device's memory saved between taps", () => {
    const tags = (day) => contextOn(day).tags;
    for (const day of DAYS.filter((_, i) => i % 5 === 0)) {
      for (const person of speakers(day)) {
        let memory = {};
        const said = new Set();
        const taps = person.quips.length + person.topical.length;
        for (let tap = 0; tap < taps; tap++) {
          const line = speak({ person, tags: tags(day), memory, seed: "web-npc", today: day });
          expect(line, `${day} ${person.key}`).toBeTruthy();
          expect(line.text, `${day} ${person.key} ${line.key}`).toBe(person.lines[line.key]);
          expect(line.text).not.toMatch(/\{\w+\}/);
          expect(line.name).toBeTruthy();
          said.add(line.key);
          memory = roundTrip(line.memory);
        }
        for (const key of person.quips) expect(said.has(key), `${day} ${person.key} never said ${key}`).toBe(true);
      }
    }
  });

  it("keeps a resident's arrival talk and remembrance first, ahead of anything the web adds", () => {
    let checked = 0;
    for (const day of DAYS.filter((_, i) => i % 3 === 0)) {
      for (const person of townResidents(day, { max: 60 }).filter((entry) => entry.topical.length && WEB_LINES.some((key) => entry.lines[key]))) {
        const first = speak({ person, tags: contextOn(day).tags, memory: {}, seed: "web-npc", today: day });
        expect(first.source, `${day} ${person.key}`).toBe("topical");
        expect(WEB_LINES).not.toContain(first.key);
        checked += 1;
      }
    }
    expect(checked).toBeGreaterThan(100);
  });

  it("copes with a line that comes and goes across days, for a player who keeps coming back", () => {
    const key = FEUD_DAYS[0] && townResidents(FEUD_DAYS[0], { max: 60 }).find((entry) => entry.lines.feud)?.key;
    expect(key).toBeTruthy();
    let memory = {};
    const from = DAYS.indexOf(FEUD_DAYS[0]);
    let heardFeud = false;
    let spoke = 0;
    for (const day of DAYS.slice(Math.max(0, from - 10), from + 45)) {
      const person = townResidents(day, { max: 60 }).find((entry) => entry.key === key);
      if (!person) continue;
      for (let tap = 0; tap < 4; tap++) {
        const line = speak({ person, tags: contextOn(day).tags, memory, seed: "returning", today: day });
        expect(line.text, `${day} ${line.key}`).toBe(person.lines[line.key]);
        if (line.key === "feud") heardFeud = true;
        memory = roundTrip(pruneChatter(line.memory, new Set([key])));
        spoke += 1;
      }
    }
    expect(spoke).toBeGreaterThan(20);
    expect(heardFeud).toBe(true);
  });

  it("keeps the home that answers a tap to the same rules as a resident out walking", () => {
    let spoken = 0;
    for (const day of DAYS.filter((_, i) => i % 2 === 0)) {
      for (const voice of townDay(day).voices.filter((entry) => entry.lines.gossip || entry.lines.feud || entry.lines.feudHeard)) {
        spoken += 1;
        expect(voiceProblems(voice, (key) => voice.lines[key]), `${day} ${voice.key}`).toEqual([]);
      }
    }
    expect(spoken).toBeGreaterThan(50);
  });
});

describe("the web and the Chronicle's comings and goings", () => {
  it("only ever names the living and present, and speaks of the dead only through the remembering lines", () => {
    for (const day of DAYS) {
      const town = residentsOn(day);
      const living = new Set(town.map((resident) => resident.name));
      const gone = rememberedOn(day).filter((person) => !living.has(person.name));
      const notHere = (text) => gone.filter((person) => text.includes(person.name));
      for (const person of townResidents(day, { max: 60 })) {
        for (const key of WEB_LINES) {
          if (person.lines[key]) expect(notHere(person.lines[key]), `${day} ${person.key} ${key}`).toEqual([]);
        }
      }
    }
  });

  it("names the same two people in a feud line and in the town's own list", () => {
    for (const day of FEUD_DAYS) {
      const town = new Map(residentsOn(day).map((resident) => [residentKey(resident.id), resident]));
      for (const feud of feudsOn(day)) {
        expect(town.has(feud.a), `${day} ${feud.id}`).toBe(true);
        expect(town.has(feud.b), `${day} ${feud.id}`).toBe(true);
      }
    }
  });
});

describe("the web and the player's own copy", () => {
  it("leaves the shared paper exactly itself with no lens, and keeps feuds with one", () => {
    for (const day of ["2027-02-12", "2027-02-22", "2027-03-13"]) {
      expect(personalPaper(day, NO_LENS)).toBe(townDay(day).paper);
      const [someone] = residentsOn(day);
      const told = personalPaper(day, makeLens({ friends: [residentKey(someone.id)] }));
      expect(told.around.filter((item) => item.kind.startsWith("feud"))).toEqual(townDay(day).paper.around.filter((item) => item.kind.startsWith("feud")));
    }
  });
});
