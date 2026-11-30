import { describe, expect, it } from "vitest";
import { CITIZEN_POOL, citizenParams } from "@/game/citizens";
import { DISTRICTS } from "@/game/district-layout";
import { ATOLL } from "@/game/districts/pink-beak-atoll";
import { CHATTER_TAGS, sanitizeChatter, speak } from "@/dialogue/engine";
import { voiceProblems } from "@/dialogue/voice";
import { CAST } from "@/people/cast";
import { allLocals, districtPeople, everyone, localKey, personByKey } from "@/people/registry";
import { TRANSLATIONS } from "@/lib/strings";

// The locals of the walkable districts: one registry, one dialogue engine, the same rules as Puttington.

const en = (key) => TRANSLATIONS.en[key];

describe("district locals in the people registry", () => {
  it("has words for every resident who stands in a district, and none for anyone who does not", () => {
    for (const district of Object.values(DISTRICTS)) {
      // A frontier province's people were dealt for its generated plan and speak its template lines
      // (src/people/local-lines.js); only hand-cast people have words in the cast.
      expect(Object.keys(CAST.locals[district.id] || {}).sort(), district.id).toEqual(district.residents.filter((r) => !r.generated).map((r) => r.id).sort());
    }
    expect(Object.keys(CAST.locals).every((id) => DISTRICTS[id])).toBe(true);
  });

  it("keys each local by district and resident, stably, apart from everyone in Puttington", () => {
    const locals = districtPeople(ATOLL);
    expect(locals.map((p) => p.key).slice(0, 2)).toEqual(["local:pink-beak-atoll:swimmer", "local:pink-beak-atoll:lifeguard"]);
    expect(locals.map((p) => p.key)).toContain("local:pink-beak-atoll:tribunal-clerk");
    expect(personByKey("local:lunar-dairy:herd-singer")?.name).toBe("localHerdSinger");
    expect(districtPeople(ATOLL).map((p) => p.key)).toEqual(locals.map((p) => p.key));
    const town = new Set(everyone().map((p) => p.key));
    for (const person of allLocals()) {
      expect(town.has(person.key)).toBe(false);
      expect(personByKey(person.key)?.resident).toBe(person.resident);
    }
    expect(localKey("pink-beak-atoll", "swimmer")).toBe("local:pink-beak-atoll:swimmer");
    // The device's chatter store keeps their keys.
    const memory = Object.fromEntries(allLocals().map((p) => [p.key, { cycle: 1, heard: [], last: null, topical: {} }]));
    expect(Object.keys(sanitizeChatter(memory))).toEqual(Object.keys(memory));
  });

  it("builds each local from the pool, grown, with the district's colours on top", () => {
    for (const person of allLocals()) {
      expect(CITIZEN_POOL.some((c) => c.id === person.id), person.key).toBe(true);
      for (const [knob, value] of Object.entries(citizenParams(person.id))) expect(person.params[knob], `${person.key}.${knob}`).toBe(value);
      // Grown: adult, or old (the owner, 2026-11-24: people who shared a body given their own faces).
      expect(["adult", "old"], person.key).toContain(person.params.age);
    }
    const swimmer = personByKey("local:pink-beak-atoll:swimmer");
    expect(swimmer.params.suitAccent).toBe(ATOLL.residents.find((r) => r.id === "swimmer").params.suitAccent);
    expect(swimmer).toMatchObject({ x: 6, z: -1.2 });
  });

  // A generated district's locals speak template lines (src/people/local-lines.js), carried as `lines`;
  // everyone else's are string keys in src/lib/strings.js.
  it("keeps the voice rules, with real tags and lines that exist", () => {
    const text = (person) => (key) => person.lines?.[key] ?? en(key);
    expect(allLocals().flatMap((person) => voiceProblems(person, text(person)))).toEqual([]);
    for (const person of allLocals()) {
      expect(person.quips.length, person.key).toBeGreaterThan(0);
      for (const [tag] of person.topical) expect(CHATTER_TAGS, `${person.key} ${tag}`).toContain(tag);
      for (const key of [...person.quips, ...person.topical.map(([, k]) => k)]) {
        expect(text(person)(key), key).toBeTruthy();
      }
      if (!DISTRICTS[person.district]) expect(person.lines, `${person.key} is generated`).toBeTruthy();
    }
  });

  it("finds the generated districts' locals too, without changing the hand-made districts' keys", () => {
    const keys = allLocals().map((p) => p.key);
    expect(keys.slice(0, 2)).toEqual(["local:pink-beak-atoll:swimmer", "local:pink-beak-atoll:lifeguard"]);
    expect(keys.some((key) => key.startsWith("local:cinder-parish:"))).toBe(true);
  });

  it("speaks through the dialogue engine: topical once a day, then the rotation without repeats", () => {
    const person = personByKey("local:pink-beak-atoll:lifeguard");
    const tags = new Set(["time:morning"]);
    let memory = {};
    const said = [];
    for (let i = 0; i < 4; i++) {
      const line = speak({ person, tags, memory, seed: "test", today: "2026-11-08", translate: en });
      said.push(line);
      memory = line.memory;
    }
    expect(said[0]).toMatchObject({ key: "quipLifeguardMorning", source: "topical", name: "Lifeguard" });
    expect(said.slice(1).map((l) => l.source)).toEqual(["everyday", "everyday", "everyday"]);
    expect(new Set(said.slice(1).map((l) => l.key))).toEqual(new Set(person.quips));
    expect(Object.keys(memory)).toEqual([person.key]);
    // An offer addressed to a local is said first, like anyone's.
    const offered = speak({ person, tags, memory, offers: [{ id: "x", to: person.key, text: "Ahoy." }] });
    expect(offered).toMatchObject({ text: "Ahoy.", source: "offer" });
  });
});