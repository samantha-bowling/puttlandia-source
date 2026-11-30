// Odd Seeds, earned (owner, 2026-11-23): the Ministry issues a season's Odd Seeds only to that year's champions of its
// festival. Win the festival's championship (par or better on its boss hole, once its holes have earned BOSS_STARS)
// and two things follow for the rest of that season:
//   - the counter sells you that season's Odd Seeds (they sell only in their season anyway, IN_SEASON_ONLY);
//   - you may collect one champion's seed, free and never sold: one of the season's Odd Seeds, growing in the band you
//     won with (silver for par, gold for a birdie, holographic for an eagle or better). Collected once a festival.
// A Ministry Surprise can still grow one for anyone, rarely (SURPRISE_ODD_CHANCE). PURE: world progress and the garden in.

import { bossFinish, poiStars, tierRecord } from "@/lib/world-progress";
import { ODD_SEASONS, isOdd, oddIn } from "@/economy/home-garden";
import { seasonYearOf } from "@/economy/home-seasons";

// src/lib/world.js's BOSS_STARS (a test holds the two the same; world.js is too heavy to import here).
// 36 of a festival's six places since 2026-11-24 (18 of three before), with POIS_PER_PROVINCE (FESTIVAL_PLACES).
export const FESTIVAL_BOSS_STARS = 36;
const FESTIVAL_PLACES = 6;
export const festivalId = (season, year) => `${season}-fair-${year}`;
export const championKey = (season, year) => `${season}-${year}`;

// Where a player stands with the festival on a day: its stars, whether its championship is open, and the band it was
// won with (null until par is made).
export function festivalStanding(progress, day) {
  const { season, year } = seasonYearOf(String(day).slice(0, 7));
  const id = festivalId(season, year);
  let stars = 0;
  for (let i = 0; i < FESTIVAL_PLACES; i++) stars += poiStars(progress, `${id}:${i}`);
  const band = bossFinish(tierRecord(progress, `${id}:boss`, 1)?.best);
  return { season, year, festival: id, stars, needs: FESTIVAL_BOSS_STARS, open: stars >= FESTIVAL_BOSS_STARS, band, champion: Boolean(band) };
}

// Why an Odd Seed cannot be bought on a day, or null: "season" (not its festival's), "champion" (its festival not won).
// Anything that is not an Odd Seed: null.
export function oddSeedProblem(piece, progress, day) {
  if (piece?.kind !== "seed" || !isOdd(piece.base)) return null;
  const standing = festivalStanding(progress, day);
  if (!oddIn(piece.base, standing.season)) return "season";
  return standing.champion ? null : "champion";
}

// The finish a sown spot grows in: a bought packet's surface, or a champion's band read from the festival it was won at
// (never stored, so a save cannot claim a band its world progress does not hold). Undefined for a plain one.
export function spotSurface(spot, progress) {
  if (spot?.surface) return spot.surface;
  const match = /^(frost|blossom|summer|harvest)-(\d{4})$/.exec(String(spot?.champion || ""));
  if (!match) return undefined;
  return bossFinish(tierRecord(progress, `${festivalId(match[1], Number(match[2]))}:boss`, 1)?.best) || undefined;
}

// The champion's seed waiting to be collected on a day: { key, season, year, band, plants } or null (not a champion,
// or already collected this festival). `champions` is the garden's record (format 10, `garden.champions`).
export function championSeed(progress, day, champions = {}) {
  const standing = festivalStanding(progress, day);
  if (!standing.champion) return null;
  const key = championKey(standing.season, standing.year);
  if (champions?.[key]) return null;
  const plants = Object.keys(ODD_SEASONS).filter((plant) => oddIn(plant, standing.season));
  return { key, season: standing.season, year: standing.year, band: standing.band, plants };
}
