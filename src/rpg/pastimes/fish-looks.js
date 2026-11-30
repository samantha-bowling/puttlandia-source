// What each fish looks like: its body (fishing.js `body`) and the options it is built with, so the fish the citizen
// holds up and the pictures in the tin (public/fish/<id>.webp, `npm run fish:pictures`) are the same fish. Pure: no
// imports.
//
// Two kinds of body:
//   - a Polyfork body (its own colour zones and shape ranges, from https://polyfork.dev/cdn/<body>-params.json): the
//     koi, the reef fish, the pikes and the coelacanth, and the new waters' crab, moray, sea turtle and frog;
//   - the owner's freshwater fish kit (FISH_KIT, public/models/freshwater-fish.mjs; the owner, 2026-11-24): every
//     freshwater-named fish, each a `kind` and `pattern` in its own colours, its pattern placed by a `seed` from its
//     id, so it is the same fish every time.
//
// Changing a look here means rendering the pictures again. A fish not listed (a generated province's) wears the kit
// body its name's noun calls for (GEN_KIT: a Perch a perch, a Dace a trout...) in its own tint, its picture the plain
// white kit fish of that kind and pattern (public/fish/_<kind>-<pattern>.webp) tinted in the page (the owner,
// 2026-11-24). One with no noun known stays a koi in its tint (public/fish/_koi.webp).
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const out = (c) => "#" + c.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0")).join("");
const shade = (h, t) => out(hex(h).map((v) => (t < 0 ? v * (1 + t) : v + (255 - v) * t)));
// A koi's coat: "patched" (two-tone, the classic), "solid", "saddle" (dark back), "speckled" (small dark marks).
const koi = (t, { coat = "patched", mark = shade(t, -0.4), fin = shade(t, 0.4), ...shape } = {}) => {
  const c = {
    patched: { patch: mark, crown: shade(mark, -0.1), patch2: shade(t, -0.6) },
    solid: { patch: shade(t, -0.06), crown: shade(t, -0.1), patch2: shade(t, -0.14) },
    saddle: { patch: mark, crown: mark, patch2: mark },
    speckled: { patch: shade(t, -0.1), crown: shade(t, -0.18), patch2: mark },
  }[coat];
  return { body: t, ...c, fin, finBase: shade(t, -0.12), finRay: shade(t, -0.45), lip: shade(t, 0.55), barbel: shade(t, 0.5), ...shape };
};
const chromis = (t, { belly = shade(t, 0.55), ...rest } = {}) => ({ body: t, belly, stripe: shade(t, 0.7), chin: shade(t, 0.6), fin: shade(t, 0.1), pectoral: shade(t, 0.3), axil: shade(t, -0.4), ...rest });
// The kit's options for a fish: its kind and pattern (`shape`, kept apart from the colours and numbers), and its
// colours: the body, a paler belly, the fins and the pattern's colour.
export const FISH_KIT = "own-freshwater-fish";
// A fish's pattern seed from its id, inside the kit's own range (0 to 99).
export const seedOf = (id) => [...id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 100;
const kit = (id, kind, pattern, t, { fin, mark, size = 0.3, strength = 0.8 }) => [
  FISH_KIT,
  { body: t, belly: shade(t, 0.55), fin, patternColor: mark, size, seed: seedOf(id), patternStrength: strength },
  Object.freeze({ kind, pattern }),
];
const cuda = (t, { bars = shade(t, -0.3), ...rest } = {}) => ({ back: shade(t, -0.25), upper: t, flank: shade(t, 0.35), belly: shade(t, 0.65), bars, barShadow: shade(t, 0.3), fin: shade(t, 0.1), finEdge: shade(t, -0.4), ...rest });

// Each founding fish: [body, look, shape?]: its body, createAsset's colours and numbers for it, and for a kit fish its
// kind and pattern.
export const LOOKS = Object.freeze({
  pondmaster: ["koi-base", koi("#E2A72E", { mark: "#C7471F", fin: "#F6DFA6", build: 1, fins: 1.2, tail: 1.15 })],
  "drizzle-perch": kit("drizzle-perch", "perch", "bars", "#5B6E9C", { fin: "#3E4E78", mark: "#2C3656" }),
  "bandstand-bream": kit("bandstand-bream", "carp", "scales", "#C9A04A", { fin: "#E9CF8A", mark: "#9C7A30", size: 0.6 }),
  "spotted-scorecard": ["koi-base", koi("#F4F1EA", { coat: "speckled", mark: "#22263A", fin: "#F7F4EC", build: 0.4 })],
  "moonlit-minnow": kit("moonlit-minnow", "minnow", "stripe", "#2E3F73", { fin: "#3D5290", mark: "#E8EEFA" }),
  "ducks-shadow": kit("ducks-shadow", "catfish", "plain", "#26233A", { fin: "#4A4566", mark: "#15131F", size: 0.6 }),
  "flamingo-chromis": ["chromis-base", chromis("#F28AB0", { belly: "#FFD9E6", axil: "#9C2E5C" })],
  "tribunal-tang": ["yellow-tang-base", { body: "#8C8E96", fin: "#E0B43A", belly: "#A7A9B0", cheek: "#B9BBC2", sail: 1.2 }],
  "sunset-angelfish": ["flame-angelfish-ce502b", { body: "#F06A3A", socket: "#C9502A", lip: "#F7905F", fin: "#D44E30", transition: "#C2508A", blue: "#6B3FA0", bars: "#3A1F2E" }],
  "lifeguard-cardinal": ["banggai-cardinalfish-21f6fc", { body: "#F6F2EE", stripe: "#D8423A", fin: "#F0C6C2", ray: "#E07C74", lip: "#F8E1DE", spots: "#FFFFFF" }],
  foxface: ["foxface-rabbitfish-6a7006", {}],
  "arcade-firefish": ["firefish-base", { violet: "#7C4DFF", lavender: "#B9A3FF", cheek: "#E0D6FF", red: "#FF3DA8", scarlet: "#FF3DA8", flame: "#FF5CB8", orange: "#FF8AD0", burgundy: "#7A1F5C", tailDark: "#5A1A48", face: "#7DF9FF", faceLight: "#B8FCFF" }],
  "millers-thumb": kit("millers-thumb", "catfish", "spots", "#7A5A3A", { fin: "#5E4428", mark: "#3A2A1A" }),
  "turnstone-trout": kit("turnstone-trout", "trout", "spots", "#A79B7E", { fin: "#C9BFA4", mark: "#3E3A2E" }),
  "sluice-gudgeon": kit("sluice-gudgeon", "catfish", "bars", "#8D9199", { fin: "#6E727A", mark: "#4C5058", size: 0.1 }),
  "breezy-dace": kit("breezy-dace", "trout", "stripe", "#C9CED6", { fin: "#DDE1E7", mark: "#5C7FA6", size: 0, strength: 1 }),
  "lockkeepers-pike": ["barracuda-base", cuda("#6E7A3E", { bars: "#3E4622" })],
  "flour-carp": kit("flour-carp", "carp", "scales", "#F2EAD8", { fin: "#FFFDF6", mark: "#D8C79E", size: 0.8, strength: 1 }),
  "far-rower-perch": kit("far-rower-perch", "perch", "bars", "#5E7F55", { fin: "#C9643A", mark: "#2A3D24" }),
  "plaque-bream": kit("plaque-bream", "carp", "scales", "#A9773F", { fin: "#7A5228", mark: "#7E5428", size: 0.7 }),
  "mist-char": kit("mist-char", "trout", "spots", "#C7B8E8", { fin: "#E9E1FA", mark: "#F2A0B6" }),
  "mere-monarch": ["koi-base", koi("#E9C24A", { coat: "saddle", mark: "#8E1F2C", fin: "#F7E2A0", build: 0.9, fins: 1.2, tail: 1.15, barbels: 1.3 })],
  "snowmelt-whitefish": kit("snowmelt-whitefish", "trout", "plain", "#E4E8EE", { fin: "#DDE6F2", mark: "#9FB3CC", strength: 1 }),
  coelacanth: ["coelacanth-base", { body: "#3E5A7A", scale: "#2E4258", gill: "#283A50" }],
  "racing-roach": kit("racing-roach", "carp", "plain", "#C9CDD2", { fin: "#D2462A", mark: "#9A9EA4", size: 0.2, strength: 1 }),
  "current-chub": kit("current-chub", "carp", "scales", "#7B8A6A", { fin: "#D2532E", mark: "#5A664C", size: 0.6 }),
  "lane-dace": kit("lane-dace", "trout", "stripe", "#C2C9D2", { fin: "#F0F3F8", mark: "#1F2A44", size: 0, strength: 1 }),
  "ferry-gudgeon": kit("ferry-gudgeon", "catfish", "spots", "#B39A72", { fin: "#D8C9A8", mark: "#34465E", size: 0.1 }),
  "starting-pistol-pike": ["great-barracuda-8dd12b", cuda("#5F6B3A", { bars: "#C9C25A", barWidth: 1.2 })],
  "golden-duckling-carp": kit("golden-duckling-carp", "carp", "scales", "#FFD23F", { fin: "#FFF0B0", mark: "#F08A24", size: 0.7 }),
  // The new waters (the owner, 2026-11-27): Timber Run.
  "sawdust-dace": kit("sawdust-dace", "trout", "stripe", "#C9A46E", { fin: "#DCC090", mark: "#7A5E36" }),
  "lumberjack-perch": kit("lumberjack-perch", "perch", "bars", "#A8463A", { fin: "#7A2E24", mark: "#3A1A16" }),
  "knotty-gudgeon": kit("knotty-gudgeon", "catfish", "spots", "#6B5038", { fin: "#86684C", mark: "#3A2A1C" }),
  "pinecone-minnow": kit("pinecone-minnow", "minnow", "plain", "#7A5A3A", { fin: "#96765A", mark: "#4A3422" }),
  "log-flume-eel": kit("log-flume-eel", "eel", "stripe", "#4E5A3A", { fin: "#6A7650", mark: "#C9A46E", size: 0.6 }),
  // The rest of the new waters (the owner, 2026-11-27, planning doc new-waters-fish-approved-2026-11-27): the kit for the
  // freshwater fish (a rare one at size 0.6, a pale one at full pattern strength), more koi, barracudas as pikes, and the
  // Far Sound's crab, moray and sea turtle and the Fen's frog on their Polyfork bodies.
  // Cinder Springs.
  "ember-perch": kit("ember-perch", "perch", "bars", "#B5532E", { fin: "#7A321C", mark: "#5A2414" }),
  "kettle-koi": ["koi-base", koi("#8C6B4A", { coat: "patched", mark: "#E8DCC8", fin: "#C8A884" })],
  "ash-dace": kit("ash-dace", "trout", "stripe", "#9A9A96", { fin: "#B8B8B4", mark: "#4E4E4C" }),
  "soot-minnow": kit("soot-minnow", "minnow", "stripe", "#3A3634", { fin: "#55504C", mark: "#B5532E" }),
  "spa-bream": kit("spa-bream", "carp", "scales", "#D9B48A", { fin: "#EBD2B0", mark: "#A8865C" }),
  "bubble-minnow": kit("bubble-minnow", "minnow", "stripe", "#B89A86", { fin: "#D2B8A6", mark: "#6E4E3E" }),
  "springs-char": kit("springs-char", "trout", "spots", "#C44A2C", { fin: "#E07A52", mark: "#F2D8A8", size: 0.6 }),
  // Cinder Run.
  "cinder-gudgeon": kit("cinder-gudgeon", "catfish", "spots", "#5E4A3E", { fin: "#7A6252", mark: "#2E241E" }),
  "run-roach": kit("run-roach", "carp", "plain", "#A6543A", { fin: "#C8462E", mark: "#6A3022" }),
  "smoke-dace": kit("smoke-dace", "trout", "stripe", "#8E8A84", { fin: "#A8A49E", mark: "#4A4844" }),
  "kiln-chub": kit("kiln-chub", "carp", "plain", "#8A4A34", { fin: "#A8664E", mark: "#5A2E20" }),
  "lava-eel": kit("lava-eel", "eel", "stripe", "#2E2624", { fin: "#4A3A34", mark: "#E2832E", size: 0.6 }),
  // Tumbleweed Wash.
  "dust-minnow": kit("dust-minnow", "minnow", "plain", "#C9A877", { fin: "#DCC49A", mark: "#8A6E48" }),
  "prospector-perch": kit("prospector-perch", "perch", "bars", "#8A7A4A", { fin: "#A8965E", mark: "#4E4428" }),
  "dust-devil-chub": kit("dust-devil-chub", "carp", "plain", "#B86A3A", { fin: "#D48A5A", mark: "#7A4222" }),
  "saddle-gudgeon": kit("saddle-gudgeon", "catfish", "bars", "#A0805A", { fin: "#BC9C76", mark: "#5E4426" }),
  "rattlesnake-eel": kit("rattlesnake-eel", "eel", "spots", "#9C7A4E", { fin: "#B8966A", mark: "#4E3A22", size: 0.6 }),
  // Buttermilk Creek.
  "curd-carp": kit("curd-carp", "carp", "scales", "#EDE3CC", { fin: "#F6EFE0", mark: "#C2B48E", strength: 1 }),
  "churn-dace": kit("churn-dace", "trout", "stripe", "#CFC6B0", { fin: "#E2DCCC", mark: "#8A7E62" }),
  "buttercup-minnow": kit("buttercup-minnow", "minnow", "stripe", "#E8C547", { fin: "#F2DA80", mark: "#A8862A" }),
  "pail-perch": kit("pail-perch", "perch", "bars", "#D8CFB8", { fin: "#E8E2D0", mark: "#8A8068", strength: 1 }),
  "moonmilk-eel": kit("moonmilk-eel", "eel", "plain", "#D8DCE0", { fin: "#E8EBEE", mark: "#9AA0A8", size: 0.6, strength: 1 }),
  // The Commons Cut.
  "chrome-roach": kit("chrome-roach", "carp", "plain", "#B9C1C9", { fin: "#D2D8DE", mark: "#6E767E" }),
  "toll-pike": ["great-barracuda-8dd12b", { back: "#4A545C", upper: "#7A8690", flank: "#AEB8C0", belly: "#DDE3E8", bars: "#3E464E", fin: "#8A949C", finEdge: "#3A4248" }],
  "neon-minnow": kit("neon-minnow", "minnow", "stripe", "#2E4A5A", { fin: "#3E6A7A", mark: "#3BC9C2" }),
  "rivet-gudgeon": kit("rivet-gudgeon", "catfish", "spots", "#7E868E", { fin: "#9AA2AA", mark: "#3E464E" }),
  "dynamo-eel": kit("dynamo-eel", "eel", "bars", "#2E3A4A", { fin: "#46566A", mark: "#E6C24A", size: 0.6 }),
  // The Bleachers' Overflow.
  "mascot-koi": ["koi-base", koi("#E2832E", { coat: "patched", mark: "#F4F1EA", fin: "#F6C88A" })],
  "pennant-perch": kit("pennant-perch", "perch", "bars", "#2E5AA6", { fin: "#E8E0C8", mark: "#1A3466" }),
  "halftime-bream": kit("halftime-bream", "carp", "scales", "#9C8A5E", { fin: "#B8A87E", mark: "#6A5A38" }),
  "floodlight-dace": kit("floodlight-dace", "trout", "stripe", "#DDE4EA", { fin: "#EEF2F5", mark: "#6A8AA6", strength: 1 }),
  "rain-delay-gudgeon": kit("rain-delay-gudgeon", "catfish", "plain", "#5A6470", { fin: "#78828E", mark: "#323A44" }),
  "season-ticket-roach": kit("season-ticket-roach", "carp", "plain", "#3E6AA6", { fin: "#5A86C2", mark: "#22406A" }),
  "trophy-bream": kit("trophy-bream", "carp", "scales", "#E0B84A", { fin: "#F2D88A", mark: "#8A6A1A", size: 0.6 }),
  // The Spillway.
  "overspill-roach": kit("overspill-roach", "carp", "plain", "#8E9AA6", { fin: "#AAB4BE", mark: "#56606A" }),
  "foam-minnow": kit("foam-minnow", "minnow", "plain", "#EEF0F2", { fin: "#F6F7F8", mark: "#A8B0B8", strength: 1 }),
  "concourse-chub": kit("concourse-chub", "carp", "plain", "#7A6A52", { fin: "#968670", mark: "#4A3E2E" }),
  "turnstile-dace": kit("turnstile-dace", "trout", "stripe", "#8A949E", { fin: "#A6AEB6", mark: "#4A525A" }),
  "overflow-eel": kit("overflow-eel", "eel", "bars", "#4A5A62", { fin: "#62747E", mark: "#2A343A", size: 0.6 }),
  // The Far Sound.
  "foghorn-carp": kit("foghorn-carp", "carp", "scales", "#6E7A82", { fin: "#8A969E", mark: "#3E484E" }),
  "buoy-perch": kit("buoy-perch", "perch", "bars", "#E8E0D4", { fin: "#C8462E", mark: "#C8462E", strength: 1 }),
  "tidewatch-dace": kit("tidewatch-dace", "trout", "stripe", "#9CB0BC", { fin: "#B8C8D2", mark: "#4E6270" }),
  "netmender-crab": ["hermit-crab-base", { body: "#3E6A7A", band: "#C8462E" }],
  "pebble-roach": kit("pebble-roach", "carp", "plain", "#9AA0A4", { fin: "#B4B8BC", mark: "#5E6468" }),
  "the-wanderer": ["sea-turtle-base", {}],
  "sound-moray": ["moray-eel-base", { flank: "#5A6A5E", belly: "#A8B49A", cheek: "#7A8A72", spots: "#E8E0C8", ridge: "#2E3A32" }],
  // The Sound Channel.
  "channel-roach": kit("channel-roach", "carp", "plain", "#8AA0A8", { fin: "#A6B8BE", mark: "#4E6066" }),
  "deckhand-dace": kit("deckhand-dace", "trout", "stripe", "#B0B8BC", { fin: "#C8CED2", mark: "#5A646A" }),
  "pier-perch": kit("pier-perch", "perch", "bars", "#5A6E7A", { fin: "#7A8E9A", mark: "#2E3A42" }),
  "bollard-bream": kit("bollard-bream", "carp", "scales", "#4E5A62", { fin: "#6A767E", mark: "#2E363C" }),
  "lock-gate-eel": kit("lock-gate-eel", "eel", "plain", "#3E4A3E", { fin: "#566456", mark: "#222A22", size: 0.6 }),
  // The Millrace.
  "millwheel-minnow": kit("millwheel-minnow", "minnow", "stripe", "#C2B89E", { fin: "#D8D0BA", mark: "#6E6450" }),
  "grist-gudgeon": kit("grist-gudgeon", "catfish", "spots", "#9A8A6E", { fin: "#B4A68A", mark: "#5A4E3A" }),
  "wheelwright-pike": ["barracuda-base", { back: "#4A5428", upper: "#6E7A3E", flank: "#A8B07A", belly: "#DCE0C0", bars: "#3E4622", fin: "#7E8A4E", finEdge: "#3A421E" }],
  "cog-minnow": kit("cog-minnow", "minnow", "bars", "#9A8E74", { fin: "#B4AA92", mark: "#5A5040" }),
  "harvest-eel": kit("harvest-eel", "eel", "spots", "#5A4A3A", { fin: "#766450", mark: "#D8B86A", size: 0.6 }),
  // The Koi Stream.
  "petal-koi": ["koi-base", koi("#F2C8D2", { coat: "patched", mark: "#E05A7A", fin: "#F8E4EA" })],
  "lantern-koi": ["koi-base", koi("#E8892E", { coat: "solid", mark: "#B85A1C", fin: "#F6C88A" })],
  "bonsai-minnow": kit("bonsai-minnow", "minnow", "stripe", "#6E8A5A", { fin: "#8AA676", mark: "#3A4E2E" }),
  "stepping-stone-gudgeon": kit("stepping-stone-gudgeon", "catfish", "spots", "#6A6E5A", { fin: "#868A76", mark: "#3A3E2E" }),
  "ribbon-eel": kit("ribbon-eel", "eel", "stripe", "#C8463A", { fin: "#E0705E", mark: "#E8C24A", size: 0.6 }),
  // The Holding Pattern.
  "circling-carp": kit("circling-carp", "carp", "scales", "#8A949E", { fin: "#A6AEB6", mark: "#525A62" }),
  "jet-lag-roach": kit("jet-lag-roach", "carp", "plain", "#6A6E8A", { fin: "#868AA6", mark: "#3E4258" }),
  "runway-minnow": kit("runway-minnow", "minnow", "stripe", "#E6E8EA", { fin: "#F2F3F4", mark: "#E2A22E", strength: 1 }),
  "carry-on-carp": kit("carry-on-carp", "carp", "scales", "#8A7A6A", { fin: "#A69684", mark: "#544A3E" }),
  "red-eye-eel": kit("red-eye-eel", "eel", "stripe", "#2E3448", { fin: "#464E66", mark: "#C8423A", size: 0.6 }),
  // The Toasting Pond.
  "toasted-koi": ["koi-base", koi("#D9A66A", { coat: "patched", mark: "#7A4A22", fin: "#EAC492" })],
  "campfire-perch": kit("campfire-perch", "perch", "bars", "#C25A2E", { fin: "#E0804E", mark: "#6A2A14" }),
  "graham-gudgeon": kit("graham-gudgeon", "catfish", "spots", "#A07A4A", { fin: "#BC9868", mark: "#5E4426" }),
  "marshmallow-minnow": kit("marshmallow-minnow", "minnow", "plain", "#F4EEE8", { fin: "#FAF6F2", mark: "#D8CCC0", strength: 1 }),
  "ghost-story-char": kit("ghost-story-char", "trout", "spots", "#C9CCD8", { fin: "#DDE0EA", mark: "#6A6E86", strength: 1 }),
  "kindling-dace": kit("kindling-dace", "trout", "stripe", "#B8864E", { fin: "#D2A472", mark: "#6A4626" }),
  "burnt-bream": kit("burnt-bream", "carp", "scales", "#3A2E2A", { fin: "#5A4840", mark: "#E2832E", size: 0.6 }),
  // The Soggy Fen.
  "bog-bream": kit("bog-bream", "carp", "scales", "#6A6E3A", { fin: "#868A56", mark: "#3E4222" }),
  "wader-gudgeon": kit("wader-gudgeon", "catfish", "spots", "#5E5A3E", { fin: "#7A7656", mark: "#2E2C1E" }),
  "reed-dace": kit("reed-dace", "trout", "stripe", "#8A9A5A", { fin: "#A6B476", mark: "#4A5630" }),
  "squelch-frog": ["frog-base", { coat: "#6E8A3E", belly: "#E8E2B8" }],
  "murky-perch": kit("murky-perch", "perch", "bars", "#6E5A3A", { fin: "#8A7654", mark: "#4A3C26" }),
  "puddle-minnow": kit("puddle-minnow", "minnow", "plain", "#6E7A4E", { fin: "#8A966A", mark: "#3E4626" }),
  "wisp-char": kit("wisp-char", "trout", "spots", "#B8E0A8", { fin: "#D2EEC6", mark: "#F2F2C8", size: 0.6 }),
  // Fen Creek.
  "creek-roach": kit("creek-roach", "carp", "plain", "#7E8A5E", { fin: "#9AA67A", mark: "#4A5436" }),
  "lily-perch": kit("lily-perch", "perch", "bars", "#6A8A4A", { fin: "#86A666", mark: "#3A5226" }),
  "dank-gudgeon": kit("dank-gudgeon", "catfish", "spots", "#4E5A48", { fin: "#687462", mark: "#2A3226" }),
  "silt-dace": kit("silt-dace", "trout", "stripe", "#7A7E5A", { fin: "#969A76", mark: "#464A30" }),
  "bog-eel": kit("bog-eel", "eel", "spots", "#3E4A2E", { fin: "#56644A", mark: "#1E2616", size: 0.6 }),
  // Tuesday Brook.
  "tuesday-trout": kit("tuesday-trout", "trout", "spots", "#8A7A9A", { fin: "#A698B4", mark: "#4A3E5A" }),
  "tick-minnow": kit("tick-minnow", "minnow", "stripe", "#C8B88A", { fin: "#DCD0AA", mark: "#6E5E36" }),
  "pendulum-perch": kit("pendulum-perch", "perch", "bars", "#9A6A3A", { fin: "#B88A5A", mark: "#5A3A1E" }),
  "calendar-carp": kit("calendar-carp", "carp", "scales", "#A08A6A", { fin: "#BCA888", mark: "#5E4E36" }),
  "last-tuesdays-eel": kit("last-tuesdays-eel", "eel", "bars", "#4A3E5A", { fin: "#625676", mark: "#C8B88A", size: 0.6 }),
  // The Unclaimed Creek.
  "lost-property-carp": kit("lost-property-carp", "carp", "scales", "#8A7A6A", { fin: "#A69684", mark: "#544A3E" }),
  "platform-perch": kit("platform-perch", "perch", "bars", "#5A6E5A", { fin: "#768A76", mark: "#2E3A2E" }),
  "odd-mitten-gudgeon": kit("odd-mitten-gudgeon", "catfish", "plain", "#9A5A4A", { fin: "#B47664", mark: "#5A3226" }),
  "timekeeper-roach": kit("timekeeper-roach", "carp", "plain", "#6E7E6E", { fin: "#8A9A8A", mark: "#3E4A3E" }),
  "unclaimed-eel": kit("unclaimed-eel", "eel", "plain", "#5A5248", { fin: "#746C60", mark: "#3A342C", size: 0.6 }),
  // The Moonpool.
  "moon-koi": ["koi-base", koi("#E4E6EE", { coat: "solid", mark: "#B8BCCE", fin: "#F4F4F8" })],
  "starry-perch": kit("starry-perch", "perch", "spots", "#3A4A7A", { fin: "#56669A", mark: "#E8E0B8" }),
  "owl-gudgeon": kit("owl-gudgeon", "catfish", "spots", "#6A5E4E", { fin: "#867A68", mark: "#3A3228" }),
  "crescent-dace": kit("crescent-dace", "trout", "stripe", "#5A6A8A", { fin: "#7686A6", mark: "#E4E8F2" }),
  "dozy-roach": kit("dozy-roach", "carp", "plain", "#8A7AA8", { fin: "#A698C2", mark: "#54486E" }),
  "yawning-gudgeon": kit("yawning-gudgeon", "catfish", "plain", "#5A5A7A", { fin: "#767696", mark: "#32324A" }),
  "moonsilver-char": kit("moonsilver-char", "trout", "spots", "#E4E8F2", { fin: "#F2F4F8", mark: "#6A7AA8", size: 0.6, strength: 1 }),
  // The Purl.
  "knit-one-perch": kit("knit-one-perch", "perch", "bars", "#8A3A3A", { fin: "#A85A5A", mark: "#E8D8C0" }),
  "pikeman": ["great-barracuda-8dd12b", { back: "#3E4626", upper: "#5F6B3A", flank: "#9AA27A", belly: "#D8DCC0", bars: "#2E341C", fin: "#6E7A4A", finEdge: "#2E3418" }],
  "jester-minnow": kit("jester-minnow", "minnow", "stripe", "#D8A02E", { fin: "#E8BE5A", mark: "#6A3A8A" }),
  "stitch-dace": kit("stitch-dace", "trout", "stripe", "#9A6A5A", { fin: "#B48676", mark: "#E8D8C0" }),
  "yarn-eel": kit("yarn-eel", "eel", "stripe", "#B85A4A", { fin: "#D07A6A", mark: "#E8D8C0", size: 0.6 }),
  // The Sleigh Run.
  "tinsel-minnow": kit("tinsel-minnow", "minnow", "stripe", "#C8CED6", { fin: "#DDE1E7", mark: "#D8423A", strength: 1 }),
  "cocoa-carp": kit("cocoa-carp", "carp", "scales", "#6A4A3A", { fin: "#866652", mark: "#3A2820" }),
  "sleighbell-dace": kit("sleighbell-dace", "trout", "stripe", "#E8E2D2", { fin: "#F2EEE4", mark: "#C8A02E", strength: 1 }),
  "snowball-minnow": kit("snowball-minnow", "minnow", "spots", "#E8EEF2", { fin: "#F2F5F8", mark: "#9AB0C8", strength: 1 }),
  "garland-eel": kit("garland-eel", "eel", "bars", "#2E6A3E", { fin: "#468456", mark: "#C8423A", size: 0.6 }),
});

// A generated fish's kind and pattern, from its name's noun (src/lib/fish-gen.js GEN_NOUNS).
export const GEN_KIT = Object.freeze({
  Perch: Object.freeze({ kind: "perch", pattern: "bars" }),
  Bream: Object.freeze({ kind: "carp", pattern: "scales" }),
  Roach: Object.freeze({ kind: "carp", pattern: "plain" }),
  Carp: Object.freeze({ kind: "carp", pattern: "scales" }),
  Dace: Object.freeze({ kind: "trout", pattern: "stripe" }),
  Char: Object.freeze({ kind: "trout", pattern: "spots" }),
  Minnow: Object.freeze({ kind: "minnow", pattern: "stripe" }),
  Gudgeon: Object.freeze({ kind: "catfish", pattern: "spots" }),
});
const genShape = (fish) => (LOOKS[fish?.id] ? null : GEN_KIT[fish?.generated?.noun] || null);
// A generated fish's kit colours from its tint: a paler belly, darker fins, a darker pattern.
const genLook = (fish, shape) => {
  const t = fish?.tint || "#C9A04A";
  return { body: t, belly: shade(t, 0.6), fin: shade(t, -0.25), patternColor: shade(t, -0.45), size: 0.3, seed: seedOf(String(fish?.id || "")), patternStrength: 0.8, ...shape };
};
// The plain white kit fish each generated kind and pattern's picture is rendered from (tinted in the page, as the
// plain koi is): white body and belly, the fins and the pattern in greys, so the tint darkens them as the colours do.
export const GEN_PICTURES = Object.freeze(
  [...new Set(Object.values(GEN_KIT).map(({ kind, pattern }) => `${kind}-${pattern}`))].map((key) => {
    const [kind, pattern] = key.split("-");
    return Object.freeze({ name: `_${key}`, look: Object.freeze({ body: "#FFFFFF", belly: "#FFFFFF", fin: "#BFBFBF", patternColor: "#8C8C8C", size: 0.3, seed: 0, patternStrength: 0.8, kind, pattern }) });
  }),
);

// The options a fish's body is built with.
export const lookOf = (fish) => {
  const set = LOOKS[fish?.id];
  if (set) return set[2] ? { ...set[1], ...set[2] } : set[1];
  const shape = genShape(fish);
  if (shape) return genLook(fish, shape);
  return koi(fish?.tint || "#C9A04A", { coat: "solid" });
};
// How tall each kit body stands for its length (side on, fins and all, at the kit's default size), and the koi's,
// which the held fish's height was set for (Fishing.jsx: a fish held up is fitted by its height). A kit fish is
// held at this share of that height, so a slim trout is as long in the hands as a koi of its size, not half as long
// again.
const KIT_TALL = Object.freeze({ perch: 0.469, trout: 0.337, carp: 0.534, catfish: 0.347, minnow: 0.271, eel: 0.254 });
const KOI_TALL = 0.453;
// The kit grows a fish's height with its `size` (0.86 + 0.34 * size, against the 0.3 the heights above are taken at),
// so a fat one is held at its own height, not shortened.
const KIT_FAT = (size) => (0.86 + 0.34 * size) / (0.86 + 0.34 * 0.3);
// The Polyfork bodies that are not fish-shaped, as tall as their longest side (length or width, side on; measured at
// their defaults): the crab taller than it is long, the frog squat, the turtle as wide across its flippers as it is
// long. Each is held as tall as a koi whose length is that longest side, so a creature of a size is about as big in
// the hands as a koi of it; the crab, which would be held at 2.4 times a koi's height by that, no higher than
// HELD_MOST (a 6 to 12 cm crab is already held at the smallest fish's height). The moray is long, held
// as it always has been, at a koi's height.
const BODY_TALL = Object.freeze({ "hermit-crab-base": 1.101, "frog-base": 0.645, "sea-turtle-base": 0.458 });
const HELD_MOST = 1.5;
// How tall a fish is held up, in metres, for its length `mm` (the owner, 2026-11-30): HELD_LARGER times its real size,
// a little larger than life so it reads in the hands (it was held at about four times), between HELD_SHORTEST and
// HELD_TALLEST. `fit` is heldScale's. Every fish is fitted by its height (Fishing.jsx); a koi stands KOI_TALL of its
// length, and so is the measure for the rest.
export const HELD_LARGER = 1.5;
const HELD_SHORTEST = 0.05;
const HELD_TALLEST = 1.2;
export function heldHeight(mm, fit = 1) {
  const length = (Math.max(0, Number(mm) || 0) / 1000) * HELD_LARGER;
  return Math.max(HELD_SHORTEST, Math.min(HELD_TALLEST, length * KOI_TALL * (Number(fit) > 0 ? Number(fit) : 1)));
}
// The barracuda bodies the pikes are built on are slim: about 0.58 of a koi's height for their length, side on, as
// their pictures measure (public/fish: 0.309 of their length tall, a koi about 0.5). Held as tall as a koi of their
// length they came out much longer than life; held at their own height they are as long as they are (the owner,
// 2026-11-30: a fish held a little over life size).
const SLIM_TALL = Object.freeze({ "barracuda-base": 0.58, "great-barracuda-8dd12b": 0.58 });
export const heldScale = (fish) => {
  const slim = SLIM_TALL[LOOKS[fish?.id]?.[0]];
  if (slim) return slim;
  const body = BODY_TALL[LOOKS[fish?.id]?.[0]];
  if (body) return Math.min(HELD_MOST, body / KOI_TALL);
  const shape = LOOKS[fish?.id]?.[2] || genShape(fish);
  const tall = shape && KIT_TALL[shape.kind];
  if (!tall) return 1;
  const size = Number(lookOf(fish)?.size);
  return (tall / KOI_TALL) * KIT_FAT(Number.isFinite(size) ? size : 0.3);
};
// The body a fish is built on: a founding fish's own, a generated one's kit body (or its own, a koi, with no noun).
export const bodyOf = (fish) => (LOOKS[fish?.id] ? LOOKS[fish.id][0] : genShape(fish) ? FISH_KIT : fish?.body || null);
// The body a founding fish's look is for (fishing.js keeps the same; a test holds them together).
export const lookBody = (id) => LOOKS[id]?.[0] || null;
// The plain white koi the generated fish's pictures are tinted from.
export const PLAIN_KOI = Object.freeze(koi("#FFFFFF", { coat: "solid", fin: "#FFFFFF" }));
// Where a fish's picture is: its own, or the plain koi with its tint. `tall`: a catch taller than it is long (the crab),
// whose picture is filled by its height, so a frame crops the empty sides instead of shrinking it (the owner,
// 2026-11-27).
export const pictureOf = (fish) => {
  if (LOOKS[fish?.id]) return { src: `/fish/${fish.id}.webp`, tint: null, tall: (BODY_TALL[LOOKS[fish.id][0]] || 0) > 1 };
  const shape = genShape(fish);
  return { src: shape ? `/fish/_${shape.kind}-${shape.pattern}.webp` : "/fish/_koi.webp", tint: fish?.tint || null };
};
