// Every walkable district has a landmark, and the places the story will name (docs/province-continuity.md,
// decision 4 and "Story places"). Pure data and arithmetic.
import { describe, expect, it } from "vitest";
import { DISTRICTS, allDistricts, districtFor, districtObstacles, fairDistricts, inWater, ownDistrict, standable } from "@/game/district-layout";
import { districtTheme, generateDistrict } from "@/game/district-generate";
import { LANDMARK_MODELS, THEME_LANDMARKS } from "@/game/districts/landmarks";
import { THEME_IDS } from "@/lib/province-kit";
import { allProvinces } from "@/lib/world";
import { TRANSLATIONS } from "@/lib/strings";
import { allLocals, districtPeople } from "@/people/registry";
import catalogue from "./fixtures/district-catalogue.json";

// Every built-in province and the season's fair have hand-made districts; a monthly arrival is still generated, so
// the generated plan is checked on one (a terrain no one has published, never in the game).
const ARRIVAL = { assetId: "gingerbread-terrain-000000", title: "Gingerbread", name: "Gingerbread Gully", slotIndex: 0 };
const november = { now: new Date(Date.UTC(2026, 10, 8)), extras: [ARRIVAL] };
const SHAPES = ["cake", "windmill", "rocket", "flamingo-float", "cone", "spire", "ball", "drum", "disc", "block"];
// Fit and tone (AGENTS.md): ordinary objects only, nothing sacred or ceremonial, no weapons.
const UNFIT = /shrine|temple|altar|cross|grave|tomb|coffin|church|chapel|idol|statue|torii|offering|sword|gun|rifle|cannon|pistol|bomb|grenade|shield|spear|axe|bow-|arrow|weapon|tank|skull/;
// Every season's fair, not only the one on now.
const everyDistrict = () => [...new Set([...Object.values(DISTRICTS), ...allDistricts(november), ...fairDistricts(2026)])];
const businesses = (district) => district.buildings.filter((b) => b.label);

describe("every district's landmark", () => {
  it("has one, under the id the story names it by, from the vetted table", () => {
    for (const district of everyDistrict()) {
      const { landmark } = district;
      expect(landmark, district.id).toBeTruthy();
      expect(landmark.id).toBe("landmark");
      expect(LANDMARK_MODELS[landmark.asset], `${district.id}: ${landmark.asset}`).toBeTruthy();
      expect(SHAPES).toContain(landmark.shape);
      expect(landmark.reach).toBeGreaterThan(0);
    }
  });

  it("echoes the map's landmark in every founding province, with the same model and knobs", () => {
    for (const province of allProvinces(november).filter((p) => p.kind === "founding")) {
      const district = districtFor(province.id);
      expect(district.generated, province.id).toBeFalsy();
      expect(district.landmark.asset, province.id).toBe(province.landmark.asset);
      for (const [knob, value] of Object.entries(province.landmark.params || {})) expect(district.landmark.params[knob], `${province.id}.${knob}`).toBe(value);
    }
  });

  it("gives a generated district the map's landmark when it has one, else its kit theme's", () => {
    for (const province of allProvinces(november).filter((p) => p.kind !== "founding")) {
      const district = districtFor(province.id, november);
      // A frontier province or a fair with a district of its own echoes the map's landmark, as the founding four do.
      if (ownDistrict(province.id)) {
        expect(district.generated, province.id).toBeFalsy();
        expect(district.landmark.asset, province.id).toBe(province.landmark.asset);
        continue;
      }
      expect(district.generated, province.id).toBe(true);
      const expected = province.landmark && LANDMARK_MODELS[province.landmark.asset] ? province.landmark.asset : THEME_LANDMARKS[district.theme];
      expect(district.landmark.asset, province.id).toBe(expected);
    }
    // A monthly arrival with no map landmark: its theme's.
    const arrival = generateDistrict({ id: "x-gingerbread-terrain-000000", name: "Gingerbread Gully", terrain: "gingerbread-terrain-000000", ground: "#A3CC78", theme: {} });
    expect(arrival.theme).toBe("sweets");
    expect(arrival.landmark.asset).toBe(THEME_LANDMARKS.sweets);
  });

  it("has a landmark for every kit theme, and every one is fit for the nation", () => {
    for (const theme of THEME_IDS) expect(LANDMARK_MODELS[THEME_LANDMARKS[theme]], theme).toBeTruthy();
    for (const asset of Object.keys(LANDMARK_MODELS)) {
      expect(asset, asset).not.toMatch(UNFIT);
      const entry = catalogue.assets[asset];
      expect(entry, `${asset} is not in tests/fixtures/district-catalogue.json`).toBeTruthy();
      expect(["prop", "ultra", "building", "animal"]).toContain(entry.class);
    }
  });

  it("stands where a citizen can walk round it, or floats", () => {
    for (const district of everyDistrict()) {
      const { landmark } = district;
      if (landmark.floats) {
        expect(inWater(district, landmark), district.id).toBe(true);
        continue;
      }
      expect(inWater(district, landmark), district.id).toBe(false);
      const r = Math.max(landmark.reach, landmark.pedestal?.r || 0);
      expect(Math.max(Math.abs(landmark.x), Math.abs(landmark.z)) + r, district.id).toBeLessThan(district.walkHalf);
      expect(standable(district, landmark, districtObstacles(district)), district.id).toBe(false);
    }
  });
});

describe("the places a story can name", () => {
  it("are in every district: a gathering place, a landmark and a business with a keeper's slot", () => {
    for (const district of everyDistrict()) {
      expect(district.features.length, district.id).toBeGreaterThan(0);
      expect(businesses(district).length, district.id).toBeGreaterThan(0);
      for (const b of businesses(district)) {
        expect(b, `${district.id} ${b.id}`).toHaveProperty("keeper");
        expect(TRANSLATIONS.en[b.label], b.label).toBeTruthy();
        expect(TRANSLATIONS.en[`${b.label}Sub`], `${b.label}Sub`).toBeTruthy();
      }
      // An open gathering place: somewhere at its middle a citizen can stand.
      const open = district.features.filter((f) => !f.solid && standable(district, f, districtObstacles(district)));
      expect(open.length, `${district.id} has an open place to gather`).toBeGreaterThan(0);
      const ids = [...district.buildings, ...district.features, ...district.creatures, ...district.residents, district.landmark].map((x) => x.id);
      expect(new Set(ids).size, `${district.id} ids are unique`).toBe(ids.length);
    }
  });

  it("gives Fondant Hills a bandstand to judge the village bake in, by its green", () => {
    const fondant = DISTRICTS["fondant-hills"];
    expect(businesses(fondant).map((b) => b.id)).toContain("bandstand");
    expect(fondant.features.map((f) => f.id)).toContain("green");
  });

  it("gives Windmill Canton windmills to stand by and a millstream", () => {
    const canton = DISTRICTS["windmill-canton"];
    const mills = canton.buildings.filter((b) => b.asset === "windmill-3aad49");
    expect(mills.map((b) => b.id)).toEqual(["windmill-west", "windmill-east"]);
    expect(canton.landmark.asset).toBe("windmill-3aad49");
    expect(canton.lagoon.lobes.length).toBeGreaterThan(3);
    expect(canton.features.map((f) => f.id)).toEqual(["millstream", "mill-green"]);
  });

  it("keeps Pink-Beak Atoll's Flamingo Tribunal and lagoon", () => {
    const atoll = DISTRICTS["pink-beak-atoll"];
    expect(businesses(atoll).map((b) => b.id)).toContain("tribunal");
    expect(atoll.features.map((f) => f.id)).toEqual(["lagoon", "south-beach"]);
  });

  it("gives Lunar Dairy a pasture of cows, who are creatures and never people, and a green to milk on", () => {
    const dairy = DISTRICTS["lunar-dairy"];
    const pasture = dairy.features.find((f) => f.id === "pasture");
    expect(pasture.solid).toBe(true);
    expect(dairy.creatures.length).toBeGreaterThanOrEqual(2);
    for (const cow of dairy.creatures) {
      expect(cow.kind).toBe("cow");
      expect(Math.hypot(cow.x - pasture.x, cow.z - pasture.z) + 1.3, cow.id).toBeLessThan(pasture.r);
    }
    const keys = new Set([...districtPeople(dairy), ...allLocals()].map((p) => p.key));
    for (const cow of dairy.creatures) expect([...keys].some((key) => key.includes(cow.id)), cow.id).toBe(false);
    const milking = dairy.features.find((f) => f.id === "milking-green");
    expect(milking.solid).toBeFalsy();
    expect(standable(dairy, milking, districtObstacles(dairy))).toBe(true);
  });
});

// A released district is frozen (docs/province-continuity.md, decision 2): changing one means changing this on
// purpose.
describe("the districts' stable ids", () => {
  const shape = (d) => ({
    landmark: d.landmark.asset,
    buildings: d.buildings.map((b) => b.id),
    features: d.features.map((f) => f.id),
    creatures: d.creatures.map((c) => c.id),
    residents: d.residents.map((r) => r.id),
  });

  it("are exactly the founding districts' on release", () => {
    // The residents were added once, on purpose, before release (docs/founding-casts.md). Appended, never inserted.
    // The Atoll's ice cream cart and homes were appended when it was condensed (owner, 2026-11-10).
    expect(shape(DISTRICTS["fondant-hills"])).toEqual({
      landmark: "layer-cake-45d142",
      buildings: ["bandstand", "tearoom", "home-1", "home-2", "home-3", "home-4", "home-5"],
      features: ["green"],
      creatures: [],
      residents: ["bandmaster", "tearoom-proprietor", "village-crier", "head-judge", "sponge-champion", "gingerbread-builder"],
    });
    expect(shape(DISTRICTS["windmill-canton"])).toEqual({
      landmark: "windmill-3aad49",
      buildings: ["windmill-west", "windmill-east", "stall", "home-1", "home-2", "home-3", "clock-tower", "signal-box", "pump-house"],
      features: ["millstream", "mill-green"],
      creatures: [],
      residents: ["stallholder", "lock-keeper", "turn-counter", "west-miller", "east-miller"],
    });
    expect(shape(DISTRICTS["pink-beak-atoll"])).toEqual({
      landmark: "flamingo-pool-float-be0902",
      buildings: ["tribunal", "arcade", "kiosk", "lookout", "hut-coral", "hut-mint", "hut-sky", "hut-buttermilk", "ice-cream-cart", "home-1", "home-2", "home-3", "home-4", "home-5"],
      features: ["lagoon", "south-beach"],
      creatures: [],
      residents: ["swimmer", "lifeguard", "tribunal-clerk", "arcade-attendant", "kiosk-keeper", "beach-warden", "flamingo-registrar", "sandcastle-architect"],
    });
    expect(shape(DISTRICTS["lunar-dairy"])).toEqual({
      landmark: "toy-rocket-e51241",
      buildings: ["milkbar", "barn", "silo-west", "silo-east", "farmhouse", "greenhouse"],
      features: ["pasture", "milking-green"],
      creatures: ["cow-buttercup", "cow-clover", "cow-primrose"],
      residents: ["milkbar-keeper", "moonwalk-guide", "herd-singer", "moon-farmer", "stargazer"],
    });
  });

  it("keep the generated plan's ids when a frontier province's district is made by hand", () => {
    // The story places name a generated district's landmark, kiosk and green, and its people by stand: a hand-made
    // district keeps all of them, first and in order, and appends its own after (owner, 2026-11-10).
    const plan = ["keeper-kiosk", "greeter", "custodian", "local-1", "local-2", "local-3"];
    expect(shape(DISTRICTS["cinder-parish"])).toEqual({
      landmark: "twisted-dead-oak-49457b",
      buildings: ["kiosk", "bathhouse", "home-1", "home-2", "home-3", "home-4", "home-5"],
      features: ["green"],
      creatures: [],
      residents: plan,
    });
    expect(shape(DISTRICTS["far-shore"])).toEqual({
      landmark: "old-lighthouse-48ca6c",
      buildings: ["kiosk", "boathouse", "home-1", "home-2", "home-3", "home-4", "home-5"],
      features: ["green"],
      creatures: [],
      residents: plan,
    });
    expect(shape(DISTRICTS["blossom-prefecture"])).toEqual({
      landmark: "cherry-tree-a710a9",
      buildings: ["kiosk", "flower-show", "greenhouse", "conservatory", "home-1", "home-2"],
      features: ["green"],
      creatures: [],
      residents: plan,
    });
    expect(shape(DISTRICTS["marshmallow-lakes"])).toEqual({
      landmark: "stone-ring-campfire-8a0c6f",
      buildings: ["kiosk", "picnic-shelter", "home-1", "home-2"],
      features: ["green"],
      creatures: [],
      residents: plan,
    });
    expect(shape(DISTRICTS["soggy-bottom"])).toEqual({
      landmark: "giant-clam-6408ba",
      buildings: ["kiosk", "home-1", "home-2", "home-3"],
      features: ["green"],
      creatures: [],
      residents: plan,
    });
    expect(shape(DISTRICTS["tumbleweed-territory"])).toEqual({
      landmark: "saguaro-cactus-6b27eb",
      buildings: ["kiosk", "general-store", "post-office", "water-tower", "windpump", "home-1", "home-2"],
      features: ["green"],
      creatures: [],
      residents: plan,
    });
    expect(shape(DISTRICTS["midnight-shire"])).toEqual({
      landmark: "jack-o-lantern-0b1ddb",
      buildings: ["kiosk", "hay-barn", "home-1", "home-2", "home-3"],
      features: ["green"],
      creatures: [],
      residents: plan,
    });
    expect(shape(DISTRICTS["tall-timbers"])).toEqual({
      landmark: "giant-mushroom-cluster-868de6",
      buildings: ["kiosk", "home-1", "home-2", "home-3"],
      features: ["green"],
      creatures: [],
      residents: plan,
    });
    expect(shape(DISTRICTS["upper-air"])).toEqual({
      landmark: "hot-air-balloon-a2a511",
      buildings: ["kiosk", "boiler-hall", "silo", "windpump", "machine-shed", "home-1", "home-2", "home-3"],
      features: ["green"],
      creatures: [],
      residents: plan,
    });
    expect(shape(DISTRICTS["grand-bleachers"])).toEqual({
      landmark: "match-ball-0e675d",
      buildings: ["kiosk", "press-box", "players-tunnel", "turnstiles", "groundsman-shed", "home-1", "home-2", "home-3"],
      features: ["green"],
      creatures: [],
      residents: plan,
    });
    expect(shape(DISTRICTS["chrome-commons"])).toEqual({
      landmark: "neon-sign-pylon-dcc03c",
      buildings: ["kiosk", "vertical-farm", "home-1", "home-2", "home-3"],
      features: ["green"],
      creatures: [],
      residents: plan,
    });
    for (const district of Object.values(DISTRICTS).filter((d) => allProvinces(november).find((p) => p.id === d.id)?.kind === "frontier")) {
      expect(district.buildings[0].id, district.id).toBe("kiosk");
      expect(district.features[0].id, district.id).toBe("green");
      expect(district.residents.slice(0, plan.length).map((r) => r.id), district.id).toEqual(plan);
    }
  });

  it("are the same in every generated district, whatever its landmark", () => {
    const generated = allDistricts(november).filter((d) => d.generated);
    // Every province without a hand-made district (a frontier province or a fair leaves as its own lands).
    expect(generated.length).toBe(allProvinces(november).filter((p) => !ownDistrict(p.id)).length);
    // Residents joined to the frozen plan on 2026-11-08, before any generated province's cast was released
    // (src/game/district-cast.js, docs/province-residents.md). Every name is pinned in tests/fixtures/generated-casts.json.
    const cast = ["keeper-kiosk", "greeter", "custodian", "local-1", "local-2", "local-3"];
    for (const d of generated) expect({ ...shape(d), landmark: undefined }, d.id).toEqual({ landmark: undefined, buildings: ["kiosk"], features: ["green"], creatures: [], residents: cast });
    // Each frontier province leaves this list as its own district lands (tests above).
    expect(Object.fromEntries(generated.filter((d) => !/-fair-/.test(d.id)).map((d) => [d.id, `${districtTheme({ ...d, name: allProvinces(november).find((p) => p.id === d.id).name, terrain: allProvinces(november).find((p) => p.id === d.id).terrain })} ${d.landmark.asset}`]))).toEqual({
      // The sample monthly arrival (ARRIVAL, above): no map landmark, so its theme's.
      "x-gingerbread-terrain-000000": "sweets cupcake-827a79",
    });
  });
});