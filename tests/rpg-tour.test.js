import { describe, expect, it } from "vitest";
import { defaultLayout, MAX_PIECES } from "@/game/home-layout";
import { toLinkCode } from "@/lib/link-code";
import { MAX_KEPT, MAX_RECENT, byNewest, overflow, roomToKeep } from "@/lib/garden-postcards";
import { captionFor } from "@/rpg/caption";
import { MAX_TOUR_CHARS, TOUR_DAYS, cleanTour, lastOpenDay, openTour, tourCode, tourOf, tourOpen } from "@/rpg/tour";
import { t } from "@/lib/i18n";
import { TRANSLATIONS } from "@/lib/strings";

// House tours (docs/home.md 8) and the garden's postcards (4.3): what a tour link carries, how it is checked on
// open, the week it stays open, and how many postcards a device keeps (owner, 2026-11-11).

const NAME = [3, 7];
const garden = () => ({ ...defaultLayout(), ground: { "4,4": "gravel", "5,4": "brick" }, cottage: { colorway: "sage-cottage", gableTrim: "plain" }, fence: "hedge" });

describe("a tour link", () => {
  it("carries the garden, the dealt name and the day, and nothing else", () => {
    const tour = tourOf(garden(), NAME, "2026-11-10");
    expect(Object.keys(tour).sort()).toEqual(["layout", "name", "sent", "v"]);
    expect(Object.keys(tour.layout).sort()).toEqual(["cottage", "fence", "ground", "pieces"]);
    expect(tour.name).toEqual(NAME);
    const back = cleanTour(JSON.parse(JSON.stringify(tour)));
    expect(back.sent).toBe("2026-11-10");
    expect(back.layout.pieces).toEqual(garden().pieces);
    expect(back.layout.ground).toEqual(garden().ground);
    expect(back.layout.fence).toBe("hedge");
    expect(back.layout.cottage.colorway).toBe("sage-cottage");
  });

  it("drops a name that is not one of the dealt names", () => {
    expect(tourOf(garden(), ["Dave"], "2026-11-10").name).toBe(null);
    const tour = { ...tourOf(garden(), NAME, "2026-11-10"), name: "<script>" };
    expect(cleanTour(tour).name).toBe(null);
  });

  it("goes through a real link and back", async () => {
    const code = await tourCode(garden(), NAME, "2026-11-10");
    expect(typeof code).toBe("string");
    const out = await openTour(code, "2026-11-12");
    expect(out.status).toBe("open");
    expect(out.tour.layout.pieces.length).toBe(garden().pieces.length);
  });

  it("fits a full garden of the most pieces with painted ground", async () => {
    const pieces = [];
    for (let n = 0; pieces.length < MAX_PIECES && n < 400; n++) pieces.push({ id: `stone-${n + 1}`, piece: "stone", at: [n % 24, Math.floor(n / 24)], turn: 0 });
    const ground = {};
    for (let i = 0; i < 24; i++) for (let j = 0; j < 16; j++) ground[`${i},${j}`] = ["gravel", "brick", "flagstone", "clover"][(i + j) % 4];
    const code = await tourCode({ pieces, ground, cottage: {}, fence: "picket" }, NAME, "2026-11-10");
    expect(code).not.toBe(null);
    expect(code.length).toBeLessThanOrEqual(MAX_TOUR_CHARS);
  });

  it("refuses what is not a tour", async () => {
    for (const bad of [null, 1, "x", [], {}, { v: 2 }, { v: 1, sent: "yesterday", layout: { pieces: [] } }, { v: 1, sent: "2026-02-31", layout: { pieces: [] } }, { v: 1, sent: "2026-11-10", layout: { pieces: "all" } }]) {
      expect(cleanTour(bad)).toBe(null);
    }
    expect((await openTour("not a code!")).status).toBe("bad");
    expect((await openTour("A".repeat(MAX_TOUR_CHARS + 1))).status).toBe("bad");
  });

  it("cleans what arrives like the player's own garden: unknown pieces, overlaps and bad paint are dropped", async () => {
    const raw = {
      v: 1,
      sent: "2026-11-10",
      name: NAME,
      layout: {
        pieces: [["bench-1", "bench", 16, 5, 0], ["bench-2", "bench", 16, 5, 0], ["rocket-1", "rocket", 2, 2, 0], ["gnome-1", "gnome", 11, 3, 0], "junk", ["lamp-1", "lamp", 1.5, 2, 0]],
        ground: { "0,0": "lava", "4,4": "gravel", __proto__: { polluted: true } },
        cottage: { colorway: "neon", roof: "javascript:alert(1)" },
        fence: "electric",
      },
    };
    const tour = cleanTour(raw);
    expect(tour.layout.pieces.map((p) => p.id)).toEqual(["bench-1"]);
    expect(tour.layout.ground).toEqual({ "4,4": "gravel" });
    expect(tour.layout.cottage).toEqual({ colorway: "sand-cottage", gableTrim: "plain" });
    expect(tour.layout.fence).toBe("picket");
    const code = await toLinkCode(raw, MAX_TOUR_CHARS);
    expect((await openTour(code, "2026-11-11")).tour.layout.pieces.length).toBe(1);
  });
});

describe("a tour stays open for a week", () => {
  it("is open from the day it is sent through the sixth day after", () => {
    expect(TOUR_DAYS).toBe(7);
    const tour = cleanTour(tourOf(garden(), NAME, "2026-11-10"));
    expect(lastOpenDay("2026-11-10")).toBe("2026-11-16");
    expect(tourOpen(tour, "2026-11-10")).toBe(true);
    expect(tourOpen(tour, "2026-11-16")).toBe(true);
    expect(tourOpen(tour, "2026-11-17")).toBe(false);
    // Across a month's end, and a clock set early.
    expect(lastOpenDay("2026-11-28")).toBe("2026-12-04");
    expect(tourOpen(tour, "2026-11-01")).toBe(true);
  });

  it("opens as closed, still saying who sent it and when", async () => {
    const code = await tourCode(garden(), NAME, "2026-11-01");
    const out = await openTour(code, "2026-11-10");
    expect(out.status).toBe("closed");
    expect(out.tour.name).toEqual(NAME);
    expect(out.tour.sent).toBe("2026-11-01");
  });
});

describe("the garden's postcards on a device", () => {
  const rows = (n, kept = 0) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, at: 1000 + i, kept: i < kept }));

  it("keeps the latest 24 recent ones, the oldest going first, and never a kept one", () => {
    expect(MAX_RECENT).toBe(24);
    expect(overflow(rows(24))).toEqual([]);
    expect(overflow(rows(25)).map((r) => r.id)).toEqual(["p0"]);
    expect(overflow(rows(30, 3)).map((r) => r.id).sort()).toEqual(["p3", "p4", "p5"]);
    expect(overflow(rows(40, 8)).every((r) => !r.kept)).toBe(true);
  });

  it("keeps up to 8 for good", () => {
    expect(MAX_KEPT).toBe(8);
    expect(roomToKeep(rows(20, 7))).toBe(true);
    expect(roomToKeep(rows(20, 8))).toBe(false);
  });

  it("never deletes a postcard in the same breath as it goes back from kept to recent", () => {
    const list = rows(25).map((r) => (r.id === "p0" ? { ...r, kept: false } : r));
    // p0 is the oldest, and one over the 24: it stays all the same, and the others are not trimmed for it.
    expect(overflow(list, "p0")).toEqual([]);
    expect(overflow([...list, { id: "p99", at: 5000, kept: false }], "p0").map((r) => r.id)).toEqual(["p1"]);
    expect(byNewest(list)[0].id).toBe("p24");
  });
});

describe("a postcard's caption", () => {
  it("is dealt, the same for the same picture, from words that exist", () => {
    const moments = [
      { phase: "golden" },
      { phase: "night", weather: "fog" },
      { phase: "day", weather: "downpour" },
      { phase: "dawn", visitor: "Mabel" },
      { phase: "dusk", enormous: "pumpkin" },
      { phase: "noon?", weather: "snow" },
    ];
    for (const moment of moments) {
      for (let seed = 0; seed < 12; seed++) {
        const out = captionFor({ ...moment, seed });
        expect(captionFor({ ...moment, seed })).toEqual(out);
        for (const key of [out.title, out.caption, out.short]) expect(TRANSLATIONS.en[key], key).toBeTruthy();
      }
    }
    expect(captionFor({ phase: "day", visitor: "Mabel", enormous: "pumpkin", weather: "snow", seed: 1 }).caption).toMatch(/^photoCaption_visitor_/);
    expect(captionFor({ phase: "day", enormous: "pumpkin", weather: "snow", seed: 1 }).caption).toMatch(/^photoCaption_enormous_/);
    expect(t(captionFor({ phase: "golden", seed: 4 }).title)).toBe("Golden hour at Lane's End");
  });
});
