// The companion pool (docs/companions.md, the Companion Contract; docs/rpg-design.md 12.2). APPEND ONLY: an entry's id,
// once released, is never changed or reused; a retired kind moves to RETIRED_COMPANIONS and a player who has one keeps
// it. The same goes for each kind's coats, its care choices, and the names on file.
//
// Milestone 2 (step 2.7) opens the Common tier: the five home animals Polyfork has, rigged (Walk is Polyfork's own
// procedural gait, walk.mjs; sitting, sleeping and the happy hop are posed from the named joints, as the contract's
// rule 3 allows). Sizes are companion size: the longest side in metres, whatever the species' real size.
//
// Each kind:
//   asset     the Polyfork asset id
//   class     "home" (home animals), "provincial", "fantasy"
//   tier      "common" | "eccentric" | "provincial" | "royal" | "fantasy" (milestone 6: opened by src/rpg/unlocks.js,
//             companions:<tier>, or companion:provincial:<province>; a Provincial, Royal or fantasy kind is one per
//             household); or "story" (milestone 8): opened by a story mark, never by a grade, never among the Register
//             of Kinds' tiers to choose from and never dealt. It arrives by its story (Volume Two's mallard)
//   opens     a story kind's { story: "<mark>" }, the Ledger's story mark it arrives with; only a story kind has one
//   province  a Provincial kind's province id (it matches that province's pack, src/rpg/provinces/index.js)
//   steward   an Eccentric kind's steward's remark on its entry card (a string key), optional
//   pedigree  a Provincial kind's { sire, dam } on its certificate (string keys), optional
//   size      the longest side on the ground, in metres
//   home      where in the garden it lives, optional: "pond" (the koi: it swims, and never walks the lawn), "ring" (the
//             spectral stag: a ring of mushrooms on the lawn, by day; the garden, from dusk to dawn)
//   voice     what it says in a bubble, by mood: { hello, glad, polite } (string keys)
//   coats     the coats it is offered in: { id, word (its name on the form: "golden"), params } (the model's own knobs)
//   lines     the three things the form says about one waiting in the garden (string keys)
//   care      for each way of caring (CARE_WAYS), the three choices: { id, label, thing } (string keys: the button,
//             and the thing in a sentence, "the sardine")
//   standIn   the colours of its stand-in, drawn from primitives until the model arrives
//
// Names are dealt from NAMES (string keys `compName_<id>`), the same for every kind.

export const CARE_WAYS = Object.freeze(["feed", "brush", "play"]);

const choices = (kind, way, ids) => ids.map((id) => ({ id, label: `comp_${kind}_${way}_${id}`, thing: `comp_${kind}_${way}_${id}_thing` }));

// A lamb on the sheep model: a bigger head, longer legs, bigger ears, a thinner fleece, head up.
// A young hart on the deer model: smaller, the antlers at their least, longer in the leg, a bigger head and ears.
const HART = Object.freeze({ withers: 0.85, antlers: 0.8, legs: 1.05, head: 1.08, ears: 1.12, build: 0.5, neck: 1.0, crest: 0.8 });
// The Crown's owl: a fuller breast, a little more head, well-feathered legs.
const OWL = Object.freeze({ build: 0.6, headSize: 1.05, legBuild: 1.1 });
// A racing pigeon on the town pigeon's model: a fuller breast and crop, a longer tail.
const PIGEON = Object.freeze({ build: 0.6, neck: 0.6, headSize: 0.5, tailLength: 0.55 });
// The Lost Property's terrier: square, wiry, ears pricked, a short tail carried high.
const TERRIER = Object.freeze({ withers: 0.4, build: 0.85, length: 0.9, legs: 0.9, crest: 0.5, muzzle: 1.05, ears: 0.8, tail: 0.6 });
const LAMB = Object.freeze({ head: 1.1, legs: 1.1, build: 0.45, ears: 1.12, crest: 0.6, neck: 0.95, tail: 1.1 });

// The Provincial companions of the dealt provinces (2026-11-23; the owner's boards "Provincial Companions" and
// "Companion Coats"). Three are a model reshaped by the game (src/game/companion-shape.js), its shape riding in each
// coat's params beside the model's own knobs.
// The dog with short legs and dropped ears: its legs a little over half as long, its ears longer and folded down.
const DACHSHUND = Object.freeze({ withers: 0.35, build: 0.9, length: 1.15, legs: 0.85, crest: 0.3, muzzle: 1.15, ears: 1.15, tail: 0.2, shape: { bones: { LeftFrontUpLeg: [1, 0.72, 1], RightFrontUpLeg: [1, 0.72, 1], LeftHindUpLeg: [1, 0.72, 1], RightHindUpLeg: [1, 0.72, 1], LeftFrontLeg: [1.1, 0.7, 1.1], RightFrontLeg: [1.1, 0.7, 1.1], LeftHindLeg: [1.1, 0.75, 1.1], RightHindLeg: [1.1, 0.75, 1.1], LeftEar: [1.3, 1.2, 1.3], RightEar: [1.3, 1.2, 1.3] }, turn: { LeftEar: [1.9, 0, 0], RightEar: [1.9, 0, 0] } } });
// The duck with a long neck curved back and the head bowed forward (the head scaled back so only the neck grows), on
// shorter legs.
const SWAN = Object.freeze({ build: 0.35, neck: 1, headSize: 0.9, billLength: 1.15, billWidth: 0.85, tailLength: 1.15, curl: 0.7, shape: { bones: { Neck: [0.85, 2.2, 0.85], Head: [1.18, 0.45, 1.18], LeftUpLeg: [1, 0.7, 1], RightUpLeg: [1, 0.7, 1] }, turn: { Neck: [-0.35, 0, 0], Head: [0.5, 0, 0] } } });
// The duck with a body a quarter bigger, a long neck, long legs and a bill three times as long (owner, 2026-11-23).
const STORK = Object.freeze({ build: 0.9, neck: 1, headSize: 0.9, billLength: 1.15, billWidth: 0.85, tailLength: 1.15, curl: 0.7 });
const STORK_SHAPE = Object.freeze({ bones: { Spine: [1.25, 1.25, 1.25], Neck: [0.64, 1.6, 0.64], Head: [1.2, 0.5, 1.2], LeftUpLeg: [0.8, 2.2, 0.8], RightUpLeg: [0.8, 2.2, 0.8] } });
// Its bill is its coat's own colour, so each coat names it for the shape to find. A bird model's bill goes to it as a
// number: a hex string builds broken geometry (the atoll gull's lesson).
const storkShape = (bill) => ({ ...STORK_SHAPE, bill: { colour: bill, length: 3 } });
// Far Shore's puffin: the penguin with a bigger head and a deep, wedge-shaped bill (the owner's board "Companion Coats",
// 2026-11-23), smaller and rounder. Its bill is its coat's own colour, handed to the model as a number.
const PUFFIN = Object.freeze({ build: 0.6, headSize: 1.1, billLength: 0.9, flipperLength: 0.85, tailLength: 0.8, footSize: 1.1, crownPatch: 0 });
const puffinShape = (bill) => ({ bones: { Head: [1.15, 1.15, 1.15] }, bill: { colour: bill, length: 1.15, depth: 2.4 } });

export const COMPANION_POOL = Object.freeze([
  {
    id: "dog",
    asset: "dog-base",
    class: "home",
    tier: "common",
    size: 0.9,
    voice: { hello: "compSay_dog_hello", glad: "compSay_dog_glad", polite: "compSay_dog_polite" },
    coats: [
      { id: "golden", word: "compCoat_golden", params: { coat: "#C98B3E", white: "#F6EEDC", tan: "#A86A2E", inner: "#E7B98A" } },
      { id: "blackwhite", word: "compCoat_blackwhite", params: {} },
      { id: "red", word: "compCoat_red", params: { coat: "#8E4A2B", white: "#F6EEDC", tan: "#C27A45", inner: "#D69A6E" } },
      { id: "merle", word: "compCoat_merle", params: { coat: "#6F7884", white: "#F4F1EA", tan: "#B98A5A", inner: "#C9A27A" } },
    ],
    lines: ["compLine_dog_1", "compLine_dog_2", "compLine_dog_3"],
    care: {
      feed: choices("dog", "feed", ["biscuit", "carrot", "sardine"]),
      brush: choices("dog", "brush", ["ears", "tummy", "back"]),
      play: choices("dog", "play", ["fetch", "tug", "bubbles"]),
    },
    standIn: { body: "#C98B3E", light: "#F6EEDC" },
  },
  {
    id: "cat",
    asset: "cat-base",
    class: "home",
    tier: "common",
    size: 0.72,
    voice: { hello: "compSay_cat_hello", glad: "compSay_cat_glad", polite: "compSay_cat_polite" },
    coats: [
      { id: "ginger", word: "compCoat_ginger", params: { colorway: "ginger", coat: "#C18B58", belly: "#EBDAC0", eye: "#97AC86", lid: "#8B6748", pupil: "#435845" } },
      { id: "grey", word: "compCoat_grey", params: { colorway: "grey", coat: "#727982", belly: "#D5D4D0", eye: "#A9B595", lid: "#555A60", pupil: "#455146" } },
      { id: "black", word: "compCoat_black", params: { colorway: "black", coat: "#343438", belly: "#444348", nose: "#665056", eye: "#C4B86E", lid: "#26272A", pupil: "#5A5433" } },
      { id: "tabby", word: "compCoat_tabby", params: { colorway: "bicolor" } },
    ],
    lines: ["compLine_cat_1", "compLine_cat_2", "compLine_cat_3"],
    care: {
      feed: choices("cat", "feed", ["sardine", "cream", "kibble"]),
      brush: choices("cat", "brush", ["chin", "cheeks", "back"]),
      play: choices("cat", "play", ["string", "box", "feather"]),
    },
    standIn: { body: "#C18B58", light: "#EBDAC0" },
  },
  {
    id: "rabbit",
    asset: "rabbit-base",
    class: "home",
    tier: "common",
    size: 0.62,
    voice: { hello: "compSay_rabbit_hello", glad: "compSay_rabbit_glad", polite: "compSay_rabbit_polite" },
    coats: [
      { id: "brown", word: "compCoat_brown", params: {} },
      { id: "white", word: "compCoat_white", params: { coat: "#EFEBE3", pale: "#FFFFFF", ring: "#E8E2D6", inner: "#E2B4B4" } },
      { id: "grey", word: "compCoat_grey", params: { coat: "#8A8C90", pale: "#E4E3E0", ring: "#C9C9C6" } },
      { id: "cinnamon", word: "compCoat_cinnamon", params: { coat: "#B07A4E", pale: "#EADBC6", ring: "#D9C0A0" } },
    ],
    lines: ["compLine_rabbit_1", "compLine_rabbit_2", "compLine_rabbit_3"],
    care: {
      feed: choices("rabbit", "feed", ["carrot", "dandelion", "apple"]),
      brush: choices("rabbit", "brush", ["ears", "cheeks", "back"]),
      play: choices("rabbit", "play", ["tunnel", "chase", "hop"]),
    },
    standIn: { body: "#998D7D", light: "#E6E2DA" },
  },
  {
    id: "duck",
    asset: "duck-base",
    class: "home",
    tier: "common",
    size: 0.62,
    voice: { hello: "compSay_duck_hello", glad: "compSay_duck_glad", polite: "compSay_duck_polite" },
    coats: [
      { id: "buff", word: "compCoat_buff", params: {} },
      { id: "white", word: "compCoat_white", params: { plumage: "#F4F1EA", wing: "#ECE8DE" } },
      { id: "grey", word: "compCoat_grey", params: { plumage: "#A7AAAD", wing: "#8F9397" } },
    ],
    lines: ["compLine_duck_1", "compLine_duck_2", "compLine_duck_3"],
    care: {
      feed: choices("duck", "feed", ["peas", "oats", "lettuce"]),
      brush: choices("duck", "brush", ["neck", "wings", "tail"]),
      play: choices("duck", "play", ["splash", "puddle", "parade"]),
    },
    standIn: { body: "#E9D6AA", light: "#E7741B" },
  },
  {
    id: "hen",
    asset: "chicken-base",
    class: "home",
    tier: "common",
    size: 0.6,
    voice: { hello: "compSay_hen_hello", glad: "compSay_hen_glad", polite: "compSay_hen_polite" },
    coats: [
      { id: "buff", word: "compCoat_buff", params: {} },
      { id: "brown", word: "compCoat_brown", params: { plumage: "#8A5A34", wing: "#7A4E2C", tail: "#3E2A1E" } },
      { id: "black", word: "compCoat_black", params: { plumage: "#2E2C2E", wing: "#272528", tail: "#1E1C1E" } },
    ],
    lines: ["compLine_hen_1", "compLine_hen_2", "compLine_hen_3"],
    care: {
      feed: choices("hen", "feed", ["corn", "worm", "seeds"]),
      brush: choices("hen", "brush", ["neck", "wings", "comb"]),
      play: choices("hen", "play", ["scratch", "dustbath", "chase"]),
    },
    standIn: { body: "#E6D5AB", light: "#CA2219" },
  },
  // Milestone 6, step 6.10: the Common tier's two new breeds (the owner's catalogue, planning doc companion-catalogue).
  // Same rigs as the collie and the hen (the same named joints), so every pose and the garden's gait fit as they are.
  {
    id: "xolo",
    asset: "xoloitzcuintli-1cd7c8",
    class: "home",
    tier: "common",
    size: 0.85,
    voice: { hello: "compSay_xolo_hello", glad: "compSay_xolo_glad", polite: "compSay_xolo_polite" },
    coats: [
      { id: "slate", word: "compCoat_slate", params: { vigil: "before" } },
      // The id "marigold" is kept (rule 5); the coat is plain fawn now, with no garland (owner, 2026-11-18: no Día de
      // Muertos in the game, so every coat sets vigil "before", the kit's no-garland choice).
      { id: "marigold", word: "compCoat_fawn", params: { coat: "#9C8878", tan: "#B99172", white: "#C4B2A6", vigil: "before" } },
      { id: "bronze", word: "compCoat_bronze", params: { coat: "#6E5A4A", tan: "#A9805C", white: "#B79E8E", vigil: "before" } },
      { id: "ink", word: "compCoat_ink", params: { coat: "#3A3634", tan: "#5E4A3C", white: "#8E7F77", vigil: "before" } },
    ],
    lines: ["compLine_xolo_1", "compLine_xolo_2", "compLine_xolo_3"],
    // Choice ids are kept (rule 5) though their words changed on 2026-11-18: "chicken" is a dog biscuit (no companion
    // eats another kind on the catalogue), "panDulce" is green beans and "marigolds" is the hunt for a sunny spot.
    care: {
      feed: choices("xolo", "feed", ["chicken", "squash", "panDulce"]),
      brush: choices("xolo", "brush", ["balm", "ears", "wrinkles"]),
      play: choices("xolo", "play", ["fetch", "marigolds", "zoomies"]),
    },
    standIn: { body: "#7A736B", light: "#AC9A8F" },
  },
  {
    id: "village-hen",
    asset: "village-chicken-9ba715",
    class: "home",
    tier: "common",
    size: 0.5,
    voice: { hello: "compSay_village-hen_hello", glad: "compSay_village-hen_glad", polite: "compSay_village-hen_polite" },
    coats: [
      { id: "buff", word: "compCoat_buff", params: { colorway: "buff-hen" } },
      { id: "leghorn", word: "compCoat_leghorn", params: { colorway: "white-leghorn" } },
      { id: "slate", word: "compCoat_slate", params: { colorway: "slate-grey" } },
      { id: "black", word: "compCoat_black", params: { colorway: "black-cockerel" } },
    ],
    lines: ["compLine_village-hen_1", "compLine_village-hen_2", "compLine_village-hen_3"],
    care: {
      feed: choices("village-hen", "feed", ["corn", "crust", "grubs"]),
      brush: choices("village-hen", "brush", ["neck", "wings", "tail"]),
      play: choices("village-hen", "play", ["leaf", "dustbath", "perch"]),
    },
    standIn: { body: "#BDAA93", light: "#A55C4F" },
  },
  // The Eccentric tier opens with the goat (Grade 5; its entry card's steward has opinions). Same rig as the collie.
  {
    id: "goat",
    asset: "goat-base",
    class: "home",
    tier: "eccentric",
    size: 0.85,
    voice: { hello: "compSay_goat_hello", glad: "compSay_goat_glad", polite: "compSay_goat_polite" },
    coats: [
      { id: "cream", word: "compCoat_cream", params: {} },
      { id: "toggenburg", word: "compCoat_toggenburg", params: { coat: "#8A6A4A", stocking: "#E8DCC4", nose: "#E8DCC4", udder: "#8A6A4A" } },
      { id: "saanen", word: "compCoat_saanen", params: { coat: "#F3EFE6", stocking: "#E6DDCB", horn: "#B9A88A", udder: "#E6DDCB" } },
      { id: "nubian", word: "compCoat_nubian", params: { coat: "#3B2C22", stocking: "#8A5A38", nose: "#8A5A38", udder: "#3B2C22", ears: 1.4 } },
    ],
    lines: ["compLine_goat_1", "compLine_goat_2", "compLine_goat_3"],
    care: {
      feed: choices("goat", "feed", ["hay", "apple", "hat"]),
      brush: choices("goat", "brush", ["beard", "horns", "back"]),
      play: choices("goat", "play", ["climb", "headbutt", "chase"]),
    },
    steward: "compSteward_goat",
    standIn: { body: "#E6D6AF", light: "#715434" },
  },
  // The Provincial tier opens with Lunar Dairy's moon cow (Freeholder of Lunar Dairy): a bred miniature of the cows
  // that graze there (the same model, its own entry). One per household. Same rig as the collie.
  {
    id: "moon-cow",
    asset: "cow-base",
    class: "provincial",
    tier: "provincial",
    province: "lunar-dairy",
    size: 1.0,
    voice: { hello: "compSay_moon-cow_hello", glad: "compSay_moon-cow_glad", polite: "compSay_moon-cow_polite" },
    coats: [
      { id: "silver", word: "compCoat_moonSilver", params: { coat: "#DCE0EA", patch: "#6B7090", muzzle: "#C9B3C9", legs: 0.8, head: 1.15, udder: 0.4 } },
      { id: "crater", word: "compCoat_crater", params: { coat: "#B9BCC6", patch: "#3E4256", muzzle: "#A99AA8", legs: 0.8, head: 1.15, udder: 0.4 } },
      { id: "midnight", word: "compCoat_midnight", params: { coat: "#2E3150", patch: "#E6E2F0", muzzle: "#8E7FA0", horn: "#E8E1C8", legs: 0.8, head: 1.15, udder: 0.4 } },
      { id: "dairy", word: "compCoat_dairy", params: { legs: 0.8, head: 1.15, udder: 0.4 } },
    ],
    lines: ["compLine_moon-cow_1", "compLine_moon-cow_2", "compLine_moon-cow_3"],
    care: {
      feed: choices("moon-cow", "feed", ["clover", "moonpie", "starhay"]),
      brush: choices("moon-cow", "brush", ["flank", "forelock", "tail"]),
      play: choices("moon-cow", "play", ["moonwalk", "bell", "stars"]),
    },
    pedigree: { sire: "compPedigreeSire_moon-cow", dam: "compPedigreeDam_moon-cow" },
    standIn: { body: "#DCE0EA", light: "#6B7090" },
  },
  // Fondant Hills' lamb (Freeholder of Fondant Hills): a spring lamb from the sugar pastures, on the sheep's own model
  // with a lamb's proportions (bigger head, longer legs, a thinner fleece). One per household.
  {
    id: "lamb",
    asset: "sheep-base",
    class: "provincial",
    tier: "provincial",
    province: "fondant-hills",
    size: 0.75,
    voice: { hello: "compSay_lamb_hello", glad: "compSay_lamb_glad", polite: "compSay_lamb_polite" },
    coats: [
      { id: "candyfloss", word: "compCoat_candyfloss", params: { coat: "#F4C6D6", face: "#6B3A4A", ...LAMB } },
      { id: "meringue", word: "compCoat_meringue", params: { coat: "#F7F3EC", face: "#3A2A22", ...LAMB } },
      { id: "toffee", word: "compCoat_toffee", params: { coat: "#D9A86C", face: "#4A2E1A", ...LAMB } },
      { id: "spring", word: "compCoat_spring", params: { ...LAMB } },
    ],
    lines: ["compLine_lamb_1", "compLine_lamb_2", "compLine_lamb_3"],
    care: {
      feed: choices("lamb", "feed", ["clover", "sugarbeet", "bottle"]),
      brush: choices("lamb", "brush", ["fleece", "ears", "tail"]),
      play: choices("lamb", "play", ["pronk", "chase", "bow"]),
    },
    pedigree: { sire: "compPedigreeSire_lamb", dam: "compPedigreeDam_lamb" },
    standIn: { body: "#F4C6D6", light: "#6B3A4A" },
  },
  // Pink-Beak Atoll's gull (Freeholder of Pink-Beak Atoll): a herring gull that has been issued the atoll's pink beak,
  // and wears it with total conviction. One per household. The bill goes to the model as a number: this model builds
  // broken geometry from a hex string for `bill` (any other colour is fine as a string).
  {
    id: "atoll-gull",
    asset: "herring-gull-base",
    class: "provincial",
    tier: "provincial",
    province: "pink-beak-atoll",
    size: 0.6,
    voice: { hello: "compSay_atoll-gull_hello", glad: "compSay_atoll-gull_glad", polite: "compSay_atoll-gull_polite" },
    coats: [
      { id: "pink-beak", word: "compCoat_pink-beak", params: { bill: 0xe8608a, neck: 0.7 } },
      { id: "sunburn", word: "compCoat_sunburn", params: { plumage: "#F7E4DA", mantle: "#B09A98", bill: 0xe8608a, neck: 0.7 } },
      { id: "storm", word: "compCoat_storm", params: { mantle: "#6A7078", bill: 0xe8608a, neck: 0.7, build: 0.7 } },
      { id: "regulation", word: "compCoat_regulation", params: { neck: 0.7 } },
    ],
    lines: ["compLine_atoll-gull_1", "compLine_atoll-gull_2", "compLine_atoll-gull_3"],
    care: {
      feed: choices("atoll-gull", "feed", ["chips", "sprat", "ice"]),
      brush: choices("atoll-gull", "brush", ["wings", "beak", "feet"]),
      play: choices("atoll-gull", "play", ["wave", "bucket", "ovation"]),
    },
    pedigree: { sire: "compPedigreeSire_atoll-gull", dam: "compPedigreeDam_atoll-gull" },
    standIn: { body: "#F0F3F7", light: "#E8608A" },
  },
  // Windmill Canton's pigeon (Freeholder of Windmill Canton): a racing pigeon from the mill lofts, which bows to everyone
  // it meets, as the Canton expects. One per household. A little fuller in the breast and crop than the town pigeon.
  {
    id: "canton-pigeon",
    asset: "pigeon-base",
    class: "provincial",
    tier: "provincial",
    province: "windmill-canton",
    size: 0.45,
    voice: { hello: "compSay_canton-pigeon_hello", glad: "compSay_canton-pigeon_glad", polite: "compSay_canton-pigeon_polite" },
    coats: [
      { id: "canton-blue", word: "compCoat_canton-blue", params: { plumage: "#7F8BA8", head: "#6F7A98", wing: "#9AA7C6", bar: "#2A3F8F", flight: "#3A4A78", rump: "#A9B3CC", ...PIGEON } },
      { id: "flour", word: "compCoat_flour", params: { plumage: "#EFEBE3", head: "#F4F1EA", green: "#D9DDD2", sheen: "#E2D9E0", wine: "#EBDCD6", breast: "#F2ECE4", belly: "#E6DFD5", wing: "#F7F4EE", bar: "#D8D0C2", flight: "#CFC7B9", rump: "#F4F0E8", ...PIGEON } },
      { id: "tulip", word: "compCoat_tulip", params: { plumage: "#9E5A50", head: "#8E4A42", wine: "#B8524A", breast: "#B86A5A", wing: "#C98A7A", bar: "#7A2E28", ...PIGEON } },
      { id: "town-grey", word: "compCoat_town-grey", params: { ...PIGEON } },
    ],
    lines: ["compLine_canton-pigeon_1", "compLine_canton-pigeon_2", "compLine_canton-pigeon_3"],
    care: {
      feed: choices("canton-pigeon", "feed", ["peas", "crumbs", "corn"]),
      brush: choices("canton-pigeon", "brush", ["flour", "sheen", "ring"]),
      play: choices("canton-pigeon", "play", ["bow", "homing", "sails"]),
    },
    pedigree: { sire: "compPedigreeSire_canton-pigeon", dam: "compPedigreeDam_canton-pigeon" },
    standIn: { body: "#7F8BA8", light: "#2A3F8F" },
  },
  // The first Royal kind (Grade 15), by Royal Warrant at the Records Office: a young hart. The deer model keeps its
  // antlers (0.8 is their least), so it is a young stag rather than a fawn; the white hart is a real royal badge. One
  // per household.
  {
    id: "royal-hart",
    asset: "deer-base",
    class: "home",
    tier: "royal",
    size: 1.0,
    voice: { hello: "compSay_royal-hart_hello", glad: "compSay_royal-hart_glad", polite: "compSay_royal-hart_polite" },
    coats: [
      { id: "white-hart", word: "compCoat_white-hart", params: { coat: "#F4F1EA", cream: "#FFFFFF", rump: "#FFFFFF", antler: "#E8C766", inner: "#F2D9D2", ...HART } },
      { id: "red-hart", word: "compCoat_red-hart", params: { coat: "#9C5A32", cream: "#E8CFA8", antler: "#D9B07A", ...HART } },
      { id: "dappled", word: "compCoat_dappled", params: { coat: "#B07A48", cream: "#F0DDBA", rump: "#F6E8CC", ...HART } },
      { id: "park-fallow", word: "compCoat_park-fallow", params: { ...HART } },
    ],
    lines: ["compLine_royal-hart_1", "compLine_royal-hart_2", "compLine_royal-hart_3"],
    care: {
      feed: choices("royal-hart", "feed", ["apple", "acorns", "oats"]),
      brush: choices("royal-hart", "brush", ["coat", "antlers", "ears"]),
      play: choices("royal-hart", "play", ["procession", "hide", "bow"]),
    },
    standIn: { body: "#F4F1EA", light: "#E8C766" },
  },
  // The second Royal kind (Grade 15), by Royal Warrant: the Crown's owl, keeper of the night archive. With the hart,
  // the warrant is a choice of two. One per household. (The owl is Royal only: the owner kept it out of Eccentric.)
  {
    id: "royal-owl",
    asset: "owl-base",
    class: "home",
    tier: "royal",
    size: 0.5,
    voice: { hello: "compSay_royal-owl_hello", glad: "compSay_royal-owl_glad", polite: "compSay_royal-owl_polite" },
    coats: [
      { id: "ermine", word: "compCoat_ermine", params: { disc: "#FFFFFF", tawny: "#F4F1EA", rim: "#2E2C2E", plumage: "#F4F1EA", buff: "#FFFFFF", cream: "#FFFFFF", spot: "#FFFFFF", dark: "#1E1C1E", streaks: 0.9, spots: 0.4, ...OWL } },
      { id: "gilt", word: "compCoat_gilt", params: { disc: "#FFF1C8", tawny: "#E0B24A", rim: "#9C6A1E", plumage: "#B8862E", buff: "#F0CC70", cream: "#FBE3A4", spot: "#FFF1C8", iris: "#FFC533", ...OWL } },
      { id: "midnight", word: "compCoat_midnight", params: { disc: "#C9C4D8", tawny: "#5A5470", rim: "#2A2640", plumage: "#3E3A52", buff: "#6E6888", cream: "#8A84A4", spot: "#C9C4D8", iris: "#FFC533", ...OWL } },
      { id: "tawny", word: "compCoat_tawny", params: { ...OWL } },
    ],
    lines: ["compLine_royal-owl_1", "compLine_royal-owl_2", "compLine_royal-owl_3"],
    care: {
      feed: choices("royal-owl", "feed", ["mouse", "moth", "biscuit"]),
      brush: choices("royal-owl", "brush", ["disc", "wings", "talons"]),
      play: choices("royal-owl", "play", ["turn", "lantern", "riddle"]),
    },
    standIn: { body: "#F4F1EA", light: "#2E2C2E" },
  },
  // The first fantasy kind (milestone 6, step 6.10): a crystal dragonling, by Letters Patent at the Post Office, found
  // asleep in a teacup on the shelf by the cottage door (owner, 2026-11-16). Earned by deep engagement only (a volume
  // finished, Freedom of a Province, or from milestone 7 a champion beaten), never priced; one coat, its own; one per
  // household. Gentle and small.
  {
    id: "crystal-dragonling",
    asset: "crystal-dragonling-base",
    class: "fantasy",
    tier: "fantasy",
    size: 0.4,
    voice: { hello: "compSay_crystal-dragonling_hello", glad: "compSay_crystal-dragonling_glad", polite: "compSay_crystal-dragonling_polite" },
    coats: [{ id: "crystal", word: "compCoat_crystal", params: {} }],
    lines: ["compLine_crystal-dragonling_1", "compLine_crystal-dragonling_2", "compLine_crystal-dragonling_3"],
    care: {
      feed: choices("crystal-dragonling", "feed", ["sugar", "honey", "dew"]),
      brush: choices("crystal-dragonling", "brush", ["crystals", "wings", "chin"]),
      play: choices("crystal-dragonling", "play", ["sunbeam", "spoon", "story"]),
    },
    standIn: { body: "#8697AE", light: "#4CCBCD" },
  },
  // Eccentric (Grade 5): the pig, Any Other Variety. Polite, clean, and better at the form than most applicants.
  {
    id: "pig",
    asset: "pig-base",
    class: "home",
    tier: "eccentric",
    size: 0.75,
    voice: { hello: "compSay_pig_hello", glad: "compSay_pig_glad", polite: "compSay_pig_polite" },
    coats: [
      { id: "pink", word: "compCoat_pink", params: {} },
      { id: "old-spot", word: "compCoat_old-spot", params: { coat: "#F2D3C8", patch: "#3A2E2A", snout: "#E8B8AC" } },
      { id: "berkshire", word: "compCoat_berkshire", params: { coat: "#2E2A2A", patch: "#F4EEE6", snout: "#E8C9C0", inner: "#6A4A44" } },
      { id: "tamworth", word: "compCoat_tamworth", params: { coat: "#C46A3A", snout: "#D98A5E", inner: "#8A4A2E" } },
    ],
    lines: ["compLine_pig_1", "compLine_pig_2", "compLine_pig_3"],
    care: {
      feed: choices("pig", "feed", ["apple", "turnip", "acorns"]),
      brush: choices("pig", "brush", ["back", "ears", "belly"]),
      play: choices("pig", "play", ["truffle", "ball", "puddle"]),
    },
    steward: "compSteward_pig",
    standIn: { body: "#EFB1AA", light: "#765139" },
  },
  // Eccentric: the penguin. Dressed for dinner at all hours; walks the garden like a waiter between tables.
  {
    id: "penguin",
    asset: "penguin-base",
    class: "home",
    tier: "eccentric",
    size: 0.6,
    voice: { hello: "compSay_penguin_hello", glad: "compSay_penguin_glad", polite: "compSay_penguin_polite" },
    coats: [
      { id: "dinner-jacket", word: "compCoat_dinner-jacket", params: {} },
      { id: "little-blue", word: "compCoat_little-blue", params: { plumage: "#5A7FB5", bill: 0x3a3a3c, feet: "#E8D8C8" } },
      { id: "gentoo", word: "compCoat_gentoo", params: { bill: 0xf05a28, feet: "#F07A30", crownPatch: 1 } },
      { id: "midnight-tails", word: "compCoat_midnight-tails", params: { plumage: "#1E1E22", undertail: "#2E2E34" } },
    ],
    lines: ["compLine_penguin_1", "compLine_penguin_2", "compLine_penguin_3"],
    care: {
      feed: choices("penguin", "feed", ["sprat", "ice", "sardines"]),
      brush: choices("penguin", "brush", ["flippers", "waistcoat", "feet"]),
      play: choices("penguin", "play", ["slide", "pebble", "waddle"]),
    },
    steward: "compSteward_penguin",
    standIn: { body: "#4A4A4B", light: "#F6F6F7" },
  },
  // Eccentric: the crow. Clever, a collector of small shiny things, and the garden's self-appointed auditor.
  // (Its beak goes to the model as a number, as the gull's bill does: a hex string there builds broken geometry.)
  {
    id: "crow",
    asset: "crow-base",
    class: "home",
    tier: "eccentric",
    size: 0.45,
    voice: { hello: "compSay_crow_hello", glad: "compSay_crow_glad", polite: "compSay_crow_polite" },
    coats: [
      { id: "carrion", word: "compCoat_carrion", params: {} },
      { id: "jackdaw", word: "compCoat_jackdaw", params: { plumage: "#3A3E48", sheen: "#6A7088", belly: "#4A4E58" } },
      { id: "hooded", word: "compCoat_hooded", params: { belly: "#9A9CA0", covert: "#8E9094", plumage: "#8E9094" } },
      { id: "white-crow", word: "compCoat_white-crow", params: { plumage: "#EDEAE4", belly: "#F4F1EA", sheen: "#E2DED6", covert: "#E8E4DC", flight: "#D8D4CC", beak: 0xe8c9a0 } },
    ],
    lines: ["compLine_crow_1", "compLine_crow_2", "compLine_crow_3"],
    care: {
      feed: choices("crow", "feed", ["crust", "peanut", "cheese"]),
      brush: choices("crow", "brush", ["wings", "sheen", "head"]),
      play: choices("crow", "play", ["shiny", "puzzle", "fetch"]),
    },
    steward: "compSteward_crow",
    standIn: { body: "#2F3440", light: "#5E656F" },
  },
  // Eccentric: the frog. Lives mostly by the pond; sits very still, then is somewhere else.
  // (Its colours are baked into the model, which ignores its colour knobs: its coats are its shape.)
  {
    id: "frog",
    asset: "frog-base",
    class: "home",
    tier: "eccentric",
    size: 0.32,
    voice: { hello: "compSay_frog_hello", glad: "compSay_frog_glad", polite: "compSay_frog_polite" },
    coats: [
      { id: "common", word: "compCoat_common", params: {} },
      { id: "goggle-eyed", word: "compCoat_goggle-eyed", params: { eyes: 1.2 } },
      { id: "stout", word: "compCoat_stout", params: { girth: 1.12, thighs: 1.15 } },
    ],
    lines: ["compLine_frog_1", "compLine_frog_2", "compLine_frog_3"],
    care: {
      feed: choices("frog", "feed", ["fly", "mealworm", "cricket"]),
      brush: choices("frog", "brush", ["mist", "lilypad", "shade"]),
      play: choices("frog", "play", ["hop", "splash", "chorus"]),
    },
    steward: "compSteward_frog",
    standIn: { body: "#7C9746", light: "#FCF2D2" },
  },
  // Eccentric: the snail. Enormous for a snail and in no hurry whatsoever. Leaves the path shining.
  {
    id: "snail",
    asset: "snail-base",
    class: "home",
    tier: "eccentric",
    size: 0.5,
    voice: { hello: "compSay_snail_hello", glad: "compSay_snail_glad", polite: "compSay_snail_polite" },
    coats: [
      { id: "garden-snail", word: "compCoat_garden-snail", params: {} },
      { id: "striped", word: "compCoat_striped", params: { shell: "#E8C860", band: "#5A3A20" } },
      { id: "rosy", word: "compCoat_rosy", params: { shell: "#E8A0A8", band: "#FFF0F2" } },
      { id: "dark-shell", word: "compCoat_dark-shell", params: { shell: "#5A3E2A", body: "#6E6A64" } },
    ],
    lines: ["compLine_snail_1", "compLine_snail_2", "compLine_snail_3"],
    care: {
      feed: choices("snail", "feed", ["lettuce", "cucumber", "strawberry"]),
      brush: choices("snail", "brush", ["shell", "rinse", "dew"]),
      play: choices("snail", "play", ["race", "stalks", "trail"]),
    },
    steward: "compSteward_snail",
    standIn: { body: "#B68D5F", light: "#96918B" },
  },
  // Eccentric: the ox, at companion size. Patient, enormous in spirit, and very fond of a gate to lean on.
  {
    id: "ox",
    asset: "ox-base",
    class: "home",
    tier: "eccentric",
    size: 0.95,
    voice: { hello: "compSay_ox_hello", glad: "compSay_ox_glad", polite: "compSay_ox_polite" },
    coats: [
      { id: "ox-grey", word: "compCoat_grey", params: {} },
      { id: "ruby-red", word: "compCoat_ruby-red", params: { coat: "#8A3A22", muzzle: "#C89A7A" } },
      { id: "white-park", word: "compCoat_white-park", params: { coat: "#EEE8DC", muzzle: "#2E2A28", horn: "#DCCCA8" } },
      { id: "ox-black", word: "compCoat_black", params: { coat: "#2A2624", muzzle: "#6A5A4E" } },
    ],
    lines: ["compLine_ox_1", "compLine_ox_2", "compLine_ox_3"],
    care: {
      feed: choices("ox", "feed", ["hay", "mangold", "oats"]),
      brush: choices("ox", "brush", ["flank", "horns", "forelock"]),
      play: choices("ox", "play", ["yoke", "lean", "bell"]),
    },
    steward: "compSteward_ox",
    standIn: { body: "#605A55", light: "#A8977F" },
  },
  // Eccentric: the alpine ibex. A mountain goat with grander horns and no fear of the shed roof.
  {
    id: "ibex",
    asset: "alpine-ibex-base",
    class: "home",
    tier: "eccentric",
    size: 0.8,
    voice: { hello: "compSay_ibex_hello", glad: "compSay_ibex_glad", polite: "compSay_ibex_polite" },
    coats: [
      { id: "alpine", word: "compCoat_alpine", params: {} },
      { id: "summer-ibex", word: "compCoat_summer-ibex", params: { coat: "#9A7E5E" } },
      { id: "winter-ibex", word: "compCoat_winter-ibex", params: { coat: "#5E524A", mantle: 1.2 } },
      { id: "pale-ibex", word: "compCoat_pale-ibex", params: { coat: "#C8B49A" } },
    ],
    lines: ["compLine_ibex_1", "compLine_ibex_2", "compLine_ibex_3"],
    care: {
      feed: choices("ibex", "feed", ["salt", "herbs", "pear"]),
      brush: choices("ibex", "brush", ["horns", "beard", "coat"]),
      play: choices("ibex", "play", ["climb", "leap", "summit"]),
    },
    steward: "compSteward_ibex",
    standIn: { body: "#7C6D63", light: "#F4F1EA" },
  },
  // Eccentric: the parrot. Bright, loud, and repeats exactly the wrong thing at exactly the wrong time.
  {
    id: "parrot",
    asset: "parrot-base",
    class: "home",
    tier: "eccentric",
    size: 0.55,
    voice: { hello: "compSay_parrot_hello", glad: "compSay_parrot_glad", polite: "compSay_parrot_polite" },
    coats: [
      { id: "amazon-green", word: "compCoat_amazon-green", params: {} },
      { id: "blue-and-gold", word: "compCoat_blue-and-gold", params: { plumage: "#2470C0", yellow: "#F0C020", red: "#2470C0" } },
      { id: "scarlet", word: "compCoat_scarlet", params: { plumage: "#D02A20", blue: "#2A5AB0", yellow: "#F0C030" } },
      { id: "african-grey", word: "compCoat_african-grey", params: { plumage: "#8A8C90", blue: "#8A8C90", yellow: "#8A8C90", red: "#C22A20" } },
    ],
    lines: ["compLine_parrot_1", "compLine_parrot_2", "compLine_parrot_3"],
    care: {
      feed: choices("parrot", "feed", ["seeds", "grape", "cracker"]),
      brush: choices("parrot", "brush", ["preen", "head", "tail"]),
      play: choices("parrot", "play", ["words", "dance", "bell"]),
    },
    steward: "compSteward_parrot",
    standIn: { body: "#4DAC28", light: "#E6C923" },
  },
  // Eccentric: the giant frog (a beelzebufo, at companion size). Round, armoured, and gentle as a cushion.
  // (Its colours are baked into the model, as the frog's are: its coats are its shape.)
  {
    id: "giant-frog",
    asset: "beelzebufo-giant-frog-29beae",
    class: "home",
    tier: "eccentric",
    size: 0.45,
    voice: { hello: "compSay_giant-frog_hello", glad: "compSay_giant-frog_glad", polite: "compSay_giant-frog_polite" },
    coats: [
      { id: "clay-frog", word: "compCoat_clay-frog", params: {} },
      { id: "horned", word: "compCoat_horned", params: { horns: 1.4, plates: 1.3 } },
      { id: "plump", word: "compCoat_plump", params: { girth: 1.1 } },
    ],
    lines: ["compLine_giant-frog_1", "compLine_giant-frog_2", "compLine_giant-frog_3"],
    care: {
      // The id is kept (rule 5); since 2026-11-18 "pie" is a few fat moths (no companion eats another kind on the catalogue).
      feed: choices("giant-frog", "feed", ["beetles", "pie", "worms"]),
      brush: choices("giant-frog", "brush", ["mist", "plates", "mud"]),
      play: choices("giant-frog", "play", ["sit", "splash", "croak"]),
    },
    steward: "compSteward_giant-frog",
    standIn: { body: "#8F784A", light: "#F4E1B0" },
  },
  // Eccentric: the turbo snail. A snail with ambitions. It laps the pond, given time, and it has time.
  {
    id: "turbo-snail",
    asset: "turbo-snail-6b500c",
    class: "home",
    tier: "eccentric",
    size: 0.5,
    voice: { hello: "compSay_turbo-snail_hello", glad: "compSay_turbo-snail_glad", polite: "compSay_turbo-snail_polite" },
    coats: [
      { id: "racing-red", word: "compCoat_racing-red", params: { shell: "#D0302A", band: "#F4F1EA" } },
      { id: "chequered", word: "compCoat_chequered", params: { shell: "#2A2A2A", band: "#F4F1EA" } },
      { id: "go-faster", word: "compCoat_go-faster", params: { shell: "#2A8A4A", band: "#F0C030" } },
    ],
    lines: ["compLine_turbo-snail_1", "compLine_turbo-snail_2", "compLine_turbo-snail_3"],
    care: {
      feed: choices("turbo-snail", "feed", ["lettuce", "carrot", "mushroom"]),
      brush: choices("turbo-snail", "brush", ["shell", "stripes", "rinse"]),
      play: choices("turbo-snail", "play", ["lap", "flag", "race"]),
    },
    steward: "compSteward_turbo-snail",
    standIn: { body: "#D0302A", light: "#96918B" },
  },
  // Eccentric: the mountain hare. Changes its coat with the seasons and its mind with the weather.
  {
    id: "mountain-hare",
    asset: "mountain-hare-base",
    class: "home",
    tier: "eccentric",
    size: 0.55,
    voice: { hello: "compSay_mountain-hare_hello", glad: "compSay_mountain-hare_glad", polite: "compSay_mountain-hare_polite" },
    coats: [
      { id: "winter-white", word: "compCoat_winter-white", params: {} },
      { id: "summer-brown", word: "compCoat_summer-brown", params: { coat: "#A08262", fleck: "#B89C7C", patches: "#8A6A4A" } },
      { id: "blue-hare", word: "compCoat_blue-hare", params: { coat: "#B8BCC2", fleck: "#CCD0D4", patches: "#A4A8AE" } },
    ],
    lines: ["compLine_mountain-hare_1", "compLine_mountain-hare_2", "compLine_mountain-hare_3"],
    care: {
      feed: choices("mountain-hare", "feed", ["clover", "heather", "carrot"]),
      brush: choices("mountain-hare", "brush", ["ears", "coat", "feet"]),
      play: choices("mountain-hare", "play", ["race", "box", "zigzag"]),
    },
    steward: "compSteward_mountain-hare",
    standIn: { body: "#F0F0EF", light: "#D9CDBC" },
  },
  // Eccentric: the rat. Clever, tidy, and much maligned. A fancy rat, as the shows have it.
  {
    id: "rat",
    asset: "rat-base",
    class: "home",
    tier: "eccentric",
    size: 0.4,
    voice: { hello: "compSay_rat_hello", glad: "compSay_rat_glad", polite: "compSay_rat_polite" },
    coats: [
      { id: "rat-black", word: "compCoat_black", params: {} },
      { id: "rat-white", word: "compCoat_white", params: { coat: "#F4F1EA", skin: "#E8B8B0", outer: "#E8DCD6" } },
      { id: "agouti", word: "compCoat_agouti", params: { coat: "#8A6A4A" } },
      { id: "rat-cinnamon", word: "compCoat_cinnamon", params: { coat: "#B07850" } },
    ],
    lines: ["compLine_rat_1", "compLine_rat_2", "compLine_rat_3"],
    care: {
      feed: choices("rat", "feed", ["cheese", "pea", "biscuit"]),
      brush: choices("rat", "brush", ["whiskers", "ears", "tail"]),
      play: choices("rat", "play", ["maze", "hide", "tunnel"]),
    },
    steward: "compSteward_rat",
    standIn: { body: "#292D30", light: "#806763" },
  },
  // Eccentric: the fox. A garden fox, well fed and well mannered, who keeps clear of the hens on principle.
  {
    id: "fox",
    asset: "fox-base",
    class: "home",
    tier: "eccentric",
    size: 0.75,
    voice: { hello: "compSay_fox_hello", glad: "compSay_fox_glad", polite: "compSay_fox_polite" },
    coats: [
      { id: "red-fox", word: "compCoat_red", params: {} },
      { id: "silver-fox", word: "compCoat_silver-fox", params: { coat: "#4A4C52", cream: "#D8D8DA" } },
      { id: "arctic", word: "compCoat_arctic", params: { coat: "#F2F0EC", dark: "#C8C4BC" } },
      { id: "cross-fox", word: "compCoat_cross-fox", params: { coat: "#9A6A3A", dark: "#2A2420" } },
    ],
    lines: ["compLine_fox_1", "compLine_fox_2", "compLine_fox_3"],
    care: {
      // The id is kept (rule 5); since 2026-11-18 "sausage" is a windfall apple (no companion eats another kind on the catalogue).
      feed: choices("fox", "feed", ["egg", "blackberries", "sausage"]),
      brush: choices("fox", "brush", ["brush", "ears", "coat"]),
      play: choices("fox", "play", ["pounce", "chase", "hide"]),
    },
    steward: "compSteward_fox",
    standIn: { body: "#BA5B29", light: "#E4DAC5" },
  },
  // Eccentric: the compsognathus. A chicken-sized dinosaur, quick, curious, and very proud of its tail.
  {
    id: "compsognathus",
    asset: "compsognathus-base",
    class: "home",
    tier: "eccentric",
    size: 0.7,
    voice: { hello: "compSay_compsognathus_hello", glad: "compSay_compsognathus_glad", polite: "compSay_compsognathus_polite" },
    coats: [
      { id: "sand-banded", word: "compCoat_sand-banded", params: {} },
      { id: "leaf", word: "compCoat_leaf", params: { coat: "#7A9A4A", band: "#4A5A2A", belly: "#E8F0C8" } },
      { id: "dusk", word: "compCoat_dusk", params: { coat: "#8A7AA8", band: "#4A4068", belly: "#EDE6F6" } },
      { id: "rust", word: "compCoat_rust", params: { coat: "#B8643A", band: "#6E3A22" } },
    ],
    lines: ["compLine_compsognathus_1", "compLine_compsognathus_2", "compLine_compsognathus_3"],
    care: {
      // The id is kept (rule 5); since 2026-11-18 "ham" is a beetle from the log pile (no companion eats another kind on the catalogue).
      feed: choices("compsognathus", "feed", ["cricket", "egg", "ham"]),
      brush: choices("compsognathus", "brush", ["scales", "tail", "chin"]),
      play: choices("compsognathus", "play", ["dash", "leaf", "hide"]),
    },
    steward: "compSteward_compsognathus",
    standIn: { body: "#D2AA70", light: "#FFE8C6" },
  },
  // Eccentric: the pteranodon, at companion size. A flying reptile with a crest like a hat; walks on its knuckles.
  {
    id: "pteranodon",
    asset: "pteranodon-base",
    class: "home",
    tier: "eccentric",
    size: 0.8,
    voice: { hello: "compSay_pteranodon_hello", glad: "compSay_pteranodon_glad", polite: "compSay_pteranodon_polite" },
    coats: [
      { id: "classic-ptera", word: "compCoat_classic-ptera", params: {} },
      { id: "dawn-ptera", word: "compCoat_dawn-ptera", params: { crest: "#E89A3A", mask: "#E8A040", membrane: "#D08A3A" } },
      { id: "sea-ptera", word: "compCoat_sea-ptera", params: { crest: "#3A7AB0", mask: "#4A8AC0", membrane: "#3A6A9A" } },
    ],
    lines: ["compLine_pteranodon_1", "compLine_pteranodon_2", "compLine_pteranodon_3"],
    care: {
      feed: choices("pteranodon", "feed", ["sardine", "prawns", "kipper"]),
      brush: choices("pteranodon", "brush", ["crest", "wings", "beak"]),
      play: choices("pteranodon", "play", ["glide", "stretch", "perch"]),
    },
    steward: "compSteward_pteranodon",
    standIn: { body: "#EED8C4", light: "#BE6E57" },
  },
  // Eccentric: the hermit crab. Lives in a borrowed shell and keeps an eye out for a bigger one.
  {
    id: "hermit-crab",
    asset: "hermit-crab-base",
    class: "home",
    tier: "eccentric",
    size: 0.4,
    voice: { hello: "compSay_hermit-crab_hello", glad: "compSay_hermit-crab_glad", polite: "compSay_hermit-crab_polite" },
    coats: [
      { id: "blue-crab", word: "compCoat_blue-crab", params: {} },
      { id: "coral-crab", word: "compCoat_coral-crab", params: { body: "#D0603A", mouth: "#9A3A22" } },
      { id: "violet-crab", word: "compCoat_violet-crab", params: { body: "#7A4A9A", mouth: "#4A2A6A" } },
    ],
    lines: ["compLine_hermit-crab_1", "compLine_hermit-crab_2", "compLine_hermit-crab_3"],
    care: {
      feed: choices("hermit-crab", "feed", ["coconut", "apple", "seaweed"]),
      brush: choices("hermit-crab", "brush", ["shell", "claws", "sand"]),
      play: choices("hermit-crab", "play", ["shells", "sideways", "peek"]),
    },
    steward: "compSteward_hermit-crab",
    standIn: { body: "#326687", light: "#E0C8A9" },
  },
  // Eccentric: the shore crab. Small, green, and sure of itself; brought home from the seaside in a bucket.
  {
    id: "shore-crab",
    asset: "shore-crab-base",
    class: "home",
    tier: "eccentric",
    size: 0.35,
    voice: { hello: "compSay_shore-crab_hello", glad: "compSay_shore-crab_glad", polite: "compSay_shore-crab_polite" },
    coats: [
      { id: "shore-green", word: "compCoat_shore-green", params: {} },
      { id: "shore-red", word: "compCoat_shore-red", params: { shell: "#A84A2A", claw: "#C0603A", belly: "#D8A880" } },
      { id: "sandy-crab", word: "compCoat_sandy-crab", params: { shell: "#C8B07A", claw: "#D8C08A", spots: "#E8DCB8" } },
    ],
    lines: ["compLine_shore-crab_1", "compLine_shore-crab_2", "compLine_shore-crab_3"],
    care: {
      feed: choices("shore-crab", "feed", ["winkle", "fish", "bread"]),
      brush: choices("shore-crab", "brush", ["rinse", "shell", "rockpool"]),
      play: choices("shore-crab", "play", ["bucket", "sideways", "wave"]),
    },
    steward: "compSteward_shore-crab",
    standIn: { body: "#838552", light: "#A69D6B" },
  },
  // Eccentric: the reef crab. Bright as a postbox, and nearly as reliable.
  {
    id: "reef-crab",
    asset: "reef-crab-base",
    class: "home",
    tier: "eccentric",
    size: 0.45,
    voice: { hello: "compSay_reef-crab_hello", glad: "compSay_reef-crab_glad", polite: "compSay_reef-crab_polite" },
    coats: [
      { id: "reef-red", word: "compCoat_reef-red", params: {} },
      { id: "reef-orange", word: "compCoat_reef-orange", params: { shell: "#E07A2A", belly: "#F0D0A0" } },
      { id: "reef-purple", word: "compCoat_reef-purple", params: { shell: "#7A3A7A", belly: "#D8B8D8" } },
    ],
    lines: ["compLine_reef-crab_1", "compLine_reef-crab_2", "compLine_reef-crab_3"],
    care: {
      feed: choices("reef-crab", "feed", ["prawn", "mango", "pellet"]),
      brush: choices("reef-crab", "brush", ["shell", "claws", "mist"]),
      play: choices("reef-crab", "play", ["clack", "sideways", "rock"]),
    },
    steward: "compSteward_reef-crab",
    standIn: { body: "#C54B30", light: "#CBB083" },
  },
  // Eccentric: the sea turtle, at companion size. Ancient, unhurried, and on its way somewhere important, eventually.
  {
    id: "sea-turtle",
    asset: "sea-turtle-base",
    class: "home",
    tier: "eccentric",
    size: 0.7,
    voice: { hello: "compSay_sea-turtle_hello", glad: "compSay_sea-turtle_glad", polite: "compSay_sea-turtle_polite" },
    coats: [
      { id: "green-turtle", word: "compCoat_green-turtle", params: {} },
      { id: "loggerhead", word: "compCoat_loggerhead", params: { carapace: "#8A5A32", scuteShade: "#7A4E2A", skin: "#C89A6A" } },
      { id: "hawksbill", word: "compCoat_hawksbill", params: { carapace: "#6A4A2A", scuteShade: "#C8A060" } },
    ],
    lines: ["compLine_sea-turtle_1", "compLine_sea-turtle_2", "compLine_sea-turtle_3"],
    care: {
      feed: choices("sea-turtle", "feed", ["seagrass", "jelly", "melon"]),
      brush: choices("sea-turtle", "brush", ["shell", "flippers", "head"]),
      play: choices("sea-turtle", "play", ["paddle", "sun", "row"]),
    },
    steward: "compSteward_sea-turtle",
    standIn: { body: "#566044", light: "#E3DFB3" },
  },
  // Fantasy: the red fire dragonling, by Letters Patent; asleep in its own teacup on the shelf. Warm to the touch.
  {
    id: "red-fire-dragonling",
    asset: "red-fire-dragonling-base",
    class: "fantasy",
    tier: "fantasy",
    size: 0.4,
    voice: { hello: "compSay_red-fire-dragonling_hello", glad: "compSay_red-fire-dragonling_glad", polite: "compSay_red-fire-dragonling_polite" },
    coats: [
      { id: "ember", word: "compCoat_ember", params: {} },
    ],
    lines: ["compLine_red-fire-dragonling_1", "compLine_red-fire-dragonling_2", "compLine_red-fire-dragonling_3"],
    care: {
      feed: choices("red-fire-dragonling", "feed", ["crumpet", "chilli", "toffee"]),
      brush: choices("red-fire-dragonling", "brush", ["scales", "gem", "horns"]),
      play: choices("red-fire-dragonling", "play", ["warm", "spark", "story"]),
    },
    standIn: { body: "#C44A45", light: "#FFC23A" },
  },
  // Fantasy: the purple flame dragonling, by Letters Patent; asleep in its own teacup. Glows faintly at dusk.
  {
    id: "purple-flame-dragonling",
    asset: "purple-flame-dragonling-base",
    class: "fantasy",
    tier: "fantasy",
    size: 0.4,
    voice: { hello: "compSay_purple-flame-dragonling_hello", glad: "compSay_purple-flame-dragonling_glad", polite: "compSay_purple-flame-dragonling_polite" },
    coats: [
      { id: "twilight", word: "compCoat_twilight", params: {} },
    ],
    lines: ["compLine_purple-flame-dragonling_1", "compLine_purple-flame-dragonling_2", "compLine_purple-flame-dragonling_3"],
    care: {
      feed: choices("purple-flame-dragonling", "feed", ["plum", "violet", "blackcurrant"]),
      brush: choices("purple-flame-dragonling", "brush", ["wings", "horns", "eyes"]),
      play: choices("purple-flame-dragonling", "play", ["moon", "glow", "story"]),
    },
    standIn: { body: "#545080", light: "#D2AEF6" },
  },
  // Fantasy: the green gas dragonling, by Letters Patent; asleep in its own teacup. Smells, faintly, of mint.
  {
    id: "green-gas-dragonling",
    asset: "green-gas-dragonling-base",
    class: "fantasy",
    tier: "fantasy",
    size: 0.4,
    voice: { hello: "compSay_green-gas-dragonling_hello", glad: "compSay_green-gas-dragonling_glad", polite: "compSay_green-gas-dragonling_polite" },
    coats: [
      { id: "dewy", word: "compCoat_dewy", params: {} },
    ],
    lines: ["compLine_green-gas-dragonling_1", "compLine_green-gas-dragonling_2", "compLine_green-gas-dragonling_3"],
    care: {
      feed: choices("green-gas-dragonling", "feed", ["mint", "pea", "lime"]),
      brush: choices("green-gas-dragonling", "brush", ["frill", "spots", "claws"]),
      play: choices("green-gas-dragonling", "play", ["bubbles", "puff", "story"]),
    },
    standIn: { body: "#8A9764", light: "#B2F276" },
  },
  // Royal (Grade 15), by Royal Warrant: an elephant from the Crown's menagerie, bred miniature, as the Crown's
  // menagerie has always bred them (the contract's rule 2). Royal gifts were often elephants. One per household.
  {
    id: "royal-elephant",
    asset: "elephant-base",
    class: "home",
    tier: "royal",
    size: 0.95,
    voice: { hello: "compSay_royal-elephant_hello", glad: "compSay_royal-elephant_glad", polite: "compSay_royal-elephant_polite" },
    coats: [
      { id: "menagerie-grey", word: "compCoat_menagerie-grey", params: {} },
      { id: "white-elephant", word: "compCoat_white", params: { coat: "#E8E0D4", tuft: "#C8BCA8" } },
      { id: "dusty-rose", word: "compCoat_dusty-rose", params: { coat: "#B89890", tuft: "#6A5048" } },
    ],
    lines: ["compLine_royal-elephant_1", "compLine_royal-elephant_2", "compLine_royal-elephant_3"],
    care: {
      feed: choices("royal-elephant", "feed", ["bun", "peanuts", "melon"]),
      brush: choices("royal-elephant", "brush", ["ears", "trunk", "shower"]),
      play: choices("royal-elephant", "play", ["trumpet", "parade", "splash"]),
    },
    standIn: { body: "#8B8378", light: "#E9DDC3" },
  },
  // Royal, by Royal Warrant: a giraffe from the Crown's menagerie, bred miniature. A giraffe was once a royal gift
  // that walked across a kingdom to its new palace. One per household.
  {
    id: "royal-giraffe",
    asset: "giraffe-base",
    class: "home",
    tier: "royal",
    size: 1.0,
    voice: { hello: "compSay_royal-giraffe_hello", glad: "compSay_royal-giraffe_glad", polite: "compSay_royal-giraffe_polite" },
    coats: [
      { id: "reticulated", word: "compCoat_reticulated", params: {} },
      { id: "masai", word: "compCoat_masai", params: { coat: "#8A5A32", cream: "#EADBB8" } },
      { id: "pale-giraffe", word: "compCoat_pale-giraffe", params: { coat: "#D8A870", cream: "#F6EAD0" } },
    ],
    lines: ["compLine_royal-giraffe_1", "compLine_royal-giraffe_2", "compLine_royal-giraffe_3"],
    care: {
      feed: choices("royal-giraffe", "feed", ["acacia", "pear", "carrot"]),
      brush: choices("royal-giraffe", "brush", ["neck", "ossicones", "mane"]),
      play: choices("royal-giraffe", "play", ["tree", "lookout", "parade"]),
    },
    standIn: { body: "#BE834C", light: "#F0DBAD" },
  },
  // Eccentric (Grade 5): the koi, Any Other Variety. It lives in the pond (`home: "pond"`): offered on the lawn
  // in a fair's knotted bag, it swims and never walks the garden, and comes to the pond's edge to be cared for.
  {
    id: "koi",
    asset: "koi-base",
    class: "home",
    tier: "eccentric",
    home: "pond",
    size: 0.5,
    voice: { hello: "compSay_koi_hello", glad: "compSay_koi_glad", polite: "compSay_koi_polite" },
    coats: [
      { id: "kohaku", word: "compCoat_kohaku", params: { patch2: "#FAFCFB" } },
      { id: "sanke", word: "compCoat_sanke", params: {} },
      { id: "showa", word: "compCoat_showa", params: { body: "#22282B", patch: "#D9372C", crown: "#C83229", patch2: "#F4F2EC", fin: "#2C3236" } },
      { id: "ogon", word: "compCoat_ogon", params: { body: "#E8B23A", patch: "#F0C452", crown: "#E8B23A", patch2: "#D9A02E", fin: "#F2CE6A", finBase: "#D9A02E" } },
      { id: "chagoi", word: "compCoat_chagoi", params: { body: "#9A6A3E", patch: "#8A5C34", crown: "#8A5C34", patch2: "#7A4E2A", fin: "#B08458", finBase: "#8A5C34", build: 0.75 } },
    ],
    lines: ["compLine_koi_1", "compLine_koi_2", "compLine_koi_3"],
    care: {
      feed: choices("koi", "feed", ["pellets", "peas", "bread"]),
      brush: choices("koi", "brush", ["lilies", "leaves", "stones"]),
      play: choices("koi", "play", ["spots", "ripple", "shadow"]),
    },
    steward: "compSteward_koi",
    standIn: { body: "#F4F2EC", light: "#D9372C" },
  },
  // Fantasy: the crystal-antlered spectral stag, by Letters Patent. Too big for a teacup: its home is a fairy ring
  // (`home: "ring"`), a ring of glowing bonnet mushrooms on the lawn. It keeps to the ring by day; from dusk the ring
  // lights and it walks the garden until dawn.
  {
    id: "spectral-stag",
    asset: "spectral-stag-d19dc1",
    class: "fantasy",
    tier: "fantasy",
    home: "ring",
    size: 1.0,
    voice: { hello: "compSay_spectral-stag_hello", glad: "compSay_spectral-stag_glad", polite: "compSay_spectral-stag_polite" },
    coats: [
      { id: "moonlit", word: "compCoat_moonlit", params: {} },
    ],
    lines: ["compLine_spectral-stag_1", "compLine_spectral-stag_2", "compLine_spectral-stag_3"],
    care: {
      feed: choices("spectral-stag", "feed", ["clover", "dew", "apple"]),
      brush: choices("spectral-stag", "brush", ["antlers", "shards", "burrs"]),
      play: choices("spectral-stag", "play", ["moon", "fireflies", "ring"]),
    },
    standIn: { body: "#E8E4F2", light: "#BDEFF6" },
  },
  // Story (milestone 8, docs/design/m8-volume-two.md 7): Volume Two's duckling, the 1990 winner's newest descendant,
  // hatched at the Long Table. Opened by the volume's own mark, never dealt or chosen: she arrives, named as the player
  // chose at the finale (finish.companion in src/rpg/quests/volume-two.js). The duck model at a mallard's browns, a
  // duckling's size; no drake's green head, since she is a duckling. Never the nesting mallard by the Big Loop's duck,
  // who is scenery.
  {
    id: "mallard",
    asset: "duck-base",
    class: "home",
    tier: "story",
    opens: { story: "volume-two:resumed" },
    // A duckling's size: smaller than the Canton's pigeon, about the frog's (0.5 read as knee-high beside the citizen,
    // the read-through, 2026-11-24).
    size: 0.34,
    voice: { hello: "compSay_mallard_hello", glad: "compSay_mallard_glad", polite: "compSay_mallard_polite" },
    coats: [{ id: "mallard", word: "compCoat_mallard", params: { plumage: "#8A6A48", wing: "#6E5236", featherTips: "#4E3A26", headSize: 1.15, build: 0.6 } }],
    lines: ["compLine_mallard_1", "compLine_mallard_2", "compLine_mallard_3"],
    care: {
      feed: choices("mallard", "feed", ["peas", "oats", "lettuce"]),
      brush: choices("mallard", "brush", ["neck", "wings", "tail"]),
      play: choices("mallard", "play", ["splash", "puddle", "paddle"]),
    },
    standIn: { body: "#8A6A48", light: "#E7741B" },
  },
  // Tall Timbers' raccoon: already companion size, a woodland neighbour with a strong sense of order.
  {
    id: "raccoon",
    asset: "raccoon-base",
    class: "provincial",
    tier: "provincial",
    province: "tall-timbers",
    size: 0.62,
    voice: { hello: "compSay_raccoon_hello", glad: "compSay_raccoon_glad", polite: "compSay_raccoon_polite" },
    coats: [
      { id: "timber", word: "compCoat_timber", params: {} },
      { id: "bark", word: "compCoat_bark", params: { coat: "#8A6E55", mask: "#3E3028", ring: "#4A3A2E", paw: "#5E4A3A" } },
      { id: "silver-birch", word: "compCoat_silverBirch", params: { coat: "#C9C3BA", mask: "#6A6058", ring: "#7A7068", cream: "#F4F0E6" } },
      { id: "cinnamon", word: "compCoat_cinnamon", params: { coat: "#B07A4E", mask: "#5A3A26", ring: "#6A4632", paw: "#7A5638" } },
    ],
    lines: ["compLine_raccoon_1", "compLine_raccoon_2", "compLine_raccoon_3"],
    care: {
      feed: choices("raccoon", "feed", ["acorns", "grapes", "egg"]),
      brush: choices("raccoon", "brush", ["tail", "mask", "paws"]),
      play: choices("raccoon", "play", ["lid", "bubbles", "climb"]),
    },
    pedigree: { sire: "compPedigreeSire_raccoon", dam: "compPedigreeDam_raccoon" },
    standIn: { body: "#A0958A", light: "#EAE2C8" },
  },
  // Tumbleweed Territory's camel, bred miniature: knee-high on the camel's model.
  {
    id: "camel",
    asset: "camel-base",
    class: "provincial",
    tier: "provincial",
    province: "tumbleweed-territory",
    size: 0.95,
    voice: { hello: "compSay_camel_hello", glad: "compSay_camel_glad", polite: "compSay_camel_polite" },
    coats: [
      { id: "sandstone", word: "compCoat_sandstone", params: {} },
      { id: "dune", word: "compCoat_dune", params: { coat: "#E6CDA4", muzzle: "#EEDCBC", hair: "#B89870" } },
      { id: "ochre", word: "compCoat_ochre", params: { coat: "#B8834A", muzzle: "#C9A070", hair: "#7A5028" } },
      { id: "dusk", word: "compCoat_dusk", params: { coat: "#8C6A50", muzzle: "#A88A70", hair: "#4E3A2A" } },
    ],
    lines: ["compLine_camel_1", "compLine_camel_2", "compLine_camel_3"],
    care: {
      feed: choices("camel", "feed", ["dates", "hay", "cactus"]),
      brush: choices("camel", "brush", ["hump", "lashes", "knees"]),
      play: choices("camel", "play", ["tumbleweed", "shade", "parade"]),
    },
    pedigree: { sire: "compPedigreeSire_camel", dam: "compPedigreeDam_camel" },
    standIn: { body: "#CBA77D", light: "#CDB490" },
  },
  // Mistletoe Flats' reindeer, bred miniature. No red nose: that one is somebody else's character.
  {
    id: "reindeer",
    asset: "reindeer-base",
    class: "provincial",
    tier: "provincial",
    province: "x-christmas-village-terrain-662c58",
    size: 0.9,
    voice: { hello: "compSay_reindeer_hello", glad: "compSay_reindeer_glad", polite: "compSay_reindeer_polite" },
    coats: [
      { id: "pewter", word: "compCoat_pewter", params: {} },
      { id: "frost", word: "compCoat_frost", params: { coat: "#E6E0D6", cream: "#F7F3EC", ruff: "#F4F0E8", belly: "#EAE4DA", antler: "#B5AA9C" } },
      { id: "russet", word: "compCoat_russet", params: { coat: "#8A5A3C", cream: "#E6D4BC", ruff: "#D8C4A8", belly: "#A07A5A" } },
      { id: "cocoa", word: "compCoat_cocoa", params: { coat: "#5E4636", cream: "#C9B49A", ruff: "#A8927A", belly: "#6E5646" } },
    ],
    lines: ["compLine_reindeer_1", "compLine_reindeer_2", "compLine_reindeer_3"],
    care: {
      feed: choices("reindeer", "feed", ["moss", "carrot", "oats"]),
      brush: choices("reindeer", "brush", ["ruff", "antlers", "coat"]),
      play: choices("reindeer", "play", ["snow", "bells", "prance"]),
    },
    pedigree: { sire: "compPedigreeSire_reindeer", dam: "compPedigreeDam_reindeer" },
    standIn: { body: "#928878", light: "#DCD3C4" },
  },
  // Cinder Parish's ankylosaurus, bred miniature, as the Lunar Dairy breeds its cows.
  {
    id: "ankylosaurus",
    asset: "ankylosaurus-base",
    class: "provincial",
    tier: "provincial",
    province: "cinder-parish",
    size: 0.85,
    voice: { hello: "compSay_ankylosaurus_hello", glad: "compSay_ankylosaurus_glad", polite: "compSay_ankylosaurus_polite" },
    coats: [
      { id: "field", word: "compCoat_field", params: {} },
      { id: "ash", word: "compCoat_ash", params: { shell: "#4E4A48", hide: "#8E8A86", ring: "#A8A29C", belly: "#D6D0C8" } },
      { id: "cinder", word: "compCoat_cinder", params: { shell: "#6B2E22", hide: "#A65A3A", ring: "#E07A3A", belly: "#E6C8A6" } },
      { id: "basalt", word: "compCoat_basalt", params: { shell: "#2E2C2E", hide: "#5A5658", ring: "#C45A2A", belly: "#B8B0A6" } },
    ],
    lines: ["compLine_ankylosaurus_1", "compLine_ankylosaurus_2", "compLine_ankylosaurus_3"],
    care: {
      feed: choices("ankylosaurus", "feed", ["ferns", "cabbage", "windfalls"]),
      brush: choices("ankylosaurus", "brush", ["plates", "belly", "ash"]),
      play: choices("ankylosaurus", "play", ["log", "warm", "wag"]),
    },
    pedigree: { sire: "compPedigreeSire_ankylosaurus", dam: "compPedigreeDam_ankylosaurus" },
    standIn: { body: "#625751", light: "#9B8466" },
  },
  // Soggy Bottom's parasaurolophus, bred miniature, on all fours. Three coats are the model's own colourways.
  {
    id: "parasaurolophus",
    asset: "parasaurolophus-base",
    class: "provincial",
    tier: "provincial",
    province: "soggy-bottom",
    size: 0.9,
    voice: { hello: "compSay_parasaurolophus_hello", glad: "compSay_parasaurolophus_glad", polite: "compSay_parasaurolophus_polite" },
    coats: [
      { id: "ochre-striped", word: "compCoat_ochreStriped", params: { stance: "quadruped", colorway: "ochre-striped" } },
      { id: "russet-dusk", word: "compCoat_russetDusk", params: { stance: "quadruped", colorway: "russet-dusk" } },
      { id: "khaki", word: "compCoat_khaki", params: { stance: "quadruped", colorway: "khaki-banded" } },
      { id: "bog", word: "compCoat_bog", params: { stance: "quadruped", coat: "#6E7A4A", stripe: "#3E4430", belly: "#9AA07A", fold: "#B5B890", crestColor: "#B5652E" } },
    ],
    lines: ["compLine_parasaurolophus_1", "compLine_parasaurolophus_2", "compLine_parasaurolophus_3"],
    care: {
      feed: choices("parasaurolophus", "feed", ["reeds", "lettuce", "pondweed"]),
      brush: choices("parasaurolophus", "brush", ["crest", "stripes", "mud"]),
      play: choices("parasaurolophus", "play", ["puddle", "hoot", "splash"]),
    },
    pedigree: { sire: "compPedigreeSire_parasaurolophus", dam: "compPedigreeDam_parasaurolophus" },
    standIn: { body: "#BC8A52", light: "#A4482C" },
  },
  // Last Tuesday's stegosaurus, bred miniature: a visitor from another age. Three coats are the model's plate colours.
  {
    id: "stegosaurus",
    asset: "stegosaurus-base",
    class: "provincial",
    tier: "provincial",
    province: "x-chronos-hearth-terrain-764465",
    size: 0.9,
    voice: { hello: "compSay_stegosaurus_hello", glad: "compSay_stegosaurus_glad", polite: "compSay_stegosaurus_polite" },
    coats: [
      { id: "umber", word: "compCoat_umber", params: { plateColour: "umber" } },
      { id: "rust", word: "compCoat_rust", params: { plateColour: "rust" } },
      { id: "banded", word: "compCoat_banded", params: { plateColour: "banded" } },
      { id: "verdigris", word: "compCoat_verdigris", params: { hide: "#6E8A6A", blend: "#9AB096", feet: "#5E7A5A", plate: "#4E6A5A", plateTrim: "#2E4A3E", mark: "#3E5A4A" } },
    ],
    lines: ["compLine_stegosaurus_1", "compLine_stegosaurus_2", "compLine_stegosaurus_3"],
    care: {
      feed: choices("stegosaurus", "feed", ["horsetail", "cabbage", "fern"]),
      brush: choices("stegosaurus", "brush", ["plates", "spikes", "hide"]),
      play: choices("stegosaurus", "play", ["clock", "leaves", "sun"]),
    },
    pedigree: { sire: "compPedigreeSire_stegosaurus", dam: "compPedigreeDam_stegosaurus" },
    standIn: { body: "#AB814F", light: "#9C7242" },
  },
  // Chrome Commons' dachshund: the dog's model with short legs and dropped ears (its shape, below).
  {
    id: "dachshund",
    asset: "dog-base",
    class: "provincial",
    tier: "provincial",
    province: "chrome-commons",
    size: 0.7,
    voice: { hello: "compSay_dachshund_hello", glad: "compSay_dachshund_glad", polite: "compSay_dachshund_polite" },
    coats: [
      { id: "red", word: "compCoat_dachsRed", params: { ...DACHSHUND, coat: "#7A3A1A", white: "#8E4B22", tan: "#B06A35", inner: "#B5764A" } },
      { id: "black-tan", word: "compCoat_blackTan", params: { ...DACHSHUND, coat: "#2A2420", white: "#2A2420", tan: "#B06A35", inner: "#B5764A" } },
      { id: "chocolate", word: "compCoat_chocolate", params: { ...DACHSHUND, coat: "#4E3020", white: "#5A3826", tan: "#9A6A44", inner: "#A8785A" } },
      { id: "dapple", word: "compCoat_dapple", params: { ...DACHSHUND, coat: "#8A8480", white: "#C9C3BA", tan: "#B08A62", inner: "#C99A8A" } },
    ],
    lines: ["compLine_dachshund_1", "compLine_dachshund_2", "compLine_dachshund_3"],
    care: {
      // The id is kept (rule 5); since 2026-11-25 "sausage" is a sweet potato chew (the pig is on the catalogue).
      feed: choices("dachshund", "feed", ["sausage", "kibble", "biscuit"]),
      brush: choices("dachshund", "brush", ["ears", "back", "belly"]),
      play: choices("dachshund", "play", ["ball", "tunnel", "walk"]),
    },
    pedigree: { sire: "compPedigreeSire_dachshund", dam: "compPedigreeDam_dachshund" },
    standIn: { body: "#7A3A1A", light: "#B06A35" },
  },
  // Marshmallow Lakes' swan: the duck's model with a long, curved neck (its shape, below).
  {
    id: "swan",
    asset: "duck-base",
    class: "provincial",
    tier: "provincial",
    province: "marshmallow-lakes",
    size: 0.75,
    voice: { hello: "compSay_swan_hello", glad: "compSay_swan_glad", polite: "compSay_swan_polite" },
    coats: [
      { id: "marshmallow", word: "compCoat_marshmallow", params: { ...SWAN, plumage: "#FBF8F3", wing: "#F6F1E9", featherTips: "#E6DCCF", bill: 0xE7792F, feet: "#3B3634" } },
      { id: "toasted", word: "compCoat_toasted", params: { ...SWAN, plumage: "#F2E6D2", wing: "#E8D6B8", featherTips: "#C9A57A", bill: 0xE7792F, feet: "#3B3634" } },
      { id: "strawberry", word: "compCoat_strawberry", params: { ...SWAN, plumage: "#F8E4E6", wing: "#F2D2D6", featherTips: "#E2AEB6", bill: 0xE7792F, feet: "#3B3634" } },
      { id: "cygnet", word: "compCoat_cygnet", params: { ...SWAN, plumage: "#B8B2AA", wing: "#A8A29A", featherTips: "#8A847C", bill: 0x6A6460, feet: "#3B3634" } },
    ],
    lines: ["compLine_swan_1", "compLine_swan_2", "compLine_swan_3"],
    care: {
      feed: choices("swan", "feed", ["grain", "lettuce", "peas"]),
      brush: choices("swan", "brush", ["neck", "wings", "tail"]),
      play: choices("swan", "play", ["glide", "bow", "feather"]),
    },
    pedigree: { sire: "compPedigreeSire_swan", dam: "compPedigreeDam_swan" },
    standIn: { body: "#FBF8F3", light: "#E7792F" },
  },
  // Upper Air's white stork: the duck's model with a long neck, long legs, a long bill and a bigger body.
  {
    id: "stork",
    asset: "duck-base",
    class: "provincial",
    tier: "provincial",
    province: "upper-air",
    size: 0.8,
    voice: { hello: "compSay_stork_hello", glad: "compSay_stork_glad", polite: "compSay_stork_polite" },
    coats: [
      { id: "white", word: "compCoat_white", params: { ...STORK, plumage: "#F7F5F0", wing: "#F2EFEA", featherTips: "#25272B", bill: 0xD2462E, feet: "#D2462E", shape: storkShape(0xD2462E) } },
      { id: "cloud", word: "compCoat_cloud", params: { ...STORK, plumage: "#F4F6FA", wing: "#E6ECF4", featherTips: "#8A9AB0", bill: 0xE8A030, feet: "#E8A030", shape: storkShape(0xE8A030) } },
      { id: "dusk", word: "compCoat_dusk", params: { ...STORK, plumage: "#E6DCE6", wing: "#D2C4D6", featherTips: "#3A3248", bill: 0xC94A3A, feet: "#C94A3A", shape: storkShape(0xC94A3A) } },
      { id: "storm", word: "compCoat_storm", params: { ...STORK, plumage: "#9AA0A8", wing: "#7A828C", featherTips: "#2A2C30", bill: 0xD2462E, feet: "#D2462E", shape: storkShape(0xD2462E) } },
    ],
    lines: ["compLine_stork_1", "compLine_stork_2", "compLine_stork_3"],
    care: {
      // The id is kept (rule 5); since 2026-11-25 "frogs" (candy shaped like them) is jelly beans: the frog is on the catalogue.
      feed: choices("stork", "feed", ["frogs", "fish", "worms"]),
      brush: choices("stork", "brush", ["wings", "legs", "bill"]),
      play: choices("stork", "play", ["one-leg", "nest", "updraft"]),
    },
    pedigree: { sire: "compPedigreeSire_stork", dam: "compPedigreeDam_stork" },
    standIn: { body: "#F7F5F0", light: "#D2462E" },
  },
  // Far Shore's puffin: the penguin reshaped (its shape, above).
  {
    id: "puffin",
    asset: "penguin-base",
    class: "provincial",
    tier: "provincial",
    province: "far-shore",
    size: 0.55,
    voice: { hello: "compSay_puffin_hello", glad: "compSay_puffin_glad", polite: "compSay_puffin_polite" },
    coats: [
      { id: "puffin", word: "compCoat_puffin", params: { ...PUFFIN, plumage: "#25262B", belly: "#F6F5F1", undertail: "#2A2B30", bill: 0xE2572B, feet: "#EE7A2E", keratin: "#3E4A5A", shape: puffinShape(0xE2572B) } },
      { id: "tufted", word: "compCoat_tufted", params: { ...PUFFIN, plumage: "#1F2026", belly: "#3A3B42", undertail: "#1F2026", bill: 0xE8A030, feet: "#EE7A2E", keratin: "#C94A2A", shape: puffinShape(0xE8A030) } },
      { id: "harbour", word: "compCoat_harbour", params: { ...PUFFIN, plumage: "#4E5660", belly: "#F6F5F1", undertail: "#4E5660", bill: 0xE2572B, feet: "#EE7A2E", keratin: "#3E4A5A", shape: puffinShape(0xE2572B) } },
      { id: "sunrise", word: "compCoat_sunrise", params: { ...PUFFIN, plumage: "#2A2B3A", belly: "#FBEFE0", undertail: "#2A2B3A", bill: 0xF08A3A, feet: "#F2A050", keratin: "#D2462E", shape: puffinShape(0xF08A3A) } },
    ],
    lines: ["compLine_puffin_1", "compLine_puffin_2", "compLine_puffin_3"],
    care: {
      feed: choices("puffin", "feed", ["sandeels", "sprats", "crackers"]),
      brush: choices("puffin", "brush", ["bill", "feathers", "feet"]),
      play: choices("puffin", "play", ["burrow", "waddle", "cliff"]),
    },
    pedigree: { sire: "compPedigreeSire_puffin", dam: "compPedigreeDam_puffin" },
    standIn: { body: "#25262B", light: "#E2572B" },
  },
  // Blossom Prefecture's red panda: the owner's own model (models/companions/red-panda.mjs).
  {
    id: "red-panda",
    asset: "own-red-panda",
    class: "provincial",
    tier: "provincial",
    province: "blossom-prefecture",
    size: 0.7,
    voice: { hello: "compSay_red-panda_hello", glad: "compSay_red-panda_glad", polite: "compSay_red-panda_polite" },
    coats: [
      { id: "russet", word: "compCoat_russet", params: { colorway: "russet" } },
      { id: "blossom", word: "compCoat_blossomPink", params: { colorway: "blossom" } },
      { id: "snow", word: "compCoat_snowPale", params: { colorway: "snow" } },
      { id: "ember", word: "compCoat_emberRed", params: { colorway: "ember" } },
    ],
    lines: ["compLine_red-panda_1", "compLine_red-panda_2", "compLine_red-panda_3"],
    care: {
      feed: choices("red-panda", "feed", ["bamboo", "apple", "blossom"]),
      brush: choices("red-panda", "brush", ["tail", "face", "ears"]),
      play: choices("red-panda", "play", ["branch", "leaves", "stand"]),
    },
    pedigree: { sire: "compPedigreeSire_red-panda", dam: "compPedigreeDam_red-panda" },
    standIn: { body: "#B5481F", light: "#F6EEE2" },
  },
  // Midnight Shire's hedgehog: the owner's own model (models/companions/hedgehog.mjs).
  {
    id: "hedgehog",
    asset: "own-hedgehog",
    class: "provincial",
    tier: "provincial",
    province: "midnight-shire",
    size: 0.34,
    voice: { hello: "compSay_hedgehog_hello", glad: "compSay_hedgehog_glad", polite: "compSay_hedgehog_polite" },
    coats: [
      { id: "bramble", word: "compCoat_bramble", params: { colorway: "bramble" } },
      { id: "moonlit", word: "compCoat_moonlit", params: { colorway: "moonlit" } },
      { id: "snowdrop", word: "compCoat_snowdrop", params: { colorway: "snowdrop" } },
      { id: "cinnamon", word: "compCoat_cinnamon", params: { colorway: "cinnamon" } },
    ],
    lines: ["compLine_hedgehog_1", "compLine_hedgehog_2", "compLine_hedgehog_3"],
    care: {
      feed: choices("hedgehog", "feed", ["mealworms", "kibble", "egg"]),
      brush: choices("hedgehog", "brush", ["spines", "face", "feet"]),
      play: choices("hedgehog", "play", ["leaves", "lantern", "ball"]),
    },
    pedigree: { sire: "compPedigreeSire_hedgehog", dam: "compPedigreeDam_hedgehog" },
    standIn: { body: "#6B5A48", light: "#E8D9C2" },
  },
  // Grand Bleachers' bulldog: the owner's own model (models/companions/bulldog.mjs).
  {
    id: "bulldog",
    asset: "own-bulldog",
    class: "provincial",
    tier: "provincial",
    province: "grand-bleachers",
    size: 0.6,
    voice: { hello: "compSay_bulldog_hello", glad: "compSay_bulldog_glad", polite: "compSay_bulldog_polite" },
    coats: [
      { id: "fawn", word: "compCoat_fawn", params: { colorway: "fawn" } },
      { id: "brindle", word: "compCoat_brindle", params: { colorway: "brindle" } },
      { id: "red", word: "compCoat_bulldogRed", params: { colorway: "red" } },
      { id: "pied", word: "compCoat_pied", params: { colorway: "pied" } },
    ],
    lines: ["compLine_bulldog_1", "compLine_bulldog_2", "compLine_bulldog_3"],
    care: {
      feed: choices("bulldog", "feed", ["biscuit", "pie", "kibble"]),
      brush: choices("bulldog", "brush", ["wrinkles", "chest", "ears"]),
      play: choices("bulldog", "play", ["ball", "tug", "lap"]),
    },
    pedigree: { sire: "compPedigreeSire_bulldog", dam: "compPedigreeDam_bulldog" },
    standIn: { body: "#C9A27A", light: "#F3EDE2" },
  },
  // Gate Seven's tortoise: the owner's own model (models/companions/tortoise.mjs). Its poses are its own.
  {
    id: "tortoise",
    asset: "own-tortoise",
    class: "provincial",
    tier: "provincial",
    province: "x-airport-terrain-0871f3",
    size: 0.45,
    voice: { hello: "compSay_tortoise_hello", glad: "compSay_tortoise_glad", polite: "compSay_tortoise_polite" },
    coats: [
      { id: "meadow", word: "compCoat_meadow", params: { colorway: "meadow" } },
      { id: "sunny", word: "compCoat_sunny", params: { colorway: "sunny" } },
      { id: "slate", word: "compCoat_slate", params: { colorway: "slate" } },
      { id: "jetset", word: "compCoat_jetset", params: { colorway: "jetset" } },
    ],
    lines: ["compLine_tortoise_1", "compLine_tortoise_2", "compLine_tortoise_3"],
    care: {
      feed: choices("tortoise", "feed", ["dandelion", "strawberry", "lettuce"]),
      brush: choices("tortoise", "brush", ["shell", "scutes", "chin"]),
      play: choices("tortoise", "play", ["sun", "race", "boarding"]),
    },
    pedigree: { sire: "compPedigreeSire_tortoise", dam: "compPedigreeDam_tortoise" },
    standIn: { body: "#7C6A4E", light: "#8F9A6A" },
  },
  // The Lost Property's station terrier (2026-11-24, the owner's pick): the dog's model, wiry and square, ears up, a
  // short tail held high. Looks after the left luggage, unasked.
  {
    id: "station-terrier",
    asset: "dog-base",
    class: "provincial",
    tier: "provincial",
    province: "x-countryside-railway-terrain-421c5b",
    size: 0.7,
    voice: { hello: "compSay_station-terrier_hello", glad: "compSay_station-terrier_glad", polite: "compSay_station-terrier_polite" },
    coats: [
      { id: "wheaten", word: "compCoat_wheaten", params: { ...TERRIER, coat: "#C9A46A", white: "#EFE2C6", tan: "#A9824C", inner: "#D9B98A" } },
      { id: "grizzle", word: "compCoat_grizzle", params: { ...TERRIER, coat: "#6E6A66", white: "#B8B2AA", tan: "#A9824C", inner: "#C9A27A" } },
      { id: "white-tan", word: "compCoat_whiteTan", params: { ...TERRIER, coat: "#F2ECE0", white: "#F9F5EC", tan: "#B07A45", inner: "#E0C4A8" } },
      { id: "ticket-brown", word: "compCoat_ticketBrown", params: { ...TERRIER, coat: "#8A6A45", white: "#E8DCC6", tan: "#6E5236", inner: "#B5946E" } },
    ],
    lines: ["compLine_station-terrier_1", "compLine_station-terrier_2", "compLine_station-terrier_3"],
    care: {
      feed: choices("station-terrier", "feed", ["biscuit", "crust", "kibble"]),
      brush: choices("station-terrier", "brush", ["whiskers", "back", "ears"]),
      play: choices("station-terrier", "play", ["glove", "fetch", "platform"]),
    },
    pedigree: { sire: "compPedigreeSire_station-terrier", dam: "compPedigreeDam_station-terrier" },
    standIn: { body: "#C9A46A", light: "#EFE2C6" },
  },
  // Sweater Weather's hill sheep (2026-11-24, the owner's pick): the sheep's own model, full-grown, in wool's own
  // colours, until the owner's Sheep in a Sweater takes its place. Fondant Hills' lamb is the other sheep: a lamb.
  {
    id: "hill-sheep",
    asset: "sheep-base",
    class: "provincial",
    tier: "provincial",
    province: "x-medieval-village-terrain-60051b",
    size: 0.8,
    voice: { hello: "compSay_hill-sheep_hello", glad: "compSay_hill-sheep_glad", polite: "compSay_hill-sheep_polite" },
    coats: [
      { id: "oatmeal", word: "compCoat_oatmeal", params: { coat: "#EFE2C6", face: "#3A2A22" } },
      { id: "cream", word: "compCoat_creamWool", params: { coat: "#F7F3EC", face: "#211F1D" } },
      { id: "heather", word: "compCoat_heather", params: { coat: "#B9A9B4", face: "#33312F" } },
      { id: "charcoal", word: "compCoat_charcoalWool", params: { coat: "#6A6460", face: "#211F1D" } },
    ],
    lines: ["compLine_hill-sheep_1", "compLine_hill-sheep_2", "compLine_hill-sheep_3"],
    care: {
      feed: choices("hill-sheep", "feed", ["hay", "turnip", "nuts"]),
      brush: choices("hill-sheep", "brush", ["fleece", "face", "sweater"]),
      play: choices("hill-sheep", "play", ["hill", "wool", "scarf"]),
    },
    pedigree: { sire: "compPedigreeSire_hill-sheep", dam: "compPedigreeDam_hill-sheep" },
    standIn: { body: "#EFE2C6", light: "#3A2A22" },
  },
]);

// The story tier (milestone 8, docs/companions.md 2): a home animal opened by a story mark instead of a grade.
export const STORY_TIER = "story";
const STORY_MARK = /^[a-z0-9][a-z0-9:-]{0,80}$/;

// The story mark a kind arrives with: a story kind's `opens.story`, or null for any other kind.
export function storyMarkOf(kind) {
  return kind?.tier === STORY_TIER && STORY_MARK.test(String(kind.opens?.story)) ? kind.opens.story : null;
}

// What is wrong with a kind's tier and opening, as sentences (empty when nothing is): a story kind is a home animal
// with `opens: { story: "<mark>" }` and nothing else that opens it (no grade, no province); a kind of any other tier
// has no `opens` (its tier's row in src/rpg/unlocks.js opens it). tests/companion-story-tier.test.js holds the pool to it.
export function tierProblems(kind) {
  const out = [];
  const id = kind?.id || "(no id)";
  if (kind?.tier === STORY_TIER) {
    const opens = kind.opens;
    const keys = opens && typeof opens === "object" && !Array.isArray(opens) ? Object.keys(opens) : [];
    if (keys.length !== 1 || keys[0] !== "story" || !STORY_MARK.test(String(opens.story))) out.push(`${id}: a story kind opens with exactly { story: "<mark>" }`);
    for (const field of ["grade", "province", "steward", "pedigree"]) if (Object.hasOwn(kind, field)) out.push(`${id}: a story kind has no ${field}`);
    if (kind.class !== "home") out.push(`${id}: a story kind is a home animal`);
  } else if (kind && Object.hasOwn(kind, "opens")) out.push(`${id}: only a story kind names what opens it`);
  return out;
}

// Kinds that live in the water (owner, 2026-11-30): they never come along (the car, the boat, at the citizen's heels),
// never sit by the tee and sit out the ace parade. They stay at home, in the garden's pond or on its lawn.
export const STAYS_HOME = Object.freeze(["koi", "sea-turtle"]);
export const staysHome = (kindId) => STAYS_HOME.includes(kindId);

// Kinds no longer offered. A player who has one keeps it: their entries stay readable here.
export const RETIRED_COMPANIONS = Object.freeze([]);

// The names on file, in the Ministry's voice, plain and grand mixed (owner, 2026-11-11). APPEND ONLY: an id is kept in
// the save, so it is never reused or renamed (string key `compName_<id>`).
export const NAMES = Object.freeze([
  "biscuit", "clementine", "admiralPudding", "marmalade", "sirCrumpet", "pickle", "duchessTeacake", "bramble",
  "captainMuffin", "hazel", "professorFig", "mabel", "toffee", "baronessScone", "pip", "dumpling", "reginald", "plum",
  "nutmeg", "commodoreWaffle", "juniper", "bertie", "ladyMarigold", "crumble", "sprout", "ambassadorBun", "winifred",
  "peaches", "basil", "inspectorNoodle", "poppy", "montgomery", "custard", "majorDoughnut", "wren", "humphrey",
  // Milestone 8: the duckling's three, chosen at the Long Table (v2-table's `hatch`), never dealt (STORY_NAMES).
  "photoFinish", "pending", "twoHundredFourteen",
]);
// Names only a story gives (the duckling's): kept in NAMES for their words, never dealt to Form C.
export const STORY_NAMES = Object.freeze(["photoFinish", "pending", "twoHundredFourteen"]);

// The bond's steps (owner, 2026-11-11): five hearts, and each step after the first teaches a trick, posed by the game.
export const BOND_STEPS = Object.freeze([
  { name: "compBond_0", line: "compBondLine_0", trick: null },
  { name: "compBond_1", line: "compBondLine_1", trick: "sit" },
  { name: "compBond_2", line: "compBondLine_2", trick: "sitPretty" },
  { name: "compBond_3", line: "compBondLine_3", trick: "spin" },
  { name: "compBond_4", line: "compBondLine_4", trick: "bow" },
]);

const ALL = [...COMPANION_POOL, ...RETIRED_COMPANIONS];

// A kind by id, offered or retired, or null.
export function kindOf(id) {
  return ALL.find((kind) => kind.id === id) || null;
}

// One of a kind's coats, or its first.
export function coatOf(kind, coatId) {
  return kind?.coats.find((coat) => coat.id === coatId) || kind?.coats[0] || null;
}

export const isName = (id) => typeof id === "string" && NAMES.includes(id);
