import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { BAND_FILL, DECAL_ADDON_URL, fitToBand } from "@/game/car-finish";
import { FINISH_DESIGNS } from "@/economy/finish";
import { CARS, FINISH_BAND } from "@/lib/garage";
import { THREE_VERSION } from "@/game/cdn";

// Decals fitted to the side and projected onto the body (2026-11-18; planning doc decal-fit-handoff).
describe("a flank decal fitted to the car's side", () => {
  const LENGTHS = { hatchback: 4.0, "kei-van": 3.4, camper: 4.5, convertible: 4.6, wedge: 4.3, rover: 5.2, "school-bus": 9, "golf-cart": 2.4 };

  it("never runs past the belt line or the sill, on any car, with any hand-made design", () => {
    for (const car of CARS) {
      const [low, high] = FINISH_BAND[car.id];
      for (const design of FINISH_DESIGNS.filter((d) => d.kind === "decal" && d.anchor !== "bonnet")) {
        const fit = fitToBand(design, LENGTHS[car.id], { low, high });
        expect(fit.tall, `${car.id} ${design.id}`).toBeLessThanOrEqual((high - low) * BAND_FILL + 1e-9);
        expect(fit.y - fit.tall / 2, `${car.id} ${design.id}`).toBeGreaterThanOrEqual(low - 1e-9);
        expect(fit.y + fit.tall / 2, `${car.id} ${design.id}`).toBeLessThanOrEqual(high + 1e-9);
        // Its shape is kept: made smaller, never stretched.
        expect(fit.tall / fit.long).toBeCloseTo(design.aspect, 6);
      }
    }
  });

  it("makes The Seven smaller on the convertible, and leaves a design that fits as it was", () => {
    const seven = FINISH_DESIGNS.find((d) => d.id === "seven");
    const [low, high] = FINISH_BAND.convertible;
    const fit = fitToBand(seven, 4.6, { low, high });
    expect(seven.w * 4.6).toBeGreaterThan(high - low);
    expect(fit.tall).toBeCloseTo((high - low) * BAND_FILL, 6);
    const pin = FINISH_DESIGNS.find((d) => d.id === "pinstripe");
    const plain = fitToBand(pin, 4.6, { low, high });
    expect(plain.long).toBeCloseTo(pin.w * 4.6, 6);
    expect(plain.y).toBeCloseTo(low + (high - low) * pin.v, 6);
  });
});

describe("the projecting add-on", () => {
  it("is served from the site with three.js, unchanged from three's own add-on", () => {
    expect(DECAL_ADDON_URL).toBe(`/vendor/three-${THREE_VERSION}/addons/DecalGeometry.js`);
    const file = `public${DECAL_ADDON_URL}`;
    expect(existsSync(file)).toBe(true);
    const text = readFileSync(file, "utf8");
    expect(text).toMatch(/class DecalGeometry extends BufferGeometry/);
    expect(text).toMatch(/from 'three'/);
  });
});
