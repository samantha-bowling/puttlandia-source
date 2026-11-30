import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CARS } from "@/lib/garage";
import { carPicture } from "@/components/game/town/CarSwatch";

// The motor pool shows each car as a picture rendered from its model (owner 2026-11-22): a new car needs one
// (`npm run model:pictures -- cars`), and each stays small.
describe("the motor pool's pictures", () => {
  it("has a rendered picture for every car", () => {
    for (const car of CARS) {
      const file = `public${carPicture(car)}`;
      expect(existsSync(file), `${file} missing: run npm run model:pictures -- cars`).toBe(true);
      expect(statSync(file).size).toBeLessThan(20000);
    }
  });
});
