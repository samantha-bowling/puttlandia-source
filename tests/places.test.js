import { describe, expect, it } from "vitest";
import { NUDGES, pickPeople, pickPlaces, placesOpenTo } from "@/lib/places";
import { PUTTINGTON, PUTTINGTON_SPOTS } from "@/lib/story-places";
import { townPeople } from "@/people/registry";
import { temperamentOf } from "@/people/temperament";
import { tiesOf } from "@/people/web";
import { emptyProgress } from "@/lib/world-progress";
import { worldState } from "@/lib/world";

// pickPlaces and pickPeople (docs/design/m5-pastimes.md 8.4; reconciliation 4.2).
const FROM = [
  { place: PUTTINGTON, spots: PUTTINGTON_SPOTS },
  { place: "fondant-hills", spots: [{ id: "landmark", kind: "landmark" }, { id: "green", kind: "gathering" }, { id: "tearoom", kind: "shop" }] },
  { place: "pink-beak-atoll", spots: [{ id: "landmark", kind: "landmark" }, { id: "lagoon", kind: "water" }, { id: "kiosk", kind: "shop" }] },
];

describe("pickPlaces", () => {
  it("gives the same picks for the same seed, and others for another", () => {
    const a = pickPlaces("rpg|gnomes|2026-11-20", { from: FROM, count: 5 });
    expect(pickPlaces("rpg|gnomes|2026-11-20", { from: FROM, count: 5 })).toEqual(a);
    expect(pickPlaces("rpg|gnomes|2026-11-21", { from: FROM, count: 5 })).not.toEqual(a);
  });

  it("spreads across places before a second in any, and never picks a spot twice", () => {
    const picks = pickPlaces("seed", { from: FROM, count: 3 });
    expect(new Set(picks.map((p) => p.place)).size).toBe(3);
    const many = pickPlaces("seed", { from: FROM, count: 50 });
    expect(new Set(many.map((p) => `${p.place}:${p.spot}`)).size).toBe(many.length);
    expect(many.length).toBe(FROM.reduce((n, f) => n + f.spots.length, 0));
  });

  it("keeps to the kinds, tags, places and count asked for, and avoids what it is told to", () => {
    const water = pickPlaces("s", { from: FROM, kinds: ["water"], count: 9 });
    expect(water.map((p) => `${p.place}:${p.spot}`).sort()).toEqual(["pink-beak-atoll:lagoon", "puttington:duck-pond"]);
    expect(pickPlaces("s", { from: FROM, tags: ["cab-rank"], count: 3 }).map((p) => p.spot)).toEqual(["rank"]);
    expect(pickPlaces("s", { from: FROM, places: ["fondant-hills"], count: 9 }).every((p) => p.place === "fondant-hills")).toBe(true);
    expect(pickPlaces("s", { from: FROM, count: 2 })).toHaveLength(2);
    expect(pickPlaces("s", { from: FROM, kinds: ["water"], avoid: ["puttington:duck-pond"], count: 9 }).map((p) => p.spot)).toEqual(["lagoon"]);
    for (const pick of pickPlaces("s", { from: FROM, count: 20 })) expect(pick.nudge >= 0 && pick.nudge < NUDGES).toBe(true);
  });

  it("is stable as the world grows: a new place adds picks and moves nobody else's order", () => {
    const before = pickPlaces("grow", { from: FROM, count: 99, spread: false });
    const grown = [...FROM, { place: "lunar-dairy", spots: [{ id: "landmark", kind: "landmark" }, { id: "pasture", kind: "pasture" }] }];
    const after = pickPlaces("grow", { from: grown, count: 99, spread: false }).filter((p) => p.place !== "lunar-dairy");
    expect(after).toEqual(before);
  });

  it("starts from Puttington and the provinces a player can reach", () => {
    const places = placesOpenTo(worldState(emptyProgress(), { now: new Date(Date.UTC(2026, 10, 20)) }));
    expect(places[0].place).toBe(PUTTINGTON);
    expect(places.some((p) => p.place === "pink-beak-atoll")).toBe(true);
    for (const p of places) expect(p.spots.length).toBeGreaterThan(0);
  });
});

describe("pickPeople", () => {
  const town = townPeople();

  it("gives the same people for the same seed, from those asked for", () => {
    const a = pickPeople("rpg|show|2026-11", { from: town, count: 3 });
    expect(a).toHaveLength(3);
    expect(pickPeople("rpg|show|2026-11", { from: town, count: 3 })).toEqual(a);
    for (const key of a) expect(town.some((p) => p.key === key)).toBe(true);
    expect(pickPeople("s", { from: town, roles: ["keeper"], count: 99 }).every((key) => key.startsWith("keeper:"))).toBe(true);
  });

  it("can keep to temperaments, choose them all different, and avoid people", () => {
    const shy = pickPeople("s", { from: town, temperaments: ["shy"], count: 99 });
    for (const key of shy) expect(temperamentOf(key)).toBe("shy");
    const judges = pickPeople("rpg|show|2026-11", { from: town, distinct: true, count: 3 });
    expect(new Set(judges.map(temperamentOf)).size).toBe(3);
    const without = pickPeople("rpg|show|2026-11", { from: town, avoid: [judges[0]], count: 3 });
    expect(without).not.toContain(judges[0]);
  });

  it("can keep to someone's ties on a day, never choosing them", () => {
    const day = "2026-11-20";
    const someone = town.find((p) => tiesOf(p.key, day).length > 1).key;
    const friends = pickPeople("s", { from: town, tiedTo: someone, day, count: 99 });
    expect(friends.length).toBeGreaterThan(0);
    expect(friends).not.toContain(someone);
    const ends = new Set(tiesOf(someone, day).map((tie) => (tie.a === someone ? tie.b : tie.a)));
    for (const key of friends) expect(ends.has(key)).toBe(true);
  });

  it("is stable as the town grows", () => {
    const before = pickPeople("grow", { from: town, count: 99 });
    const after = pickPeople("grow", { from: [...town, { key: "walker:newcomer" }], count: 99 }).filter((k) => k !== "walker:newcomer");
    expect(after).toEqual(before);
  });
});
