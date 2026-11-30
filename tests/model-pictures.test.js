import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { CAST } from "@/rpg/pastimes/gnome-cast";
import { ROSETTE_PICTURE, ROSETTE_PLACES, rosetteLook } from "@/lib/rosette";
import { COLOR } from "@/design/tokens";
import { HOME_PIECES, pieceThumb } from "@/game/home-layout";

// The pictures the flat screens show of things the world draws in 3D (scripts/model-pictures.mjs, 2026-11-22): every
// one there, and the rosettes framed as the screens expect, or the place's words would miss its middle.

// A PNG's size, from its header.
function pngSize(path) {
  const b = readFileSync(path);
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

describe("pictures rendered from the models", () => {
  it("has every census gnome's picture", () => {
    for (const id of CAST) expect(existsSync(`public/gnomes/${id}.webp`), id).toBe(true);
  });

  it("has a rosette for every place, framed as the screens write on it", () => {
    for (const place of ROSETTE_PLACES) {
      const path = `public/rosettes/${place}.png`;
      expect(existsSync(path), place).toBe(true);
      const { w, h } = pngSize(path);
      expect(h / w).toBeCloseTo(ROSETTE_PICTURE.ratio, 2);
    }
    // The middle: across the middle, a third of the way down, a third of the width.
    expect(ROSETTE_PICTURE.middleX).toBeCloseTo(0.5, 2);
    expect(ROSETTE_PICTURE.middleY).toBeGreaterThan(0.25);
    expect(ROSETTE_PICTURE.middleY).toBeLessThan(0.4);
    expect(ROSETTE_PICTURE.face).toBeCloseTo(1 / 3, 2);
  });

  it("colours a rosette in British show colours from the palette, Best in Show never a Third", () => {
    expect(rosetteLook("first").ring).toBe(COLOR.pen);
    expect(rosetteLook("second").ring).toBe(COLOR.popDeep);
    expect(rosetteLook("third").ring).toBe(COLOR.gold);
    expect(rosetteLook("commended").ring).toBe(COLOR.turf);
    expect(rosetteLook("best")).toMatchObject({ ring: COLOR.gold, outer: COLOR.ink, button: COLOR.gilt });
    // Both gold: told apart by the pleats behind and the ring round the middle.
    expect(rosetteLook("best").outer).not.toBe(rosetteLook("third").outer);
    expect(rosetteLook("best").button).not.toBe(rosetteLook("third").button);
    // Every colour is the design system's.
    const palette = new Set(Object.values(COLOR).filter((v) => typeof v === "string"));
    for (const place of ROSETTE_PLACES) for (const key of ["ring", "outer", "button"]) expect(palette.has(rosetteLook(place)[key]), `${place} ${key}`).toBe(true);
    for (const place of ROSETTE_PLACES) expect(rosetteLook(place).form).toBe("pinned");
  });

  it("has a picture for every keepsake in the tray", () => {
    for (const [piece, def] of Object.entries(HOME_PIECES)) {
      if (def.kind !== "keepsake") continue;
      const thumb = pieceThumb(piece);
      if (thumb.startsWith("/")) expect(existsSync(`public${thumb}`), piece).toBe(true);
    }
    expect(pieceThumb("sprinklejar")).toBe("/keepsakes/sprinklejar.png");
  });
});
