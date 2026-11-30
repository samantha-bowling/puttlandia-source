import { describe, expect, it } from "vitest";
import { TRANSLATIONS } from "@/lib/strings";

const EN = TRANSLATIONS.en;
import { COMPANION_KINDS } from "@/lib/companion-kinds";

// The owner's ruling (2026-11-18, confirmed 2026-11-25): no companion eats another kind on the catalogue. Sardines,
// worms and crickets are fine (none is a companion); a sausage is not while the pig is one.
// Each kind, with the words a food made of it would go by.
const WORDS = {
  dog: ["dog"],
  cat: ["cat"],
  rabbit: ["rabbit"],
  duck: ["duck"],
  hen: ["hen", "chicken"],
  "village-hen": ["hen", "chicken"],
  goat: ["goat"],
  "moon-cow": ["cow", "beef", "veal"],
  lamb: ["lamb", "mutton"],
  "hill-sheep": ["sheep", "mutton"],
  "atoll-gull": ["gull"],
  "canton-pigeon": ["pigeon"],
  "royal-hart": ["hart", "venison"],
  "royal-owl": ["owl"],
  pig: ["pig", "pork", "ham", "bacon", "sausage", "sausages", "gammon"],
  penguin: ["penguin"],
  crow: ["crow"],
  frog: ["frog", "frogs"],
  "giant-frog": ["frog", "frogs"],
  snail: ["snail", "snails", "escargot"],
  "turbo-snail": ["snail", "snails"],
  ox: ["ox", "oxtail", "beef"],
  ibex: ["ibex"],
  parrot: ["parrot"],
  "mountain-hare": ["hare"],
  rat: ["rat", "rats"],
  fox: ["fox"],
  "hermit-crab": ["crab", "crabs"],
  "shore-crab": ["crab", "crabs"],
  "reef-crab": ["crab", "crabs"],
  "sea-turtle": ["turtle"],
  tortoise: ["tortoise"],
  koi: ["koi", "carp"],
  "spectral-stag": ["stag", "venison"],
  mallard: ["mallard", "duck"],
  raccoon: ["raccoon"],
  camel: ["camel"],
  reindeer: ["reindeer", "venison"],
  swan: ["swan"],
  stork: ["stork"],
  puffin: ["puffin"],
  hedgehog: ["hedgehog"],
};

const escape = (word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

describe("companion food", () => {
  it("no companion is fed another kind on the catalogue", () => {
    const onCatalogue = new Set(COMPANION_KINDS.map((kind) => kind.id));
    const words = [...new Set(Object.entries(WORDS).filter(([id]) => onCatalogue.has(id)).flatMap(([, list]) => list))];
    const pattern = new RegExp(`\\b(${words.map(escape).join("|")})\\b`, "i");
    const eaten = Object.entries(EN)
      .filter(([key]) => /^comp_.+_feed_/.test(key))
      .filter(([, line]) => typeof line === "string" && pattern.test(line))
      // Foods named for who eats them, not what they are made of: a dog biscuit, reindeer moss, sheep nuts.
      .filter(([, line]) => !/\b(dog biscuit|reindeer moss|hedgehog kibble|sheep nuts)\b/i.test(line));
    expect(eaten).toEqual([]);
  });

  it("knows every kind on the catalogue that a food could be made of", () => {
    // A new kind joins WORDS (or is listed here as one no food is named after) when it joins the catalogue.
    const named = new Set([
      ...Object.keys(WORDS),
      "xolo",
      "crystal-dragonling",
      "red-fire-dragonling",
      "purple-flame-dragonling",
      "green-gas-dragonling",
      "royal-elephant",
      "royal-giraffe",
      "compsognathus",
      "pteranodon",
      "ankylosaurus",
      "parasaurolophus",
      "stegosaurus",
      "dachshund",
      "red-panda",
      "bulldog",
      "station-terrier",
    ]);
    expect(COMPANION_KINDS.map((kind) => kind.id).filter((id) => !named.has(id))).toEqual([]);
  });
});
