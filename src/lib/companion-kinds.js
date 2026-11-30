// The companion kinds in the game, as a short main-side list (milestone 6; docs/design/m6-companions-conversations-desk.md
// 4.5): each kind's id, its Polyfork asset, its class and tier. APPEND ONLY, like the pool it mirrors
// (src/rpg/companions/pool.js, which holds each kind's words and care). The owner's desk may not import src/rpg/, so it
// reads this list to skip assets already in the game and to tick a decision off once its kind is here; a test keeps
// the two lists in step.

export const COMPANION_KINDS = Object.freeze([
  { id: "dog", asset: "dog-base", class: "home", tier: "common" },
  { id: "cat", asset: "cat-base", class: "home", tier: "common" },
  { id: "rabbit", asset: "rabbit-base", class: "home", tier: "common" },
  { id: "duck", asset: "duck-base", class: "home", tier: "common" },
  { id: "hen", asset: "chicken-base", class: "home", tier: "common" },
  // Milestone 6, step 6.10.
  { id: "xolo", asset: "xoloitzcuintli-1cd7c8", class: "home", tier: "common" },
  { id: "village-hen", asset: "village-chicken-9ba715", class: "home", tier: "common" },
  { id: "goat", asset: "goat-base", class: "home", tier: "eccentric" },
  { id: "moon-cow", asset: "cow-base", class: "provincial", tier: "provincial" },
  { id: "lamb", asset: "sheep-base", class: "provincial", tier: "provincial" },
  { id: "atoll-gull", asset: "herring-gull-base", class: "provincial", tier: "provincial" },
  { id: "canton-pigeon", asset: "pigeon-base", class: "provincial", tier: "provincial" },
  { id: "royal-hart", asset: "deer-base", class: "home", tier: "royal" },
  { id: "royal-owl", asset: "owl-base", class: "home", tier: "royal" },
  { id: "crystal-dragonling", asset: "crystal-dragonling-base", class: "fantasy", tier: "fantasy" },
  { id: "pig", asset: "pig-base", class: "home", tier: "eccentric" },
  { id: "penguin", asset: "penguin-base", class: "home", tier: "eccentric" },
  { id: "crow", asset: "crow-base", class: "home", tier: "eccentric" },
  { id: "frog", asset: "frog-base", class: "home", tier: "eccentric" },
  { id: "snail", asset: "snail-base", class: "home", tier: "eccentric" },
  { id: "ox", asset: "ox-base", class: "home", tier: "eccentric" },
  { id: "ibex", asset: "alpine-ibex-base", class: "home", tier: "eccentric" },
  { id: "parrot", asset: "parrot-base", class: "home", tier: "eccentric" },
  { id: "giant-frog", asset: "beelzebufo-giant-frog-29beae", class: "home", tier: "eccentric" },
  { id: "turbo-snail", asset: "turbo-snail-6b500c", class: "home", tier: "eccentric" },
  { id: "mountain-hare", asset: "mountain-hare-base", class: "home", tier: "eccentric" },
  { id: "rat", asset: "rat-base", class: "home", tier: "eccentric" },
  { id: "fox", asset: "fox-base", class: "home", tier: "eccentric" },
  { id: "compsognathus", asset: "compsognathus-base", class: "home", tier: "eccentric" },
  { id: "pteranodon", asset: "pteranodon-base", class: "home", tier: "eccentric" },
  { id: "hermit-crab", asset: "hermit-crab-base", class: "home", tier: "eccentric" },
  { id: "shore-crab", asset: "shore-crab-base", class: "home", tier: "eccentric" },
  { id: "reef-crab", asset: "reef-crab-base", class: "home", tier: "eccentric" },
  { id: "sea-turtle", asset: "sea-turtle-base", class: "home", tier: "eccentric" },
  { id: "red-fire-dragonling", asset: "red-fire-dragonling-base", class: "fantasy", tier: "fantasy" },
  { id: "purple-flame-dragonling", asset: "purple-flame-dragonling-base", class: "fantasy", tier: "fantasy" },
  { id: "green-gas-dragonling", asset: "green-gas-dragonling-base", class: "fantasy", tier: "fantasy" },
  { id: "royal-elephant", asset: "elephant-base", class: "home", tier: "royal" },
  { id: "royal-giraffe", asset: "giraffe-base", class: "home", tier: "royal" },
  { id: "koi", asset: "koi-base", class: "home", tier: "eccentric" },
  { id: "spectral-stag", asset: "spectral-stag-d19dc1", class: "fantasy", tier: "fantasy" },
  // Milestone 8: Volume Two's duckling, a story companion (opened by the volume's mark, never dealt).
  { id: "mallard", asset: "duck-base", class: "home", tier: "story" },
  { id: "raccoon", asset: "raccoon-base", class: "provincial", tier: "provincial" },
  { id: "camel", asset: "camel-base", class: "provincial", tier: "provincial" },
  { id: "reindeer", asset: "reindeer-base", class: "provincial", tier: "provincial" },
  { id: "ankylosaurus", asset: "ankylosaurus-base", class: "provincial", tier: "provincial" },
  { id: "parasaurolophus", asset: "parasaurolophus-base", class: "provincial", tier: "provincial" },
  { id: "stegosaurus", asset: "stegosaurus-base", class: "provincial", tier: "provincial" },
  { id: "dachshund", asset: "dog-base", class: "provincial", tier: "provincial" },
  { id: "swan", asset: "duck-base", class: "provincial", tier: "provincial" },
  { id: "stork", asset: "duck-base", class: "provincial", tier: "provincial" },
  { id: "puffin", asset: "penguin-base", class: "provincial", tier: "provincial" },
  { id: "red-panda", asset: "own-red-panda", class: "provincial", tier: "provincial" },
  { id: "hedgehog", asset: "own-hedgehog", class: "provincial", tier: "provincial" },
  { id: "bulldog", asset: "own-bulldog", class: "provincial", tier: "provincial" },
  { id: "tortoise", asset: "own-tortoise", class: "provincial", tier: "provincial" },
  { id: "station-terrier", asset: "dog-base", class: "provincial", tier: "provincial" },
  { id: "hill-sheep", asset: "sheep-base", class: "provincial", tier: "provincial" },
]);

// The tiers the desk approves a new kind with (Common is the five home animals above).
export const APPROVAL_TIERS = Object.freeze(["eccentric", "provincial", "royal"]);

export const kindByAsset = (asset, kinds = COMPANION_KINDS) => kinds.find((kind) => kind.asset === asset) || null;
