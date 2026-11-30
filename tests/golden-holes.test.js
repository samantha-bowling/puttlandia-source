import { describe, expect, it } from "vitest";
import { GENERATOR_VERSION, HOLE_FINGERPRINT, LAUNCH_VERSION, versionForLink } from "@/game/generator";
import { hashString } from "@/game/rng";
import { getDailyHole, getDuelHole, getEntryHole, getRemixHole, getWeeklyHoles } from "@/lib/holes";
import { REMIX_MODES, getDeterministicCalendar } from "@/lib/i18n";
import { allProvinces, getWorldHole } from "@/lib/world";
import { courseOf } from "@/lib/hole-jobs";

// The pinned holes. Holes are never stored: every one is rebuilt from its seed by the code. So a change to the
// generator, the robot, the physics or the rota changes holes players have already played, with nothing to
// show for it. This test rebuilds a fixed set of holes from every way of playing and condenses them to a few
// numbers, `HOLE_FINGERPRINT` in src/game/generator.js.
//
// If it fails, some holes changed. Before launch that may be intended: paste the new fingerprint it prints into
// generator.js and say so in the commit. After launch, a change to a released version's holes is a bug: the
// fix is a new version beside it (docs/generator-review.md, Phase 1), not a new fingerprint.

const at = (y, m, d) => getDeterministicCalendar(new Date(Date.UTC(y, m - 1, d)));

// Only what makes the hole the hole. The province it is dressed as and the hole's display name can change
// without changing how it plays.
function canon(hole) {
  if (!hole) return null;
  const { seed, layout, par, width, length, tee, cup, walls, blocks, water, obstacles, bounce, rating } = hole;
  // A shaped hole's ground and mechanisms too (absent on every other hole, so their fingerprints are as before).
  const { pads, pipes, mechanisms, sections, setPiece, offCourse } = hole;
  // Version 4: the hero and how it is drawn, and the day's weather (absent before).
  const { hazards, hero, weather } = hole;
  return { seed, layout, par, width, length, tee, cup, walls, blocks, water, obstacles, bounce, rating, pads, pipes, mechanisms, sections, setPiece, offCourse, hazards, hero, weather };
}

// The 120 days the daily, remix and weekly groups are drawn from.
const DAYS = Array.from({ length: 120 }, (_, d) => d);

// Each group of pinned holes, in the order HOLE_FINGERPRINT lists them. Every group makes the same holes, in the
// same order, as when they were all made in one pass.
const GROUPS = {
  daily: () => DAYS.map((d) => canon(getDailyHole(at(2026, 11, 1 + d)))),
  remix: () => DAYS.filter((d) => d % 10 === 0).flatMap((d) => REMIX_MODES.map((mode) => canon(getRemixHole(at(2026, 11, 1 + d), mode)))),
  weekly: () => DAYS.filter((d) => d % 7 === 0).flatMap((d) => getWeeklyHoles(at(2026, 11, 1 + d)).map(canon)),
  duel: () => Array.from({ length: 30 }, (_, i) => canon(getDuelHole(`golden-duel-${i}`))),
  world: () => {
    const world = [];
    // Founding and frontier provinces only: which fair is on depends on today's date.
    const fixed = allProvinces({ now: new Date(Date.UTC(2026, 10, 6)) }).filter((province) => province.kind === "founding" || province.kind === "frontier");
    for (const province of fixed.slice(0, 6)) {
      // With the provinces' course blocks, as the game asks for them (src/lib/hole-jobs.js), and the championship.
      // The first three places only: the back three (version 4, owner 2026-11-24) are made by the same code, and
      // pinning them too would change the fingerprint and throw away every book already made.
      for (const poi of province.pois.slice(0, 3)) for (const tier of [1, 2, 3]) world.push(canon(getWorldHole(poi.id, tier, { courseOf })));
      world.push(canon(getWorldHole(province.boss.id, 1, { courseOf })));
    }
    return world;
  },
  entry: () => [canon(getEntryHole())],
};

const groupPrint = (name) => `${name}:${hashString(JSON.stringify(GROUPS[name]())).toString(36)}`;
const pinned = Object.fromEntries(HOLE_FINGERPRINT.split(" ").map((part) => [part.split(":")[0], part]));

// Time each group needs, about 2.5x what it took on a two-core machine (measured 2026-11-10), rounded up to a
// minute. Shaped holes are each rated by the robot as they are made, which is where the time goes.
// Version 4's holes take longer to rate (the heroes are on clocks): about twice version 3's, measured 2026-11-22.
const LIMITS = { daily: 2400000, remix: 900000, weekly: 1500000, duel: 300000, world: 2400000, entry: 60000 };

describe("the pinned holes", () => {
  // Together with the groups below, this is the whole fingerprint: the same groups, in the same order.
  // Read from the fingerprint itself, so a group named twice, or one too many or too few, fails here.
  it("are pinned group by group, in the fingerprint's order", () => {
    expect(HOLE_FINGERPRINT.split(" ").map((part) => part.split(":")[0])).toEqual(Object.keys(GROUPS));
  });

  for (const name of Object.keys(GROUPS)) {
    // Makes and rates every hole in the group; slow machines need the room.
    it(`are exactly the holes the code makes: ${name}`, () => {
      const now = groupPrint(name);
      expect(now, `The ${name} holes changed. If that is intended (before launch only), set the ${name} part of HOLE_FINGERPRINT in src/game/generator.js to:\n${now}\n`).toBe(pinned[name]);
    }, LIMITS[name]);
  }

  it("belong to a version from launch on, and a link with no version means the launch version", () => {
    expect(GENERATOR_VERSION).toBeGreaterThanOrEqual(LAUNCH_VERSION);
    for (const value of [undefined, "", "2", 1, "abc", 9999, 3.5]) expect(versionForLink(value), String(value)).toBe(LAUNCH_VERSION);
    expect(versionForLink(String(GENERATOR_VERSION))).toBe(GENERATOR_VERSION);
  });
});
