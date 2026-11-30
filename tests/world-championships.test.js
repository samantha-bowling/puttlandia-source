import { describe, expect, it } from "vitest";
import { BOSS_PAR, BOSS_STARS, bossFinish, bossNameOf, GREENS_PER_PROVINCE, allProvinces, findPoi, getWorldHole, mapOf, worldState } from "@/lib/world";
import { championBallId, championFinishes, emptyProgress, recordResult } from "@/lib/world-progress";
import { shownTitle } from "@/lib/hole-titles";
import { november, play } from "./world-helpers.js";

// The championship (boss) holes. Rating every built-in one is slow, so this file is outside `npm run test:fast`.

describe("championships", () => {
  const fondant = () => worldState(emptyProgress(), november).all.find((entry) => entry.id === "fondant-hills");
  const parEverywhere = (progress, province) => {
    let next = progress;
    for (const poi of province.pois) for (const tier of [1, 2, 3]) next = recordResult(next, poi.id, tier, 3, 3).progress;
    return next;
  };

  it("one per province, on the diagonal its holes leave free, named for the province", () => {
    for (const province of worldState(emptyProgress(), november).all) {
      expect(province.boss.id).toBe(`${province.id}:boss`);
      // Shown under its new name where it has one (src/lib/hole-titles.js); the hole is made from the book's name.
      expect(province.boss.name).toBe(shownTitle(bossNameOf(province.id)));
      expect(province.boss.bookName).toBe(bossNameOf(province.id));
      const bearings = province.pois.map((poi) => poi.bearing.toFixed(3));
      expect(bearings).not.toContain(province.boss.bearing.toFixed(3));
    }
    expect(fondant().boss.name).toBe("The Sugar Tax Audit");
  });

  it("opens with BOSS_STARS from the province's own holes, and says so once", () => {
    const province = fondant();
    expect(province.boss.state).toBe("locked");
    expect(province.boss.starsNeeded).toBe(BOSS_STARS);
    let progress = emptyProgress();
    // Seventeen stars: par everywhere but one tier-3 hole, which is only finished.
    const [first, ...rest] = province.pois;
    for (const poi of rest) for (const tier of [1, 2, 3]) progress = recordResult(progress, poi.id, tier, 3, 3).progress;
    progress = recordResult(progress, first.id, 1, 3, 3).progress;
    progress = recordResult(progress, first.id, 2, 3, 3).progress;
    progress = recordResult(progress, first.id, 3, 4, 3).progress;
    expect(worldState(progress, november).all.find((entry) => entry.id === "fondant-hills").boss.state).toBe("locked");
    const result = play(progress, first.id, 3, 3);
    expect(result.news.bossOpened).toEqual({ provinceId: "fondant-hills", poiId: "fondant-hills:boss", name: "The Sugar Tax Audit" });
    expect(play(result.progress, first.id, 3, 2).news.bossOpened).toBe(null);
  });

  it("is a long par 5, findable by its id, with one tier", () => {
    expect(findPoi("fondant-hills:boss", november).poi.boss).toBe(true);
    const hole = getWorldHole("fondant-hills:boss", 3, november);
    expect(hole.layout).toBe("championship");
    expect(hole.par).toBe(BOSS_PAR);
    expect(hole.name).toBe("The Sugar Tax Audit");
    expect(hole.world).toMatchObject({ poiId: "fondant-hills:boss", tier: 1, boss: true });
  });

  it("wins a finish at par, and only a better round improves it", () => {
    expect([6, 5, 4, 3, 2].map((best) => bossFinish(best))).toEqual([null, "silver", "gold", "holo", "holo"]);
    let progress = parEverywhere(emptyProgress(), fondant());
    let result = play(progress, "fondant-hills:boss", 1, 6, BOSS_PAR);
    expect(result.news.bossFinish).toBe(null);
    result = play(result.progress, "fondant-hills:boss", 1, 5, BOSS_PAR);
    expect(result.news.bossFinish).toEqual({ finish: "silver", first: true });
    result = play(result.progress, "fondant-hills:boss", 1, 5, BOSS_PAR);
    expect(result.news.bossFinish).toBe(null);
    result = play(result.progress, "fondant-hills:boss", 1, 3, BOSS_PAR);
    expect(result.news.bossFinish).toEqual({ finish: "holo", first: false });
    progress = result.progress;
    expect(worldState(progress, november).all.find((entry) => entry.id === "fondant-hills").boss.finish).toBe("holo");
  });

  it("shows on the map as a green with the boss flag", () => {
    const map = mapOf(worldState(emptyProgress(), november));
    const greens = map.provinces.find((entry) => entry.id === "fondant-hills").pois;
    // Three greens, two holes on each (version 4, owner 2026-11-24), and the championship.
    expect(greens).toHaveLength(GREENS_PER_PROVINCE + 1);
    expect(greens[GREENS_PER_PROVINCE]).toMatchObject({ id: "fondant-hills:boss", boss: true, state: "locked" });
  });
});

describe("every built-in championship", () => {
  it("comes out at par 5", () => {
    const provinces = allProvinces(november).filter((entry) => entry.kind !== "season");
    for (const province of provinces) expect(getWorldHole(province.boss.id, 1, november).par, province.id).toBe(BOSS_PAR);
  }, 240000);
});

describe("championship names", () => {
  it("are written for every built-in province, and a season's festival keeps its own year to year", () => {
    for (const province of allProvinces(november).filter((entry) => entry.kind !== "season")) {
      expect(["The Grand Hearing", "The Final Audit", "The Full Inquiry", "The Long Session", "The Closing Arguments"], province.id).not.toContain(province.boss.name);
    }
    expect(bossNameOf("harvest-fair-2026")).toBe("The Prize Marrow Judging");
    expect(bossNameOf("harvest-fair-2031")).toBe("The Prize Marrow Judging");
    expect(bossNameOf("frost-fair-2026")).toBe("The Icicle Inspection");
    expect(bossNameOf("blossom-fair-2027")).toBe("The Best in Bloom Panel");
    expect(bossNameOf("summer-fair-2027")).toBe("The Sandcastle Planning Appeal");
  });
});

describe("championship balls", () => {
  it("one for every built-in province and every season, in the wardrobe catalogue", async () => {
    const { COSMETICS_CATALOG } = await import("@/lib/game-data/cosmetics");
    const ids = new Set(COSMETICS_CATALOG.filter((item) => item.champion).map((item) => item.id));
    for (const province of allProvinces(november).filter((entry) => entry.kind !== "season")) expect(ids.has(championBallId(province.id)), province.id).toBe(true);
    for (const key of ["harvest", "frost", "blossom", "summer"]) expect(ids.has(championBallId(`${key}-fair-2026`))).toBe(true);
  });

  it("are won at par, keep the best finish, and a season's ball is the same every year", () => {
    let progress = emptyProgress();
    expect(championFinishes(progress)).toEqual({});
    progress = recordResult(progress, "fondant-hills:boss", 1, 6, 5).progress;
    expect(championFinishes(progress)).toEqual({});
    progress = recordResult(progress, "fondant-hills:boss", 1, 5, 5).progress;
    progress = recordResult(progress, "harvest-fair-2025:boss", 1, 4, 5).progress;
    progress = recordResult(progress, "harvest-fair-2026:boss", 1, 5, 5).progress;
    expect(championFinishes(progress)).toEqual({ "ball-fondant-hills": "silver", "ball-harvest-festival": "gold" });
    progress = recordResult(progress, "fondant-hills:boss", 1, 6, 5).progress;
    progress = recordResult(progress, "fondant-hills:boss", 1, 3, 5).progress;
    expect(championFinishes(progress)["ball-fondant-hills"]).toBe("holo");
  });
});
