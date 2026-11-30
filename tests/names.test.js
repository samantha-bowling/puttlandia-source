import { describe, expect, it } from "vitest";
import { hashString } from "@/game/rng";
import {
  NAMES_PER_ROUND,
  NAME_ADJECTIVES,
  NAME_NOUNS,
  dealNames,
  isNameParts,
  nameFromParam,
  nameToParam,
  renderName,
  startingName,
} from "@/lib/names";

// The words Puttlandia launched with. A word's place in its list is somebody's name, so these places are
// fixed for good: the lists may grow past these counts, and the first so-many must still hash to this.
// If this fails, a word was reordered, removed or inserted. Put it back; add new words at the end.
const LAUNCH = {
  adjectives: { count: 445, hash: 3785538237 },
  nouns: { count: 480, hash: 2272456700 },
};

// Harmless-looking words kept off the lists on purpose, mostly for the company they would keep on the
// other list. Any pair can be dealt, so one of these arriving later would put that phrase on a passport.
const KEPT_OFF = [
  "Grand", "Imperial", "Exalted", "Supreme", "Blue", "Pink", "Angry", "Bearded", "Flaming", "Native", "Exotic",
  "Wizard", "Goblin", "Titan", "Cyclops", "Biscuit", "Trombone", "Shower", "Mushroom", "Toadstool", "Bagel",
  "Monkey", "Clam", "Beaver", "Snowball", "Fairy",
];

const WORD = /^[A-Z][a-z]{1,9}$/;
const lower = (list) => list.map((word) => word.toLowerCase());

describe("the name lists", () => {
  it("keep every launch word in its place", () => {
    expect(NAME_ADJECTIVES.length).toBeGreaterThanOrEqual(LAUNCH.adjectives.count);
    expect(NAME_NOUNS.length).toBeGreaterThanOrEqual(LAUNCH.nouns.count);
    expect(hashString(NAME_ADJECTIVES.slice(0, LAUNCH.adjectives.count).join("|"))).toBe(LAUNCH.adjectives.hash);
    expect(hashString(NAME_NOUNS.slice(0, LAUNCH.nouns.count).join("|"))).toBe(LAUNCH.nouns.hash);
  });

  it("hold single capitalised words of ten letters or fewer", () => {
    for (const word of [...NAME_ADJECTIVES, ...NAME_NOUNS]) expect(word, word).toMatch(WORD);
  });

  it("never repeat a word, within a list or across the two", () => {
    const all = lower([...NAME_ADJECTIVES, ...NAME_NOUNS]);
    expect(new Set(all).size).toBe(all.length);
  });

  it("leave out the words that are kept off on purpose", () => {
    const all = new Set(lower([...NAME_ADJECTIVES, ...NAME_NOUNS]));
    for (const word of KEPT_OFF) expect(all.has(word.toLowerCase()), word).toBe(false);
  });
});

describe("a name", () => {
  it("is an adjective and a noun, spelled from the lists", () => {
    expect(renderName([0, 0])).toBe(`${NAME_ADJECTIVES[0]} ${NAME_NOUNS[0]}`);
    expect(renderName([NAME_ADJECTIVES.length - 1, NAME_NOUNS.length - 1])).toBe(
      `${NAME_ADJECTIVES[NAME_ADJECTIVES.length - 1]} ${NAME_NOUNS[NAME_NOUNS.length - 1]}`
    );
  });

  it("may carry a number, though nothing deals one yet", () => {
    expect(renderName([0, 0, 12])).toBe(`${NAME_ADJECTIVES[0]} ${NAME_NOUNS[0]} 12`);
    for (const number of [0, -3, 10000, 1.5, "7"]) expect(isNameParts([0, 0, number]), String(number)).toBe(false);
  });

  it("is refused if it is anything else", () => {
    const junk = [null, undefined, "Deputy Flamingo", 7, {}, [], [0], [0, 0, 1, 1], [-1, 0], [0, -1], [0.5, 0], ["0", "0"], [NAME_ADJECTIVES.length, 0], [0, NAME_NOUNS.length]];
    for (const value of junk) {
      expect(isNameParts(value), JSON.stringify(value)).toBe(false);
      expect(renderName(value), JSON.stringify(value)).toBeNull();
    }
  });

  it("survives a trip through a link, and a link cannot invent one", () => {
    expect(nameFromParam(nameToParam([3, 40]))).toEqual([3, 40]);
    expect(nameFromParam(nameToParam([3, 40, 12]))).toEqual([3, 40, 12]);
    expect(nameToParam([NAME_ADJECTIVES.length, 0])).toBe("");
    for (const text of ["", "3", "3-", "-40", "3-40-12-1", "a-b", "3.40", "3,40", " 3-40", "3-40 ", "-3-40", "99999-1", `${NAME_ADJECTIVES.length}-0`, "<b>3-40</b>", null, undefined, 3.4]) {
      expect(nameFromParam(text), String(text)).toBeNull();
    }
  });
});

describe("the deal", () => {
  it("offers three real names with no word used twice", () => {
    for (let player = 0; player < 200; player++) {
      for (let round = 0; round < 5; round++) {
        const names = dealNames(`device-${player}`, round);
        expect(names.length).toBe(NAMES_PER_ROUND);
        for (const parts of names) expect(isNameParts(parts)).toBe(true);
        expect(new Set(names.map((parts) => parts[0])).size).toBe(NAMES_PER_ROUND);
        expect(new Set(names.map((parts) => parts[1])).size).toBe(NAMES_PER_ROUND);
      }
    }
  });

  it("is the same for the same player and round, and different for the next round and the next player", () => {
    expect(dealNames("device-a", 4)).toEqual(dealNames("device-a", 4));
    expect(dealNames("device-a", 4)).not.toEqual(dealNames("device-a", 5));
    expect(dealNames("device-a", 4)).not.toEqual(dealNames("device-b", 4));
  });

  it("still deals when the seed or the round is missing or odd", () => {
    for (const [seed, round] of [[undefined, undefined], ["", 0], [null, -2], ["device-a", 2.7], ["device-a", "x"], ["device-a", Infinity]]) {
      const names = dealNames(seed, round);
      expect(names.length).toBe(NAMES_PER_ROUND);
      for (const parts of names) expect(isNameParts(parts)).toBe(true);
    }
  });

  it("gives a newcomer a real name, the same one each time, and spreads newcomers out", () => {
    expect(startingName("device-a")).toEqual(startingName("device-a"));
    const seen = new Set();
    for (let player = 0; player < 500; player++) {
      const parts = startingName(`device-${player}`);
      expect(isNameParts(parts)).toBe(true);
      seen.add(parts.join("."));
    }
    expect(seen.size).toBeGreaterThan(490);
  });
});
