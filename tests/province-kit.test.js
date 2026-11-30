import { describe, expect, it } from "vitest";
import { extraBalls } from "@/lib/cosmetics";
import {
  KIT_THEMES,
  OFFICES,
  PATTERNS,
  PROCEEDINGS,
  cleanKit,
  dealKit,
  hasArrived,
  kitBallName,
  kitChampionshipName,
  nextFreeMonth,
  suggestTheme,
} from "@/lib/province-kit";
import { terrainLine } from "@/lib/surveyor";
import { BORDER_SLOT, allProvinces, frontierRanks, frontierSlot } from "@/lib/world";

// The lists as they were when kits were first dealt. A stored kit points into them by position, so each
// list may only grow at the end: these must always be where they are.
const FIRST = {
  proceedings: ["Hearing", "Inquiry", "Audit", "Review", "Inspection", "Assessment", "Appeal", "Recount", "Survey", "Committee", "Tribunal", "Session"],
  offices: ["Envoy", "Commissioner", "Registrar", "Delegate", "Magistrate", "Undersecretary", "Clerk", "Inspector", "Notary", "Ombudsman", "Secretary", "Assessor"],
  patterns: ["stripe", "dots", "checkered", "swirl", "sails", "chevron", "moon", "metallic"],
  themes: ["general", "seaside", "woodland", "sweets", "farm", "frost", "desert", "night", "city", "sky", "sport", "volcano", "garden", "space", "castle"],
  seaside: ["High Tide", "Low Tide", "Driftwood", "Barnacle", "Salt Water", "Lighthouse", "Tide Pool", "Shipshape"],
};

describe("the province kit", () => {
  it("lists only ever grow at the end", () => {
    expect(PROCEEDINGS.slice(0, FIRST.proceedings.length)).toEqual(FIRST.proceedings);
    expect(OFFICES.slice(0, FIRST.offices.length)).toEqual(FIRST.offices);
    expect(PATTERNS.slice(0, FIRST.patterns.length)).toEqual(FIRST.patterns);
    expect(KIT_THEMES.map((theme) => theme.id).slice(0, FIRST.themes.length)).toEqual(FIRST.themes);
    expect(KIT_THEMES.find((theme) => theme.id === "seaside").words.slice(0, FIRST.seaside.length)).toEqual(FIRST.seaside);
  });

  it("every theme can be dealt from, and suits only patterns the engine draws", () => {
    for (const theme of KIT_THEMES) {
      expect(theme.words.length, theme.id).toBeGreaterThanOrEqual(2);
      for (const p of theme.patterns) expect(PATTERNS[p], theme.id).toBeTruthy();
      expect(new Set(theme.words).size, theme.id).toBe(theme.words.length);
    }
  });

  it("suggests a theme from the terrain's title", () => {
    expect(suggestTheme("Pirate Cove terrain")).toBe("seaside");
    expect(suggestTheme("Nature Forest terrain")).toBe("woodland");
    expect(suggestTheme("Stadium terrain")).toBe("sport");
    expect(suggestTheme("Something Else")).toBe("general");
  });

  it("deals the same kit for the same terrain, theme and round, and another for Deal again", () => {
    const a = dealKit("picnic-meadow-terrain-1a2b3c", "garden", 0);
    expect(dealKit("picnic-meadow-terrain-1a2b3c", "garden", 0)).toEqual(a);
    const names = new Set([0, 1, 2, 3, 4].map((round) => kitChampionshipName(dealKit("picnic-meadow-terrain-1a2b3c", "garden", round)) + kitBallName(dealKit("picnic-meadow-terrain-1a2b3c", "garden", round))));
    expect(names.size).toBeGreaterThan(1);
    // Never the same theme word twice in one kit.
    for (let round = 0; round < 30; round++) {
      const deal = dealKit("x-terrain", "seaside", round);
      expect(deal.ball[0]).not.toBe(deal.championship[0]);
      expect(cleanKit(deal)).toEqual(deal);
    }
    expect(kitChampionshipName({ theme: "seaside", championship: [0, 1], ball: [1, 0, 0] })).toBe("The High Tide Inquiry");
    expect(kitBallName({ theme: "seaside", championship: [0, 1], ball: [1, 0, 0] })).toBe("The Low Tide Envoy");
  });

  it("refuses a malformed kit", () => {
    expect(cleanKit(null)).toBe(null);
    expect(cleanKit({ theme: "nowhere", championship: [0, 0], ball: [1, 0, 0] })).toBe(null);
    expect(cleanKit({ theme: "seaside", championship: [99, 0], ball: [1, 0, 0] })).toBe(null);
    expect(cleanKit({ theme: "seaside", championship: [0, 0], ball: [1, 0, 99] })).toBe(null);
  });

  it("queues one province a month, never this month, and arrives at 00:00 UTC on the 1st", () => {
    const now = new Date(Date.UTC(2026, 10, 6));
    expect(nextFreeMonth([], now)).toBe("2026-12");
    expect(nextFreeMonth(["2026-12", "2027-01"], now)).toBe("2027-02");
    expect(nextFreeMonth(["2026-10"], now)).toBe("2026-12");
    expect(nextFreeMonth(["2026-12"], new Date(Date.UTC(2026, 11, 31)))).toBe("2027-01");
    expect(hasArrived("2026-12", new Date(Date.UTC(2026, 10, 30, 23, 59)))).toBe(false);
    expect(hasArrived("2026-12", new Date(Date.UTC(2026, 11, 1)))).toBe(true);
    expect(hasArrived(undefined)).toBe(true);
  });

  it("gives the approved line its kit and month, and the line reads back as it was dealt", () => {
    const candidate = { assetId: "picnic-meadow-terrain-1a2b3c", kit: "", title: "Picnic Meadow terrain", name: "Gingham Gardens", theme: "garden", round: 2, releases: "2027-02" };
    const line = terrainLine(candidate);
    const entry = new Function(`return ${line.trim().replace(/,$/, "")};`)();
    expect(entry.releases).toBe("2027-02");
    expect(cleanKit(entry.deal)).toEqual(dealKit(candidate.assetId, "garden", 2));
  });

  it("an approved province arrives in its month, with its championship's name and its ball", () => {
    const deal = { theme: "seaside", championship: [0, 1], ball: [1, 0, 4] };
    const extras = [
      { assetId: "lantern-quay-terrain-aa11bb", title: "Lantern Quay terrain", name: "Lantern Quay", deal, releases: "2027-12", slotIndex: 0 },
      { assetId: "brass-bay-terrain-cc22dd", title: "Brass Bay terrain", name: "Brass Band Bay", deal, releases: "2028-01", slotIndex: 1 },
    ];
    const ids = (now) => allProvinces({ now, extras }).filter((p) => p.id.startsWith("x-")).map((p) => p.id);
    expect(ids(new Date(Date.UTC(2027, 10, 20)))).toEqual([]);
    expect(ids(new Date(Date.UTC(2027, 11, 1)))).toEqual(["x-lantern-quay-terrain-aa11bb"]);
    const later = allProvinces({ now: new Date(Date.UTC(2028, 0, 2)), extras });
    const quay = later.find((p) => p.id === "x-lantern-quay-terrain-aa11bb");
    const bay = later.find((p) => p.id === "x-brass-bay-terrain-cc22dd");
    expect(quay.boss.name).toBe("The High Tide Inquiry");
    // Its first month at the Border Crossing, open to everyone; then it settles in the block its place in
    // the list gives it, and its holes were played on that block's terrain all along.
    const december = allProvinces({ now: new Date(Date.UTC(2027, 11, 2)), extras }).find((p) => p.id === quay.id);
    expect(december.visiting).toBe(true);
    expect(december.slot).toEqual(BORDER_SLOT);
    expect(quay.visiting).toBe(false);
    // Its block is its place in the order the frontier fills in (the province calendar, owner 2026-11-20).
    expect(quay.slot).toEqual(frontierSlot(frontierRanks(extras).get(quay.id)));
    expect(december.pois.map((poi) => [Math.round(poi.home.x), Math.round(poi.home.z)])).toEqual(quay.pois.map((poi) => [Math.round(poi.x), Math.round(poi.z)]));
    expect(bay.visiting).toBe(true);
    expect(bay.slot).toEqual(BORDER_SLOT);
    const balls = extraBalls(extras);
    expect(balls.map((ball) => ball.id)).toEqual(["ball-x-lantern-quay-terrain-aa11bb", "ball-x-brass-bay-terrain-cc22dd"]);
    expect(balls[0]).toMatchObject({ name: "The Low Tide Envoy", pattern: "sails", category: "ball_skin", champion: true });
  });
});

describe("arriving and settling", () => {
  const deal = { theme: "seaside", championship: [0, 1], ball: [1, 0, 4] };
  const extras = [{ assetId: "lantern-quay-terrain-aa11bb", title: "Lantern Quay terrain", name: "Lantern Quay", deal, releases: "2027-12", slotIndex: 0 }];
  const december = { now: new Date(Date.UTC(2027, 11, 10)), extras };
  const january = { now: new Date(Date.UTC(2028, 0, 10)), extras };
  const id = "x-lantern-quay-terrain-aa11bb";

  it("is open to everyone in its first month, with a road from Pink-Beak Atoll", async () => {
    const { emptyProgress } = await import("@/lib/world-progress");
    const { worldState } = await import("@/lib/world");
    const visitor = worldState(emptyProgress(), december).all.find((p) => p.id === id);
    expect(visitor.state).toBe("open");
    expect(visitor.parent).toBe("pink-beak-atoll");
    expect(visitor.ends.toISOString().slice(0, 10)).toBe("2027-12-31");
  });

  // Free taste, then earn (owner, 2026-11-23): welcoming it is recorded (the arrival stamp), but no longer keeps it open; once
  // it settles it waits behind its toll gate for its stars like any other. A beta player's kept province stays open.
  it("is welcomed by a round in its month, but stays open after it only for its stars (or a beta player's keep)", async () => {
    const { emptyProgress, sanitizeProgress, mergeProgress } = await import("@/lib/world-progress");
    const { applyWorldResult, worldState } = await import("@/lib/world");
    const played = applyWorldResult(emptyProgress(), `${id}:0`, 1, 4, 3, december).progress;
    expect(played.welcomed).toEqual([id]);
    expect(worldState(played, january).all.find((p) => p.id === id).state).toBe("locked");
    expect(worldState(emptyProgress(), january).all.find((p) => p.id === id).state).toBe("locked");
    expect(worldState({ ...emptyProgress(), kept: { on: "2026-11-21", ids: [id] } }, january).all.find((p) => p.id === id).state).toBe("open");
    // A round there after its month does not welcome it.
    expect(applyWorldResult(emptyProgress(), `${id}:0`, 1, 4, 3, january).progress.welcomed).toEqual([]);
    // Kept through storage and merging, and nothing else gets in.
    expect(sanitizeProgress(JSON.parse(JSON.stringify(played))).welcomed).toEqual([id]);
    expect(sanitizeProgress({ v: 1, pois: {}, welcomed: ["fondant-hills", "x-ok-terrain", 7, "x-ok-terrain"] }).welcomed).toEqual(["x-ok-terrain"]);
    expect(mergeProgress(played, emptyProgress()).welcomed).toEqual([id]);
  });

  it("plays the same holes before and after it moves", async () => {
    const { getWorldHole } = await import("@/lib/world");
    const before = getWorldHole(`${id}:0`, 1, december);
    const after = getWorldHole(`${id}:0`, 1, january);
    expect(before.terrain).toEqual(after.terrain);
    expect(before.par).toBe(after.par);
    expect(before.layout).toBe(after.layout);
  });
});

describe("the delegation's coach", () => {
  const deal = { theme: "seaside", championship: [0, 1], ball: [1, 0, 4] };
  const extras = [{ assetId: "lantern-quay-terrain-aa11bb", title: "Lantern Quay terrain", name: "Lantern Quay", deal, releases: "2027-12", slotIndex: 0 }];
  const january = { now: new Date(Date.UTC(2028, 0, 10)), extras };
  const id = "x-lantern-quay-terrain-aa11bb";

  it("serves a kept province with no road, and stops once the road joins up", async () => {
    const { emptyProgress, recordResult } = await import("@/lib/world-progress");
    const { reachOf, worldState, allProvinces } = await import("@/lib/world");
    // Welcoming no longer keeps a province open (owner, 2026-11-23); a beta player's keep still does, out of order.
    let progress = { ...emptyProgress(), kept: { on: "2026-11-21", ids: [id] } };
    let reach = reachOf(worldState(progress, january));
    expect(reach.get(id)).toBe("coach");
    expect(reach.get("fondant-hills")).toBe("road");
    expect(reach.get("pink-beak-atoll")).toBe("road");
    expect(reach.get("cinder-parish")).toBe(undefined);
    // Enough stars to open the whole frontier before it: the road reaches it, and the coach is not needed.
    for (const province of allProvinces(january).filter((p) => p.kind !== "season")) {
      for (const poi of province.pois) for (const tier of [1, 2, 3]) progress = recordResult(progress, poi.id, tier, 1, 3).progress;
    }
    reach = reachOf(worldState(progress, january));
    expect(reach.get(id)).toBe("road");
  });

  it("is not needed for the month's arrival: Pink-Beak Atoll's road reaches the Border Crossing", async () => {
    const { emptyProgress } = await import("@/lib/world-progress");
    const { reachOf, worldState } = await import("@/lib/world");
    const reach = reachOf(worldState(emptyProgress(), { now: new Date(Date.UTC(2027, 11, 10)), extras }));
    expect(reach.get(id)).toBe("road");
  });
});

describe("the Border Crossing's news", () => {
  it("runs the arrival for its first week, then the admission the week it settles", async () => {
    const { borderNews, visitorNow } = await import("@/lib/border-news");
    const extras = [{ assetId: "lantern-quay-terrain-aa11bb", title: "Lantern Quay terrain", name: "Lantern Quay", deal: { theme: "seaside", championship: [0, 1], ball: [1, 0, 4] }, releases: "2027-12" }];
    expect(borderNews(extras, new Date(Date.UTC(2027, 10, 30)))).toBe(null);
    expect(borderNews(extras, new Date(Date.UTC(2027, 11, 3)))).toMatchObject({ kind: "arrival", name: "Lantern Quay", championship: "The High Tide Inquiry", settles: "2028-01" });
    expect(borderNews(extras, new Date(Date.UTC(2027, 11, 9)))).toBe(null);
    expect(visitorNow(extras, new Date(Date.UTC(2027, 11, 20)))?.name).toBe("Lantern Quay");
    expect(borderNews(extras, new Date(Date.UTC(2028, 0, 2)), ["x-lantern-quay-terrain-aa11bb"])).toMatchObject({ kind: "admitted", welcomed: true });
    expect(visitorNow(extras, new Date(Date.UTC(2028, 0, 2)))).toBe(null);
  });

  it("the map always has the Border Crossing: its lawn between arrivals, or the visitor", async () => {
    const { emptyProgress } = await import("@/lib/world-progress");
    const { mapOf, worldState } = await import("@/lib/world");
    const extras = [{ assetId: "lantern-quay-terrain-aa11bb", title: "Lantern Quay terrain", name: "Lantern Quay", deal: { theme: "seaside", championship: [0, 1], ball: [1, 0, 4] }, releases: "2027-12" }];
    const quiet = mapOf(worldState(emptyProgress(), { now: new Date(Date.UTC(2027, 10, 20)), extras }));
    expect(quiet.provinces.some((p) => p.id === "border-crossing")).toBe(true);
    expect(quiet.border).toMatchObject({ visitorId: null, next: { name: "Lantern Quay", month: "2027-12" } });
    const busy = mapOf(worldState(emptyProgress(), { now: new Date(Date.UTC(2027, 11, 20)), extras }));
    expect(busy.provinces.some((p) => p.id === "border-crossing")).toBe(false);
    expect(busy.border.visitorId).toBe("x-lantern-quay-terrain-aa11bb");
  });
});
