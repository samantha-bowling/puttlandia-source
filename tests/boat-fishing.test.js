import { describe, expect, it } from "vitest";
import { biteFor } from "@/rpg/pastimes/fishing";

// Fishing from the boat (the owner, 2026-11-23): the same fish and pay as from the bank, but never the coelacanth,
// which bites only at Hazard's jetty. The cast's roll is the same either way, so only the coelacanth's casts differ.
describe("a cast from the boat", () => {
  const cast = (n, legend) => biteFor({ seed: "boat-test", day: "2026-11-23", water: "hazard:mere", n: String(n), tags: new Set(["weather:fog"]), angling: 3, legend });

  it("never hooks the coelacanth, where the same cast from the jetty would", () => {
    let legends = 0;
    for (let n = 0; n < 2000; n++) {
      const jetty = cast(n, true);
      const boat = cast(n, false);
      expect(boat.kind === "fish" && boat.fish.legendary, `cast ${n}`).toBeFalsy();
      if (jetty.kind === "fish" && jetty.fish.legendary) legends += 1;
      else expect(boat, `cast ${n}`).toEqual(jetty);
    }
    // The jetty's chance in the fog with Angling 3 is one in 20: there were some to compare.
    expect(legends).toBeGreaterThan(20);
  });

  it("is the jetty's cast by default", () => {
    for (let n = 0; n < 200; n++) expect(cast(n, undefined)).toEqual(cast(n, true));
  });
});
