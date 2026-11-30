import { describe, expect, it } from "vitest";
import { CHRONICLE_EPOCH } from "@/chronicle/content";
import * as WORDS from "@/chronicle/words";
import { dayIndex, dayKeyOf, eventsOn, gazetteOn, residentKey } from "@/chronicle/chronicle";
import { CHRONICLE_FACTS, NO_LENS, ledgerFacts, lettersOn, makeLens, personalEvents, personalPaper } from "@/chronicle/lens";
import { townPages } from "@/chronicle/pages";
import { townDay } from "@/lib/town-day";
import { speak } from "@/dialogue/engine";
import { blockedWords } from "@/dialogue/voice";

// Ministry Permits' hooks into the Chronicle (docs/npc-engine.md, 8): one shared town, told through a player's
// own lens. The RPG is not built yet, so these lenses are made by hand, as the RPG will make them from a Ledger.

const start = dayIndex(CHRONICLE_EPOCH);
const days = Array.from({ length: 540 }, (_, i) => dayKeyOf(start + i));
const firstDay = (kind) => {
  for (const day of days) {
    const event = eventsOn(day).find((e) => e.kind === kind);
    if (event) return { day, event, key: residentKey(event.resident.id) };
  }
  return null;
};
const obituary = firstDay("obituary");
const move = firstDay("move");
const birthday = firstDay("birthday");
const later = (day, n) => dayKeyOf(dayIndex(day) + n);

describe("with no lens", () => {
  it("is the shared town, exactly", () => {
    for (const day of days.filter((_, i) => i % 9 === 0)) {
      expect(personalPaper(day)).toBe(townDay(day).paper);
      expect(personalPaper(day, makeLens())).toBe(townDay(day).paper);
      expect(lettersOn(day)).toEqual([]);
      expect(personalEvents(day).map((e) => e.kind)).toEqual(eventsOn(day).map((e) => e.kind));
    }
    expect(townPages(obituary.day, 0, { lens: NO_LENS })).toEqual(townPages(obituary.day, 0));
  });

  it("has the events these tests need in the first year and a half", () => {
    expect(obituary && move && birthday).toBeTruthy();
  });
});

describe("a friend who dies", () => {
  // Decided 2026-11-06: everyone's town is the same town, and that includes the end of a life.
  const lens = makeLens({ friends: [obituary.key] });

  it("has the same obituary, plaque and Ledger fact as anyone", () => {
    expect(personalPaper(obituary.day, lens).memoriam).toEqual(gazetteOn(obituary.day).memoriam);
    const next = later(obituary.day, 1);
    expect(personalPaper(next, lens).notices).toEqual(townDay(next).paper.notices);
    expect(ledgerFacts(obituary.day, lens).find((f) => f.person === obituary.key).fact).toBe("chronicle.died");
  });

  it("sends no letters", () => {
    expect(lettersOn(obituary.day, lens).filter((l) => l.from === obituary.key)).toEqual([]);
    expect(lettersOn(later(obituary.day, WORDS.LETTER_DAYS), lens).filter((l) => l.from === obituary.key)).toEqual([]);
  });
});

describe("a friend", () => {
  const lens = makeLens({ friends: [move.key] });

  it("is cared about too", () => {
    expect(lens.cares.has(move.key)).toBe(true);
  });

  it("leaving is told as a friend leaving", () => {
    const item = personalPaper(move.day, lens).comings.find((entry) => entry.id === move.event.resident.id);
    expect(item.friend).toBe(true);
    expect(item.text).toMatch(/friend/i);
    const shared = gazetteOn(move.day).comings.find((entry) => entry.id === move.event.resident.id);
    expect(shared.friend).toBeUndefined();
    expect(shared.text).not.toMatch(/friend/i);
  });

  it("writes on the day they go, and a postcard a week later", () => {
    const farewell = lettersOn(move.day, lens).filter((l) => l.from === move.key);
    expect(farewell.map((l) => l.kind)).toEqual(["farewell"]);
    const postcard = lettersOn(later(move.day, WORDS.LETTER_DAYS), lens).filter((l) => l.from === move.key);
    expect(postcard.map((l) => l.kind)).toEqual(["postcard"]);
    expect(farewell[0].id).not.toBe(postcard[0].id);
    for (const letter of [...farewell, ...postcard]) {
      expect(letter.text).not.toMatch(/\{\w+\}/);
      expect(letter.text).toContain(move.event.resident.first);
    }
    // Only friends write.
    expect(lettersOn(move.day, makeLens({ cares: [move.key] }))).toEqual([]);
  });

  it("has a birthday told as a friend's", () => {
    const own = personalPaper(birthday.day, makeLens({ friends: [birthday.key] })).around.find((i) => i.id === birthday.event.resident.id && i.kind === "birthday");
    expect(own.friend).toBe(true);
    expect(own.text).toMatch(/friend/i);
  });
});

describe("Ledger facts", () => {
  it("are filed once: one key per person and kind, from a known vocabulary", () => {
    for (const day of days.filter((_, i) => i % 5 === 0)) {
      const facts = ledgerFacts(day);
      expect(new Set(facts.map((f) => f.key)).size).toBe(facts.length);
      for (const fact of facts) {
        expect(CHRONICLE_FACTS).toContain(fact.fact);
        expect(fact.key).toBe(`${day}|${fact.fact}|${fact.person}`);
      }
    }
  });
});

describe("the words a lens adds", () => {
  const gazette = [...WORDS.FRIEND_MOVES, ...WORDS.FRIEND_RETIREMENTS, ...WORDS.FRIEND_BIRTHDAYS];
  const letters = [...WORDS.FAREWELL_LETTERS, ...WORDS.POSTCARDS];
  it("say nothing from the blocklist and never have a slot for the player", () => {
    for (const { text } of [...gazette, ...letters]) {
      expect(blockedWords(text), text).toEqual([]);
      expect(text, text).not.toMatch(/\{(player|you|playerName)\}/);
    }
  });
  it("keep a letter to a postcard's length", () => {
    for (const { text } of letters) expect(text.length, text).toBeLessThanOrEqual(160);
  });
});

describe("speak, the one call for every line", () => {
  const person = { key: "walker:test", id: "nobody", name: null, quips: ["a", "b"], topical: [["today", "t"]], lines: { a: "A.", b: "B.", t: "Today." } };
  const tags = new Set(["today"]);

  it("says an offer first, without touching the rotation", () => {
    const memory = { other: { cycle: 0, heard: [], last: null, topical: {} } };
    const said = speak({ person, tags, memory, offers: [{ id: "x", to: "walker:other", text: "No." }, { id: "y", to: person.key, text: "Ace!" }] });
    expect(said).toMatchObject({ text: "Ace!", source: "offer", offer: "y" });
    expect(said.memory).toBe(memory);
  });

  it("then today's topical line, then the everyday rotation", () => {
    const first = speak({ person, tags, today: "2026-11-07" });
    expect(first).toMatchObject({ key: "t", text: "Today.", source: "topical" });
    const second = speak({ person, tags, memory: first.memory, today: "2026-11-07" });
    expect(second.source).toBe("everyday");
    expect(["A.", "B."]).toContain(second.text);
  });

  it("translates a string key and names the speaker", () => {
    const keeper = { key: "keeper:x", name: "keeperName", quips: ["quipKey"], topical: [] };
    const said = speak({ person: keeper, tags: new Set(), translate: (key) => `<${key}>` });
    expect(said).toMatchObject({ name: "<keeperName>", text: "<quipKey>" });
  });


  it("returns null for someone with nothing to say", () => {
    expect(speak({ person: { key: "home:x", quips: [], topical: [] }, tags })).toBeNull();
    expect(speak({ person: null, tags })).toBeNull();
  });

});
