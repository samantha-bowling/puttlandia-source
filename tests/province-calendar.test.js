import { APPROVED_TERRAIN } from "@/lib/approved-terrain";
import { describe, expect, it } from "vitest";
import { borderNews, visitorNow } from "@/lib/border-news";
import { nextFreeMonth } from "@/lib/province-kit";
import { takenMonths } from "@/lib/surveyor";
import {
  BORDER_SLOT,
  allProvinces,
  applyWorldResult,
  arrivalLines,
  builtInArrivals,
  findPoi,
  frontierDepth,
  frontierRanks,
  getWorldHole,
  mapOf,
  provinceArrival,
  provinceHereFor,
  reachOf,
  targetParFor,
  terrainAt,
  unlockStars,
  worldState,
} from "@/lib/world";
import {
  ARRIVING_BUILT_INS,
  BUILT_IN_FRONTIER_IDS,
  CALENDAR_FROM,
  KEEP_UNTIL,
  emptyProgress,
  mergeProgress,
  oldRuleOpen,
  recordResult,
  sanitizeProgress,
  withBetaKept,
  withPriceKept,
  CALENDAR_LAUNCH,
} from "@/lib/world-progress";
import { waterById, waterOpen } from "@/lib/waters";
import { deskDecisions } from "@/lib/desk";
import pinned from "./fixtures/frontier-hole-jobs.json";

// The province calendar (owner, 2026-11-20; docs/monthly-provinces.md, "The calendar"): three built-in frontier
// provinces open at launch by stars, the other eight arrive one a month at the Border Crossing, and nothing about any
// hole changes.

const at = (y, m, d = 10) => ({ now: new Date(Date.UTC(y, m - 1, d)) });
const NOVEMBER = at(2026, 11);
const frontierOf = (options) => allProvinces(options).filter((p) => p.kind === "frontier");

describe("the calendar", () => {
  it("is the one the owner agreed", () => {
    expect(builtInArrivals().map((e) => [e.id, e.month]).sort((a, b) => a[1].localeCompare(b[1]))).toEqual([
      ["tall-timbers", "2026-12"],
      ["chrome-commons", "2027-01"],
      ["grand-bleachers", "2027-02"],
      ["far-shore", "2027-03"],
      ["blossom-prefecture", "2027-04"],
      ["marshmallow-lakes", "2027-06"],
      ["soggy-bottom", "2027-07"],
      ["midnight-shire", "2027-10"],
    ]);
    expect(frontierOf(NOVEMBER).filter((p) => !p.arrives).map((p) => p.id)).toEqual(["cinder-parish", "tumbleweed-territory", "upper-air"]);
  });

  it("gives every month to one province at most", () => {
    const months = builtInArrivals().map((e) => e.month);
    expect(new Set(months).size).toBe(months.length);
  });

  it("lets the save welcome exactly the built-ins that arrive", () => {
    expect([...ARRIVING_BUILT_INS].sort()).toEqual(builtInArrivals().map((e) => e.id).sort());
    const kept = sanitizeProgress({ v: 1, pois: {}, welcomed: ["tall-timbers", "cinder-parish", "fondant-hills", "x-ok-terrain"] }).welcomed;
    expect(kept).toEqual(["tall-timbers", "x-ok-terrain"]);
  });

  it("says when each province arrives", () => {
    expect(provinceArrival("midnight-shire")).toBe("2027-10");
    expect(provinceArrival("cinder-parish")).toBe(null);
    expect(provinceArrival("fondant-hills")).toBe(null);
    expect(provinceArrival("x-lantern-quay-terrain-aa11bb", [{ assetId: "lantern-quay-terrain-aa11bb", releases: "2027-05" }])).toBe("2027-05");
  });
});

describe("the holes", () => {
  // Every hole is made from its depth, its par, its terrain, its theme and its chunk: none of them may move, at any
  // date, whether the province is waiting, visiting or settled.
  const dates = [NOVEMBER, at(2026, 12), at(2027, 6), at(2027, 10), at(2028, 3)];
  for (const options of dates) {
    it(`keep every job input on ${options.now.toISOString().slice(0, 7)}`, () => {
      for (const province of frontierOf(options)) {
        const was = pinned.provinces[province.id];
        expect(was, province.id).toBeTruthy();
        expect(frontierDepth(province), province.id).toBe(was.depth);
        expect([1, 2, 3].map((tier) => targetParFor(province, tier)), province.id).toEqual(was.pars);
        expect(province.terrain).toBe(was.terrain);
        expect(province.theme.id).toBe(was.theme);
        const chunks = [...province.pois, province.boss].map((poi) => {
          const t = terrainAt(province, poi);
          return [poi.id, t.cx, t.cz];
        });
        expect(chunks, province.id).toEqual(was.chunks);
      }
    });
  }

  it("can still be found and made before a province arrives", () => {
    expect(findPoi("midnight-shire:0", NOVEMBER)).toBeTruthy();
    const hole = getWorldHole("midnight-shire:0", 1, NOVEMBER);
    expect(hole?.world?.provinceId).toBe("midnight-shire");
    expect(hole.terrain).toEqual(getWorldHole("midnight-shire:0", 1, at(2028, 1)).terrain);
  });
});

describe("the prices", () => {
  it("ask for replays at launch, and more for each after", () => {
    // Doubled with the six places (owner, 2026-11-22): 30, 60, 90, 102, 114 with three.
    expect([0, 1, 2, 3, 4].map(unlockStars)).toEqual([60, 120, 180, 204, 228]);
    const launch = frontierOf(NOVEMBER).filter((p) => !p.arrives);
    expect(launch.map((p) => p.unlockStars)).toEqual([60, 120, 180]);
    // The keep for the old prices names the same launch provinces, at half the price.
    expect(CALENDAR_LAUNCH.map(([id, price]) => [id, price * 2])).toEqual(launch.map((p) => [p.id, p.unlockStars]));
  });

  it("keep the launch provinces the calendar's prices opened, for a player who played before they doubled", () => {
    let progress = emptyProgress();
    for (const p of ["fondant-hills", "windmill-canton", "pink-beak-atoll"]) for (const n of [0, 1, 2]) progress = recordResult(progress, `${p}:${n}`, 1, 1, 3).progress;
    // 27 stars and a set of papers: Cinder County by the papers, nothing more.
    expect(withPriceKept(progress, { days: ["2026-11-23"], papers: 1, today: "2026-11-26" }).kept.ids).toEqual(["cinder-parish"]);
    for (const n of [0, 1, 2]) progress = recordResult(progress, `lunar-dairy:${n}`, 1, 1, 3).progress;
    // 36 stars: Cinder County (30), and it stays open at the new price of 60.
    const kept = withPriceKept(progress, { days: ["2026-11-23"], today: "2026-11-26" });
    expect(kept.kept.ids).toEqual(["cinder-parish"]);
    expect(worldState(kept, NOVEMBER).all.find((p) => p.id === "cinder-parish").state).toBe("open");
    expect(worldState(progress, NOVEMBER).all.find((p) => p.id === "cinder-parish").state).toBe("locked");
    // Kept once is kept: a second load changes nothing, and a beta keep already there is added to, never replaced.
    expect(withPriceKept(kept, { days: ["2026-11-23"], today: "2026-11-27" })).toBe(kept);
    const beta = { ...progress, kept: { on: "2026-11-22", ids: ["marshmallow-lakes"] } };
    expect(withPriceKept(beta, { days: ["2026-11-20"], today: "2026-11-26" }).kept).toEqual({ on: "2026-11-22", ids: ["cinder-parish", "marshmallow-lakes"] });
    // Nobody new, and nobody after the window.
    expect(withPriceKept(progress, { days: ["2026-11-25"], today: "2026-11-26" })).toBe(progress);
    expect(withPriceKept(progress, { days: ["2026-11-23"], today: "2026-12-09" })).toBe(progress);
  });
});

describe("before a province arrives", () => {
  it("is nowhere on the map, and no papers open it", () => {
    const state = worldState(emptyProgress(), { ...NOVEMBER, papers: 1e9 });
    const shown = new Set(state.provinces.map((p) => p.id));
    for (const { id } of builtInArrivals()) {
      expect(shown.has(id), id).toBe(false);
      expect(state.all.find((p) => p.id === id).state).toBe("locked");
    }
    expect(mapOf(state).provinces.some((p) => ARRIVING_BUILT_INS.includes(p.id))).toBe(false);
    // The papers open the three launch provinces.
    expect(state.all.filter((p) => p.kind === "frontier" && p.state === "open").map((p) => p.id)).toEqual(["cinder-parish", "tumbleweed-territory", "upper-air"]);
  });

  it("shows only the next two launch gates, in order", () => {
    const state = worldState(emptyProgress(), NOVEMBER);
    expect(state.provinces.filter((p) => p.state === "locked").map((p) => p.id)).toEqual(["cinder-parish", "tumbleweed-territory"]);
    expect(state.nextArrival).toEqual({ name: "The Tall Timbers", month: "2026-12" });
  });

});

describe("beta players", () => {
  // Founding holes only: twelve holes at three stars and one at two = 38 stars, which the old prices (9 + 7k) spent on
  // the first five frontier provinces (9, 16, 23, 30, 37).
  const founding = ["fondant-hills", "windmill-canton", "pink-beak-atoll", "lunar-dairy"].flatMap((p) => [0, 1, 2].map((n) => `${p}:${n}`));
  const beta = () => {
    let progress = emptyProgress();
    for (const id of founding) progress = recordResult(progress, id, 1, 1, 3).progress;
    return recordResult(progress, "fondant-hills:0", 2, 3, 3).progress;
  };

  it("keep every province the old prices had opened, played or not", () => {
    expect(oldRuleOpen(beta())).toEqual(["cinder-parish", "marshmallow-lakes", "soggy-bottom", "tumbleweed-territory", "far-shore"]);
    const kept = withBetaKept(beta(), { days: ["2026-11-17"], today: "2026-11-22" });
    expect(kept.kept).toEqual({ on: "2026-11-22", ids: ["cinder-parish", "far-shore", "marshmallow-lakes", "soggy-bottom", "tumbleweed-territory"] });
    const state = worldState(kept, NOVEMBER);
    for (const id of kept.kept.ids) expect(state.all.find((p) => p.id === id).state, id).toBe("open");
    // Marshmallow Lakes has not arrived for anyone else: cut off from the roads, it is reached by coach.
    expect(reachOf(state).get("marshmallow-lakes")).toBe("coach");
    // Upper Air was never open at the old prices either.
    expect(state.all.find((p) => p.id === "upper-air").state).toBe("locked");
  });

  it("keep what papers opened at the old prices too", () => {
    expect(oldRuleOpen(emptyProgress(), 3)).toEqual(["cinder-parish", "marshmallow-lakes", "soggy-bottom"]);
    expect(withBetaKept(emptyProgress(), { days: ["2026-11-18"], papers: 3, today: "2026-11-23" }).kept.ids).toEqual(["cinder-parish", "marshmallow-lakes", "soggy-bottom"]);
  });

  it("are recorded once, only for someone who played before the change, and never after the window", () => {
    const once = withBetaKept(beta(), { days: ["2026-11-17"], today: "2026-11-22" });
    let more = once;
    for (const id of ["cinder-parish:0", "cinder-parish:1"]) more = recordResult(more, id, 1, 1, 3).progress;
    expect(more.kept).toEqual(once.kept);
    expect(withBetaKept(more, { days: ["2026-11-17"], today: "2026-11-25" })).toBe(more);
    // Started after the change: today's prices.
    expect(withBetaKept(beta(), { days: [CALENDAR_FROM, "2026-11-24"], today: "2026-11-24" })).not.toHaveProperty("kept");
    // Nothing earned yet (a device whose account's copy has not come): asked again later, not marked empty.
    expect(withBetaKept(emptyProgress(), { days: ["2026-11-17"], today: "2026-11-22" })).not.toHaveProperty("kept");
    expect(withBetaKept(beta(), { days: ["2026-11-17"], today: KEEP_UNTIL })).not.toHaveProperty("kept");
  });

  it("survive storage and merging", () => {
    const kept = withBetaKept(beta(), { days: ["2026-11-17"], today: "2026-11-22" });
    expect(sanitizeProgress(JSON.parse(JSON.stringify(kept))).kept).toEqual(kept.kept);
    expect(sanitizeProgress({ ...kept, kept: { on: "yesterday", ids: ["cinder-parish"] } })).not.toHaveProperty("kept");
    expect(sanitizeProgress({ ...kept, kept: { on: "2026-11-22", ids: ["cinder-parish", "fondant-hills", "x-ok", 7] } }).kept.ids).toEqual(["cinder-parish"]);
    const other = { ...emptyProgress(), kept: { on: "2026-11-21", ids: ["upper-air"] } };
    expect(mergeProgress(kept, other).kept).toEqual({ on: "2026-11-21", ids: ["cinder-parish", "far-shore", "marshmallow-lakes", "soggy-bottom", "tumbleweed-territory", "upper-air"] });
    expect(mergeProgress(kept, emptyProgress()).kept).toEqual(kept.kept);
    expect(mergeProgress(emptyProgress(), emptyProgress())).not.toHaveProperty("kept");
  });

  it("is the frontier list as world.js has it", () => {
    expect(frontierOf(NOVEMBER).map((p) => p.id)).toEqual([...BUILT_IN_FRONTIER_IDS]);
  });
});

describe("a round at a hole that is not open", () => {
  it("earns its stars but opens nothing that was not open by them (a link to a hole is not a key)", async () => {
    const { applyWorldResult } = await import("@/lib/world");
    const result = applyWorldResult(emptyProgress(), "midnight-shire:0", 1, 3, 3, NOVEMBER);
    expect(result.news.provincesOpened).toEqual([]);
    const state = worldState(result.progress, NOVEMBER);
    expect(state.all.find((p) => p.id === "midnight-shire").state).toBe("locked");
    expect(state.provinces.some((p) => p.id === "midnight-shire")).toBe(false);
  });
});

describe("Hazard's Mere", () => {
  it("opens with the first frontier province open on the frontier, not with a month's visitor", () => {
    const mere = waterById("mere");
    expect(waterOpen(mere, worldState(emptyProgress(), at(2026, 12)).all)).toBe(false);
    expect(waterOpen(mere, worldState(emptyProgress(), at(2027, 5)).all)).toBe(false);
    let progress = emptyProgress();
    for (const p of ["fondant-hills", "windmill-canton", "pink-beak-atoll", "lunar-dairy"]) for (const n of [0, 1, 2, 3, 4, 5]) progress = recordResult(progress, `${p}:${n}`, 1, 1, 3).progress;
    expect(waterOpen(mere, worldState(progress, at(2026, 12)).all)).toBe(true);
  });
});

describe("a province's district, before it arrives", () => {
  it("is not there for anyone it is not already theirs (a link to it lets nobody in; review, 2026-11-23)", () => {
    const november = NOVEMBER.now;
    for (const { id } of builtInArrivals()) expect(provinceHereFor(id, emptyProgress(), november), id).toBe(false);
    expect(provinceHereFor("tall-timbers", emptyProgress(), at(2026, 12).now)).toBe(true);
    expect(provinceHereFor("marshmallow-lakes", { ...emptyProgress(), kept: { on: "2026-11-21", ids: ["marshmallow-lakes"] } }, november)).toBe(true);
    for (const id of ["cinder-parish", "fondant-hills", "harvest-fair-2026", "x-anything"]) expect(provinceHereFor(id, emptyProgress(), november), id).toBe(true);
    // Only the season's own fair: not another season's, nor another year's.
    for (const id of ["frost-fair-2026", "harvest-fair-2025", "harvest-fair-2027", "summer-fair-2026"]) expect(provinceHereFor(id, emptyProgress(), november), id).toBe(false);
    expect(provinceHereFor("frost-fair-2026", emptyProgress(), new Date(Date.UTC(2027, 0, 15)))).toBe(true);
  });

  it("holds an approved terrain's own district to its month too (review, 2026-11-23)", () => {
    const november = NOVEMBER.now;
    for (const entry of APPROVED_TERRAIN) {
      const id = `x-${entry.assetId}`;
      const [year, month] = entry.releases.split("-").map(Number);
      expect(provinceHereFor(id, emptyProgress(), november), id).toBe(false);
      expect(provinceHereFor(id, emptyProgress(), new Date(Date.UTC(year, month - 1, 2))), id).toBe(true);
    }
  });
});

describe("the desk", () => {
  it("never hands out a line whose month has gone by without it", () => {
    const candidate = { id: "c1", assetId: "lantern-quay-terrain-aa11bb", kit: "", title: "Lantern Quay terrain", name: "Lantern Quay", theme: "seaside", round: 0, status: "approved", releases: "2027-05" };
    const game = { terrain: [], packs: [], overrides: {} };
    const line = (now) => deskDecisions({ candidates: [candidate], marks: [], game, now }).find((d) => d.id === `province:${candidate.assetId}`).lines.join("\n");
    expect(line(new Date(Date.UTC(2027, 3, 20)))).toContain("add this line at the end of APPROVED_TERRAIN");
    expect(line(new Date(Date.UTC(2027, 4, 20)))).toContain("add this line at the end of APPROVED_TERRAIN");
    expect(line(new Date(Date.UTC(2027, 5, 2)))).toContain("Do not add a line");
  });
});

describe("arriving", () => {
  it("stands its first month at the Border Crossing, open to everyone, with a road from Pink-Beak Atoll", () => {
    const december = worldState(emptyProgress(), at(2026, 12));
    const timbers = december.all.find((p) => p.id === "tall-timbers");
    expect(timbers).toMatchObject({ state: "open", visiting: true, slot: BORDER_SLOT, parent: "pink-beak-atoll" });
    expect(timbers.ends.toISOString().slice(0, 10)).toBe("2026-12-31");
    expect(reachOf(december).get("tall-timbers")).toBe("road");
    expect(mapOf(december).border.visitorId).toBe("tall-timbers");
    expect(december.nextArrival).toEqual({ name: "Chrome Commons", month: "2027-01" });
  });

  // Free taste, then earn (owner, 2026-11-23).
  it("is welcomed by a round in its month, but once it settles it opens only with its stars", async () => {
    const { applyWorldResult } = await import("@/lib/world");
    const played = applyWorldResult(emptyProgress(), "tall-timbers:0", 1, 3, 3, at(2026, 12)).progress;
    expect(played.welcomed).toEqual(["tall-timbers"]);
    expect(sanitizeProgress(JSON.parse(JSON.stringify(played))).welcomed).toEqual(["tall-timbers"]);
    const january = worldState(played, at(2027, 1));
    const timbers = january.all.find((p) => p.id === "tall-timbers");
    expect(timbers.visiting).toBe(false);
    expect(timbers.state).toBe("locked");
    expect(worldState(emptyProgress(), at(2027, 1)).all.find((p) => p.id === "tall-timbers").state).toBe("locked");
  });

  it("gives everyone its first hole while it visits; the rest, and its championship, need its stars", () => {
    const visiting = worldState(emptyProgress(), at(2026, 12)).all.find((p) => p.id === "tall-timbers");
    expect(visiting.visiting).toBe(true);
    expect(visiting.state).toBe("open");
    expect(visiting.taste).toBe(true);
    expect(visiting.pois.map((poi) => poi.state)).toEqual(["open", "locked", "locked", "locked", "locked", "locked"]);
    expect(visiting.boss.state).toBe("locked");
    // Finishing the taste hole opens nothing more.
    const played = applyWorldResult(emptyProgress(), "tall-timbers:0", 1, 3, 3, at(2026, 12)).progress;
    expect(worldState(played, at(2026, 12)).all.find((p) => p.id === "tall-timbers").pois[1].state).toBe("locked");
    // A beta player's keep, or enough stars, opens all of it.
    const kept = worldState({ ...emptyProgress(), kept: { on: "2026-11-21", ids: ["tall-timbers"] } }, at(2026, 12)).all.find((p) => p.id === "tall-timbers");
    expect(kept.taste).toBeUndefined();
    expect(kept.pois[1].state).toBe("locked"); // the hole before it is still to finish
    let rich = emptyProgress();
    for (const province of allProvinces(at(2026, 12)).filter((p) => p.kind === "founding")) {
      for (const poi of province.pois) for (const tier of [1, 2, 3]) rich = recordResult(rich, poi.id, tier, 1, 3).progress;
    }
    const open = worldState(applyWorldResult(rich, "tall-timbers:0", 1, 3, 3, at(2026, 12)).progress, at(2026, 12)).all.find((p) => p.id === "tall-timbers");
    expect(open.starsNeeded).toBeLessThanOrEqual(0);
    expect(open.taste).toBeUndefined();
    expect(open.pois[1].state).toBe("open");
  });

  it("gives an approved terrain the same taste in its month, and never a launch or settled province", async () => {
    const { EXTRAS } = await import("@/lib/world-register");
    const may = worldState(emptyProgress(), { ...at(2027, 5), extras: EXTRAS });
    const gate = may.all.find((p) => p.id === "x-airport-terrain-0871f3");
    expect(gate.visiting).toBe(true);
    expect(gate.taste).toBe(true);
    expect(gate.pois.map((poi) => poi.state)).toEqual(["open", "locked", "locked", "locked", "locked", "locked"]);
    expect(gate.boss.state).toBe("locked");
    for (const province of may.all.filter((p) => !p.visiting)) expect(province.taste).toBeUndefined();
  });

  it("settles in the block after the launch provinces, priced as the next in line", () => {
    const january = allProvinces(at(2027, 1)).find((p) => p.id === "tall-timbers");
    expect(january.rank).toBe(3);
    expect(january.unlockStars).toBe(204);
    expect(january.slot).not.toEqual(BORDER_SLOT);
  });

  it("makes the Gazette's news and the town's talk for built-ins and approvals alike", () => {
    expect(borderNews([], new Date(Date.UTC(2026, 11, 3)))).toMatchObject({ kind: "arrival", id: "tall-timbers", name: "The Tall Timbers", championship: "The Timber Permit Hearing" });
    // A month that has an arrival leads with it, though the province before settles that week.
    expect(borderNews([], new Date(Date.UTC(2027, 0, 3)))).toMatchObject({ kind: "arrival", id: "chrome-commons" });
    // The province that settles that week has the second week.
    expect(borderNews([], new Date(Date.UTC(2027, 0, 9)), ["tall-timbers"])).toMatchObject({ kind: "admitted", id: "tall-timbers", welcomed: true });
    // A month with no arrival gives the front page to the province that settles.
    expect(borderNews([], new Date(Date.UTC(2027, 4, 3)), ["blossom-prefecture"])).toMatchObject({ kind: "admitted", id: "blossom-prefecture", welcomed: true });
    expect(visitorNow([], new Date(Date.UTC(2027, 9, 20)))?.id).toBe("midnight-shire");
    expect(visitorNow([], new Date(Date.UTC(2027, 4, 20)))).toBe(null);
    const lines = arrivalLines([{ assetId: "lantern-quay-terrain-aa11bb", title: "Lantern Quay terrain", name: "Lantern Quay", releases: "2027-05" }]);
    expect(lines.map((l) => l.month)).toEqual(["2026-12", "2027-01", "2027-02", "2027-03", "2027-04", "2027-05", "2027-06", "2027-07", "2027-10"]);
    expect(lines.find((l) => l.month === "2027-05")).toMatchObject({ id: "x-lantern-quay-terrain-aa11bb", key: "lantern-quay-terrain-aa11bb", builtIn: false });
  });
});

describe("the surveyor's office", () => {
  it("fills the calendar's open months first", () => {
    expect(takenMonths([])).toEqual(expect.arrayContaining(builtInArrivals().map((e) => e.month)));
    // The built-ins' months alone: approved lines in the code (the live list grows with every approval) take more.
    const taken = builtInArrivals().map((e) => e.month);
    expect(nextFreeMonth(taken, new Date(Date.UTC(2026, 10, 20)))).toBe("2027-05");
    expect(nextFreeMonth([...taken, "2027-05"], new Date(Date.UTC(2026, 10, 20)))).toBe("2027-08");
    expect(nextFreeMonth([...taken, "2027-05", "2027-08", "2027-09"], new Date(Date.UTC(2026, 10, 20)))).toBe("2027-11");
    // Never this month or one gone by.
    expect(nextFreeMonth(taken, new Date(Date.UTC(2027, 5, 20)))).toBe("2027-08");
  });

  it("never moves a province that has arrived when an approval fills an open month", () => {
    const deal = { theme: "seaside", championship: [0, 1], ball: [1, 0, 4] };
    // Approved in April 2027 for May, then another in May for August: everything there already stays put.
    const may = [{ assetId: "lantern-quay-terrain-aa11bb", title: "Lantern Quay terrain", name: "Lantern Quay", deal, releases: "2027-05", slotIndex: 0 }];
    const august = [...may, { assetId: "brass-bay-terrain-cc22dd", title: "Brass Bay terrain", name: "Brass Band Bay", deal, releases: "2027-08", slotIndex: 1 }];
    const slots = (extras, now) =>
      Object.fromEntries(
        allProvinces({ now, extras })
          .filter((p) => p.kind === "frontier" && p.arrived && !p.visiting)
          .map((p) => [p.id, [p.slot.sx, p.slot.sz, p.unlockStars]])
      );
    const april = new Date(Date.UTC(2027, 3, 20));
    expect(slots(may, april)).toEqual(slots([], april));
    const mayDay = new Date(Date.UTC(2027, 4, 20));
    expect(slots(august, mayDay)).toEqual(slots(may, mayDay));
    // Its rank is its month's place.
    expect(frontierRanks(may).get("x-lantern-quay-terrain-aa11bb")).toBe(8);
    expect(frontierRanks(may).get("marshmallow-lakes")).toBe(9);
  });
});

describe("the whole frontier, once everything has arrived", () => {
  const later = at(2028, 3);
  it("stands every province in a block of its own, next door to one before it", () => {
    const all = allProvinces(later);
    const keys = all.map((p) => `${p.slot.sx},${p.slot.sz}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).not.toContain(`${BORDER_SLOT.sx},${BORDER_SLOT.sz}`);
  });

  it("has a road to every province for a player who has opened them all", () => {
    let progress = emptyProgress();
    for (const province of allProvinces(later)) {
      for (const poi of province.pois) for (const tier of [1, 2, 3]) progress = recordResult(progress, poi.id, tier, 1, 3).progress;
    }
    const state = worldState(progress, later);
    const reach = reachOf(state);
    for (const province of state.all.filter((p) => p.kind === "frontier")) expect(reach.get(province.id), province.id).toBe("road");
  });
});

describe("a kept province's block (owner, 2026-11-24)", () => {
  it("stays where it was for a beta player who kept it, until it arrives for everyone, however many lines come after", async () => {
    const { allProvinces, frontierRanks, frontierSlot, KEPT_MAP_LINES } = await import("@/lib/world");
    const { EXTRAS } = await import("@/lib/world-register");
    const before = frontierRanks(EXTRAS.slice(0, KEPT_MAP_LINES));
    for (const day of ["2026-11-24", "2027-09-10"]) {
      const midnight = allProvinces({ now: new Date(`${day}T12:00:00Z`), extras: EXTRAS }).find((p) => p.id === "midnight-shire");
      expect(midnight.arrived, day).toBe(false);
      expect(midnight.slot, day).toEqual(frontierSlot(before.get("midnight-shire")));
    }
    // From its month it goes by its rank, like everyone's.
    const settled = allProvinces({ now: new Date("2027-11-10T12:00:00Z"), extras: EXTRAS }).find((p) => p.id === "midnight-shire");
    expect(settled.slot).toEqual(frontierSlot(frontierRanks(EXTRAS).get("midnight-shire")));
  });
});
