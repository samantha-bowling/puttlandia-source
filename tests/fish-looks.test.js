import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FOUNDING_FISH, dealSix } from "@/rpg/pastimes/fishing";
import { WORLD_WATERS } from "@/lib/waters";
import { FISH_KIT, GEN_KIT, GEN_PICTURES, LOOKS, PLAIN_KOI, heldScale, lookBody, lookOf, pictureOf } from "@/rpg/pastimes/fish-looks";
import { GEN_NOUNS } from "@/lib/fish-gen";

const root = join(__dirname, "..");
const HEX = /^#[0-9A-Fa-f]{6}$/;

describe("the fish's looks", () => {
  it("gives every founding fish a look, on the body it is caught as", () => {
    expect(Object.keys(LOOKS).sort()).toEqual(FOUNDING_FISH.map((f) => f.id).sort());
    for (const f of FOUNDING_FISH) expect(lookBody(f.id), f.id).toBe(f.body);
  });

  it("builds each from colours and numbers only", () => {
    for (const [id, [, look]] of Object.entries(LOOKS)) {
      for (const [key, value] of Object.entries(look)) {
        if (typeof value === "string") expect(value, `${id}.${key}`).toMatch(HEX);
        else expect(Number.isFinite(value), `${id}.${key}`).toBe(true);
      }
    }
    for (const value of Object.values(PLAIN_KOI)) expect(typeof value === "string" ? HEX.test(value) : Number.isFinite(value)).toBe(true);
  });

  it("has a picture for every founding fish, and the plain kit fish of their kind for the generated ones", () => {
    for (const f of FOUNDING_FISH) {
      const { src, tint } = pictureOf(f);
      expect(src).toBe(`/fish/${f.id}.webp`);
      expect(tint).toBe(null);
      expect(existsSync(join(root, "public", src)), src).toBe(true);
    }
    const [gen] = dealSix("brambleford", { palette: ["#7A8C6E"], weather: ["showers"] });
    const { kind, pattern } = lookOf(gen);
    expect(pictureOf(gen)).toEqual({ src: `/fish/_${kind}-${pattern}.webp`, tint: "#7A8C6E" });
    expect(existsSync(join(root, "public", pictureOf(gen).src))).toBe(true);
    expect(lookOf(gen).body).toBe("#7A8C6E");
  });

  it("no longer draws one shape for every fish", () => {
    const screen = readFileSync(join(root, "src/rpg/ui/Fishing.jsx"), "utf8");
    expect(screen).not.toMatch(/FishShape/);
    expect(screen).toMatch(/model: held\.look/);
  });
});

// The owner's freshwater fish kit (public/models/freshwater-fish.mjs): every kind, pattern and seed a fish asks for is
// one the kit offers, so a typo never quietly builds the kit's default perch.
describe("the fish on the kit", () => {
  const kit = readFileSync(join(root, "public/models/freshwater-fish.mjs"), "utf8");
  const options = (name) => JSON.parse(kit.match(new RegExp(`${name}: \\{[^}]*?options: (\\[[^\\]]*\\])`))[1].replace(/'/g, '"'));
  const kinds = options("kind");
  const patterns = options("pattern");

  it("ask only for the kit's own kinds and patterns, with seeds in its range", () => {
    const shaped = Object.entries(LOOKS).filter(([, set]) => set[0] === FISH_KIT);
    // The 18 founding fish on the kit (the owner, 2026-11-24), and the new waters' own, counted apart (the owner,
    // 2026-11-27: every kit fish of the new waters, which come in batches).
    const newWaters = new Set(FOUNDING_FISH.filter((f) => WORLD_WATERS.some((w) => w.arrives || w.landing ? f.water === `hazard:${w.id}` : false)).map((f) => f.id));
    expect(shaped.filter(([id]) => !newWaters.has(id)).length).toBe(18);
    // Every new water's fish has its look: on the kit, or on the Polyfork body it is caught as.
    expect(newWaters.size).toBeGreaterThan(0);
    for (const id of newWaters) expect(LOOKS[id], id).toBeTruthy();
    for (const [id] of shaped) {
      const look = lookOf({ id });
      expect(kinds, id).toContain(look.kind);
      expect(patterns, id).toContain(look.pattern);
      expect(look.seed >= 0 && look.seed <= 99, id).toBe(true);
    }
    for (const [noun, shape] of Object.entries(GEN_KIT)) {
      expect(kinds, noun).toContain(shape.kind);
      expect(patterns, noun).toContain(shape.pattern);
    }
  });

  it("give every generated noun a kit shape, and a plain picture for each", () => {
    expect(Object.keys(GEN_KIT).sort()).toEqual([...GEN_NOUNS].sort());
    for (const { name } of GEN_PICTURES) expect(existsSync(join(root, "public/fish", `${name}.webp`)), name).toBe(true);
  });

  it("are held as long as a koi of their size, never at no size", () => {
    for (const [id] of Object.entries(LOOKS)) {
      const s = heldScale({ id });
      expect(Number.isFinite(s) && s > 0.4 && s < 1.6, id).toBe(true);
    }
    expect(heldScale({ id: "pondmaster" })).toBe(1);
  });
});

describe("the photo corner's tall catches", () => {
  it("fills the frame with a catch taller than it is long, and only that", async () => {
    const { pictureOf } = await import("@/rpg/pastimes/fish-looks");
    expect(pictureOf({ id: "netmender-crab" }).tall).toBe(true);
    for (const id of ["buoy-perch", "squelch-frog", "the-wanderer", "sound-moray", "pondmaster"]) expect(pictureOf({ id }).tall, id).toBe(false);
  });
});
