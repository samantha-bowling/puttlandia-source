// The Pro Shop's Home & Garden counter, as data (docs/design/home-garden-counter.md, phase 1; docs/home.md 10.1;
// docs/economy.md 11.1). Pure: no React, no storage, and nothing from src/rpg/ (the economy never imports the layer).
//
// What the counter deals from, vetted once and written out in full, so a Polyfork knob changing later never renames
// or recolours what a player owns. APPEND-ONLY: never edit, reorder or remove a base or a colourway; add at the end.
//
// - FURNISHING_BASES: garden pieces (`HOME_PIECES` in src/game/home-layout.js) whose Polyfork model has colourways,
//   each with its colourways other than the one the Ministry's own copy wears (`own`), and each colourway's colours
//   (its Polyfork preset, every zone). The counter's own pieces (the pergola, the greenhouse, the parasols...) follow
//   with every colourway, since no copy of theirs is given. Left out: the vegetable bed and the stepping stone (ground, not furniture), the
//   bistro set (two models, two sets of colourways) and the compost heap.
// - SEED_BASES: the garden's everyday plants (`PLANTS`), each with its own colourways but the one it grows in now
//   (owner, 2026-11-22, decision 2: a seed is a new colour variety of a plant the garden already has, so no new model).
//   The provinces' oddities are never dealt (docs/economy.md 11.2).
// - ACCESSORY_BASES: the counter's accessory kinds (`ACCESSORIES` with `from: "counter"` in
//   src/rpg/companions/accessories.js; tests/home-garden-counter.test.js keeps the two in step). They are drawn from
//   primitives in two colours, so a dealt one takes two of the month's theme colours that can be told apart.
//
// Colourways were read from https://polyfork.dev/cdn/<asset>-params.json (`presets`) on 2026-11-22.

import { SEASON_MONTHS } from "@/lib/clock";

export const FURNISHING_BASES = Object.freeze(
  [
    {
      id: "bench",
      noun: "Bench",
      own: "park-green",
      colorways: {
        "teak-iron": ["#3F4247", "#8A5A44"],
        "transit-red": ["#3F4247", "#A34A38"],
        "harbor-blue": ["#6F8FA0", "#ECE5D3"],
        "weathered-stone": ["#B5AEA0", "#8A5A44"],
      },
    },
    {
      id: "flowers",
      noun: "Flower Bed",
      own: "cottage-mix",
      colorways: {
        "meadow-blue": ["#8D6741", "#422D25", "#5F743D", "#A26786", "#B78742", "#517486", "#8B3D26", "#A59E89", "#E6E4E2"],
        "sun-border": ["#CEA772", "#593C2A", "#758643", "#C25D44", "#E68F26", "#A26786", "#8B3D26", "#DEDAD7", "#E6E4E2"],
      },
    },
    {
      id: "apple",
      noun: "Apple Tree",
      own: "orchard-red",
      colorways: {
        "golden-orchard": ["#8D6741", "#758643", "#869750", "#475936", "#E68F26", "#DEDAD7", "#E6E4E2"],
        "old-orchard": ["#593C2A", "#5F743D", "#758643", "#475936", "#B8562B", "#A26786", "#E6E4E2"],
      },
    },
    {
      id: "lamp",
      noun: "Lamp Post",
      own: "oak-iron",
      colorways: {
        "weathered-ash": ["#B89B72", "#8C6A4A", "#3C4550", "#E8DCC0", "#6F4E37", "#F2E8D2", "#FFD38A", "#4A3410"],
        "village-green": ["#8C6A4A", "#6F4E37", "#4A6A4F", "#E8DCC0", "#B89B72", "#FFE6BF", "#4A3410", "#FFBE57"],
        "market-red": ["#6F4E37", "#8C6A4A", "#9A3B32", "#E8DCC0", "#B89B72", "#FFE6BF", "#4A3410", "#FFBE57"],
      },
    },
    {
      id: "can",
      noun: "Watering Can",
      own: "weathered-green",
      colorways: {
        "barn-red": ["#A44637", "#DEDAD7", "#8B3D26", "#422D25", "#6790A8", "#E6E4E2"],
        galvanised: ["#DEDAD7", "#786A5C", "#68584A", "#593C2A", "#6790A8", "#E6E4E2"],
        "copper-pot": ["#AB704E", "#CEA772", "#764F35", "#422D25", "#6790A8", "#E6E4E2"],
      },
    },
    {
      id: "birdbath",
      noun: "Birdbath",
      own: "cast-stone",
      colorways: {
        "weathered-limestone": ["#E7EAEA", "#7B8A93", "#D8DDDF", "#5E8FB5", "#4E8148"],
        "painted-concrete": ["#F8F6EE", "#E7EAEA", "#F2F1EE", "#8FBFD9", "#6FA45C"],
        "dark-granite": ["#7B8A93", "#55636D", "#3E4A52", "#5E8FB5", "#356035"],
        terracotta: ["#C7A87C", "#9C7A4F", "#D9C9A8", "#8FBFD9", "#4E8148"],
      },
    },
    {
      id: "gnome",
      noun: "Gnome",
      own: "meadow",
      colorways: {
        "classic-blue": ["#BF3F35", "#DDDBD6", "#3F6694", "#C9A93F", "#3D2A20", "#6F9A40", "#9A6A3E"],
        woodland: ["#4F7A3A", "#A65F30", "#C49A3C", "#45302A", "#7A8F45", "#D98B7A"],
        "weathered-stone": ["#8F8A83", "#BBB7AF", "#AAA59D", "#A59D95", "#4F4B48", "#8B867E", "#7F7B74", "#67635E", "#98938B", "#A09C95", "#8D8880", "#78746D"],
      },
    },
    {
      id: "planter",
      noun: "Planter",
      own: "sakura-concrete",
      colorways: {
        "warm-stone": ["#ECE8DE", "#B9A88C", "#63503C", "#3F8A5E", "#F7C9D6", "#F7F5EF", "#F2A8BE"],
        "charcoal-street": ["#4E5459", "#2E3134", "#1B1D20", "#2F6B4F", "#F2A8BE", "#E3EDF2", "#E07E9E"],
        "summer-green": ["#D8DADD", "#6B7278", "#42352A", "#3F8A5E", "#6FA860", "#9CC46B", "#2F6B4F"],
      },
    },
    {
      id: "deckchair",
      noun: "Deckchair",
      own: "seaglass",
      colorways: {
        "promenade-blue": ["#E4E2DE", "#A6B7D6", "#F8F6F0"],
        "marram-green": ["#A19D93", "#6B7F6A", "#F5F2EB"],
        "shell-pink": ["#B3ABA0", "#E9B6A4", "#F8F6F0"],
      },
    },
    {
      id: "picnic",
      noun: "Picnic Table",
      own: "park-brown",
      colorways: {
        "honey-pine": ["#C87738", "#906340", "#9EA19F", "#F2F6F8", "#DCAA42", "#E5D5C4"],
        driftwood: ["#9B8C73", "#77726D", "#616060", "#F2F6F8", "#DCAA42", "#E5D5C4"],
        "dark-stain": ["#653115", "#48372D", "#9EA19F", "#F2F6F8", "#DCAA42", "#E5D5C4"],
        "park-green": ["#4C5737", "#906340", "#9EA19F", "#F2F6F8", "#DCAA42", "#E5D5C4"],
      },
    },
    {
      id: "wheelbarrow",
      noun: "Wheelbarrow",
      own: "oak",
      colorways: {
        weathered: ["#A59E89", "#786A5C", "#422D25", "#8B8473", "#593C2A", "#B78742", "#E6E4E2"],
        "red-paint": ["#A44637", "#764F35", "#422D25", "#68584A", "#593C2A", "#B78742", "#E6E4E2"],
        "green-paint": ["#5F743D", "#764F35", "#422D25", "#DEDAD7", "#593C2A", "#B78742", "#E6E4E2"],
      },
    },
    {
      id: "potting",
      noun: "Potting Bench",
      own: "garden-pine",
      colorways: {
        "weathered-grey": ["#DEDAD7", "#A59E89", "#8B8473", "#786A5C", "#593C2A", "#422D25", "#E6E4E2"],
        "barn-red": ["#CEA772", "#A44637", "#8B3D26", "#B28E6E", "#593C2A", "#422D25", "#E6E4E2"],
        "dark-oak": ["#B28E6E", "#8D6741", "#764F35", "#AB704E", "#593C2A", "#422D25", "#E6E4E2"],
      },
    },
    {
      id: "lantern",
      noun: "Stone Lantern",
      own: "weathered-grey",
      colorways: {
        "pale-granite": ["#F2EFE7", "#E4E2DC", "#C7CBCC", "#8A9197", "#4E5459"],
        "dark-basalt": ["#8A9197", "#6B7278", "#4E5459", "#2E3134", "#1B1D20"],
        "mossy-shrine": ["#D8D2C4", "#C7CBCC", "#A9AFB4", "#3F8A5E", "#42352A"],
        "warm-sandstone": ["#F2EFE7", "#D9CFBC", "#B9A88C", "#6FA860", "#63503C"],
      },
    },
    {
      id: "hammock",
      noun: "Hammock",
      own: "faded-orange",
      colorways: {
        khaki: ["#9B8C73", "#E5D5C4", "#906340", "#48372D", "#F2F6F8", "#DCAA42", "#E3E2E5"],
        sand: ["#E5D5C4", "#9B8C73", "#715540", "#653115", "#F2F6F8", "#DCAA42", "#E3E2E5"],
        "forest-olive": ["#787F44", "#E5D5C4", "#906340", "#48372D", "#F2F6F8", "#DCAA42", "#E3E2E5"],
      },
    },
    {
      id: "lounger",
      noun: "Lounge Chair",
      own: "seaglass",
      colorways: {
        "promenade-blue": ["#E4E2DE", "#A6B7D6", "#F8F6F0", "#474540", "#ECE7DE", "#5C4F42", "#E8D9B5"],
        "marram-green": ["#A19D93", "#6B7F6A", "#F5F2EB", "#474540", "#ECE7DE", "#5C4F42", "#D6C49C"],
        "shell-pink": ["#B3ABA0", "#E9B6A4", "#F8F6F0", "#474540", "#ECE7DE", "#7E6E59", "#E8D9B5"],
        "oiled-teak": ["#A28E74", "#EDD68F", "#F8F6F0", "#474540", "#E4E2DE", "#5C4F42", "#E8D9B5"],
      },
    },
    {
      id: "rocker",
      noun: "Rocking Chair",
      own: "porch-pine",
      colorways: {
        "fresh-pine": ["#D9A87E", "#8F9C7A", "#E6D8BB", "#9FB4B0", "#6A4B5A", "#F6F2EB", "#5A4A37"],
        "silvered-old": ["#9A9184", "#BCBB9B", "#CDB894", "#B08A3E", "#5D7A76", "#F6F2EB", "#33312F"],
        "dark-stained": ["#5A4A37", "#C79A5F", "#8A5C3B", "#2F3D55", "#B08A3E", "#2B2320", "#9D8F7A"],
      },
    },
    {
      id: "firepit",
      noun: "Fire Pit",
      own: "granite-hearth",
      colorways: {
        "river-slate": ["#3F4D55", "#A3A099", "#1C3323", "#6E6B63", "#E0DFDB", "#3A2A1E", "#75563B", "#4A3527", "#C2A479", "#E2833F", "#F0C05A", "#E0D2B4"],
        "mossy-stones": ["#6E6B63", "#87847C", "#3F4D55", "#6F8F3C", "#E0DFDB", "#3A2A1E", "#5D4430", "#4A3527", "#C2A479", "#E2833F", "#F0C05A", "#E0D2B4"],
        "pale-sandstone": ["#A5855E", "#C2A479", "#75563B", "#8C6A47", "#E0DFDB", "#4A3527", "#5D4430", "#3A2A1E", "#F8F3EC", "#E2833F", "#F0C05A", "#E0D2B4"],
      },
    },
    {
      id: "birdhouse",
      noun: "Birdhouse",
      own: "oak-and-moss",
      colorways: {
        "weathered-grey": ["#A3A099", "#87847C", "#6E6B63", "#3A2A1E"],
        "cedar-and-red": ["#C2A479", "#75563B", "#C94F3D", "#3A2A1E"],
        "deep-pine": ["#8C6A47", "#5D4430", "#25402C", "#1C3323"],
      },
    },
    // The counter's own pieces (2026-11-22), bought and never given: every colourway is new, so `own` is null.
    {
      id: "pergola",
      noun: "Pergola",
      own: null,
      colorways: {
        "oak-terracotta": ["#E0A96D", "#C97B4A", "#4A4F52"],
        "walnut-charcoal": ["#8A6E4E", "#4A3825", "#7A8285"],
        "bleached-olive": ["#D9CBB6", "#7E8F6B", "#4A4F52"],
        "cream-brass": ["#F8F1E7", "#A98F6F", "#C9A227"],
      },
    },
    {
      id: "greenhouse",
      noun: "Greenhouse",
      own: null,
      colorways: {
        "cream-brick": ["#B8562B", "#B6AEA7", "#6790A8", "#A59E89", "#B28E6E", "#B78742", "#CAC6C2"],
        "sage-frame": ["#B8562B", "#869750", "#6790A8", "#5F743D", "#B28E6E", "#B78742", "#CAC6C2"],
        "slate-stone": ["#8B8473", "#B6AEA7", "#517486", "#786A5C", "#68584A", "#B78742", "#CAC6C2"],
        "dark-timber": ["#B8562B", "#764F35", "#6790A8", "#593C2A", "#B28E6E", "#B78742", "#CAC6C2"],
      },
    },
    {
      id: "pool",
      noun: "Garden Pool",
      own: null,
      colorways: {
        "driftwood-slate": ["#D9C9A8", "#55636D", "#3E4A52", "#F8F6EE", "#8FBFD9", "#5E8FB5", "#F2F1EE", "#3D6B92", "#D8DDDF"],
        graphite: ["#D8DDDF", "#3E4A52", "#2E3338", "#E7EAEA", "#8FBFD9", "#3D6B92", "#F2F1EE", "#F0A03C", "#7B8A93"],
        sandstone: ["#C7A87C", "#6E5238", "#4A3927", "#F8F6EE", "#8FBFD9", "#5E8FB5", "#F2F1EE", "#B9553F", "#D9C9A8"],
        seafoam: ["#E7EAEA", "#4E8148", "#356035", "#F8F6EE", "#8FBFD9", "#5E8FB5", "#D8DDDF", "#F0A03C", "#9CC46E"],
      },
    },
    {
      id: "swingtree",
      noun: "Swing Tree",
      own: null,
      colorways: {
        "lakeside-oak": ["#715540", "#4C5737", "#AE6125", "#E5D5C4", "#E3E2E5"],
        "grey-alder": ["#77726D", "#787F44", "#DCAA42", "#E5D5C4", "#E3E2E5"],
        "dusk-oak": ["#48372D", "#223221", "#9C471C", "#C09478", "#DADBDC"],
      },
    },
    {
      id: "cafeparasol",
      noun: "Cafe Parasol",
      own: null,
      colorways: {
        terracotta: ["#C97B4A", "#F8F1E7", "#E0A96D", "#DADEDF"],
        "olive-grove": ["#5C6E52", "#F3EEE6", "#6B5137", "#C9B79A"],
        "linen-sienna": ["#F8F1E7", "#A85436", "#A98F6F", "#DADEDF"],
        "riviera-blue": ["#4E7FA8", "#F8F5EF", "#A98F6F", "#ECEFF0"],
        "bistro-red": ["#B33A3A", "#F8F1E7", "#4A3825", "#7A8285"],
      },
    },
    {
      id: "beachparasol",
      noun: "Beach Parasol",
      own: null,
      colorways: {
        "seaside-pastel": ["#EDD68F", "#A6B7D6", "#9FC6C2", "#8A4B32", "#7C7871", "#D6C49C", "#E8D9B5"],
        "shell-and-cream": ["#E9B6A4", "#F8F6F0", "#D7DFDC", "#A28E74", "#7C7871", "#C3AE86", "#E8D9B5"],
        "dune-grass": ["#8FA37E", "#F5F2EB", "#EDD68F", "#7E6E59", "#6B665E", "#C1AE92", "#E8D9B5"],
        "bleached-driftwood": ["#ECE7DE", "#9FC6C2", "#F5F2EB", "#B3ABA0", "#7C7871", "#C3AE86", "#E8D9B5"],
      },
    },
    {
      id: "lawnchair",
      noun: "Lawn Chair",
      own: null,
      colorways: {
        "harbour-blue": ["#E7EAEA", "#5E8FB5", "#F2F1EE", "#55636D", "#2E3338"],
        "sunset-orange": ["#E7EAEA", "#F0A03C", "#F8F6EE", "#B9553F", "#2E3338"],
        "meadow-green": ["#E7EAEA", "#6FA45C", "#F2D89A", "#22452B", "#2E3338"],
        "brick-red": ["#D8DDDF", "#B9553F", "#F8F6EE", "#8E3A2E", "#141719"],
      },
    },
    {
      id: "swingset",
      noun: "Swing Set",
      own: null,
      colorways: {
        galvanised: ["#D8DDDF", "#E7EAEA", "#2E3338"],
        "park-green": ["#4E8148", "#D8DDDF", "#4A3927"],
        "red-oxide": ["#B9553F", "#E7EAEA", "#2E3338"],
        "harbour-blue": ["#5E8FB5", "#E7EAEA", "#2A4A6B"],
      },
    },
    {
      id: "trampoline",
      noun: "Trampoline",
      own: null,
      colorways: {
        "royal-blue": ["#3D6B92", "#2E3338", "#3E4A52", "#E7EAEA"],
        "meadow-green": ["#4E8148", "#2E3338", "#3E4A52", "#F2F1EE"],
        "sunset-orange": ["#F0A03C", "#2E3338", "#55636D", "#F2F1EE"],
        berry: ["#C96A86", "#2E3338", "#3E4A52", "#E7EAEA"],
      },
    },
    {
      id: "barbecue",
      noun: "Barbecue",
      own: null,
      colorways: {
        graphite: ["#3E4A52", "#2E3338", "#E7EAEA", "#D8DDDF", "#C7A87C", "#7B8A93", "#141719", "#B9553F"],
        "slate-blue": ["#3D6B92", "#2A4A6B", "#E7EAEA", "#D8DDDF", "#9C7A4F", "#7B8A93", "#141719", "#8E3A2E"],
        "brick-red": ["#B9553F", "#8E3A2E", "#F2F1EE", "#D8DDDF", "#9C7A4F", "#7B8A93", "#141719", "#6E5238"],
        forest: ["#4E8148", "#22452B", "#E7EAEA", "#D8DDDF", "#C7A87C", "#7B8A93", "#141719", "#6E5238"],
        cream: ["#F2F1EE", "#D8DDDF", "#55636D", "#7B8A93", "#D9C9A8", "#3E4A52", "#2E3338", "#E7EAEA"],
      },
    },
    {
      id: "heater",
      noun: "Patio Heater",
      own: null,
      colorways: {
        brass: ["#4A4F52", "#E4C98A", "#ECEFF0", "#2E3330", "#7A8285", "#1C1F1E", "#E86A5C"],
        stainless: ["#4A4F52", "#DADEDF", "#F8F5EF", "#2E3330", "#7A8285", "#1C1F1E", "#E86A5C"],
        "matt-black": ["#7A8285", "#4A4F52", "#DADEDF", "#F8F5EF", "#2E3330", "#1C1F1E", "#E86A5C"],
        copper: ["#6B5137", "#C97B4A", "#E4C98A", "#2E3330", "#4A4F52", "#1C1F1E", "#B33A3A"],
      },
    },
    {
      id: "stringlights",
      noun: "String Lights",
      own: null,
      colorways: {
        "campfire-amber": ["#906340", "#223221", "#48372D", "#616060"],
        "weathered-cedar": ["#715540", "#14180D", "#653115", "#77726D"],
        "forest-paint": ["#4C5737", "#394C59", "#48372D", "#616060"],
        "birch-pale": ["#C09478", "#48372D", "#715540", "#77726D"],
      },
    },
    {
      id: "garlandlamp",
      noun: "Garland Lamp Post",
      own: null,
      colorways: {
        "village-black": ["#2E3338", "#516833", "#C2362F", "#E9F2FC"],
        "slate-blue": ["#5E6B80", "#445121", "#8F2E22", "#F1FEFF"],
        "bronze-gold": ["#4B331A", "#516833", "#B79F70", "#E9F2FC"],
      },
    },
    {
      id: "reindeer",
      noun: "Wire Reindeer",
      own: null,
      colorways: {
        "frosted-white": ["#DFE2E3", "#4B331A", "#F1FEFF"],
        champagne: ["#B79F70", "#4B331A", "#F1FEFF"],
        pewter: ["#9FA2A6", "#60513F", "#E9F2FC"],
        evergreen: ["#445121", "#4B331A", "#F1FEFF"],
      },
    },
    {
      id: "jackolantern",
      noun: "Jack-o'-Lantern",
      own: null,
      colorways: {
        classic: ["#F0A03C", "#CD5C10", "#6E5531"],
        cinderella: ["#CD5C10", "#A93206", "#594C4D"],
        ghost: ["#E0DDDD", "#BF947C", "#6E5531"],
        "witch-purple": ["#9160C5", "#5835A0", "#332622"],
      },
    },
    {
      id: "weathervane",
      noun: "Weathervane",
      own: null,
      colorways: {
        "verdigris-brass": ["#3E8F7C", "#D8A63A", "#E3B34A", "#C2531F", "#E88C3C", "#8A9498", "#5EA83A", "#8FCB4A"],
        "copper-oxide": ["#5FB79C", "#B4652E", "#D2703A", "#9E3B18", "#C2531F", "#DDE1E2", "#3B7A2E", "#5EA83A"],
        "black-iron": ["#5A6468", "#E3B34A", "#F2A72C", "#A8412F", "#D2703A", "#DDE1E2", "#5EA83A", "#8FCB4A"],
        "mint-enamel": ["#8FD3B6", "#E3B34A", "#F2E6C8", "#C2531F", "#E88C3C", "#D9C9A3", "#5EA83A", "#8FCB4A"],
      },
    },
    {
      id: "doghouse",
      noun: "Doghouse",
      own: null,
      colorways: {
        "cedar-slate": ["#C7A87C", "#6E5238", "#55636D", "#D9C9A8", "#2E3338", "#4A3927"],
        "painted-sage": ["#6FA45C", "#E7EAEA", "#3E4A52", "#F8F6EE", "#2E3338", "#22452B"],
        "barn-red": ["#B9553F", "#8E3A2E", "#3E4A52", "#D9C9A8", "#2E3338", "#4A3927"],
        "weathered-grey": ["#D8DDDF", "#7B8A93", "#3E4A52", "#E7EAEA", "#2E3338", "#141719"],
      },
    },
    {
      id: "scarecrow",
      noun: "Scarecrow",
      own: null,
      colorways: {
        "harvest-plaid": ["#834421", "#B3693E", "#BF947C", "#EEB14C", "#6E5531", "#783011", "#332622", "#EF740B", "#7A51B1", "#5E8FB5", "#8FBFD9", "#B49745"],
        "witching-hour": ["#6E5531", "#B49745", "#E0DDDD", "#EEB14C", "#332622", "#A36FD1", "#443634", "#5835A0", "#EF740B", "#594C4D", "#978A86", "#CD5C10"],
        "corn-maze": ["#834421", "#B49745", "#BF947C", "#EEB14C", "#AC5A28", "#332622", "#443634", "#A93206", "#783011", "#3D6B92", "#5E8FB5", "#CB754A"],
        "moonlit-ghost": ["#776A68", "#BF947C", "#EBE4E3", "#EEB14C", "#443634", "#A36FD1", "#332622", "#E0DDDD", "#7A51B1", "#5835A0", "#9160C5", "#EF740B"],
      },
    },
    {
      id: "flamingo",
      noun: "Flamingo Float",
      own: null,
      colorways: {
        "hot-pink": ["#FF2E88", "#F9F5EC", "#111114", "#F8F8F4"],
        "vegas-gold": ["#E1AF0F", "#F9F5EC", "#111114", "#F8F8F4"],
        lagoon: ["#11E0FF", "#F9F5EC", "#111114", "#F8F8F4"],
        "velvet-rope": ["#72209A", "#FFDD73", "#111114", "#F8F8F4"],
      },
    },
    {
      id: "herbpot",
      noun: "Herb Pot",
      own: null,
      colorways: {
        "greige-glaze": ["#C9B79A", "#8A6E4E", "#3B2C1E", "#6B5137", "#5C6E52", "#7E8F6B"],
        terracotta: ["#C97B4A", "#7D3A24", "#3B2C1E", "#6B5137", "#3F4C39", "#5C6E52"],
        "charcoal-glaze": ["#4A4F52", "#1C1F1E", "#2E3330", "#8A6E4E", "#7E8F6B", "#9FB89A"],
        "cream-glaze": ["#F8F5EF", "#C9B79A", "#4A3825", "#6B5137", "#3F4C39", "#5C6E52"],
      },
    },
    {
      id: "sundial",
      noun: "Sundial",
      own: "classic",
      colorways: {
        pastel: ["#F9F5EC", "#6C9956", "#E98AA6"],
        canton: ["#D9D3C7", "#5F8A4A", "#B63735"],
      },
    },
    {
      id: "topiaryball",
      noun: "Ball Topiary",
      own: "classic",
      colorways: {
        pastel: ["#F9F5EC", "#6C9956", "#E98AA6"],
        canton: ["#D9D3C7", "#5F8A4A", "#B63735"],
      },
    },
    {
      id: "topiarycone",
      noun: "Cone Topiary",
      own: "classic",
      colorways: {
        pastel: ["#F9F5EC", "#6C9956", "#E98AA6"],
        canton: ["#D9D3C7", "#5F8A4A", "#B63735"],
      },
    },
    {
      id: "topiaryduck",
      noun: "Duck Topiary",
      own: "classic",
      colorways: {
        pastel: ["#F9F5EC", "#6C9956", "#E98AA6"],
        canton: ["#D9D3C7", "#5F8A4A", "#B63735"],
      },
    },
    {
      id: "topiarygolf",
      noun: "Golf Ball Topiary",
      own: "classic",
      colorways: {
        pastel: ["#F9F5EC", "#6C9956", "#E98AA6"],
        canton: ["#D9D3C7", "#5F8A4A", "#B63735"],
      },
    },
    {
      id: "rock",
      noun: "Garden Rock",
      own: null,
      colorways: {
        "field-grey": ["#8B8473", "#DEDAD7", "#5F743D", "#E6E4E2"],
        "pale-limestone": ["#DEDAD7", "#8B8473", "#869750", "#E6E4E2"],
        "red-sandstone": ["#AB704E", "#CEA772", "#5F743D", "#E6E4E2"],
        "dark-granite": ["#68584A", "#8B8473", "#758643", "#DEDAD7"],
      },
    },
  ].map((row) => Object.freeze(row)),
);

export const SEED_BASES = Object.freeze(
  [
    {
      id: "tomato",
      noun: "Tomato",
      own: "vine-ripe",
      colorways: {
        beefsteak: ["#475936", "#869750", "#5F743D", "#8B3D26", "#E68F26", "#8D6741", "#B28E6E", "#422D25", "#E6E4E2"],
        "golden-cherry": ["#475936", "#758643", "#5F743D", "#E68F26", "#CEA772", "#B78742", "#DEDAD7", "#593C2A", "#E6E4E2"],
      },
    },
    {
      id: "strawberry",
      noun: "Strawberry",
      own: "june-bearer",
      colorways: {
        "alpine-wild": ["#475936", "#869750", "#5F743D", "#8B3D26", "#E6E4E2", "#C7762C", "#593C2A", "#DEDAD7"],
        pineberry: ["#475936", "#758643", "#5F743D", "#CEA772", "#E6E4E2", "#E68F26", "#593C2A", "#DEDAD7"],
      },
    },
    {
      id: "sunflower",
      noun: "Sunflower",
      own: "golden",
      colorways: {
        "autumn-beauty": ["#C7762C", "#B8562B", "#593C2A", "#422D25", "#5F743D", "#475936", "#758643", "#E6E4E2"],
        "pale-lemon": ["#CEA772", "#B78742", "#8D6741", "#593C2A", "#869750", "#5F743D", "#95AA5D", "#E6E4E2"],
      },
    },
    {
      id: "turnip",
      noun: "Turnip",
      own: "purple-top",
      colorways: {
        "golden-globe": ["#869750", "#475936", "#758643", "#B8562B", "#CEA772", "#8D6741", "#8B3D26", "#DEDAD7"],
        "white-milan": ["#95AA5D", "#5F743D", "#869750", "#8B8473", "#E6E4E2", "#764F35", "#8B3D26", "#DEDAD7"],
      },
    },
    {
      id: "pumpkin",
      noun: "Pumpkin",
      own: "field-pumpkin",
      colorways: {
        "red-kuri": ["#475936", "#869750", "#95AA5D", "#5F743D", "#B78742", "#A44637", "#593C2A", "#E6E4E2"],
        butternut: ["#475936", "#758643", "#95AA5D", "#5F743D", "#E68F26", "#CEA772", "#8D6741", "#E6E4E2"],
      },
    },
    {
      id: "corn",
      noun: "Sweetcorn",
      own: "sweetcorn",
      colorways: {
        "field-corn": ["#8D6741", "#758643", "#475936", "#B28E6E", "#C7762C", "#AB704E", "#593C2A", "#E6E4E2"],
        "sun-dried": ["#B78742", "#95AA5D", "#869750", "#CEA772", "#E68F26", "#C7762C", "#593C2A", "#E6E4E2"],
      },
    },
    {
      id: "daisy",
      noun: "Daisy",
      own: "lawn",
      colorways: {
        "snow-white": ["#F9F6EF", "#EDEBE7", "#DAB849", "#5D6941", "#698435"],
        crimson: ["#A4323F", "#F9F6EF", "#EFCC4F", "#698435", "#759065"],
        golden: ["#EFCC4F", "#B76D43", "#8A5930", "#698435", "#78A751"],
      },
    },
    {
      id: "dandelion",
      noun: "Dandelion",
      own: "meadow",
      colorways: {
        hedgerow: ["#DAB849", "#B28961", "#78A751", "#5D6941", "#EDEBE7", "#5E4835", "#C3A172"],
        "red-seeded": ["#EFCC4F", "#DAB849", "#698435", "#759065", "#F9F6EF", "#B76D43", "#D6B793"],
        autumn: ["#DAB849", "#B76D43", "#938C4C", "#777D4D", "#EDEBE7", "#4B372B", "#C3A172"],
      },
    },
    {
      id: "clover",
      noun: "Clover",
      own: "meadow",
      colorways: {
        dew: ["#759065", "#94B954", "#AAC9C2", "#78A751", "#5D6941", "#EDEBE7", "#958977"],
        drought: ["#777D4D", "#938C4C", "#C3A172", "#698435", "#8A5930", "#D6B793", "#5E4835"],
        crimson: ["#698435", "#94B954", "#CAE469", "#78A751", "#5D6941", "#A4323F", "#4B372B"],
      },
    },
    {
      id: "carrot",
      noun: "Carrot",
      own: "summer-green",
      colorways: {
        "spring-fresh": ["#5EA83A", "#8FCB4A", "#8FD3B6", "#E3B34A", "#D9C9A3"],
        "ripe-gold": ["#3B7A2E", "#E3B34A", "#B4652E", "#F2A72C", "#D8A63A"],
        "deep-leaf": ["#24552A", "#5EA83A", "#3E8F7C", "#E3B34A", "#B08A55"],
      },
    },
    {
      id: "broccoli",
      noun: "Broccoli",
      own: "deep-leaf",
      colorways: {
        "summer-green": ["#3B7A2E", "#8FCB4A", "#5EA83A", "#F2A72C", "#E3B34A"],
        "spring-fresh": ["#5EA83A", "#8FCB4A", "#8FD3B6", "#E3B34A", "#D9C9A3"],
        "ripe-gold": ["#3B7A2E", "#E3B34A", "#B4652E", "#F2A72C", "#D8A63A"],
      },
    },
    {
      id: "chilli",
      noun: "Chilli",
      own: "summer-green",
      colorways: {
        "spring-fresh": ["#5EA83A", "#8FCB4A", "#8FD3B6", "#E3B34A", "#D9C9A3"],
        "ripe-gold": ["#3B7A2E", "#E3B34A", "#B4652E", "#F2A72C", "#D8A63A"],
        "deep-leaf": ["#24552A", "#5EA83A", "#3E8F7C", "#E3B34A", "#B08A55"],
      },
    },
    {
      id: "marrow",
      noun: "Zucchini",
      own: "spring-fresh",
      colorways: {
        "summer-green": ["#3B7A2E", "#8FCB4A", "#5EA83A", "#F2A72C", "#E3B34A"],
        "ripe-gold": ["#3B7A2E", "#E3B34A", "#B4652E", "#F2A72C", "#D8A63A"],
        "deep-leaf": ["#24552A", "#5EA83A", "#3E8F7C", "#E3B34A", "#B08A55"],
      },
    },
    // The counter's own plants (2026-11-23). The wildflower's marigold and the bush's redcurrant are never sold: the first
    // for fit and tone, the second is the Fondant Hills' sugarcurrant.
    {
      id: "wildflower",
      noun: "Wildflower",
      own: "daisy-white",
      colorways: {
        "cornflower-blue": ["#24467F", "#57C7D8", "#3E8F7C", "#3B7A2E", "#24552A"],
        "meadow-poppy": ["#C2531F", "#5C4028", "#8FCB4A", "#5EA83A", "#3B7A2E"],
      },
    },
    {
      id: "meadowflower",
      noun: "Meadow Flower",
      own: "meadow-gold",
      colorways: {
        "poppy-red": ["#C94F3D", "#4A3527", "#4C8140", "#2F4F2E", "#25402C"],
        "thistle-violet": ["#B8577F", "#7A5A8E", "#6F8F3C", "#4C8140", "#2F4F2E"],
        "snow-daisy": ["#F8F3EC", "#F0C05A", "#77B258", "#3D6B34", "#25402C"],
      },
    },
    {
      id: "fescue",
      noun: "Fescue",
      own: "blue-fescue",
      colorways: {
        meadow: ["#698435", "#78A751", "#8A5930", "#B28961"],
        hedgerow: ["#5D6941", "#759065", "#5E4835", "#847F87"],
        lush: ["#78A751", "#94B954", "#8A5930", "#C3A172"],
      },
    },
    {
      id: "gooseberry",
      noun: "Gooseberry",
      own: "golden-gooseberry",
      colorways: { blackcurrant: ["#593C2A", "#5F743D", "#869750", "#475936", "#A26786", "#DEDAD7", "#E6E4E2"] },
    },
    {
      id: "pricklypear",
      noun: "Prickly Pear",
      own: "summer-fruit",
      colorways: {
        "burgundy-ripe": ["#5A6B38", "#686764", "#616952", "#C84A2A", "#9C1F2C", "#E2DED7"],
        "dusty-olive": ["#47582C", "#7A6345", "#655E3A", "#E5842E", "#D0502A", "#ECEAE3"],
      },
    },
    {
      id: "eggplant",
      noun: "Eggplant",
      own: "deep-leaf",
      colorways: {
        "summer-green": ["#3B7A2E", "#8FCB4A", "#5EA83A", "#F2A72C", "#E3B34A"],
        "spring-fresh": ["#5EA83A", "#8FCB4A", "#8FD3B6", "#E3B34A", "#D9C9A3"],
        "ripe-gold": ["#3B7A2E", "#E3B34A", "#B4652E", "#F2A72C", "#D8A63A"],
      },
    },
    // The second batch (owner, 2026-11-23), read from Polyfork's presets the same day.
    {
      id: "azalea",
      noun: "Azalea",
      own: "satsuki-magenta",
      colorways: {
        "kurume-vermilion": ["#B5433A", "#3E6B4A", "#5C8F4E", "#7FA95C", "#C9A227"],
        "shiro-white": ["#F0F3F6", "#2E4033", "#3E6B4A", "#7FA95C", "#B5433A"],
        "usu-pink": ["#F2C4D2", "#2E4033", "#5C8F4E", "#7FA95C", "#D9A441"],
      },
    },
    {
      id: "bougainvillea",
      noun: "Bougainvillea",
      own: "magenta",
      colorways: {
        crimson: ["#9E2140", "#47582C", "#7A6345", "#4E4C4C"],
        violet: ["#7D3A8F", "#5A6B38", "#7A6345", "#4E4C4C"],
        coral: ["#CF6A45", "#47582C", "#7A6345", "#4E4C4C"],
      },
    },
    {
      id: "butterflybush",
      noun: "Butterfly Bush",
      own: "lineside-purple",
      colorways: {
        "white-profusion": ["#F2F2EC", "#728738", "#928D46", "#715F50", "#A5A546"],
        "dusty-cutting": ["#6E4299", "#63662C", "#AE9F8A", "#D6C396", "#563E26"],
      },
    },
    {
      id: "fern",
      noun: "Fern",
      own: "forest-green",
      colorways: {
        "deep-shade": ["#25402C", "#2F4F2E", "#4C8140", "#6F8F3C", "#75563B"],
        "spring-flush": ["#5F9A4B", "#77B258", "#93C46A", "#C8D98A", "#A5855E"],
        "autumn-bracken": ["#8C6A47", "#A5855E", "#E2833F", "#C2A479", "#5D4430"],
      },
    },
    {
      id: "wheat",
      noun: "Wheat",
      own: "golden-bread",
      colorways: {
        "black-emmer": ["#473427", "#251D19", "#DBCFB2", "#6F7C53"],
        "red-chaff": ["#7B3730", "#A55C4F", "#BDAA93", "#6F7C53"],
      },
    },
    {
      id: "cattail",
      noun: "Cattail",
      own: "summer-green",
      colorways: {
        "spring-shoot": ["#5F9A4B", "#4C8140", "#B3D47F", "#8C6A47", "#E0D2B4"],
        "autumn-sedge": ["#8FA84A", "#6F8F3C", "#C8D98A", "#5D4430", "#E0D2B4"],
        "dry-marsh": ["#A5855E", "#8C6A47", "#C2A479", "#4A3527", "#F4ECE0"],
      },
    },
    {
      id: "sagebrush",
      noun: "Sagebrush",
      own: "silver-sage",
      colorways: {
        "green-sage": ["#8F9C7A", "#7C6A4E", "#9D8F7A", "#D4A63C", "#F6F2EB"],
        drought: ["#BCBB9B", "#6B4A2F", "#CDB894", "#C79A5F", "#ECE9E2"],
        "after-rain": ["#6D7B5B", "#5A4A37", "#9D8F7A", "#B08A3E", "#F6F2EB"],
      },
    },
    {
      id: "taro",
      noun: "Taro",
      own: "manavai",
      colorways: {
        "red-stalk": ["#944226", "#C27A5E", "#618C48", "#82AD60", "#E8D7A3"],
        "dry-season": ["#A38E24", "#BCA32A", "#867626", "#DCC68C", "#F8EAC4"],
      },
    },
    // The owner's own garden oddities (2026-11-23; public/models/garden-oddities.mjs's colourways).
    {
      id: "tulip",
      noun: "Tulip",
      own: "classic",
      colorways: {
        pastel: ["#E98AA6", "#6C9956", "#F9F5EC"],
        canton: ["#B63735", "#F9F5EC", "#5F8A4A"],
      },
    },
    {
      id: "radish",
      noun: "Radish",
      own: "classic",
      colorways: {
        pastel: ["#E98AA6", "#6C9956", "#F9F5EC"],
      },
    },
    {
      id: "teetree",
      noun: "Tee Tree",
      own: null,
      colorways: {
        classic: ["#B63735", "#E8A825", "#7FB0CF", "#E98AA6", "#5F8A4A"],
        pastel: ["#E98AA6", "#7FB0CF", "#9A8CC4", "#E8C468", "#6C9956"],
        canton: ["#F9F5EC", "#E8E4DE", "#5F8A4A"],
      },
    },
    // The Atoll's pink pineapple (Volume Two, 2026-11-23): one look only, its pink, so never a monthly variety.
    {
      id: "pinkpineapple",
      noun: "Pink Pineapple",
      own: "cotton-candy",
      colorways: {},
    },
    // Odd Seeds (owner, 2026-11-23): no everyday packet, so every colourway is a variety (`own` is null). Each sells only
    // in its festival's season (IN_SEASON_ONLY, ODD_SEASONS).
    {
      id: "snowman",
      noun: "Snowman",
      own: null,
      colorways: {
        "classic-red": ["#C2362F",  "#644024"],
        "fir-green": ["#516833",  "#644024"],
        "slate-blue": ["#5E6B80",  "#855A38"],
        cranberry: ["#8F2E22",  "#644024"],
      },
    },
    {
      id: "present",
      noun: "Present",
      own: null,
      colorways: {
        "fir-green-and-red": ["#445121",  "#8F2E22",  "#C2362F",  "#516833",  "#E9EDF0",  "#F1FEFF"],
        "red-and-gold": ["#C2362F",  "#8F2E22",  "#A78257",  "#B79F70",  "#E9EDF0",  "#F1FEFF"],
        "candy-stripe": ["#E9EDF0",  "#C2362F",  "#8F2E22",  "#445121",  "#DFE2E3",  "#F1FEFF"],
        "snow-white-and-blue": ["#E9EDF0",  "#DBDDDB",  "#9FA2A6",  "#5E6B80",  "#DFE2E3",  "#F1FEFF"],
      },
    },
    {
      id: "candycane",
      noun: "Candy Cane",
      own: null,
      colorways: {
        peppermint: ["#F6F1E7",  "#C8102E"],
        spearmint: ["#F2F5EA",  "#1E7A3C"],
        blueberry: ["#EEF1F6",  "#1F56C4"],
        liquorice: ["#F4F0E6",  "#26262C"],
      },
    },
    {
      id: "gazingball",
      noun: "Gazing Ball",
      own: null,
      colorways: {
        "christmas-red": ["#C2362F",  "#B79F70",  "#E9F2FC"],
        "fir-green": ["#516833",  "#B79F70",  "#E9F2FC"],
        gold: ["#A78257",  "#B79F70",  "#E9F2FC"],
        midnight: ["#5E6B80",  "#B79F70",  "#E9F2FC"],
      },
    },
    {
      id: "lollipop",
      noun: "Lollipop",
      own: null,
      colorways: {
        "cherry-cream": ["#D93A4A",  "#FFF6E8"],
        mint: ["#2F9E77",  "#F1FBF4"],
        grape: ["#7C54C4",  "#F5EFFB"],
        "blue-raspberry": ["#2F7FD4",  "#EAF4FC"],
      },
    },
    {
      id: "toadstool",
      noun: "Toadstool",
      own: null,
      colorways: {
        amanita: ["#D02A1E",  "#F2E7CF",  "#FFFFFF"],
        saffron: ["#E08A1A",  "#F6ECD4",  "#FFFFFF"],
        plum: ["#7A3F8F",  "#EEE4D0",  "#FFFFFF"],
        lagoon: ["#1F7A72",  "#F0E9D6",  "#FFFFFF"],
      },
    },
    {
      id: "cupcakeplant",
      noun: "Cupcake",
      own: null,
      colorways: {
        classic: ["#D9506A",  "#FFF1D6",  "#C1272D",  "#6B4226"],
        blueberry: ["#4A6DB5",  "#E9EDFF",  "#3F3A8F",  "#5A4632"],
        "mint-chip": ["#3E8E7E",  "#F2FFF6",  "#C1272D",  "#6B4226"],
        chocolate: ["#8A5A2E",  "#F0DCBC",  "#C1272D",  "#4A3520"],
      },
    },
    {
      id: "icecream",
      noun: "Ice Cream",
      own: null,
      colorways: {
        "strawberry-cream": ["#C8862F",  "#F49ABF",  "#CF1F2B",  "#5A3A1C"],
        "mint-chip": ["#C8862F",  "#A5E3B8",  "#CF1F2B",  "#5A3A1C"],
        "double-chocolate": ["#C8862F",  "#6B3A1E",  "#CF1F2B",  "#5A3A1C"],
        "vanilla-berry": ["#C8862F",  "#FBEED3",  "#CF1F2B",  "#5A3A1C"],
      },
    },
    {
      id: "rubberduck",
      noun: "Rubber Duck",
      own: null,
      colorways: {
        "classic-yellow": ["#E2B65A",  "#EC9A3C",  "#2D2927"],
        "bubblegum-pink": ["#EE9FB9",  "#F2B544",  "#3A2A31"],
        mint: ["#9FD6BD",  "#EF9A48",  "#263330"],
        "sky-blue": ["#79ACD9",  "#F2C14E",  "#232A36"],
      },
    },
    {
      id: "beachball",
      noun: "Beach Ball",
      own: null,
      colorways: {
        "seaside-pastel": ["#9FC6C2",  "#EDD68F",  "#A6B7D6",  "#FFD9A0",  "#D7DFDC",  "#E9B6A4"],
        "sea-glass": ["#9FC6C2",  "#EDF4FF",  "#A6B7D6",  "#ECE7DE",  "#8FA37E",  "#E4E2DE"],
        sherbet: ["#FFD9A0",  "#E9B6A4",  "#EDD68F",  "#A28E74",  "#9FC6C2",  "#C1AE92"],
        "sun-bleached": ["#A19D93",  "#E8D9B5",  "#8C857A",  "#B8A484",  "#6B665E",  "#E4E2DE"],
      },
    },
    {
      id: "crystal",
      noun: "Crystal",
      own: null,
      colorways: {
        amethyst: ["#6334AD",  "#A055C6",  "#6C6A6F"],
        teal: ["#60A7A6",  "#63CADC",  "#45495D"],
        ruby: ["#A0454B",  "#AF8984",  "#45495D"],
        emerald: ["#4EB764",  "#60A7A6",  "#715A4E"],
      },
    },
    {
      id: "geode",
      noun: "Geode",
      own: null,
      colorways: {
        "smoky-agate": ["#5E4431",  "#E4D5B0",  "#B08A4E",  "#9A5234",  "#7E8286",  "#FF7A1E"],
        "fresh-basalt": ["#4B4B50",  "#E9DFC9",  "#8C5A32",  "#6A3624",  "#B7A584",  "#FF7A1E"],
        "blue-lace": ["#553A28",  "#E9DFC9",  "#5F9E9A",  "#3F5666",  "#E4D5B0",  "#FF7A1E"],
        "rose-quartz": ["#5E4431",  "#E4D5B0",  "#C48E4C",  "#A8442A",  "#DE8AA4",  "#FF7A1E"],
      },
    },
    {
      id: "puffball",
      noun: "Puffball",
      own: null,
      colorways: {
        gemmed: ["#F9F6EF",  "#E3DFDB",  "#EDEBE7",  "#4C5345"],
        pear: ["#D6B793",  "#B28961",  "#F9F6EF",  "#4C5345"],
        umber: ["#ADA08F",  "#5E4835",  "#E3DFDB",  "#4C5345"],
        earthball: ["#DAB849",  "#8A5930",  "#C3A172",  "#2C252A"],
      },
    },
  ].map((row) => Object.freeze(row)),
);

// Recolours (owner, 2026-11-23): a furnishing on the monthly shelf may have one part tinted from the month's theme
// colours, the rest of it in the colourway its Ministry copy wears (`rest`). The part is chosen once per piece and is
// painted or cloth, never stone, bare timber or a plant: a bench's slats, a parasol's canopy, a doghouse's walls. `own`
// is that part's colour in `rest`, and `around` the colours of every other part, so a tint is checked against what it
// sits beside (`tintFits`). Read from Polyfork's presets on 2026-11-23. APPEND-ONLY, as the bases are.
export const TINTS = Object.freeze({
  bench: Object.freeze({ zone: "wood", rest: "park-green", own: "#3D6B52", around: Object.freeze(["#3F4247"]) }),
  deckchair: Object.freeze({ zone: "canvasDark", rest: "seaglass", own: "#9FC6C2", around: Object.freeze(["#B3ABA0", "#F5F2EB"]) }),
  hammock: Object.freeze({
    zone: "canvas",
    rest: "faded-orange",
    own: "#C87738",
    around: Object.freeze(["#715540", "#906340", "#9B8C73", "#DCAA42", "#E3E2E5", "#F2F6F8"]),
  }),
  lounger: Object.freeze({
    zone: "stripe",
    rest: "seaglass",
    own: "#9FC6C2",
    around: Object.freeze(["#474540", "#5C4F42", "#B3ABA0", "#E8D9B5", "#ECE7DE", "#F5F2EB"]),
  }),
  cafeparasol: Object.freeze({ zone: "canvas", rest: "terracotta", own: "#C97B4A", around: Object.freeze(["#DADEDF", "#E0A96D", "#F8F1E7"]) }),
  beachparasol: Object.freeze({
    zone: "canvasA",
    rest: "seaside-pastel",
    own: "#EDD68F",
    around: Object.freeze(["#7C7871", "#8A4B32", "#9FC6C2", "#A6B7D6", "#D6C49C", "#E8D9B5"]),
  }),
  lawnchair: Object.freeze({ zone: "webA", rest: "harbour-blue", own: "#5E8FB5", around: Object.freeze(["#2E3338", "#55636D", "#E7EAEA", "#F2F1EE"]) }),
  doghouse: Object.freeze({
    zone: "siding",
    rest: "cedar-slate",
    own: "#C7A87C",
    around: Object.freeze(["#2E3338", "#4A3927", "#55636D", "#6E5238", "#D9C9A8"]),
  }),
  birdhouse: Object.freeze({ zone: "walls", rest: "oak-and-moss", own: "#75563B", around: Object.freeze(["#3A2A1E", "#3D6B34", "#A5855E"]) }),
  gnome: Object.freeze({
    zone: "hat",
    rest: "meadow",
    own: "#B8524A",
    around: Object.freeze(["#4E3528", "#5E2622", "#7D8F3E", "#8C9B4A", "#9C6C4A", "#A6A5A1", "#A87548", "#A88C45", "#CECDC9", "#DD9A87", "#E6B49A"]),
  }),
  can: Object.freeze({ zone: "tin", rest: "weathered-green", own: "#869750", around: Object.freeze(["#475936", "#6790A8", "#758643", "#DEDAD7", "#E6E4E2"]) }),
  trampoline: Object.freeze({ zone: "pad", rest: "royal-blue", own: "#3D6B92", around: Object.freeze(["#2E3338", "#3E4A52", "#E7EAEA"]) }),
  swingset: Object.freeze({ zone: "frame", rest: "galvanised", own: "#D8DDDF", around: Object.freeze(["#2E3338", "#E7EAEA"]) }),
  pool: Object.freeze({
    zone: "wall",
    rest: "driftwood-slate",
    own: "#D9C9A8",
    around: Object.freeze(["#3D6B92", "#3E4A52", "#55636D", "#5E8FB5", "#8FBFD9", "#D8DDDF", "#F2F1EE", "#F8F6EE"]),
  }),
  flamingo: Object.freeze({ zone: "body", rest: "hot-pink", own: "#FF2E88", around: Object.freeze(["#111114", "#F8F8F4", "#F9F5EC"]) }),
  herbpot: Object.freeze({
    zone: "glaze",
    rest: "greige-glaze",
    own: "#C9B79A",
    around: Object.freeze(["#3B2C1E", "#5C6E52", "#6B5137", "#7E8F6B", "#8A6E4E"]),
  }),
  barbecue: Object.freeze({
    zone: "hood",
    rest: "graphite",
    own: "#3E4A52",
    around: Object.freeze(["#141719", "#2E3338", "#7B8A93", "#B9553F", "#C7A87C", "#D8DDDF", "#E7EAEA"]),
  }),
  wheelbarrow: Object.freeze({
    zone: "tray",
    rest: "oak",
    own: "#CEA772",
    around: Object.freeze(["#422D25", "#593C2A", "#68584A", "#8D6741", "#B78742", "#E6E4E2"]),
  }),
  greenhouse: Object.freeze({
    zone: "frame",
    rest: "cream-brick",
    own: "#B6AEA7",
    around: Object.freeze(["#6790A8", "#A59E89", "#B28E6E", "#B78742", "#B8562B", "#CAC6C2"]),
  }),
});

// A tint stands apart from the part's own colour and from every part beside it by at least this (CIELAB), as the
// Garage's paints are kept apart; the theme colour is skipped otherwise.
export const TINT_APART = 20;
export function tintFits(baseId, colour, distance) {
  const tint = TINTS[baseId];
  if (!tint || !/^#[0-9A-F]{6}$/.test(String(colour))) return false;
  return [tint.own, ...tint.around].every((other) => distance(colour, other) >= TINT_APART);
}

// Festive pieces are dealt for a month only in their own season (owner, 2026-11-23): never a jack-o'-lantern in April.
// Odd Seeds and the festival they come with: each sells only while its season's festival is in town (owner,
// 2026-11-23), at most one a month, and turns up in that season's Ministry Surprise.
export const ODD_SEASONS = Object.freeze({ snowman: "frost", present: "frost", candycane: "frost", gazingball: "frost", lollipop: "blossom", toadstool: "blossom", cupcakeplant: "blossom", icecream: "summer", rubberduck: "summer", beachball: "summer", crystal: "harvest", geode: "harvest", puffball: "harvest", teetree: "all" });
// Whether an Odd Seed belongs to a season: its own, or every one (the Tee Tree, "all").
export const oddIn = (baseId, season) => ODD_SEASONS[baseId] === "all" || ODD_SEASONS[baseId] === season;
export const FESTIVALS = Object.freeze({ frost: "winter-revels", blossom: "spring-faire", summer: "summer-fete", harvest: "autumnal-festival" });
export const isOdd = (baseId) => Object.hasOwn(ODD_SEASONS, baseId);
export const IN_SEASON_ONLY = Object.freeze({ jackolantern: "harvest", scarecrow: "harvest", reindeer: "frost", garlandlamp: "frost", ...Object.fromEntries(Object.entries(ODD_SEASONS).filter(([, season]) => season !== "all")) });
export const seasonOfMonth = (month) => SEASON_MONTHS.find((s) => s.months.includes(Number(String(month).slice(5, 7))))?.key || null;
export const inSeason = (baseId, month) => !IN_SEASON_ONLY[baseId] || IN_SEASON_ONLY[baseId] === seasonOfMonth(month);

export const ACCESSORY_BASES = Object.freeze(
  [
    { id: "bandana", noun: "Bandana" },
    { id: "bow", noun: "Bow" },
    { id: "bell", noun: "Bell Collar" },
    { id: "hat", noun: "Straw Hat" },
    { id: "feathered", noun: "Feathered Hat" },
    // Batch 2 (the owner's companion-wear, 2026-11-23, main #322): all from the counter.
    { id: "daisies", noun: "Daisy Chain" },
    { id: "bowtie", noun: "Bow Tie" },
    { id: "tag", noun: "Luggage Tag" },
    { id: "satchel", noun: "Satchel" },
    { id: "bobble", noun: "Pom-Pom Hat" },
    { id: "cap", noun: "Sports Cap" },
    { id: "goggles", noun: "Goggles" },
    { id: "partyhat", noun: "Party Hat" },
  ].map((row) => Object.freeze(row)),
);

// The three kinds the counter sells, in the order a month's recipe deals them.
export const HOME_KINDS = Object.freeze(["furnishing", "accessory", "seed"]);
export const isHomeKind = (kind) => HOME_KINDS.includes(kind);
// The counter's seasons, and each vetted furnishing's size on the season's shelf and the seasons it suits (moved here from
// src/economy/home-seasons.js, 2026-11-23, so the monthly dealer keeps a month's furnishing to its season too: owner,
// 2026-11-23). APPEND-ONLY with the bases.
export const SEASONS = Object.freeze(["frost", "blossom", "summer", "harvest"]);
const ALL = Object.freeze([...SEASONS]);
const f = (size, seasons = ALL) => Object.freeze({ size, seasons: Object.freeze(seasons) });
// Each vetted furnishing's size on the season's shelf and the seasons it suits. APPEND-ONLY with the bases.
export const FURNISHING_FIT = Object.freeze({
  bench: f("everyday"),
  flowers: f("everyday", ["blossom", "summer"]),
  apple: f("large", ["blossom", "harvest"]),
  lamp: f("small"),
  can: f("small", ["blossom", "summer"]),
  birdbath: f("everyday", ["blossom", "summer"]),
  gnome: f("small"),
  planter: f("everyday"),
  deckchair: f("everyday", ["summer"]),
  picnic: f("large", ["blossom", "summer"]),
  wheelbarrow: f("everyday", ["blossom", "harvest"]),
  potting: f("large", ["blossom", "harvest", "frost"]),
  lantern: f("everyday"),
  hammock: f("large", ["summer"]),
  lounger: f("large", ["blossom", "summer"]),
  rocker: f("everyday", ["harvest", "frost"]),
  firepit: f("large", ["frost", "harvest"]),
  birdhouse: f("small"),
  pergola: f("centrepiece"),
  greenhouse: f("centrepiece", ["frost", "blossom", "harvest"]),
  pool: f("centrepiece", ["summer"]),
  swingtree: f("centrepiece", ["blossom", "summer", "harvest"]),
  cafeparasol: f("everyday", ["blossom", "summer"]),
  beachparasol: f("everyday", ["summer"]),
  lawnchair: f("small", ["summer"]),
  swingset: f("large", ["blossom", "summer"]),
  trampoline: f("large", ["summer"]),
  barbecue: f("everyday", ["summer"]),
  heater: f("everyday", ["frost"]),
  stringlights: f("everyday", ["summer", "harvest", "frost"]),
  garlandlamp: f("small", ["frost"]),
  reindeer: f("everyday", ["frost"]),
  jackolantern: f("small", ["harvest"]),
  weathervane: f("small"),
  doghouse: f("everyday"),
  scarecrow: f("everyday", ["harvest"]),
  flamingo: f("small", ["summer"]),
  herbpot: f("small"),
  rock: f("small"),
  sundial: f("everyday", ["blossom", "summer"]),
  topiaryball: f("everyday"),
  topiarycone: f("everyday", ["frost", "blossom"]),
  topiaryduck: f("everyday", ["summer"]),
  topiarygolf: f("everyday"),
});

// Whether a furnishing suits a month's season (a base with no fit listed suits every season).
export function suitsMonth(baseId, month) {
  const fit = FURNISHING_FIT[baseId];
  const m = Number(String(month).slice(5, 7));
  const season = SEASON_MONTHS.find((row) => row.months.includes(m))?.key;
  return !fit || !season || fit.seasons.includes(season);
}


const BASES = {
  furnishing: FURNISHING_BASES,
  seed: SEED_BASES,
  accessory: ACCESSORY_BASES,
};
export const homeBase = (kind, id) => (BASES[kind] || []).find((row) => row.id === id) || null;

// A piece's combination, dealt once across every month, the season's stock and the rack (owner, 2026-11-22).
export function homeKey(piece) {
  if (!piece || !isHomeKind(piece.kind)) return "";
  if (piece.kind === "accessory") return `accessory:${piece.base}:${(piece.colors || []).join("+")}`;
  // A finished piece is its own combination too: the same look in glitter is not the plain one.
  const surface = piece.surface ? `~${piece.surface}` : "";
  // A recoloured piece is its own combination: the part and its colour, on the colourway the rest keeps.
  if (piece.tint) return `${piece.kind}:${piece.base}:${piece.colorway || ""}:${piece.tint}=${piece.color}${surface}`;
  return `${piece.kind}:${piece.base}:${piece.colorway || ""}${surface}`;
}

// Finishes (owner, 2026-11-23): a surface on the whole model. Five are sold, at most one finished piece a month at half
// as much again (FINISHED_PRICE); none is metallic or rainbow, so none passes for a championship band. Frosted sells only
// in Frost. The bands (silver, gold, holographic) are won, never sold: only a festival champion's Odd Seed wears one.
export const SURFACES = Object.freeze({
  glitter: Object.freeze({ word: "Glitter" }),
  glazed: Object.freeze({ word: "Glazed" }),
  velvet: Object.freeze({ word: "Velvet" }),
  frosted: Object.freeze({ word: "Frosted", season: "frost" }),
  glow: Object.freeze({ word: "Glow" }),
});
export const BANDS = Object.freeze(["silver", "gold", "holo"]);
export const FINISHED_PRICE = 1.5;
export const isSurface = (id) => typeof id === "string" && Object.hasOwn(SURFACES, id);
export const isBand = (id) => BANDS.includes(id);
// A surface on sale in a month: frosted only in Frost's.
export const surfaceInSeason = (id, month) => isSurface(id) && (!SURFACES[id].season || seasonOfMonth(month) === SURFACES[id].season);
// The noun a finished piece is named with: "Glitter Bench".
export const surfaceNoun = (id, noun) => (isSurface(id) ? `${SURFACES[id].word} ${noun}` : noun);

// Its name: a theme word and the base's noun, never a word twice ("Pumpkin Patch Pumpkin").
export function homeName(word, noun) {
  const nounWords = noun.toLowerCase().split(" ");
  if (
    word
      .toLowerCase()
      .split(" ")
      .some((w) => nounWords.includes(w))
  )
    return null;
  return `${word} ${noun}`;
}

// How near a colourway is to a theme, and the colour that stands for it on a shelf and in the shop's checks. Only the
// colours that differ between a base's colourways count (a bench's iron is the same in most), and each counts its
// nearest theme colour. `distance(a, b)` is the shop's CIELAB distance (src/economy/looks.js), passed in.
export function colourwayLook(base, colorway, themeColours, distance) {
  const all = Object.values(base.colorways);
  const own = base.colorways[colorway];
  if (!own || !themeColours.length) return null;
  const varying = own.filter((c) => !all.every((other) => other.includes(c)));
  const counted = varying.length ? varying : own;
  const near = (c) => Math.min(...themeColours.map((t) => distance(c, t)));
  let color = counted[0];
  let total = 0;
  for (const c of counted) {
    const d = near(c);
    total += d;
    if (d < near(color)) color = c;
  }
  return { colorway, color, score: total / counted.length };
}

// A base's colourways, nearest the theme first (ties by the list's order).
export function colourwaysByTheme(base, themeColours, distance) {
  return Object.keys(base.colorways)
    .map((name, i) => ({
      ...colourwayLook(base, name, themeColours, distance),
      i,
    }))
    .sort((a, b) => a.score - b.score || a.i - b.i)
    .map(({ i: _i, ...look }) => look);
}
