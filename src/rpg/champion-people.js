// The founding provinces' champions (docs/design/m7-compendium.md 6.2; owner, 2026-11-14 and 2026-11-17): four new,
// hand-written people who live on the Ministry layer's side, not in the districts' residents, so the town's and the
// world's social web (and its golden fixture) are untouched. They stand at their spot in their province through
// `setPlaced` (as a person, `figure`), can be talked to and befriended like anyone (the `town.talked` fact), and,
// for a player who has finished their epilogue, take a turn on Puttington's Big Loop. With the layer off they are not
// there at all. PURE data and readers.
//
// A champion: { key, province, id, name (a string key), body (a citizen from the pool), temperament, card (their
// score on the championship), since, spot (a story-places spot in their province), quips: [string keys] }.
// APPEND ONLY: a key is filed in players' Ledgers.

import { hashString } from "@/game/rng";
import { PUTTINGTON, PUTTINGTON_SPOTS } from "@/lib/story-places";

const champion = (province, id, body, temperament, since, spot, quips) =>
  Object.freeze({ key: `champion:${province}`, province, id, name: `chdChamp_${id.replace(/-/g, "_")}`, body, temperament, card: 5, since, spot, quips: Object.freeze(quips.map((n) => `chdChamp_${id.replace(/-/g, "_")}_quip${n}`)) });

export const FOUNDING_CHAMPIONS = Object.freeze({
  "pink-beak-atoll": champion("pink-beak-atoll", "retired-usher", "station-master-1d6a0a", "proper", 1994, "tribunal", [0, 1, 2]),
  "fondant-hills": champion("fondant-hills", "retired-auditor", "professor-14dc4d", "prickly", 1983, "bandstand", [0, 1, 2]),
  "windmill-canton": champion("windmill-canton", "vane-painter", "tradesman-1707b9", "sunny", 1979, "windmill-west", [0, 1, 2]),
  "lunar-dairy": champion("lunar-dairy", "night-milkman", "farmer-304a43", "shy", 1988, "milking-green", [0, 1, 2]),
});

export const CHAMPION_KEY = /^champion:([a-z0-9-]{1,80})$/;

// A founding champion by their person key, or null.
export function championByKey(key) {
  const m = CHAMPION_KEY.exec(String(key || ""));
  return m && Object.hasOwn(FOUNDING_CHAMPIONS, m[1]) ? FOUNDING_CHAMPIONS[m[1]] : null;
}

// The day's line a champion says when talked to: one of their quips, the same on every device that day.
export function quipOn(champion, day) {
  return champion.quips[hashString(`champion|quip|${champion.key}|${day}`) % champion.quips.length];
}

// The Big Loop's attractions, where a visiting champion takes their turn.
export const LOOP_SPOTS = Object.freeze(PUTTINGTON_SPOTS.filter((s) => s.attraction).map((s) => s.id));
// At most this many champions on the loop on a day (the visitor rotation's share).
export const LOOP_VISITORS = 2;

// Where the founding champions stand today: [{ id, place, spot, figure, tap, height }] for setPlaced. Every champion
// at their spot in their province; and, of those whose epilogue `done` holds (a set of provinces), up to two on the
// Big Loop, each at an attraction, chosen by the day so every device agrees.
export function championsPlaced(day, done = new Set()) {
  const out = Object.values(FOUNDING_CHAMPIONS).map((c) => ({ id: c.id, place: c.province, spot: c.spot, nudge: 3, figure: { id: c.body }, tap: true, height: 1.7 }));
  const visiting = Object.values(FOUNDING_CHAMPIONS)
    .filter((c) => done.has(c.province))
    .sort((a, b) => hashString(`champion|loop|${day}|${a.key}`) - hashString(`champion|loop|${day}|${b.key}`))
    .slice(0, LOOP_VISITORS);
  const taken = new Set();
  for (const c of visiting) {
    let at = hashString(`champion|spot|${day}|${c.key}`) % LOOP_SPOTS.length;
    while (taken.has(at)) at = (at + 1) % LOOP_SPOTS.length;
    taken.add(at);
    out.push({ id: `${c.id}@loop`, place: PUTTINGTON, spot: LOOP_SPOTS[at], nudge: 2, figure: { id: c.body }, tap: true, height: 1.7 });
  }
  return out;
}

// The champion a placed id stands for ("retired-usher" or "retired-usher@loop"), or null.
export function championOfPlaced(id) {
  const bare = String(id || "").replace(/@loop$/, "");
  return Object.values(FOUNDING_CHAMPIONS).find((c) => c.id === bare) || null;
}
