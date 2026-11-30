// The people of the generated districts (src/game/district-cast.js): dealt the same for everyone, from the pool,
// adult, standing where they can be walked to, speaking within the voice rules, and frozen once released.
import { describe, expect, it } from "vitest";
import { CITIZEN_POOL, citizenParams } from "@/game/citizens";
import { CAST_CONTENT, CAST_EPOCH, STANDS, castDate, castStands, dealCast } from "@/game/district-cast";
import { DISTRICTS, allDistricts, ownDistrict, districtObstacles, districtRoute, gateSpawn, insideDistrict, standable } from "@/game/district-layout";
import { generateDistrict } from "@/game/district-generate";
import { legClearance } from "@/game/town-path";
import { bearingPoint } from "@/game/town-layout";
import { era } from "@/chronicle/content";
import { MAX_LINE_LENGTH, voiceProblems } from "@/dialogue/voice";
import { CHATTER_TAGS, speak } from "@/dialogue/engine";
import { LINE_BATCHES, laterWords, localWords } from "@/people/local-lines";
import { allLocals, districtPeople, localKey, personByKey } from "@/people/registry";
import { allProvinces } from "@/lib/world";
import released from "./fixtures/generated-casts.json";

// Every built-in province and the season's fair have hand-made districts; a monthly arrival is still generated, so
// the generated plan is checked on one (a terrain no one has published, never in the game).
const ARRIVAL = { assetId: "gingerbread-terrain-000000", title: "Gingerbread", name: "Gingerbread Gully", slotIndex: 0 };
const november = { now: new Date(Date.UTC(2026, 10, 8)), extras: [ARRIVAL] };
const generated = allDistricts(november).filter((d) => d.generated);
const provinceOf = (id) => allProvinces(november).find((p) => p.id === id);

describe("a generated district's cast", () => {
  it("fills every stand in order, the required ones always", () => {
    // Every province without a hand-made district (a frontier province leaves as its own lands).
    expect(generated.length).toBe(allProvinces(november).filter((p) => !ownDistrict(p.id)).length);
    expect(generated.length).toBeGreaterThan(0);
    const required = STANDS.filter((s) => !s.extra).map((s) => s.id);
    for (const district of generated) {
      const ids = district.residents.map((r) => r.id);
      expect(ids.slice(0, required.length), district.id).toEqual(required);
      expect(STANDS.map((s) => s.id).filter((id) => ids.includes(id)), district.id).toEqual(ids);
    }
  });

  it("is joined to the frozen plan without moving it", () => {
    for (const district of generated) {
      const plan = generateDistrict(provinceOf(district.id));
      expect(plan.residents).toEqual([]);
      const { residents: _residents, buildings, ...rest } = district;
      const { residents: _none, buildings: planBuildings, ...planRest } = plan;
      expect(rest, district.id).toEqual(planRest);
      const unkept = ({ keeper: _keeper, ...b }) => b;
      expect(buildings.map(unkept)).toEqual(planBuildings.map(unkept));
      expect(buildings.find((b) => b.id === "kiosk").keeper).toBe("keeper-kiosk");
    }
  });

  it("is dealt the same every time, as of the province's cast date", () => {
    for (const district of generated) {
      const province = provinceOf(district.id);
      expect(castDate(province)).toBe(CAST_EPOCH);
      expect(dealCast(province, castStands(district))).toEqual(dealCast(province, castStands(district)));
    }
  });

  it("never changes when the lists grow after its cast date", () => {
    const later = (list, items) => [...list, era("2027-06-01", items)];
    const grown = {
      ...CAST_CONTENT,
      BODIES: later(CAST_CONTENT.BODIES, ["lifeguard-321302"]),
      FIRST_NAMES: later(CAST_CONTENT.FIRST_NAMES, [["Zelda", "f"], ["Barnaby", "m"]]),
      SURNAMES: later(CAST_CONTENT.SURNAMES, ["Newcombe"]),
      VOICES: later(CAST_CONTENT.VOICES, ["poet"]),
    };
    for (const district of generated) {
      const province = provinceOf(district.id);
      expect(dealCast(province, castStands(district), grown), district.id).toEqual(dealCast(province, castStands(district)));
    }
  });

  it("gives no two people in a district the same first name", () => {
    for (const district of generated) {
      const names = district.residents.map((r) => r.first);
      expect(new Set(names).size, district.id).toBe(names.length);
    }
  });

  it("is built from the pool, adult, with the pool's own knobs untouched", () => {
    for (const district of generated) {
      for (const person of districtPeople(district)) {
        expect(CITIZEN_POOL.some((c) => c.id === person.id), person.key).toBe(true);
        for (const [knob, value] of Object.entries(citizenParams(person.id))) expect(person.params[knob], `${person.key}.${knob}`).toBe(value);
        expect(person.params.age, person.key).toBe("adult");
      }
    }
  });
});

describe("where they stand", () => {
  it("is somewhere they can stand, inside the fence and dry, clear of everything else", () => {
    for (const district of generated) {
      for (const resident of district.residents) {
        const others = districtObstacles({ ...district, residents: district.residents.filter((r) => r !== resident) });
        expect(standable(district, resident, others), `${district.id} ${resident.id}`).toBe(true);
      }
    }
  });

  it("can be walked up to from every gate", () => {
    for (const district of generated) {
      const obstacles = districtObstacles(district);
      for (const resident of district.residents) {
        const front = bearingPoint(resident.ry, 0.38 + district.citizenRadius + 0.4);
        const at = { x: resident.x + front.x, z: resident.z + front.z };
        expect(standable(district, at, obstacles), `${district.id} in front of ${resident.id}`).toBe(true);
        for (const gate of district.gates) {
          let here = gateSpawn(district, gate);
          for (const next of districtRoute(district, here, at, obstacles)) {
            expect(legClearance(here, next, obstacles, district.citizenRadius), `${district.id} ${gate.side} to ${resident.id}`).toBeGreaterThanOrEqual(-1e-6);
            expect(insideDistrict(district, next)).toBe(true);
            here = next;
          }
          expect(here).toEqual(at);
        }
      }
    }
  });

  it("stands the custodian just off the landmark, however big it is", () => {
    for (const district of generated) {
      const custodian = district.residents.find((r) => r.role === "custodian");
      const ground = Math.max(district.landmark.reach, district.landmark.pedestal?.r || 0);
      expect(Math.hypot(custodian.x - district.landmark.x, custodian.z - district.landmark.z), district.id).toBeCloseTo(ground + 3, 1);
    }
  });
});

describe("in the people registry", () => {
  it("is found under stable local keys, with role and name", () => {
    const keys = new Set(allLocals(november).map((p) => p.key));
    for (const district of generated) {
      for (const resident of district.residents) {
        const key = localKey(district.id, resident.id);
        expect(keys.has(key), key).toBe(true);
        const person = allLocals(november).find((p) => p.key === key);
        expect(person).toMatchObject({ kind: "local", role: resident.role, displayName: `${resident.first} ${resident.last}` });
      }
    }
    // A frontier province is in the world every day, so personByKey finds its people with no date.
    expect(personByKey("local:cinder-parish:greeter")?.role).toBe("greeter");
  });

  it("speaks clean template lines, within the voice rules", () => {
    for (const district of generated) {
      for (const person of districtPeople(district)) {
        expect(voiceProblems(person, (key) => person.lines[key]), person.key).toEqual([]);
        // Their first three, then what each later batch gives them (LINE_BATCHES in src/people/local-lines.js).
        expect(person.quips.length, person.key).toBe(3 + LINE_BATCHES.reduce((sum, batch) => sum + batch.each, 0));
        expect(person.topical.length, person.key).toBe(LINE_BATCHES.reduce((sum, batch) => sum + batch.topicalEach, 0));
        expect(new Set(person.topical.map(([tag]) => tag)).size, person.key).toBe(person.topical.length);
        for (const [tag] of person.topical) expect(CHATTER_TAGS, `${person.key} ${tag}`).toContain(tag);
        expect(person).toMatchObject({ clean: true, cheeky: null });
        for (const text of Object.values(person.lines)) {
          expect(text).not.toMatch(/\{\w+\}/);
          expect(text.length).toBeLessThanOrEqual(MAX_LINE_LENGTH);
        }
      }
    }
  });

  it("gains later lines without moving any it had, old provinces and new alike", () => {
    const resident = generated[0].residents.find((row) => row.generated);
    const before = localWords(generated[0].id, resident, { day: "2026-11-22" });
    const after = localWords(generated[0].id, resident, { day: LINE_BATCHES[0].since });
    // Before a batch's day, nothing from it; on it, the first three stay first and unchanged.
    expect(before.quips).toHaveLength(3);
    expect(after.quips.slice(0, 3)).toEqual(before.quips);
    for (const key of before.quips) expect(after.lines[key]).toBe(before.lines[key]);
    // A batch added later leaves every earlier batch's picks where they are.
    const grown = [...LINE_BATCHES, { since: "2099-01-01", each: 2, topicalEach: 1, lines: { local: ["One.", "Two.", "Three."] }, topical: { local: [["weather:fog", "Fog."], ["weather:snow", "Snow."], ["weather:heat", "Heat."]] } }];
    // Never a tag the person already has from an earlier batch.
    const later = laterWords(generated[0].id, resident, { batches: grown, day: "9999-12-31" });
    expect(later.quips.length).toBeGreaterThan(laterWords(generated[0].id, resident, { batches: grown }).quips.length);
    const now = laterWords(generated[0].id, resident, { day: "9999-12-31" });
    expect(later.quips.slice(0, now.quips.length)).toEqual(now.quips);
    expect(later.topical.slice(0, now.topical.length)).toEqual(now.topical);
    expect(new Set(later.topical.map(([tag]) => tag)).size).toBe(later.topical.length);
    // A province cast long after the epoch gets them too.
    for (const district of generated) for (const person of districtPeople(district)) expect(person.quips.length, person.key).toBeGreaterThan(3);
  });

  it("speaks through the one dialogue engine, under their own name", () => {
    const person = personByKey("local:cinder-parish:greeter");
    const said = speak({ person, tags: new Set(), memory: {}, seed: "test", today: "2026-11-08" });
    expect(person.quips).toContain(said.key);
    expect(said).toMatchObject({ text: person.lines[said.key], name: person.displayName, source: "everyday" });
  });
});

// A released cast is frozen (docs/province-continuity.md, decision 2): changing one means re-recording this on
// purpose, never by accident.
describe("the released casts", () => {
  it("are exactly who they were on release", () => {
    // The record is frozen: a province whose district has since been made by hand (src/game/districts/) keeps
    // every person in it, the same person (id, role, body, name, voice); only where they stand may change.
    const all = allDistricts(november);
    const person = ({ id, role, asset, first, last, voice }) => ({ id, role, asset, name: `${first} ${last}`, voice });
    for (const [id, cast] of Object.entries(released)) {
      const district = all.find((d) => d.id === id);
      expect(district, id).toBeTruthy();
      if (district.generated) expect(district.residents.map((r) => ({ ...person(r), x: r.x, z: r.z })), id).toEqual(cast);
      else expect(district.residents.filter((r) => r.generated).map(person), id).toEqual(cast.map(({ x: _x, z: _z, ...who }) => who));
    }
    // Every generated province (but the fair, whose cast changes with the season, and the sample arrival) is in the record.
    for (const d of generated.filter((d) => !/-fair-/.test(d.id) && d.id !== `x-${ARRIVAL.assetId}`)) expect(released[d.id], d.id).toBeTruthy();
  });
});