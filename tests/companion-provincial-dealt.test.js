import { describe, expect, it } from "vitest";
import { existsSync } from "node:fs";
import { COMPANION_POOL, kindOf } from "@/rpg/companions/pool";
import { COMPANION_KINDS } from "@/lib/companion-kinds";
import { PLAN_OF } from "@/game/companion-rig";
import { PACKS } from "@/lib/chapters/packs";
import { packOf } from "@/rpg/provinces";
import { openKinds } from "@/rpg/companions/care";
import { emptyMinistry } from "@/lib/ministry-record";
import { progressOf } from "@/rpg/progress";
import { freeholderBrings } from "@/rpg/standing";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// The dealt provinces' Provincial companions (2026-11-23; the owner's boards "Provincial Companions" and "Companion
// Coats"): one kind for each, opened at Freeholder there and nowhere else.
const DEALT = {
  "tall-timbers": "raccoon",
  "tumbleweed-territory": "camel",
  "x-christmas-village-terrain-662c58": "reindeer",
  "cinder-parish": "ankylosaurus",
  "soggy-bottom": "parasaurolophus",
  "x-chronos-hearth-terrain-764465": "stegosaurus",
  "chrome-commons": "dachshund",
  "marshmallow-lakes": "swan",
  "upper-air": "stork",
  "far-shore": "puffin",
  // The owner's own models (2026-11-23).
  "blossom-prefecture": "red-panda",
  "midnight-shire": "hedgehog",
  "grand-bleachers": "bulldog",
  "x-airport-terrain-0871f3": "tortoise",
};
const DAY = "2026-11-23";
const playing = () => ({ ...emptyMinistry(), optIn: "accepted", optInAt: 1, quests: { prologue: { s: 5, step: "meet", n: 0, at: DAY, c: { companion: "yes" } } } });

describe("the dealt provinces' Provincial companions", () => {
  it("gives each its province, and its province's pack names it", () => {
    for (const [province, id] of Object.entries(DEALT)) {
      const kind = kindOf(id);
      expect(kind, id).toMatchObject({ class: "provincial", tier: "provincial", province });
      expect(PACKS.find((p) => p.province === province).companion, province).toBe(id);
      expect(packOf(province).companion, province).toBe(id);
      expect(COMPANION_KINDS.find((k) => k.id === id), id).toMatchObject({ asset: kind.asset, tier: "provincial" });
      expect(PLAN_OF[kind.asset], id).toBe(kind.asset === "duck-base" ? "bird" : kind.asset === "penguin-base" ? "biped" : "quad");
      // The owner's own models load from this site (src/game/polyfork.js), never from Polyfork.
      if (kind.asset.startsWith("own-")) expect(existsSync(`models/companions/${kind.asset.slice(4)}.mjs`), id).toBe(true);
      expect(freeholderBrings(province), province).toBe("provBrings_freeholder");
    }
  });

  it("gives every dealt province its companion", () => {
    for (const pack of PACKS) expect(typeof pack.companion === "string" && kindOf(pack.companion)?.province === pack.province, pack.province).toBe(true);
  });

  it("keeps one Provincial kind to a province", () => {
    const provinces = COMPANION_POOL.filter((k) => k.tier === "provincial").map((k) => k.province);
    expect(new Set(provinces).size).toBe(provinces.length);
  });

  it("opens each at Freeholder of its own province only", () => {
    // Star counts are as at 2 Standing points a star (1 since the six places, owner 2026-11-23).
    const at = (province, stars) => progressOf(playing(), { provinces: [{ id: province, name: province, provinceStars: stars * 2 }] });
    for (const [province, id] of Object.entries(DEALT)) {
      expect(openKinds(at(province, 0), "provincial").map((k) => k.id), province).toEqual([]);
      expect(openKinds(at(province, 40), "provincial").map((k) => k.id), province).toEqual([id]);
    }
  });

  it("reshapes the dachshund, the swan, the stork and the puffin, the stork's bill in each coat's own colour", () => {
    for (const id of ["dachshund", "swan", "stork", "puffin"]) for (const coat of kindOf(id).coats) expect(coat.params.shape?.bones, `${id} ${coat.id}`).toBeTruthy();
    // The puffin's deep bill, in each coat's own colour, as a number.
    for (const coat of kindOf("puffin").coats) {
      expect(typeof coat.params.bill).toBe("number");
      expect(coat.params.shape.bill).toEqual({ colour: coat.params.bill, length: 1.15, depth: 2.4 });
    }
    for (const coat of kindOf("stork").coats) expect(coat.params.shape.bill).toEqual({ colour: coat.params.bill, length: 3 });
    for (const coat of kindOf("stork").coats) expect(typeof coat.params.bill).toBe("number");
    for (const id of ["raccoon", "camel", "reindeer", "ankylosaurus", "parasaurolophus", "stegosaurus", "red-panda", "hedgehog", "bulldog", "tortoise"]) for (const coat of kindOf(id).coats) expect(coat.params.shape, `${id} ${coat.id}`).toBeUndefined();
    // The parasaurolophus stands on all fours in every coat.
    for (const coat of kindOf("parasaurolophus").coats) expect(coat.params.stance).toBe("quadruped");
  });

  it("speaks in the voice", () => {
    const en = TRANSLATIONS.en;
    for (const id of Object.values(DEALT)) {
      const keys = Object.keys(en).filter((k) => k.includes(`_${id}_`) || k.endsWith(`_${id}`));
      expect(keys.length, id).toBeGreaterThan(30);
      for (const key of keys) expect(lineProblems(en[key].replace(/\{[a-z]+\}/g, "Biscuit")), key).toEqual([]);
    }
  });
});
