import { createSeededRng } from "@/game/rng";

// Fondant Hills: The Judging (docs/design/m3b-customs.md 2; milestone 3, step 3.8a). PURE.
//
// Today's class has four entries on the bandstand table, each from a baker of the Hills. Three forks test them (Taste:
// its flavour; Think: how far it springs back; Emergency: only for the entry something happens to), each fork once an
// entry. Then a rosette on every entry: First, Second, Third, Highly Commended. How it went is named by what the
// player did (outcomeOf). Dealt by the day, `CUSTOM-fondant-hills-<day>`, so everyone judges the same class.

export const PROVINCE = "fondant-hills";
export const FORKS = Object.freeze(["taste", "think", "emergency"]);
// The places, best first. A string key each: `judgPlace_<place>`.
export const PLACES = Object.freeze(["first", "second", "third", "commended"]);

// Twelve classes (string keys `judgClass_<id>`). APPEND ONLY. The chapter's run is always the Open Bake.
export const CLASSES = Object.freeze([
  "open-bake",
  "victoria-sponge",
  "anything-architectural",
  "something-seasonal",
  "tallest-thing",
  "upside-down",
  "fruit-forward",
  "small-but-mighty",
  "for-the-band",
  "something-pink",
  "teatime",
  "village-in-cake",
]);
export const CHAPTER_CLASS = "open-bake";
const ARCHITECTURAL_CLASS = "anything-architectural";

// The bakes (string keys `judgBake_<id>`), each with its Polyfork model and whether it is architectural (stands up
// rather than sits down). APPEND ONLY. The sponge and the meringue are the owner's own models (models/props/bakes.mjs,
// 2026-11-20; `params`: the model's own knobs).
export const BAKES = Object.freeze({
  // A sponge is twice as wide as it is tall, so it is fitted lower than the rest (0.55) to sit at their size.
  sponge: Object.freeze({ asset: "own-bakes", params: Object.freeze({ kind: "sponge" }), height: 0.28, architectural: false, emergency: "wasp" }),
  gingerbread: Object.freeze({ asset: "gingerbread-house-8b9049", architectural: true, emergency: "slide" }),
  "layer-cake": Object.freeze({ asset: "layer-cake-45d142", architectural: false, emergency: "lean" }),
  cupcake: Object.freeze({ asset: "cupcake-827a79", architectural: false, emergency: "wasp" }),
  donut: Object.freeze({ asset: "donut-a82577", architectural: false, emergency: "roll" }),
  pie: Object.freeze({ asset: "pie-c27178", architectural: false, emergency: "wasp" }),
  meringue: Object.freeze({ asset: "own-bakes", params: Object.freeze({ kind: "meringue" }), architectural: true, emergency: "lean" }),
});
const BAKE_IDS = Object.keys(BAKES);

// The Hills' bakers (the founding cast, src/people/cast.js), as person keys. The feud's two bake in the chapter's run.
export const BAKERS = Object.freeze(["sponge-champion", "gingerbread-builder", "tearoom-proprietor", "stallholder", "bandmaster", "village-crier"].map((id) => `local:fondant-hills:${id}`));
export const FEUD = Object.freeze({ sponge: "local:fondant-hills:sponge-champion", gingerbread: "local:fondant-hills:gingerbread-builder" });

// The day's class and its four entries: { day, chapter, cls, entries: [{ n, bake, baker, flavour, spring }],
// emergency: { n, kind, at } } (`at`: seconds into the judging that it happens). `chapter`: the chapter's run.
export function deal(day, { chapter = false } = {}) {
  const rng = createSeededRng(`CUSTOM-${PROVINCE}-${day}${chapter ? "-chapter" : ""}`);
  const pick = (list) => list[Math.floor(rng() * list.length) % list.length];
  const cls = chapter ? CHAPTER_CLASS : pick(CLASSES);
  const bakers = BAKERS.filter((key) => !chapter || !Object.values(FEUD).includes(key));
  const shuffle = (list) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1)) % (i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  let picks = [];
  if (chapter) {
    const others = shuffle(BAKE_IDS.filter((id) => id !== "sponge" && id !== "gingerbread")).slice(0, 2);
    const people = shuffle(bakers).slice(0, 2);
    picks = shuffle([
      { bake: "sponge", baker: FEUD.sponge },
      { bake: "gingerbread", baker: FEUD.gingerbread },
      { bake: others[0], baker: people[0] },
      { bake: others[1], baker: people[1] },
    ]);
  } else {
    const bakes = shuffle(BAKE_IDS).slice(0, 4);
    const people = shuffle(bakers).slice(0, 4);
    picks = bakes.map((bake, i) => ({ bake, baker: people[i] }));
  }
  const entries = picks.map((entry, i) => ({ n: i, ...entry, flavour: 1 + (Math.floor(rng() * 3) % 3), spring: 1 + (Math.floor(rng() * 3) % 3) }));
  const struck = Math.floor(rng() * 4) % 4;
  const emergency = { n: struck, kind: BAKES[entries[struck].bake].emergency, at: 18 + Math.floor(rng() * 20) };
  return { day, chapter: Boolean(chapter), cls, entries, emergency };
}

// The best entry: flavour plus spring, the dealt order breaking ties.
export function bestOf(dealt) {
  let best = dealt.entries[0];
  for (const entry of dealt.entries) if (entry.flavour + entry.spring > best.flavour + best.spring) best = entry;
  return best.n;
}

// A judging in progress: the forks used on each entry, whether the emergency was met, and the rosettes pinned.
export const emptyRun = () => ({ tests: [[], [], [], []], saved: false, rosettes: [null, null, null, null] });

// Use a fork on an entry. Each fork once an entry; the Emergency fork only on the entry in the emergency, and only
// once it has happened (`happened`). Returns the run (unchanged if the fork cannot be used).
export function withFork(dealt, run, { n, fork, happened = false }) {
  if (!FORKS.includes(fork) || !(n >= 0 && n < 4) || run.tests[n].includes(fork)) return run;
  if (fork === "emergency" && (n !== dealt.emergency.n || !happened || run.saved)) return run;
  const tests = run.tests.map((forks, i) => (i === n ? [...forks, fork] : forks));
  return { ...run, tests, saved: run.saved || fork === "emergency" };
}

// Pin a rosette (a place index 0 to 3) on an entry: the place moves from whichever entry had it; a place pinned on an
// entry that had another gives that one back. `place` null takes the entry's rosette back.
export function pin(run, { n, place }) {
  if (!(n >= 0 && n < 4)) return run;
  const rosettes = run.rosettes.map((p, i) => (i === n ? null : p === place ? null : p));
  if (place != null && place >= 0 && place < 4) rosettes[n] = place;
  return { ...run, rosettes };
}

// Whether every entry has its rosette, each place once: the card can be read.
export const allPinned = (run) => run.rosettes.every((p) => p != null) && new Set(run.rosettes).size === 4;

// How it went (m3b 2.5), checked in order, the first that fits: an outcome id. Only for a run with every rosette.
export function outcomeOf(dealt, run) {
  const first = run.rosettes.indexOf(0);
  const best = bestOf(dealt);
  const forks = run.tests.reduce((sum, list) => sum + list.length, 0);
  if (forks === 0) return "shrug";
  if (BAKES[dealt.entries[first].bake].architectural && dealt.cls !== ARCHITECTURAL_CLASS) return "upset";
  if (run.saved && first === dealt.emergency.n && first !== best) return "sentiment";
  if (run.rosettes[best] === 3) return "bold";
  if (first === best && run.tests.every((list) => list.filter((f) => f !== "emergency").length >= 2)) return "ages";
  if (first === best) return "steady";
  return "fair";
}

// In the chapter's run, which of the feud's two bakes the player ranked higher: "sponge" or "gingerbread" (flavour
// only: the side is taken at the chapter's verdict; owner, 2026-11-14). Null outside the chapter.
export function feudRanking(dealt, run) {
  if (!dealt.chapter) return null;
  const at = (bake) => run.rosettes[dealt.entries.find((entry) => entry.bake === bake).n];
  return at("sponge") <= at("gingerbread") ? "sponge" : "gingerbread";
}

// The card's next-step line (the customs canvas, JudgKey): follows the Order of Proceedings so nobody is lost mid-way.
// `struck`: the emergency is happening now. Returns { key, n } (a string key and its number, if any).
export function nextStepOf(dealt, run, { phase, struck = false }) {
  if (phase === "test") {
    if (struck && !run.saved) return { key: "judgNextEmergency", n: dealt.emergency.n + 1 };
    const left = run.tests.filter((list) => !list.some((fork) => fork !== "emergency")).length;
    if (left === 0) return { key: "judgNextAward" };
    return left === 1 ? { key: "judgNextTestOne" } : { key: "judgNextTest", n: left };
  }
  const left = run.rosettes.filter((place) => place == null).length;
  if (left === 0) return { key: "judgNextRead" };
  return left === 1 ? { key: "judgNextPinOne" } : { key: "judgNextPin", n: left };
}

// What a fork says about an entry (string keys): the Tasting Fork's note by flavour, the Thinking Fork's by spring.
export const noteOf = (entry, fork) => (fork === "taste" ? `judgTaste_${entry.flavour}` : fork === "think" ? `judgSpring_${entry.spring}` : fork === "emergency" ? `judgSaved_${BAKES[entry.bake].emergency}` : null);
