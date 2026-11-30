import { describe, expect, it } from "vitest";
import { DETERMINISTIC_EVENTS, REMIX_MODES, SEASONAL_THEMES, getDeterministicCalendar } from "@/lib/game-data/calendar";
import { generateHoleFromSeed } from "@/lib/holes";
import { builtHoleToHole, cleanBuiltHole, getDailyHole, holeFromLinkCode, holeToLinkCode, getDuelHole, getRemixHole, getWeeklyHoles, layoutForDate } from "@/lib/holes";
import { createWorld, puttWorld, stepWorld } from "@/game/physics";

// How each mode deals its holes. These make many holes, so this file is outside `npm run test:fast`.

const friday = getDeterministicCalendar(new Date(Date.UTC(2026, 10, 6)));
const monday = getDeterministicCalendar(new Date(Date.UTC(2026, 10, 9)));

describe("modes", () => {
  it("give the daily hole its event: a windmill on Windmill Friday, extra gnomes on Gnome Monday", { timeout: 600000 }, () => {
    expect(friday.specialEvent.modifier).toBe("windmill_friday");
    expect(getDailyHole(friday).obstacles.some((obs) => obs.type === "windmill")).toBe(true);

    const gnomes = (hole) => hole.obstacles.filter((obs) => obs.type === "gnome").length;
    let withEvent = 0;
    let without = 0;
    for (let i = 0; i < 40; i++) {
      withEvent += gnomes(generateHoleFromSeed(`SEED-${i}`, { modifier: monday.specialEvent.modifier }));
      without += gnomes(generateHoleFromSeed(`SEED-${i}`));
    }
    expect(withEvent).toBeGreaterThan(without);
  });

  it("keep event and remix obstacles on the turf", () => {
    for (const event of Object.values(DETERMINISTIC_EVENTS)) {
      for (const remix of [{}, ...REMIX_MODES.map((mode) => mode.options)]) {
        const hole = generateHoleFromSeed("DAILY-2026-11-09", { modifier: event.modifier, ...remix });
        for (const obs of hole.obstacles) {
          expect(Math.abs(obs.x)).toBeLessThan(hole.width / 2);
          expect(Math.abs(obs.z)).toBeLessThan(hole.length / 2);
        }
      }
    }
  });

  it("make each remix do what it says", () => {
    const daily = getDailyHole(friday);
    const byId = (id) => getRemixHole(friday, REMIX_MODES.find((mode) => mode.id === id));

    // Crowded: the same layout, more on it. The day's layout, that is: since version 4 either hole may have ended on
    // the open lane, when nine tries on the day's layout could not be kept (about one straight hole in sixteen;
    // docs/generator-v4.md, what is left).
    const dayLayout = layoutForDate(friday.dateKey);
    const onDay = (hole) => hole.layout === dayLayout || (hole.layout === "promenade" && hole.rating.attempts > 9);
    const gauntlet = byId("gnome-gauntlet");
    expect(onDay(gauntlet) && onDay(daily)).toBe(true);
    expect(gauntlet.obstacles.length).toBeGreaterThan(daily.obstacles.length);

    expect(byId("pinball-chaos").bounce).toBeGreaterThan(1);
    expect(onDay(byId("pinball-chaos"))).toBe(true);

    // Mirrored: today's hole exactly, with left and right swapped.
    const mirror = byId("looking-glass");
    const flip = (value) => -value + 0;
    expect(mirror.cup).toEqual({ x: flip(daily.cup.x), z: daily.cup.z });
    expect(mirror.tee).toEqual({ x: flip(daily.tee.x), z: daily.tee.z });
    expect(mirror.obstacles.map((obs) => [obs.type, obs.x, obs.z])).toEqual(daily.obstacles.map((obs) => [obs.type, flip(obs.x), obs.z]));
    expect(mirror.walls.map((wall) => [wall.x1, wall.z1, wall.x2, wall.z2])).toEqual(daily.walls.map((wall) => [flip(wall.x1), wall.z1, flip(wall.x2), wall.z2]));
    expect(mirror.blocks.map((block) => block.x)).toEqual(daily.blocks.map((block) => flip(block.x)));
    expect(mirror.water.map((pond) => pond.x)).toEqual(daily.water.map((pond) => flip(pond.x)));
    expect(mirror.par).toBe(daily.par);

    // A remix keeps its own scores.
    expect(mirror.seed).toBe(`${friday.dailySeed}-REMIX-looking-glass`);
  });

  it("bring a pinball ball to rest", () => {
    const hole = getRemixHole(friday, REMIX_MODES.find((mode) => mode.id === "pinball-chaos"));
    const world = createWorld(hole);
    puttWorld(world, 0.3, -0.34);
    let ticks = 0;
    while (world.moving && ticks < 6000) {
      stepWorld(world);
      ticks++;
    }
    expect(world.moving).toBe(false);
  });

  it("rebuild the exact hole from a challenge link's seed", () => {
    const today = getDeterministicCalendar(new Date(Date.UTC(2026, 11, 25)));
    // Opened weeks later, a link to Friday's hole is still Friday's hole, windmill and all.
    expect(getDuelHole(friday.dailySeed, today)).toEqual(getDailyHole(friday));
    expect(getDuelHole(`${friday.dailySeed}-REMIX-looking-glass`, today)).toEqual(getRemixHole(friday, REMIX_MODES[2]));
    expect(getDuelHole(`${friday.weeklySeed}-HOLE-2`, today)).toEqual(getWeeklyHoles(friday)[1]);
    // Any other text is just a seed, and looks the same whenever it is opened.
    expect(getDuelHole("my-cousin-cheats", today)).toEqual(getDuelHole("my-cousin-cheats", friday));
    expect(getDuelHole("", friday).seed).toBe(`${friday.dailySeed}-RIVAL`);
  });

  it("turn a shared citizen-built hole into something playable, whatever is in it", () => {
    const hole = builtHoleToHole({ title: "Regret Boulevard", par: 2, themeId: "nope", obstacles: "not a list" });
    expect(hole.obstacles).toEqual([]);
    expect(hole.theme).toBe(SEASONAL_THEMES[0]);

    const wild = builtHoleToHole({ title: "<b>Wild</b>", par: 99, obstacles: [{ type: "gnome", x: 99, z: -99 }, { type: "gnome" }, { type: "laser-shark", x: 0, z: 0 }] });
    expect(wild.obstacles).toHaveLength(1);
    expect(wild.obstacles[0]).toMatchObject({ x: 2.8, z: -5.5 });
    expect(wild.title).toBe("bWild/b");
    expect(wild.par).toBe(7);
    expect(cleanBuiltHole(null)).toBeNull();
  });

  it("send a hole inside its link and bring the same hole back", async () => {
    const draft = { title: "Gnome Gauntlet", par: 3, themeId: SEASONAL_THEMES[1].id, obstacles: Array.from({ length: 12 }, (_, i) => ({ type: "gnome", x: i / 5 - 1, z: i - 5, speed: 1.3 })) };
    const code = await holeToLinkCode(draft);
    expect(code.length).toBeLessThan(2000);
    expect(builtHoleToHole(await holeFromLinkCode(code))).toEqual(builtHoleToHole(draft));
    expect(await holeFromLinkCode("not a hole")).toBeNull();
  });
});
