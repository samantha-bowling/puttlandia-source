// The ghost ball's rounds, kept in the save (`ghosts`, SAVE_FORMAT 17; docs/cinema.md moment 3, owner 2026-11-27
// decision 5). Shared code: the save cleans and joins them with everything else, so they ride the passport file, the
// transfer link (when they fit) and the account copy to every device.
//
//   ghosts = { "<hole seed>": { s: [[tick, vx, vz], ...], n: 3, f: 1 | 0, e: "<x>,<z>", h: "<layout>", day: "YYYY-MM-DD" } }
//
//   s    each stroke: the tick it was struck on, counted from the hole being made, and its speed (src/game/hole/replay.js
//        rebuilds the round from these, exactly)
//   n    the card: strokes as the card counts them, water's penalty strokes included (a round kept without it reads as
//        one stroke a swing)
//   f    1 when the round was finished (the ball went in), 0 when it was left on the card unfinished
//   e    where the round ended, to the centimetre: a rebuild that ends anywhere else is not drawn
//   h    the hole's layout when it was played (`layoutOf` in src/game/hole/replay.js): a hole whose layout has since
//        changed under the same seed (a world hole's tier, a new generator) is another hole, so its old round is
//        never the score to beat there
//   day  the day it was played (the newest are kept)
//
// One round per hole: the player's score to beat. A finished round beats an unfinished one; then the lower card; then
// the older round (it was there first). Two rounds of different layouts: the newer one (it is of the hole as it is). Only a round played by the physics alone is kept: one a dispensation
// touched (a Mulligan, a placed ball, a gimme) never is (play.jsx asks the engine, which knows).
// A ghost: at most this many strokes, and the last one struck within this many ticks of the hole being made (fifteen
// minutes at 60 ticks a second). src/game/hole/replay.js plays by the same limits, and rebuilds in slices so even the
// longest wait never holds up a frame.
export const GHOST_MAX_SHOTS = 10;
export const GHOST_MAX_TICK = 60 * 60 * 15;
// Water's penalty strokes on top of the swings: past this, it is not a card.
const MAX_PENALTIES = 40;

// The newest this many holes keep their ghost. A stroke is about 45 characters of JSON, so the field is at most about
// 15 KB (30 holes of 10 strokes), well inside a passport's 128 KB (src/lib/passport-check.js); a typical one is a few
// strokes a hole, a few kilobytes.
export const MAX_GHOSTS = 30;
const SEED = /^[A-Za-z0-9:_@.-]{1,100}$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const REST = /^-?\d{1,6},-?\d{1,6}$/;
const LAYOUT = /^[0-9a-z]{1,8}$/;
// A putt's speed is far below this in any direction (PHYS.maxPuttSpeed is under 1); anything past it is not a putt.
const MAX_SPEED = 10;

const isObject = (value) => value && typeof value === "object" && !Array.isArray(value);

function cleanShots(raw) {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > GHOST_MAX_SHOTS) return null;
  const shots = [];
  let last = -1;
  for (const shot of raw) {
    if (!Array.isArray(shot) || shot.length !== 3) return null;
    const [at, vx, vz] = shot;
    if (!Number.isInteger(at) || at <= last || at > GHOST_MAX_TICK) return null;
    if (![vx, vz].every((v) => typeof v === "number" && Number.isFinite(v) && Math.abs(v) <= MAX_SPEED)) return null;
    shots.push([at, vx, vz]);
    last = at;
  }
  return shots;
}

export function cleanGhost(raw) {
  if (!isObject(raw)) return null;
  const s = cleanShots(raw.s);
  if (!s || (raw.f !== 0 && raw.f !== 1) || typeof raw.e !== "string" || !REST.test(raw.e) || typeof raw.day !== "string" || !DAY.test(raw.day)) return null;
  // The card: never fewer than the swings, never more than the swings and the most penalties a round could hold. A
  // round kept before the card was (none are live: format 17 was never released without it) reads as its swings.
  const n = raw.n === undefined ? s.length : raw.n;
  if (!Number.isInteger(n) || n < s.length || n > s.length + MAX_PENALTIES) return null;
  const ghost = { s, n, f: raw.f, e: raw.e, day: raw.day };
  if (raw.h !== undefined) {
    if (typeof raw.h !== "string" || !LAYOUT.test(raw.h)) return null;
    ghost.h = raw.h;
  }
  return ghost;
}

// Which of two rounds of the same hole is the score to beat.
export function betterGhost(x, y) {
  if (!x) return y;
  if (!y) return x;
  // Rounds of two layouts of the hole: the newer is of the hole as it is now.
  if (x.h && y.h && x.h !== y.h && x.day !== y.day) return x.day > y.day ? x : y;
  if (x.f !== y.f) return x.f > y.f ? x : y;
  const cx = x.n ?? x.s.length;
  const cy = y.n ?? y.s.length;
  if (cx !== cy) return cx < cy ? x : y;
  if (x.day !== y.day) return x.day < y.day ? x : y;
  return JSON.stringify(x) <= JSON.stringify(y) ? x : y;
}

function newest(ghosts) {
  const entries = Object.entries(ghosts);
  if (entries.length <= MAX_GHOSTS) return ghosts;
  entries.sort((a, b) => (a[1].day < b[1].day ? 1 : a[1].day > b[1].day ? -1 : a[0] < b[0] ? -1 : 1));
  return Object.fromEntries(entries.slice(0, MAX_GHOSTS));
}

export function cleanGhosts(raw) {
  const out = {};
  for (const [seed, row] of Object.entries(isObject(raw) ? raw : {})) {
    if (!SEED.test(seed)) continue;
    const ghost = cleanGhost(row);
    if (ghost) out[seed] = ghost;
  }
  return newest(out);
}

export function mergeGhosts(a = {}, b = {}) {
  const out = { ...a };
  for (const [seed, y] of Object.entries(b || {})) out[seed] = betterGhost(out[seed], y);
  return cleanGhosts(out);
}

// The save with this round kept as the hole's ghost when it is the better one; the save unchanged otherwise (or when
// the round is not one that can be kept). The round replaces the kept one whatever its score when the kept one is of
// another layout of the hole (`h`), or could not be played again here (`replace`: the engine's setGhost refused it, so
// it can never be drawn and must not stand in the way of a round that can).
export function withGhost(save, seed, round, { replace = false } = {}) {
  if (!SEED.test(String(seed))) return save;
  const ghost = cleanGhost(round);
  if (!ghost) return save;
  const before = save.ghosts?.[seed] || null;
  const stale = Boolean(before && (replace || (before.h && ghost.h && before.h !== ghost.h)));
  if (before && JSON.stringify(before) === JSON.stringify(ghost)) return save;
  if (!stale && betterGhost(before, ghost) !== ghost) return save;
  return { ...save, ghosts: newest({ ...(save.ghosts || {}), [seed]: ghost }) };
}
