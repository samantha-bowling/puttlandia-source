// Seeded picks of places and people (docs/refactor-plan.md 4.9 step 6; docs/design/m5-pastimes.md 8; the
// reconciliation's registry, 4.2). PURE: no three.js, no React, no storage.
//
// `pickPlaces` chooses where new things go (today's gnomes, the view Gill asks for, a passenger's wish on the way);
// `pickPeople` chooses who (the show's judges, a day's fares, a favour's asker, a chapter's cast). Both are the same
// for everyone given the same seed and the same choices, and both are STABLE AS THE WORLD GROWS: every candidate is
// ordered by a hash of the seed and its own name, so a province opening or a resident moving in adds candidates
// without reshuffling the ones already there.
import { hashString } from "@/game/rng";
import { districtFor } from "@/game/district-layout";
import { reachOf } from "@/lib/world";
import { PUTTINGTON, PUTTINGTON_SPOTS, spotsFor } from "@/lib/story-places";
import { tiesOf } from "@/people/web";
import { temperamentOf } from "@/people/temperament";

// How many ways a thing can stand beside a spot (`nudge`): the engine turns it into a walkable point round the spot.
export const NUDGES = 8;

const keyOf = (seed, ...parts) => hashString([seed, ...parts].join("|"));
const byKey = (a, b) => a.key - b.key || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

// The places a player can reach, as `pickPlaces` takes them: Puttington first, then every province `reachOf` says
// is open (by road or by coach), each with its district's spots. `world` is the world's state ({ all }), as the map
// has it. `districtOf(provinceId)` finds a province's district (districtFor by default).
export function placesOpenTo(world, { districtOf = districtFor } = {}) {
  const out = [{ place: PUTTINGTON, spots: PUTTINGTON_SPOTS }];
  const reach = reachOf(world || {});
  for (const id of [...reach.keys()].sort()) {
    if (id === "border-crossing") continue;
    const district = districtOf(id);
    const spots = spotsFor(district);
    if (spots.length) out.push({ place: id, spots });
  }
  return out;
}

// Up to `count` spots, as [{ place, spot, kind, nudge }].
//   from    [{ place, spots }], from placesOpenTo or made by hand
//   kinds   the place kinds wanted (none: any)
//   tags    every tag a spot must carry
//   places  only these places (none: any)
//   spread  one spot a place before a second in any (default true)
//   avoid   "place:spot" strings not to use (yesterday's, a judging day's hall)
export function pickPlaces(seed, { from = [], kinds = null, tags = [], places = null, count = 1, spread = true, avoid = [] } = {}) {
  const skip = new Set(avoid);
  const wanted = (spot) => (!kinds || kinds.includes(spot.kind)) && tags.every((tag) => (spot.tags || []).includes(tag));
  const groups = [];
  for (const { place, spots } of from) {
    if (places && !places.includes(place)) continue;
    const list = (spots || [])
      .filter((spot) => wanted(spot) && !skip.has(`${place}:${spot.id}`))
      .map((spot) => ({ place, spot: spot.id, kind: spot.kind, name: `${place}:${spot.id}`, key: keyOf(seed, place, spot.id) }))
      .sort(byKey);
    if (list.length) groups.push({ place, list, key: list[0].key, name: place });
  }
  let ordered;
  if (spread) {
    groups.sort(byKey);
    ordered = [];
    for (let round = 0; ordered.length < count; round += 1) {
      const before = ordered.length;
      for (const group of groups) if (group.list[round]) ordered.push(group.list[round]);
      if (ordered.length === before) break;
    }
  } else {
    ordered = groups.flatMap((group) => group.list).sort(byKey);
  }
  return ordered.slice(0, Math.max(0, count)).map(({ place, spot, kind }) => ({ place, spot, kind, nudge: keyOf(seed, place, spot, "nudge") % NUDGES }));
}

// Up to `count` people, as their keys.
//   from          the people to choose among: keys, or entries with `key` (and `role`, as the registry gives them)
//   roles         only these roles (an entry's `role`, or its `kind`: "keeper", "walker", "local")
//   temperaments  only these temperaments (temperamentOf)
//   distinct      no two of the same temperament, while there are others to choose (the show's three judges)
//   tiedTo        only people with a tie to this person on `day` (the social web: a fare going to see a friend)
//   day           the day for `tiedTo` ("YYYY-MM-DD")
//   avoid         keys not to choose
export function pickPeople(seed, { from = [], roles = null, temperaments = null, distinct = false, tiedTo = null, day = null, count = 1, avoid = [] } = {}) {
  const skip = new Set(avoid);
  const ties = tiedTo ? new Set(tiesOf(tiedTo, day).map((tie) => (tie.a === tiedTo ? tie.b : tie.a))) : null;
  const entries = from
    .map((entry) => (typeof entry === "string" ? { key: entry } : entry))
    .filter((entry) => entry?.key && !skip.has(entry.key) && entry.key !== tiedTo)
    .filter((entry) => !roles || roles.includes(entry.role) || roles.includes(entry.kind))
    .filter((entry) => !ties || ties.has(entry.key))
    .map((entry) => ({ ...entry, temperament: temperamentOf(entry.key) }))
    .filter((entry) => !temperaments || temperaments.includes(entry.temperament))
    .map((entry) => ({ ...entry, name: entry.key, key: keyOf(seed, entry.key) }))
    .sort(byKey);
  if (!distinct) return entries.slice(0, Math.max(0, count)).map((entry) => entry.name);
  const out = [];
  const seen = new Set();
  for (const entry of entries) {
    if (out.length >= count) break;
    if (seen.has(entry.temperament)) continue;
    seen.add(entry.temperament);
    out.push(entry.name);
  }
  for (const entry of entries) {
    if (out.length >= count) break;
    if (!out.includes(entry.name)) out.push(entry.name);
  }
  return out;
}
