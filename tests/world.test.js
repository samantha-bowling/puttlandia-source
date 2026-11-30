import { describe, expect, it } from "vitest";
import { ICON_NAMES } from "@/components/game/icons";
import { THEME_SCENERY, assetIdsForHole } from "@/game/asset-manifest";
import { BLOCK, bossFinish, BUILT_IN_FRONTIER, DECLINED_TERRAINS, HUB, POIS_PER_PROVINCE, allProvinces, applyWorldResult, frontierSlot, getWorldHole, holeInPlay, knownTerrainIds, nextPoi, seasonFor, unlockStars, worldState } from "@/lib/world";
import { emptyProgress, encoreTier, mergeProgress, playableTier, recordEncore, recordResult, sanitizeProgress, starsFor, totalStars, unlockedTier } from "@/lib/world-progress";
import { playerStats } from "@/lib/player-stats";
import { emptySave } from "@/lib/save";
import { november, play } from "./world-helpers.js";

const EMOJI = /[\u{1F000}-\u{1FAFF}\u{2300}-\u{23FF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}]|\u{FE0F}|\u{200D}/u;

describe("stars", () => {
  it("are one for finishing, two for par, three for beating it", () => {
    expect(starsFor(6, 3)).toBe(1);
    expect(starsFor(4, 3)).toBe(1);
    expect(starsFor(3, 3)).toBe(2);
    expect(starsFor(2, 3)).toBe(3);
    expect(starsFor(1, 2)).toBe(3);
    expect(starsFor(0, 3)).toBe(0);
  });

  it("only ever go up, and remember an ace", () => {
    let progress = emptyProgress();
    let result = recordResult(progress, "a:0", 1, 2, 3);
    expect(result).toMatchObject({ stars: 3, gained: 3, aced: false, firstClear: true });
    progress = result.progress;
    result = recordResult(progress, "a:0", 1, 7, 3);
    expect(result).toMatchObject({ stars: 1, gained: 0, firstClear: false });
    progress = result.progress;
    expect(progress.pois["a:0"][1]).toMatchObject({ stars: 3, best: 2, plays: 2, aced: false });
    progress = recordResult(progress, "a:0", 1, 1, 3).progress;
    expect(progress.pois["a:0"][1]).toMatchObject({ stars: 3, best: 1, aced: true, plays: 3 });
    expect(totalStars(progress)).toBe(3);
  });

  it("open the next tier at par, and no sooner", () => {
    let progress = recordResult(emptyProgress(), "a:0", 1, 5, 3).progress;
    expect(unlockedTier(progress, "a:0")).toBe(1);
    progress = recordResult(progress, "a:0", 1, 3, 3).progress;
    expect(unlockedTier(progress, "a:0")).toBe(2);
    progress = recordResult(progress, "a:0", 2, 3, 4).progress;
    expect(unlockedTier(progress, "a:0")).toBe(3);
    expect(totalStars(progress)).toBe(5);
  });

  it("survive bad data, and merge two devices by keeping the better of each", () => {
    expect(sanitizeProgress(null)).toEqual(emptyProgress());
    expect(sanitizeProgress({ pois: { "a:0": { 1: { stars: 99, best: -4 }, 9: { stars: 3 } } } }).pois["a:0"]).toEqual({ 1: { stars: 3, best: 1, aced: false, plays: 1 } });
    const phone = recordResult(emptyProgress(), "a:0", 1, 3, 3).progress;
    const laptop = recordResult(recordResult(emptyProgress(), "a:0", 1, 2, 3).progress, "b:1", 1, 4, 3).progress;
    const merged = mergeProgress(phone, laptop);
    expect(merged.pois["a:0"][1]).toMatchObject({ stars: 3, best: 2 });
    expect(merged.pois["b:1"][1].stars).toBe(1);
    expect(mergeProgress(merged, phone)).toEqual(merged);
  });
});

describe("the map", () => {
  const provinces = allProvinces(november);

  it("has four founding provinces, the season's fair, and a frontier, each on its own block", () => {
    expect(provinces.filter((p) => p.kind === "founding")).toHaveLength(4);
    expect(provinces.filter((p) => p.kind === "season")).toHaveLength(1);
    expect(provinces.filter((p) => p.kind === "frontier")).toHaveLength(BUILT_IN_FRONTIER);
    const blocks = new Set([`${HUB.slot.sx},${HUB.slot.sz}`]);
    for (const province of provinces) {
      const key = `${province.slot.sx},${province.slot.sz}`;
      expect(blocks.has(key), `${province.id} shares a block`).toBe(false);
      blocks.add(key);
    }
    expect(new Set(provinces.map((p) => p.id)).size).toBe(provinces.length);
  });

  it("gives every province a name, an icon the game can draw, colours and three holes inside its block", () => {
    for (const province of provinces) {
      expect(province.name.length).toBeGreaterThan(3);
      expect(ICON_NAMES).toContain(province.icon);
      for (const colour of [province.theme.turfColor, province.theme.wallColor, province.theme.floorColor, province.theme.accentColor]) {
        expect(colour, province.id).toMatch(/^#[0-9a-f]{6}$/i);
      }
      expect(province.terrain).toMatch(/^[a-z0-9-]+$/);
      expect(province.pois).toHaveLength(POIS_PER_PROVINCE);
      for (const poi of province.pois) {
        // Inside its own block, with room to spare, and outside the road that circles the province's place.
        expect(Math.abs(poi.x - province.centre.x)).toBeLessThan(BLOCK / 2 - 12);
        expect(Math.abs(poi.z - province.centre.z)).toBeLessThan(BLOCK / 2 - 12);
        expect(Math.hypot(poi.x - province.centre.x, poi.z - province.centre.z)).toBeGreaterThan(province.ring + 5);
      }
      expect(["lawn", "lagoon"]).toContain(province.setting);
      expect(province.ring).toBeGreaterThan(province.reach);
      expect(province.ground, province.id).toMatch(/^#[0-9a-f]{6}$/i);
      const [a, b, c] = province.pois;
      for (const [p, q] of [[a, b], [b, c], [a, c]]) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(30);
    }
    expect(EMOJI.test(JSON.stringify(provinces))).toBe(false);
  });

  it("dresses every province, in every season, with scenery of its own", () => {
    const everything = [1, 4, 7, 10].flatMap((month) => allProvinces({ now: new Date(Date.UTC(2026, month - 1, 15)) }));
    for (const province of everything) {
      expect(THEME_SCENERY[province.theme.id]?.length, province.theme.id).toBeGreaterThan(2);
    }
    const hole = getWorldHole("harvest-fair-2026:0", 1, november);
    expect(assetIdsForHole(hole)).toContain("pumpkin-crop-7de137");
  });

  it("uses no terrain the Crown turned down, and uses the rest once each on the frontier", () => {
    const used = provinces.map((p) => p.terrain);
    for (const declined of DECLINED_TERRAINS) expect(used).not.toContain(declined);
    const frontier = provinces.filter((p) => p.kind === "frontier").map((p) => p.terrain);
    expect(new Set(frontier).size).toBe(frontier.length);
    expect(knownTerrainIds()).toEqual(expect.arrayContaining([...DECLINED_TERRAINS, HUB.terrain]));
  });

  it("lays the frontier out ring by ring without ever reusing a block", () => {
    // Puttington, the fair, the founding four, and the Border Crossing, which is never the frontier's.
    const seen = new Set(["0,0", "0,-1", "-1,-1", "1,-1", "-1,0", "1,0", "-2,0"]);
    for (let k = 0; k < 120; k++) {
      const slot = frontierSlot(k);
      const key = `${slot.sx},${slot.sz}`;
      expect(seen.has(key), `frontier ${k} at ${key}`).toBe(false);
      seen.add(key);
      // The first three complete the ring round Puttington; the next fifteen are the second ring (sixteen
      // blocks, less the Border Crossing).
      if (k < 3) expect(Math.max(Math.abs(slot.sx), Math.abs(slot.sz))).toBe(1);
      else if (k < 18) expect(Math.max(Math.abs(slot.sx), Math.abs(slot.sz))).toBe(2);
      // Every block is next door to one that is already there, so there is somewhere for its road to come from.
      const nextDoor = [`${slot.sx + 1},${slot.sz}`, `${slot.sx - 1},${slot.sz}`, `${slot.sx},${slot.sz + 1}`, `${slot.sx},${slot.sz - 1}`];
      expect(nextDoor.some((other) => other !== key && seen.has(other)), `frontier ${k} at ${key} has no neighbour`).toBe(true);
    }
    expect(unlockStars(1)).toBeGreaterThan(unlockStars(0));
  });

  it("brings every province's road from a neighbour that is open whenever it is", () => {
    const byId = new Map(provinces.map((p, index) => [p.id, { p, index }]));
    provinces.forEach((province) => {
      if (province.parent === HUB.id) {
        expect(Math.abs(province.slot.sx) + Math.abs(province.slot.sz)).toBe(1);
        return;
      }
      const parent = byId.get(province.parent);
      expect(parent, `${province.id} has no parent`).toBeTruthy();
      expect(Math.abs(parent.p.slot.sx - province.slot.sx) + Math.abs(parent.p.slot.sz - province.slot.sz)).toBe(1);
      // A frontier province opens after every one before it in the order the frontier fills in (its rank, since the
      // province calendar, owner 2026-11-20), so an earlier one is a safe place to come from.
      if (parent.p.kind === "frontier") expect(parent.p.rank).toBeLessThan(province.rank);
    });
  });

  it("stands a Polyfork kit's place in every built-in province, and the farm at the fair in every season", () => {
    for (const province of provinces) expect(province.kit, province.id).toMatch(/^[a-z0-9-]+$/);
    const farms = [1, 4, 7, 10].map((month) => allProvinces({ now: new Date(Date.UTC(2026, month - 1, 15)) }).find((p) => p.kind === "season"));
    expect(farms.map((p) => p.kitParams.season)).toEqual(["winter", "spring", "summer", "autumn"]);
    expect(new Set(farms.map((p) => p.kit)).size).toBe(1);
  });

  it("changes the fair with the season, and gives each year's fair its own holes", () => {
    const fair = (y, m) => allProvinces({ now: new Date(Date.UTC(y, m - 1, 15)) }).find((p) => p.kind === "season");
    expect(fair(2026, 11).id).toBe("harvest-fair-2026");
    expect(fair(2026, 12).id).toBe("frost-fair-2026");
    expect(fair(2027, 1).id).toBe("frost-fair-2026");
    expect(fair(2027, 4).id).toBe("blossom-fair-2027");
    expect(fair(2027, 7).id).toBe("summer-fair-2027");
    expect(fair(2027, 10).id).toBe("harvest-fair-2027");
    expect(seasonFor(new Date(Date.UTC(2026, 10, 6))).ends.toISOString().slice(0, 10)).toBe("2026-11-30");
    expect(seasonFor(new Date(Date.UTC(2027, 0, 20))).ends.toISOString().slice(0, 10)).toBe("2027-02-28");
  });

  it("appends approved terrain after the built-in frontier, in approval order, and never moves what is there", () => {
    const extras = [
      { assetId: "alpine-and-snow-terrain-aaaaaa", title: "Alpine and Snow Terrain", slotIndex: 1 },
      { assetId: "coast-and-boardwalk-terrain-bbbbbb", title: "Coast and Boardwalk Terrain", slotIndex: 0 },
      { assetId: "world-war-ii-terrain-df5f03", title: "World War II Terrain", slotIndex: 2 },
      { assetId: "coast-and-boardwalk-terrain-bbbbbb", title: "Duplicate", slotIndex: 3 },
      { assetId: "Not An Id", title: "x", slotIndex: 4 },
    ];
    const withExtras = allProvinces({ ...november, extras });
    expect(withExtras.slice(0, provinces.length).map((p) => [p.id, p.slot])).toEqual(provinces.map((p) => [p.id, p.slot]));
    const added = withExtras.slice(provinces.length);
    expect(added.map((p) => p.name)).toEqual(["Coast and Boardwalk", "Alpine and Snow"]);
    expect(added[0].slot).toEqual(frontierSlot(BUILT_IN_FRONTIER));
    expect(added[1].unlockStars).toBe(unlockStars(BUILT_IN_FRONTIER + 1));
  });
});

describe("progress through the world", () => {
  it("starts with the founding provinces and the fair open, and the frontier locked", () => {
    const state = worldState(emptyProgress(), november);
    expect(state.stars).toBe(0);
    expect(state.provinces.filter((p) => p.state === "open").map((p) => p.kind)).toEqual(["founding", "founding", "founding", "founding", "season"]);
    // Only the next two unopened provinces are on the map.
    expect(state.provinces.filter((p) => p.state === "locked")).toHaveLength(2);
    for (const province of state.provinces.filter((p) => p.state === "open")) {
      expect(province.pois.map((poi) => poi.state)).toEqual(["open", "locked", "locked", "locked", "locked", "locked"]);
    }
    expect(nextPoi(state).id).toBe("fondant-hills:0");
  });

  it("opens the next hole in a province when one is finished, and a harder hole on the spot at par", () => {
    let result = play(emptyProgress(), "fondant-hills:0", 1, 5);
    expect(result.stars).toBe(1);
    expect(result.news).toEqual({ tierOpened: null, holeOpened: true, provincesOpened: [], bossOpened: null, bossFinish: null });
    result = play(result.progress, "fondant-hills:0", 1, 3);
    expect(result.news.tierOpened).toBe(2);
    expect(result.news.holeOpened).toBe(false);
    const state = worldState(result.progress, november);
    const fondant = state.provinces.find((p) => p.id === "fondant-hills");
    expect(fondant.pois[0]).toMatchObject({ tier: 2, stars: 0, allStars: 2 });
    expect(fondant.pois[1].state).toBe("open");
    expect(nextPoi(state).id).toBe("fondant-hills:1");
  });

  it("opens the frontier in order as the stars add up", () => {
    let progress = emptyProgress();
    let opened = [];
    const founding = allProvinces(november).filter((p) => p.kind === "founding");
    for (const province of founding) {
      for (const poi of province.pois) {
        const result = play(progress, poi.id, 1, 2);
        progress = result.progress;
        opened = opened.concat(result.news.provincesOpened);
      }
    }
    // 72 stars: the first launch province (60) is open; the second (120) is not. Since the province calendar (owner,
    // 2026-11-20) the launch three cost 30, 60 and 90, and the rest arrive by the month; doubled with the six places.
    expect(totalStars(progress)).toBe(72);
    expect(opened).toEqual(["Cinder County"]);
    const state = worldState(progress, november);
    expect(state.provinces.find((p) => p.id === "tumbleweed-territory")).toMatchObject({ state: "locked", starsNeeded: 48 });
    expect(state.provinces.find((p) => p.id === "cinder-parish").pois[0].state).toBe("open");
  });
});

describe("the hole in play at a green (owner, 2026-11-25)", () => {
  const front = { id: "p:0", state: "open", allStars: 6 };
  const back = { id: "p:3", state: "open", allStars: 2 };
  it("is the back once open and with fewer stars, or sent to, or suggested; otherwise the front", () => {
    expect(holeInPlay(front, back)).toBe(back);
    expect(holeInPlay(front, { ...back, state: "locked" })).toBe(front);
    expect(holeInPlay(front, null)).toBe(front);
    expect(holeInPlay(front, { ...back, allStars: 6 })).toBe(front);
    expect(holeInPlay(front, { ...back, allStars: 9 }, { wanted: "p:3" }).id).toBe("p:3");
    expect(holeInPlay(front, { ...back, allStars: 9 }, { suggested: "p:3" }).id).toBe("p:3");
    expect(holeInPlay(front, back, { suggested: "p:0" })).toBe(front);
  });
});

describe("Encore (version 4, owner 2026-11-22)", () => {
  const thirdInPar = () => {
    let progress = emptyProgress();
    for (const tier of [1, 2, 3]) progress = recordResult(progress, "fondant-hills:0", tier, 3, 3).progress;
    return progress;
  };

  it("opens when a hole's tier 3 is made in par, and each next one at par on the one before", () => {
    let progress = emptyProgress();
    for (const tier of [1, 2]) progress = recordResult(progress, "fondant-hills:0", tier, 3, 3).progress;
    expect(encoreTier(progress, "fondant-hills:0")).toBe(0);
    progress = recordResult(progress, "fondant-hills:0", 3, 5, 4).progress; // over par at tier 3: not yet
    expect(encoreTier(progress, "fondant-hills:0")).toBe(0);
    progress = thirdInPar();
    expect(encoreTier(progress, "fondant-hills:0")).toBe(4);
    // Over par: kept as the best card, nothing opens.
    let round = recordEncore(progress, "fondant-hills:0", 4, 7, 5);
    expect(round).toMatchObject({ opened: null, par: false });
    expect(round.progress.encore["fondant-hills:0"]).toEqual({ t: 4, b: 7, n: 1 });
    // At par: Encore 5 opens, with a clean card.
    round = recordEncore(round.progress, "fondant-hills:0", 4, 5, 5);
    expect(round.opened).toBe(5);
    expect(round.progress.encore["fondant-hills:0"]).toEqual({ t: 5, b: 0, n: 2 });
    expect(encoreTier(round.progress, "fondant-hills:0")).toBe(5);
    // Only the Encore now open can be played: an old one, a future one, or one not open yet changes nothing.
    for (const [poi, tier] of [["fondant-hills:0", 4], ["fondant-hills:0", 6], ["fondant-hills:1", 4]]) expect(recordEncore(round.progress, poi, tier, 3, 5).progress).toBe(round.progress);
  });

  it("never gives stars, so no province, championship or Standing moves; its rounds count as plays", () => {
    const progress = thirdInPar();
    const before = worldState(progress, november);
    const result = applyWorldResult(progress, "fondant-hills:0", 4, 1, 5, november);
    expect(result).toMatchObject({ stars: 0, gained: 0 });
    expect(result.news).toEqual({ tierOpened: null, holeOpened: false, provincesOpened: [], bossOpened: null, bossFinish: null, encoreOpened: 5 });
    expect(totalStars(result.progress)).toBe(totalStars(progress));
    const after = worldState(result.progress, november);
    expect(after.stars).toBe(before.stars);
    expect(after.provinces.find((p) => p.id === "fondant-hills").pois[0].encore).toBe(5);
    expect(playerStats({ save: emptySave("a"), world: result.progress }).plays).toBe(playerStats({ save: emptySave("a"), world: progress }).plays + 1);
    expect(playerStats({ save: emptySave("a"), world: result.progress }).provinceStars).toEqual(playerStats({ save: emptySave("a"), world: progress }).provinceStars);
    // Tier 3 in par says so once.
    let two = emptyProgress();
    for (const tier of [1, 2]) two = recordResult(two, "fondant-hills:0", tier, 3, 3).progress;
    expect(applyWorldResult(two, "fondant-hills:0", 3, 4, 4, november).news.encoreOpened).toBe(4);
  });

  it("is played only once open: a link to any other Encore plays the open one, or tier III", () => {
    const open = thirdInPar();
    expect(playableTier(open, "fondant-hills:0", 4)).toBe(4);
    expect(playableTier(open, "fondant-hills:0", 9)).toBe(4);
    expect(playableTier(open, "fondant-hills:1", 4)).toBe(3);
    expect(playableTier(emptyProgress(), "fondant-hills:0", 4)).toBe(3);
    expect(playableTier(emptyProgress(), "fondant-hills:0", 2)).toBe(2);
    // An ace's plaque, for practice (which pays nothing), replays the Encore it was made on.
    expect(playableTier(emptyProgress(), "fondant-hills:0", 7, true)).toBe(7);
  });

  it("keeps a small record that survives cleaning and merging, and nothing it should not", () => {
    const raw = { ...thirdInPar(), encore: { "fondant-hills:0": { t: 6, b: 9, n: 12 }, "lunar-dairy:4": { t: 1, b: -3, n: "lots" }, "<script>": { t: 9 }, "fondant-hills:boss": { t: 5 } } };
    const clean = sanitizeProgress(raw);
    expect(clean.encore).toEqual({ "fondant-hills:0": { t: 6, b: 9, n: 12 }, "lunar-dairy:4": { t: 4, b: 0, n: 0 } });
    expect(sanitizeProgress({ ...raw, encore: { "a:0": { t: 1e9, b: 1e9, n: 1e9 } } }).encore).toEqual({ "a:0": { t: 9999, b: 50, n: 100000 } });
    expect(sanitizeProgress({ ...raw, encore: "nope" }).encore).toBeUndefined();
    // Merging: the further Encore wins; on the same one, the better card; the most rounds.
    const a = { ...emptyProgress(), encore: { "fondant-hills:0": { t: 6, b: 9, n: 12 }, "x-a:1": { t: 4, b: 3, n: 1 } } };
    const b = { ...emptyProgress(), encore: { "fondant-hills:0": { t: 6, b: 7, n: 10 }, "x-a:1": { t: 5, b: 0, n: 4 } } };
    expect(mergeProgress(a, b).encore).toEqual({ "fondant-hills:0": { t: 6, b: 7, n: 12 }, "x-a:1": { t: 5, b: 0, n: 4 } });
    // A round recorded later keeps the Encore record.
    expect(recordResult(clean, "fondant-hills:1", 1, 3, 3).progress.encore).toEqual(clean.encore);
  });

  it("makes a new hole each Encore, par 4 or 5, played on the hole's own ground", { timeout: 300000 }, () => {
    const four = getWorldHole("fondant-hills:0", 4, november);
    const five = getWorldHole("fondant-hills:0", 5, november);
    expect(four.world).toMatchObject({ poiId: "fondant-hills:0", tier: 4, encore: 4 });
    expect(five.world.encore).toBe(5);
    expect(four.seed).toBe("WORLD-fondant-hills:0-T4");
    expect(four.seed).not.toBe(five.seed);
    for (const hole of [four, five]) expect([4, 5]).toContain(hole.par);
    expect(four.terrain).toEqual(getWorldHole("fondant-hills:0", 1, november).terrain);
  });
});
