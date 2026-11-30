import { describe, expect, it } from "vitest";
import { CITIZEN_POOL } from "@/game/citizens";
import { TOWN, onPaving, onRoad, statuePosition, townObstacles } from "@/game/town-layout";
import { nearestOnNetwork } from "@/game/town-nav";
import { ACE_HEADLINES, ACE_SUBHEADS, ACE_TIMING, WALKER_ACE_LINES, aceHeadline, acePhase, championParadeKind, crowdSize, crowdSpots, paradeKind, pickCrowd, playerSpot, provinceOfHole, walkerAceLine } from "@/lib/ace";
import { SEASONAL_THEMES } from "@/lib/game-data/calendar";
import { TRANSLATIONS } from "@/lib/strings";
import { allProvinces, provinceForTheme, provinceShortName } from "@/lib/world";

const HOLE = { width: 8, length: 16, cup: { x: 1.2, z: -6 }, seed: "DAILY-2026-11-06" };

describe("the parade's beats", () => {
  it("run drop, pop, cheer, stamp, done, in that order, for both lengths", () => {
    for (const kind of ["full", "short"]) {
      const timing = ACE_TIMING[kind];
      expect(timing.pop).toBeLessThan(timing.cheer);
      expect(timing.cheer).toBeLessThan(timing.photo);
      expect(timing.photo).toBeLessThan(timing.stamp);
      expect(timing.stamp).toBeLessThan(timing.done);
      const seen = [];
      for (let t = 0; t <= timing.done + 0.5; t += 0.05) {
        const phase = acePhase(kind, t);
        if (seen[seen.length - 1] !== phase) seen.push(phase);
      }
      expect(seen).toEqual(["drop", "pop", "cheer", "stamp", "done"]);
    }
  });

  it("keeps the full parade to about four seconds, and the short one to about two", () => {
    expect(ACE_TIMING.full.done).toBeLessThanOrEqual(4.2);
    expect(ACE_TIMING.short.done).toBeLessThanOrEqual(2.2);
    expect(ACE_TIMING.short.done).toBeLessThan(ACE_TIMING.full.done);
  });
});

describe("which parade an ace gets", () => {
  const founding = allProvinces().filter((province) => province.kind === "founding");

  it("is the full one for the first ace in a province, and the short one after", () => {
    expect(paradeKind("fondant-hills", [])).toBe("full");
    expect(paradeKind("fondant-hills", ["fondant-hills"])).toBe("short");
    expect(paradeKind("fondant-hills", ["lunar-dairy"])).toBe("full");
  });

  it("is the full one on the entry hole, which counts towards no province's first ace", () => {
    // The town turns out to welcome a newcomer (owner, 2026-11-28), with or without aces elsewhere.
    expect(paradeKind(null, [], "entry")).toBe("full");
    expect(paradeKind(null, ["fondant-hills"], "entry")).toBe("full");
    expect(provinceOfHole({ mode: "entry", hole: { theme: { id: "clockwork-windmills" } } })).toBe(null);
    // A province's own first ace keeps its full parade afterwards, and other holes without a province stay short.
    expect(paradeKind("fondant-hills", [], "world")).toBe("full");
    expect(paradeKind(null, [], "duel")).toBe("short");
    expect(paradeKind("fondant-hills", ["fondant-hills"], "daily")).toBe("short");
  });

  it("is always the short one for a hole with no province", () => {
    expect(paradeKind(null, [])).toBe("short");
    for (const mode of ["duel", "custom", "entry", "draft", "testpack"]) {
      expect(provinceOfHole({ mode, hole: { theme: founding[0].theme } }), mode).toBe(null);
    }
  });

  it("counts a world hole as its province's", () => {
    expect(provinceOfHole({ mode: "world", hole: { world: { provinceId: "cinder-parish" } } })).toBe("cinder-parish");
  });

  it("counts the daily, weekly and remix holes as this week's province's", () => {
    for (const province of founding) {
      for (const mode of ["daily", "weekly", "remix"]) {
        expect(provinceOfHole({ mode, hole: { theme: { id: province.theme.id } } })).toBe(province.id);
      }
    }
    // Every week's theme that dresses the daily hole is a founding province's.
    for (const theme of SEASONAL_THEMES) {
      const id = provinceForTheme(theme.id);
      if (id) expect(founding.map((province) => province.id)).toContain(id);
    }
  });

  it("can name every province a plaque might hold, any year's fair included", () => {
    for (const province of allProvinces()) {
      if (province.id.startsWith("x-")) continue;
      expect(provinceShortName(province.id), province.id).toBeTruthy();
    }
    expect(provinceShortName("frost-fair-2031")).toBeTruthy();
    expect(provinceShortName("nowhere")).toBe(null);
  });
});

describe("the crowd", () => {
  it("stands outside the lane, never on it, and never two in one place", () => {
    for (const count of [6, 10, 14]) {
      const spots = crowdSpots({ ...HOLE, count });
      expect(spots.length).toBeGreaterThanOrEqual(Math.min(count, 6));
      expect(spots.length).toBeLessThanOrEqual(count);
      for (const spot of spots) {
        const outside = Math.abs(spot.x) > HOLE.width / 2 + 0.4 || spot.z < -HOLE.length / 2 - 0.4;
        expect(outside, `${spot.x}, ${spot.z}`).toBe(true);
      }
      for (let i = 0; i < spots.length; i++) {
        for (let j = i + 1; j < spots.length; j++) {
          expect(Math.hypot(spots[i].x - spots[j].x, spots[i].z - spots[j].z)).toBeGreaterThan(0.84);
        }
      }
    }
  });

  it("lines the back wall first, then both side walls, close to the cup's end", () => {
    const spots = crowdSpots({ ...HOLE, count: 10 });
    expect(spots[0].side).toBe("back");
    expect(spots.some((spot) => spot.side === "left")).toBe(true);
    expect(spots.some((spot) => spot.side === "right")).toBe(true);
    for (const spot of spots) expect(spot.z).toBeLessThan(HOLE.cup.z + 5);
  });

  it("keeps clear of the hole's scenery, and pops up a little apart", () => {
    const taken = [{ x: 0, z: -HOLE.length / 2 - 0.95, r: 0.6 }];
    const isFree = (x, z, r) => taken.every((p) => Math.hypot(p.x - x, p.z - z) > p.r + r);
    const spots = crowdSpots({ ...HOLE, count: 10, isFree });
    for (const spot of spots) expect(isFree(spot.x, spot.z, 0.42)).toBe(true);
    spots.forEach((spot, i) => expect(spot.delay).toBeCloseTo(i * 0.08));
  });

  it("puts the player beside the cup, on the turf", () => {
    for (const cup of [HOLE.cup, { x: -2.5, z: -5 }, { x: 0, z: -7 }]) {
      const spot = playerSpot({ width: HOLE.width, cup });
      expect(Math.abs(spot.x)).toBeLessThanOrEqual(HOLE.width / 2 - 0.5);
      expect(Math.hypot(spot.x - cup.x, spot.z - cup.z)).toBeGreaterThan(0.8);
      expect(Math.hypot(spot.x - cup.x, spot.z - cup.z)).toBeLessThan(1.6);
    }
  });

  it("is drawn from citizens already loaded, never the player's own, the same way for the same hole", () => {
    const ready = CITIZEN_POOL.slice(0, 5).map((entry) => entry.id);
    const crowd = pickCrowd(ready, { exclude: ready[0], count: 10, seed: HOLE.seed });
    expect(crowd).toHaveLength(10);
    expect(crowd).not.toContain(ready[0]);
    for (const id of crowd) expect(ready).toContain(id);
    expect(pickCrowd([...ready].reverse(), { exclude: ready[0], count: 10, seed: HOLE.seed })).toEqual(crowd);
    expect(pickCrowd([], { count: 10, seed: HOLE.seed })).toEqual([]);
    expect(pickCrowd([ready[0]], { exclude: ready[0], count: 10, seed: HOLE.seed })).toEqual([]);
  });

  it("is smaller on a light phone and bigger on a wide screen", () => {
    expect(crowdSize({ lowEnd: true })).toBeLessThan(crowdSize({}));
    expect(crowdSize({ wide: true })).toBeGreaterThan(crowdSize({}));
  });
});

describe("the town remembers", () => {
  it("has every headline, subhead and walker line", () => {
    for (const key of [...ACE_HEADLINES, ...ACE_SUBHEADS, ...WALKER_ACE_LINES]) {
      expect(TRANSLATIONS.en[key], key).toBeTruthy();
    }
    for (const key of ACE_HEADLINES) {
      expect(TRANSLATIONS.en[key]).toContain("{hole}");
    }
  });

  it("picks the same headline and walker line for the same ace every time", () => {
    expect(aceHeadline("DAILY-2026-11-06")).toEqual(aceHeadline("DAILY-2026-11-06"));
    expect(walkerAceLine("DAILY-2026-11-06")).toBe(walkerAceLine("DAILY-2026-11-06"));
    const seen = new Set();
    for (let i = 0; i < 60; i++) seen.add(aceHeadline(`SEED-${i}`).head);
    expect(seen.size).toBe(ACE_HEADLINES.length);
  });

  it("stands the statue on the paving by the fountain, clear of the paths and the road", () => {
    const at = statuePosition();
    expect(onPaving(at)).toBe(true);
    expect(onRoad(at)).toBe(false);
    expect(nearestOnNetwork(at).distance).toBeGreaterThan(TOWN.statue.solid + TOWN.paths.width / 2);
    expect(Math.hypot(at.x, at.z)).toBeGreaterThan(TOWN.fountain.radius + TOWN.statue.solid + 1);
    // Nothing else stands where the statue does.
    for (const other of townObstacles()) {
      if (other.x === at.x && other.z === at.z) continue;
      expect(Math.hypot(other.x - at.x, other.z - at.z), `${other.x}, ${other.z}`).toBeGreaterThan(other.r + TOWN.statue.solid);
    }
  });
});

describe("the champion's celebration", () => {
  it("plays in full the first time, short for a better finish, and not at all for nothing new", () => {
    expect(championParadeKind(null, "silver")).toBe("champion");
    expect(championParadeKind(null, null)).toBe(null);
    expect(championParadeKind("silver", "gold")).toBe("short");
    expect(championParadeKind("gold", "gold")).toBe(null);
    expect(championParadeKind("holo", "silver")).toBe(null);
    expect(ACE_TIMING.champion.trophy).toBeGreaterThan(ACE_TIMING.champion.cheer);
    expect(ACE_TIMING.champion.done).toBeGreaterThan(ACE_TIMING.champion.stamp);
  });
});