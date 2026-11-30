// Pink-Beak Atoll, finished as the first walkable province (docs/province-continuity.md, steps 3c and 4):
// the way in from the map, the models the surveyor checks, the released cast, and the Decree it is read in.
import { describe, expect, it } from "vitest";
import { ATOLL } from "@/game/districts/pink-beak-atoll";
import { DISTRICTS, districtAssetIds, districtFor, entryGate, gateOn, residentParams } from "@/game/district-layout";
import { districtAssets } from "@/lib/asset-check";
import { allProvinces } from "@/lib/world";
import { EXTRAS } from "@/lib/world-register";
import { TRANSLATIONS } from "@/lib/strings";

describe("the way in from the map", () => {
  const centre = { x: 100, z: 50 };
  it.each([
    [{ x: 160, z: 52 }, "east"],
    [{ x: 40, z: 45 }, "west"],
    [{ x: 98, z: -10 }, "north"],
    [{ x: 104, z: 120 }, "south"],
  ])("goes in by the gate on the side the car parked on (%o is %s)", (car, side) => {
    expect(entryGate(ATOLL, centre, car)).toBe(side);
    expect(gateOn(ATOLL, side)).toBeTruthy();
  });

  it("always names a gate the district has, with or without a car", () => {
    expect(gateOn(ATOLL, entryGate(ATOLL, centre, null))).toBeTruthy();
    const oneGate = { ...ATOLL, gates: [ATOLL.gates[2]] };
    expect(entryGate(oneGate, centre, { x: 200, z: 50 })).toBe(ATOLL.gates[2].side);
  });

  it("is offered in every province: the founding four by hand, then each frontier province's as it lands, every other one generated", () => {
    expect(Object.keys(DISTRICTS)).toEqual(["pink-beak-atoll", "fondant-hills", "windmill-canton", "lunar-dairy", "cinder-parish", "far-shore", "blossom-prefecture", "marshmallow-lakes", "soggy-bottom", "tumbleweed-territory", "midnight-shire", "tall-timbers", "upper-air", "grand-bleachers", "chrome-commons", "x-airport-terrain-0871f3", "x-chronos-hearth-terrain-764465", "x-christmas-village-terrain-662c58", "x-countryside-railway-terrain-421c5b", "x-medieval-village-terrain-60051b"]);
    // A province or an approved terrain's line (src/lib/approved-terrain.js), which is a province from its month.
    for (const id of Object.keys(DISTRICTS)) expect(allProvinces().some((p) => p.id === id) || EXTRAS.some((entry) => `x-${entry.assetId}` === id), id).toBe(true);
    for (const province of allProvinces()) expect(districtFor(province.id), province.id).toBeTruthy();
    expect(districtFor("no-such-province")).toBeNull();
  });
});

describe("the surveyor's model check", () => {
  it("checks every model the district builds, once each, plus the clips its residents walk with", () => {
    const items = districtAssets(ATOLL);
    const models = items.filter((item) => item.where !== "helper").map((item) => item.asset);
    expect(models.sort()).toEqual(districtAssetIds(ATOLL).sort());
    expect(new Set(models).size).toBe(models.length);
    expect(items.filter((item) => item.where === "helper").map((item) => item.asset)).toEqual(["clips.mjs"]);
  });

  it("builds residents with their adult pool body, as the engine does", () => {
    for (const resident of ATOLL.residents) {
      const item = districtAssets(ATOLL).find((entry) => entry.asset === resident.asset);
      expect(item.params).toEqual(residentParams(resident));
    }
  });
});

// A released cast is frozen (docs/province-continuity.md, decision 2): changing it means changing this on
// purpose, never by accident.
describe("the Atoll's released cast", () => {
  it("is exactly who it was on release", () => {
    expect(ATOLL.residents.map(({ id, asset, params }) => ({ id, asset, params }))).toEqual([
      { id: "swimmer", asset: "swimmer-in-a-wetsuit-9fca8f", params: { suitAccent: "#F0527A" } },
      { id: "lifeguard", asset: "lifeguard-321302", params: { shirt: "#F0527A" } },
      // The founding cast (docs/founding-casts.md), appended once on purpose before release. The Clerk of the
      // Tribunal and the Kiosk Keeper given their own face and build on purpose (the owner, 2026-11-24): they had
      // been the Records Clerk's and the West Miller's twins.
      { id: "tribunal-clerk", asset: "professor-14dc4d", params: { age: "adult", coat: "#1F1B4D", build: 1.02, skin: "#8A5A3C" } },
      { id: "arcade-attendant", asset: "stage-magician-2ecd48", params: { age: "adult", colorway: "claret" } },
      { id: "kiosk-keeper", asset: "barista-505240", params: { age: "adult", apron: "#FFD0DB", build: 1.02, skin: "#6B4430", expression: "warm" } },
      { id: "beach-warden", asset: "holidaymaker-in-a-sun-2ba5e5", params: { age: "adult", shirt: "#FFC533" } },
      { id: "flamingo-registrar", asset: "suburban-resident-a9db9c", params: { age: "adult", shirt: "#FF8FB1" } },
      { id: "sandcastle-architect", asset: "cafe-customer-ca7e8e", params: { age: "adult", coat: "#F0527A" } },
    ]);
  });
});

describe("Puttlandian Decree", () => {
  const putt = TRANSLATIONS.putt;
  it("speaks for the Crown, never for an older government", () => {
    const all = Object.values(putt).join("\n");
    expect(all).not.toMatch(/Supreme Flamingo|Grand Duchy|Imperial|Empire|Parliament/i);
    expect(putt.tagline).toBe("By order of the Crown");
  });

  it("leaves sign-in, deleting data, privacy and errors in plain English", () => {
    const plain = Object.keys(putt).filter((key) => /^(auth|papersDelete|papersGuest|papersSigned|error|notFound)|EngineError$|Retry$/.test(key));
    expect(plain).toEqual([]);
  });
});