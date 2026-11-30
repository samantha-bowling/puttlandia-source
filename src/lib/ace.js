// Holes in one: the parade's timing, who is in it and where they stand, as data and arithmetic. PURE: no
// three.js, no storage. The three.js half is src/game/ace-parade.js; the decisions are in docs/ace-celebration.md.
//
// The parade has four beats, in seconds from the moment the ball drops:
//   drop    the last of the putt in slow motion, letterbox bars over the HUD
//   pop     citizens spring up from behind the walls, a little apart
//   cheer   arms up, claps, hops, confetti; the player's own citizen stands beside the cup
//   stamp   the Ministry's ACE stamp thumps down, then the result sheet rises
// The first ace in a province gets the whole thing; later aces there get a short one. Under reduced motion
// nothing moves: everyone is already up and the stamp is already down.
import { createSeededRng } from "@/game/rng";
import { provinceForTheme } from "@/lib/world";

// When each beat begins, from the drop. `done` is when the result sheet rises; a snapshot for the postcard
// is taken at `photo`, the height of the cheer.
export const ACE_TIMING = Object.freeze({
  full: Object.freeze({ pop: 0.6, cheer: 1.2, photo: 2.3, stamp: 3.4, done: 4.0 }),
  short: Object.freeze({ pop: 0.5, cheer: 0.8, photo: 1.2, stamp: 1.6, done: 2.1 }),
  // A championship won: the crowd, then the trophy raised and the ball rising in its new finish, then the
  // Ministry of Sport's CHAMPION stamp. `trophy` is when the cup goes up.
  champion: Object.freeze({ pop: 0.6, cheer: 1.2, trophy: 1.8, photo: 2.9, stamp: 4.0, done: 4.8 }),
});

// Which celebration a championship round gets: the whole thing the first time it is won, the short one for
// a better finish later (silver to gold, say), and none for a round that wins nothing new.
const RANK = { silver: 1, gold: 2, holo: 3 };
export function championParadeKind(before, after) {
  if (!after) return null;
  if (!before) return "champion";
  return RANK[after] > RANK[before] ? "short" : null;
}

// How long, at most, the putt is slowed before the drop: the robot's lookahead sees this far ahead.
export const SLOW_MO_SECONDS = 0.4;
export const SLOW_MO_SCALE = 0.5;

// The beat at `t` seconds after the drop.
export function acePhase(kind, t) {
  const timing = ACE_TIMING[kind] || ACE_TIMING.short;
  if (t < timing.pop) return "drop";
  if (t < timing.cheer) return "pop";
  if (t < timing.stamp) return "cheer";
  if (t < timing.done) return "stamp";
  return "done";
}

// The province a hole belongs to, for the first-ace rule, or null. A world hole is its province's; the
// daily, weekly and remix holes are dressed as this week's province and count as it. Challenge links, built
// holes and the rest belong to none.
export function provinceOfHole({ mode, hole }) {
  if (mode === "world") return hole?.world?.provinceId || null;
  if (mode === "daily" || mode === "weekly" || mode === "remix") return provinceForTheme(hole?.theme?.id);
  return null;
}

// The whole parade for the first ace in a province, the short one after that, and for a hole with no province.
// The entry hole (`mode` "entry") belongs to no province, but an ace there is the town turning out to welcome a
// newcomer, before their papers: always the whole parade (owner, 2026-11-28). It counts towards no province, so a
// later first ace in a province still gets its own.
export function paradeKind(provinceId, aceProvinces = [], mode = null) {
  if (mode === "entry") return "full";
  return provinceId && !aceProvinces.includes(provinceId) ? "full" : "short";
}

// How many citizens turn out: fewer on a phone that has been given the light graphics, more on a wide screen.
export function crowdSize({ lowEnd = false, wide = false } = {}) {
  if (lowEnd) return 6;
  return wide ? 14 : 10;
}

// Where the crowd stands, in the hole's own units (the lane is centred on the origin, the cup at -Z):
// along the back wall first, then down both side walls from the far end. `isFree(x, z, r)` says whether a
// spot is clear of the hole's scenery; a spot that is not is pushed further out, and dropped if that fails.
// Each spot faces a point just behind the cup, where the camera stands. `delay` staggers the pop-up.
const GAP = 1.45;
const OUT = 0.95; // how far beyond a wall a citizen stands
const BODY = 0.42;
export function crowdSpots({ width, length, cup, count, isFree = () => true }) {
  const halfW = width / 2;
  const halfL = length / 2;
  const look = { x: cup.x, z: cup.z + 6 };
  const spots = [];
  const place = (x, z, side, push) => {
    for (let step = 0; step < 4; step++) {
      const px = x + push.x * step * 0.55;
      const pz = z + push.z * step * 0.55;
      if (isFree(px, pz, BODY)) return { x: px, z: pz, side };
    }
    return null;
  };

  // The back row, from the middle outwards, so a short row is still centred on the cup's end.
  const across = Math.max(1, Math.floor((width - 0.8) / GAP) + 1);
  const backCount = Math.min(across, Math.max(3, Math.ceil(count * 0.45)));
  const backZ = -halfL - OUT;
  const rowWidth = (backCount - 1) * GAP;
  const order = [];
  for (let i = 0; i < backCount; i++) order.push(i);
  order.sort((a, b) => Math.abs(a - (backCount - 1) / 2) - Math.abs(b - (backCount - 1) / 2) || a - b);
  for (const i of order) {
    const spot = place(-rowWidth / 2 + i * GAP, backZ, "back", { x: 0, z: -1 });
    if (spot) spots.push(spot);
  }

  // Down the sides, alternating left and right, from the far end towards the tee, no further than a few
  // metres past the cup (the camera is looking at the cup's end of the hole).
  const reach = Math.min(halfL - 0.6, cup.z + halfL + 4.5);
  let row = 0;
  while (spots.length < count && row * GAP <= reach) {
    const z = -halfL + 0.7 + row * GAP;
    for (const sign of [-1, 1]) {
      if (spots.length >= count) break;
      const spot = place(sign * (halfW + OUT), z, sign < 0 ? "left" : "right", { x: sign, z: 0 });
      if (spot) spots.push(spot);
    }
    row += 1;
  }

  return spots.slice(0, count).map((spot, i) => ({
    ...spot,
    ry: Math.atan2(look.x - spot.x, look.z - spot.z),
    delay: i * 0.08,
  }));
}

// Where the player's own citizen stands: on the turf beside the cup, on the side with more room, a little
// towards the camera.
export function playerSpot({ width, cup }) {
  const halfW = width / 2;
  const side = cup.x > 0 ? -1 : 1;
  const x = Math.max(-halfW + 0.6, Math.min(halfW - 0.6, cup.x + side * 1.15));
  const z = cup.z + 0.55;
  return { x, z, ry: Math.atan2(cup.x - x, cup.z + 6 - z) };
}

// Which citizens are in the crowd: from those already loaded on this page, never the player's own, in an
// order set by the hole (so a replay looks the same), and repeated if there are fewer than spots.
export function pickCrowd(ready, { exclude = null, count, seed = "ace" }) {
  const pool = [...new Set(ready)].filter((id) => id && id !== exclude).sort();
  if (!pool.length || count <= 0) return [];
  const rng = createSeededRng(`${seed}|crowd`);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  const out = [];
  for (let i = 0; i < count; i++) out.push(pool[i % pool.length]);
  return out;
}

// The Gazette's headline and subhead for an ace, picked by the ace's key (so it reads the same each visit).
export const ACE_HEADLINES = ["gazetteAceHead1", "gazetteAceHead2", "gazetteAceHead3"];
export const ACE_SUBHEADS = ["gazetteAceSub1", "gazetteAceSub2", "gazetteAceSub3"];
// What a walker says about it, once per ace.
export const WALKER_ACE_LINES = ["quipWalkerAce1", "quipWalkerAce2", "quipWalkerAce3"];

function pickBy(list, key, salt) {
  const rng = createSeededRng(`${key || "ace"}|${salt}`);
  return list[Math.floor(rng() * list.length)];
}

export function aceHeadline(key) {
  return { head: pickBy(ACE_HEADLINES, key, "head"), sub: pickBy(ACE_SUBHEADS, key, "sub") };
}

export function walkerAceLine(key) {
  return pickBy(WALKER_ACE_LINES, key, "walker");
}
