import { createSeededRng } from "@/game/rng";
import { residentKey, residentsOn } from "@/chronicle/chronicle";
import { TASTES, itemsOn } from "@/chronicle/content";

// Gifts (docs/design/m3a-ground.md 5.2, milestone 3 step 3.7). PURE.
//
// What can be given, each with its tags; each person's tastes (two loved tags and one that puzzles them); and the
// verdict a gift gets. A loved gift warms faster, a puzzling one cools a little, anything else is liked. Tastes are
// never shown as a list: the Census Book notes a love in the margin once it is found, never a puzzle.

// What can be given in milestone 3, by the id it is held under: the garden's produce (the basket, by plant) and the
// provinces' souvenirs (Deliveries', one a day). `asset`: the model that turns on the plinth. Milestone 5 adds the
// rest (a fish's photo, a gnome sketch, a postcard...). APPEND ONLY: a gift id is filed in the Ledger. No prototype, so
// a name every object has ("constructor") is not a gift.
export const GIFTS = Object.freeze(Object.assign(Object.create(null), {
  tomato: Object.freeze({ from: "basket", tags: [], asset: "staked-tomato-crop-588b3d" }),
  turnip: Object.freeze({ from: "basket", tags: [], asset: "turnip-crop-a5b3b7" }),
  corn: Object.freeze({ from: "basket", tags: [], asset: "corn-crop-b71f2f" }),
  strawberry: Object.freeze({ from: "basket", tags: ["sweet"], asset: "strawberry-crop-6bec33" }),
  sunflower: Object.freeze({ from: "basket", tags: ["flowers"], asset: "sunflower-80ce15" }),
  pumpkin: Object.freeze({ from: "basket", tags: ["pie"], asset: "pumpkin-5f977e" }),
  // Deliveries' souvenirs (3.7): one a day, from the round's last founding province.
  cupcake: Object.freeze({ from: "souvenir", province: "fondant-hills", tags: ["sweet"], asset: "cupcake-827a79" }),
  "toy-windmill": Object.freeze({ from: "souvenir", province: "windmill-canton", tags: ["windmills"], asset: "windmill-3aad49" }),
  "flamingo-float": Object.freeze({ from: "souvenir", province: "pink-beak-atoll", tags: ["flamingos"], asset: "flamingo-pool-float-be0902" }),
  "moon-milk": Object.freeze({ from: "souvenir", province: "lunar-dairy", tags: ["moon"], asset: "milk-churn-895735" }),
  // The seed rounds' plants and the provinces' oddities (src/rpg/seeds.js, 2026-11-18).
  daisy: Object.freeze({ from: "basket", tags: ["flowers"], asset: "common-daisy-6b2004" }),
  dandelion: Object.freeze({ from: "basket", tags: ["flowers"], asset: "dandelion-ff19ee" }),
  clover: Object.freeze({ from: "basket", tags: [], asset: "white-clover-plant-6ed185" }),
  carrot: Object.freeze({ from: "basket", tags: [], asset: "carrot-1f7e61" }),
  broccoli: Object.freeze({ from: "basket", tags: [], asset: "broccoli-69c8b6" }),
  chilli: Object.freeze({ from: "basket", tags: [], asset: "chili-pepper-3d7469" }),
  marrow: Object.freeze({ from: "basket", tags: [], asset: "zucchini-6b2fbf" }),
  pinkcoral: Object.freeze({ from: "basket", tags: ["flamingos", "pond"], asset: "soft-coral-tree-450af0" }),
  sugarcurrant: Object.freeze({ from: "basket", tags: ["sweet", "pie"], asset: "berry-bush-ee4812" }),
  millwheat: Object.freeze({ from: "basket", tags: ["windmills"], asset: "wheat-crop-7e08e6" }),
  moonbonnet: Object.freeze({ from: "basket", tags: ["moon", "shiny"], asset: "glowing-bonnet-mushroom-13f518" }),
  // The Home & Garden counter's plants (2026-11-23): grown from bought seeds, given like the rest of the basket.
  wildflower: Object.freeze({ from: "basket", tags: ["flowers"], asset: "wildflower-plant-cf4279" }),
  meadowflower: Object.freeze({ from: "basket", tags: ["flowers"], asset: "wildflower-68d3a1" }),
  fescue: Object.freeze({ from: "basket", tags: [], asset: "meadow-grass-plant-7085e0" }),
  gooseberry: Object.freeze({ from: "basket", tags: ["pie"], asset: "berry-bush-ee4812" }),
  pricklypear: Object.freeze({ from: "basket", tags: [], asset: "prickly-pear-cactus-57e065" }),
  eggplant: Object.freeze({ from: "basket", tags: [], asset: "eggplant-0a3892" }),
  azalea: Object.freeze({ from: "basket", tags: ["flowers"], asset: "azalea-bush-7bb14d" }),
  bougainvillea: Object.freeze({ from: "basket", tags: ["flowers"], asset: "bougainvillea-cb4728" }),
  butterflybush: Object.freeze({ from: "basket", tags: ["flowers"], asset: "lineside-buddleia-36cd9a" }),
  fern: Object.freeze({ from: "basket", tags: [], asset: "fern-plant-1559b8" }),
  wheat: Object.freeze({ from: "basket", tags: [], asset: "wheat-plant-7f29a1" }),
  cattail: Object.freeze({ from: "basket", tags: [], asset: "cattail-reed-6abbb3" }),
  sagebrush: Object.freeze({ from: "basket", tags: [], asset: "sagebrush-700b03" }),
  taro: Object.freeze({ from: "basket", tags: [], asset: "taro-plant-8c0493" }),
  // The owner's garden oddities (2026-11-23): one model, by `kind` (`params`, for the plinth).
  tulip: Object.freeze({ from: "basket", tags: ["flowers", "windmills"], asset: "own-garden-oddities", params: Object.freeze({ kind: "tulip" }) }),
  radish: Object.freeze({ from: "basket", tags: [], asset: "own-garden-oddities", params: Object.freeze({ kind: "radish" }) }),
  teetree: Object.freeze({ from: "basket", tags: [], asset: "own-garden-oddities", params: Object.freeze({ kind: "tee-tree" }) }),
  // Odd Seeds (2026-11-23): picked and given like any crop.
  snowman: Object.freeze({ from: "basket", tags: [], asset: "snowman-18c02d" }),
  present: Object.freeze({ from: "basket", tags: [], asset: "big-wrapped-present-57b639" }),
  candycane: Object.freeze({ from: "basket", tags: ["sweet"], asset: "candy-cane-eb113b" }),
  gazingball: Object.freeze({ from: "basket", tags: ["shiny"], asset: "giant-lawn-ornament-ball-a92ef6" }),
  lollipop: Object.freeze({ from: "basket", tags: ["sweet"], asset: "lollipop-6b90e0" }),
  toadstool: Object.freeze({ from: "basket", tags: [], asset: "mushroom-679e55" }),
  cupcakeplant: Object.freeze({ from: "basket", tags: ["sweet"], asset: "cupcake-827a79" }),
  icecream: Object.freeze({ from: "basket", tags: ["sweet"], asset: "ice-cream-cone-9d3d4b" }),
  rubberduck: Object.freeze({ from: "basket", tags: ["pond"], asset: "rubber-duck-e41831" }),
  beachball: Object.freeze({ from: "basket", tags: [], asset: "beach-ball-4b2a9b" }),
  crystal: Object.freeze({ from: "basket", tags: ["shiny"], asset: "crystal-cluster-78f2d7" }),
  geode: Object.freeze({ from: "basket", tags: ["shiny"], asset: "mineral-geode-cluster-299927" }),
  puffball: Object.freeze({ from: "basket", tags: [], asset: "puffball-mushroom-3b1324" }),
  // Volume Two's cook-off (2026-11-23): the Atoll's pink pineapple, from the garden.
  pinkpineapple: Object.freeze({ from: "basket", tags: ["flamingos", "sweet"], asset: "pineapple-bb287a" }),
  // Volume Two's Long Table (m8 8): "Something from my garden", given to the East Miller by the invitation's choice and
  // logged as itself. `from: "story"`: never held, never offered at the plinth, and it takes nothing from the basket.
  "dish-garden": Object.freeze({ from: "story", tags: [], asset: "basket-of-produce-7420cf" }),
}));

const SOUVENIR_OF = Object.freeze(Object.fromEntries(Object.entries(GIFTS).filter(([, g]) => g.from === "souvenir").map(([id, g]) => [g.province, id])));

// The souvenir a finished round brings: from the last stop delivered (in the order they were delivered) in a founding
// province, or null (a round of the town and newer provinces only, or the prologue's).
export function souvenirFor(round) {
  if (!round || round.prologue || !Array.isArray(round.done)) return null;
  for (let i = round.done.length - 1; i >= 0; i--) {
    const stop = round.stops?.find((s) => s.n === round.done[i]);
    const target = stop?.target;
    if (target?.kind !== "poi" || typeof target.id !== "string") continue;
    const id = SOUVENIR_OF[target.id.split(":")[0]];
    if (id) return id;
  }
  return null;
}

// What the player holds to give, in GIFTS' order: [{ id, n }], each with n of at least 1. The basket's produce less
// what the gift log has given of it; the souvenirs kept less those given. `record` is the Ministry record.
export function giftsHeld(record) {
  const given = {};
  for (const gift of Object.values(record?.gifts || {})) given[gift] = (given[gift] || 0) + 1;
  const kept = {};
  for (const gift of Object.values(record?.souvenirs || {})) kept[gift] = (kept[gift] || 0) + 1;
  const basket = record?.garden?.basket || {};
  const out = [];
  for (const [id, gift] of Object.entries(GIFTS)) {
    const have = gift.from === "basket" ? Number(basket[id]) || 0 : kept[id] || 0;
    const n = Math.max(0, have - (given[id] || 0));
    if (n > 0) out.push({ id, n });
  }
  return out;
}

// Whether `person` has been given something on `day`.
export function givenToday(record, person, day) {
  return Boolean(record?.gifts && Object.hasOwn(record.gifts, `${day}|${person}`));
}

// Tastes written by hand for people the packs and chapters know well (the rest are dealt).
const BY_HAND = Object.freeze({
  "local:fondant-hills:head-judge": Object.freeze({ loves: ["sweet", "pie"], puzzle: "flamingos" }),
  "local:windmill-canton:west-miller": Object.freeze({ loves: ["windmills", "pie"], puzzle: "moon" }),
  "local:pink-beak-atoll:beach-warden": Object.freeze({ loves: ["flamingos", "flowers"], puzzle: "rain" }),
});

// The tags anyone can have a taste for: the Chronicle's TASTES as they stand.
export function tasteTags(day = "2026-11-16") {
  return itemsOn(TASTES, day);
}

// A person's tastes, `{ loves: [a, b], puzzle }`: a Chronicle resident's own (fixed when they arrived), else written by
// hand, else dealt once by their key (`regard|taste|<key>`): two loved and one puzzling, never overlapping.
export function tastesOf(personKey, { day = "2026-11-16" } = {}) {
  const key = String(personKey || "");
  if (BY_HAND[key]) return BY_HAND[key];
  if (key.startsWith("resident:")) {
    try {
      const resident = residentsOn(day).find((r) => residentKey(r.id) === key);
      if (resident?.likes?.length === 2 && resident.puzzle) return { loves: [...resident.likes], puzzle: resident.puzzle };
    } catch {
      // Not a resident today: dealt like anyone else.
    }
  }
  const tags = tasteTags(day);
  const rng = createSeededRng(`regard|taste|${key}`);
  const pick = (from) => from[Math.floor(rng() * from.length)];
  const a = pick(tags);
  const b = pick(tags.filter((t) => t !== a));
  const puzzle = pick(tags.filter((t) => t !== a && t !== b));
  return { loves: [a, b], puzzle };
}

export const VERDICTS = Object.freeze(["loved", "liked", "puzzled"]);

// What a person makes of a gift: "loved" if it carries a tag they love, "puzzled" if it carries the one that puzzles
// them (and none they love), else "liked". Produce with no tags is always liked, never loved.
export function verdictOf(tastes, giftId) {
  const tags = GIFTS[giftId]?.tags || [];
  if (tags.some((tag) => tastes?.loves?.includes(tag))) return "loved";
  if (tastes?.puzzle && tags.includes(tastes.puzzle)) return "puzzled";
  return "liked";
}

// The tag a loved gift showed them to love (for the Census Book's margin), or null.
export function lovedTag(tastes, giftId) {
  return (GIFTS[giftId]?.tags || []).find((tag) => tastes?.loves?.includes(tag)) || null;
}
