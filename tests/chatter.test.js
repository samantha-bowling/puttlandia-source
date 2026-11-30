import { describe, expect, it } from "vitest";
import { CHATTER_TAGS, chatterTags, nextLine, sanitizeChatter, timeOfDay } from "@/dialogue/engine";
import { CAST } from "@/people/cast";
import { everyone } from "@/people/registry";
import { DETERMINISTIC_EVENTS, getDeterministicCalendar } from "@/lib/game-data/calendar";
import { TRANSLATIONS } from "@/lib/strings";

const person = { key: "keeper:test", quips: ["a", "b", "c", "d"], topical: [["event:windmill_friday", "fri"], ["played", "done"]] };

function talk(times, { tags = new Set(), memory = {}, seed = "device-1", today = "2026-11-06" } = {}) {
  const said = [];
  for (let i = 0; i < times; i += 1) {
    const out = nextLine({ person, tags, memory, seed, today });
    said.push(out.quip);
    memory = out.memory;
  }
  return { said, memory };
}

describe("everyday lines", () => {
  it("are all heard before any is repeated", () => {
    const { said } = talk(12);
    for (let cycle = 0; cycle < 3; cycle += 1) expect(new Set(said.slice(cycle * 4, cycle * 4 + 4)).size).toBe(4);
  });

  it("never come twice in a row, even across a reshuffle", () => {
    for (let device = 0; device < 50; device += 1) {
      const { said } = talk(40, { seed: `device-${device}` });
      for (let i = 1; i < said.length; i += 1) expect(said[i], `device-${device} at ${i}`).not.toBe(said[i - 1]);
    }
  });

  it("are dealt in an order that is the same for a device and differs between devices", () => {
    expect(talk(4, { seed: "x" }).said).toEqual(talk(4, { seed: "x" }).said);
    const orders = new Set(Array.from({ length: 30 }, (_, i) => talk(4, { seed: `d${i}` }).said.join("")));
    expect(orders.size).toBeGreaterThan(5);
  });

  it("carry on from where they were after the memory is saved and read back", () => {
    const first = talk(2);
    const stored = sanitizeChatter(JSON.parse(JSON.stringify(first.memory)));
    const rest = talk(2, { memory: stored }).said;
    expect(new Set([...first.said, ...rest]).size).toBe(4);
  });
});

describe("topical lines", () => {
  it("come first when their tag holds, once a day, in the order listed", () => {
    const tags = new Set(["event:windmill_friday", "played"]);
    const { said, memory } = talk(4, { tags });
    expect(said.slice(0, 2)).toEqual(["fri", "done"]);
    expect(said.slice(2).every((quip) => person.quips.includes(quip))).toBe(true);
    expect(talk(3, { tags, memory }).said.every((quip) => person.quips.includes(quip))).toBe(true);
    expect(talk(1, { tags, memory, today: "2026-11-13" }).said).toEqual(["fri"]);
  });

  it("stay quiet when their tag does not hold", () => {
    expect(talk(8).said.some((quip) => quip === "fri" || quip === "done")).toBe(false);
  });
});

describe("the tags", () => {
  const friday = new Date("2026-11-06T10:00:00Z");
  const calendar = getDeterministicCalendar(friday);
  const empty = { results: {}, days: [] };

  it("name today's event, the season and the time of day", () => {
    const tags = chatterTags({ calendar, save: empty, profile: {}, now: friday, hour: 9 });
    expect(tags.has(`event:${calendar.specialEvent.modifier}`)).toBe(true);
    expect(tags.has("season:harvest")).toBe(true);
    expect(tags.has("time:morning")).toBe(true);
    expect(tags.has("notPlayed")).toBe(true);
    expect(tags.has("newcomer")).toBe(true);
    expect(["night", "morning", "afternoon", "evening"].map((p) => timeOfDay({ night: 2, morning: 7, afternoon: 14, evening: 19 }[p]))).toEqual(["night", "morning", "afternoon", "evening"]);
  });

  it("know how the player is doing", () => {
    const save = { results: { [calendar.dailySeed]: { best: 1, par: 3, day: "2026-11-06" } }, days: ["2026-10-20", "2026-11-06"] };
    const tags = chatterTags({ calendar, save, profile: { current_streak: 4, holes_played: 30 }, now: friday });
    for (const tag of ["played", "ace", "streak", "back"]) expect(tags.has(tag), tag).toBe(true);
    for (const tag of ["notPlayed", "newcomer"]) expect(tags.has(tag), tag).toBe(false);
    const steady = chatterTags({ calendar, save: { results: {}, days: ["2026-11-05"] }, profile: {}, now: friday });
    expect(steady.has("back")).toBe(false);
    // An Ace on Appeal (a best of 1 a dispensation set, `d`) is never congratulated as a hole in one (step 3.4).
    const appeal = { ...save, results: { [calendar.dailySeed]: { ...save.results[calendar.dailySeed], d: 1 } } };
    expect(chatterTags({ calendar, save: appeal, profile: {}, now: friday }).has("ace")).toBe(false);
  });

  it("cover every daily event, and every tag a line uses is a real one", () => {
    for (const event of Object.values(DETERMINISTIC_EVENTS)) expect(CHATTER_TAGS, event.modifier).toContain(`event:${event.modifier}`);
    for (const person of everyone()) for (const [tag] of person.topical) expect(CHATTER_TAGS, `${person.key} ${tag}`).toContain(tag);
  });
});

describe("the town's topical lines", () => {
  it("belong to someone who stands in the town, and exist", () => {
    const keys = new Set(everyone().map((person) => person.key));
    for (const id of Object.keys(CAST.keepers)) expect(keys.has(`keeper:${id}`), id).toBe(true);
    for (const id of Object.keys(CAST.walkers)) expect(keys.has(`walker:${id}`), id).toBe(true);
    for (const person of everyone()) {
      for (const [, key] of person.topical) {
        expect(TRANSLATIONS.en[key], key).toBeTruthy();
      }
    }
  });

  it("give the starter's booth something to say on every day of the week", () => {
    const booth = CAST.keepers.booth.topical.map(([tag]) => tag);
    for (const event of Object.values(DETERMINISTIC_EVENTS)) expect(booth).toContain(`event:${event.modifier}`);
  });
});

describe("memory read back from storage", () => {
  it("is cleaned of anything unexpected", () => {
    for (const junk of [null, "x", [], 7, { "bad key!": {} }, { a: "nope" }]) expect(Object.keys(sanitizeChatter(junk)).length <= 1).toBe(true);
    const out = sanitizeChatter({ "keeper:x": { cycle: -1, heard: ["a", 4, "<b>"], last: { x: 1 }, topical: { fri: "2026-11-06", bad: "soon" }, extra: 1 } });
    expect(out["keeper:x"]).toEqual({ cycle: 0, heard: ["a"], last: null, topical: { fri: "2026-11-06" } });
  });
});