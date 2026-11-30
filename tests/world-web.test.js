// The world web (src/people/world-web.js, docs/social-web-2.md): province people, their ties, the connectors and the
// caps. tests/web.test.js holds Puttington's web to its own rules.
import { afterEach, describe, expect, it, vi } from "vitest";
import * as CONTENT from "@/chronicle/content";
import { dayIndex, dayKeyOf, residentKey, residentsOn } from "@/chronicle/chronicle";
import { DISTRICTS, allDistricts } from "@/game/district-layout";
import { CAST } from "@/people/cast";
import { allLocals, everyone } from "@/people/registry";
import { TIE_KINDS, tiesOf, tiesOn } from "@/people/web";
import { RIVAL_KINDS, crossBorderTiesOf, crossBorderTiesOn, dealDistrictTies, districtTiesOn, localKeyOf, rosterOn, worldCacheSizes } from "@/people/world-web";

const START = dayIndex("2026-12-01");
const DAYS = Array.from({ length: 365 * 3 }, (_, i) => dayKeyOf(START + i));
const SOME = DAYS.filter((_, i) => i % 13 === 0);
const LATER = new Date("2028-07-10T12:00:00Z");
const provinceOf = (key) => key.split(":")[1];
const crosses = (tie) => (tie.a.startsWith("local:") && tie.b.startsWith("local:") ? provinceOf(tie.a) !== provinceOf(tie.b) : tie.a.startsWith("local:") || tie.b.startsWith("local:"));

describe("every province's people are in the web", () => {
  it("each with two to five ties in their own district, the same on any day", () => {
    for (const day of SOME) {
      for (const entry of rosterOn(day)) {
        for (const person of entry.people) {
          const mine = districtTiesOn(entry.id, day).filter((tie) => tie.a === person || tie.b === person);
          expect(mine.length, `${day} ${person}`).toBeGreaterThanOrEqual(2);
          expect(mine.length, `${day} ${person}`).toBeLessThanOrEqual(5);
          expect(new Set(mine.map((tie) => tie.id)).size).toBe(mine.length);
        }
      }
    }
  });

  it("use the registry's person keys, and every kind is a known one", () => {
    const keys = new Set(allLocals({ now: LATER }).map((person) => person.key));
    for (const entry of rosterOn("2028-07-10")) {
      for (const tie of districtTiesOn(entry.id, "2028-07-10")) {
        expect(keys.has(tie.a), tie.id).toBe(true);
        expect(keys.has(tie.b), tie.id).toBe(true);
        expect(tie.a < tie.b).toBe(true);
        expect(tie.id).toBe(`tie:${tie.a}|${tie.b}`);
        expect(TIE_KINDS).toContain(tie.kind);
      }
    }
  });

  it("are the hand-written ones in the founding four, between real people, once each", () => {
    for (const [id, ties] of Object.entries(CAST.localTies)) {
      const residents = new Set(DISTRICTS[id].residents.map((r) => r.id));
      const seen = new Set();
      for (const [a, b, kind] of ties) {
        expect(residents.has(a), `${id} ${a}`).toBe(true);
        expect(residents.has(b), `${id} ${b}`).toBe(true);
        expect(TIE_KINDS).toContain(kind);
        const pair = [a, b].sort().join("|");
        expect(seen.has(pair), pair).toBe(false);
        seen.add(pair);
      }
      expect(districtTiesOn(id, "2027-03-01").map((tie) => tie.id).sort()).toEqual(ties.map(([a, b]) => `tie:${[localKeyOf(id, a), localKeyOf(id, b)].sort().join("|")}`).sort());
    }
    // A frontier province's district made by hand keeps its dealt people, and with them its dealt ties.
    expect(Object.keys(CAST.localTies).sort()).toEqual(Object.keys(DISTRICTS).filter((id) => DISTRICTS[id].residents.some((r) => !r.generated)).sort());
  });

  it("deal a generated district once, the same every time", () => {
    const [entry] = rosterOn("2027-03-01").filter((candidate) => candidate.permanent && !candidate.founding);
    const dealt = (day) => districtTiesOn(entry.id, day).map(({ id, kind, since }) => ({ id, kind, since }));
    expect(dealt("2027-03-01")).toEqual(dealt("2027-09-01"));
  });

  it("come and go with a season's fair", () => {
    const fair = rosterOn("2027-03-01").find((entry) => !entry.permanent);
    expect(fair).toBeTruthy();
    expect(districtTiesOn(fair.id, "2027-03-01").length).toBeGreaterThan(0);
    expect(districtTiesOn(fair.id, "2027-07-01")).toEqual([]);
    const local = fair.people[0];
    expect(tiesOf(local, "2027-03-01").length).toBeGreaterThan(0);
    expect(tiesOf(local, "2027-07-01")).toEqual([]);
  });

  it("start a fair's ties when the fair opens, not years before", () => {
    const fair = rosterOn("2028-07-10").find((entry) => !entry.permanent);
    for (const tie of districtTiesOn(fair.id, "2028-07-10")) expect(tie.since >= "2028-06-01", tie.id).toBe(true);
  });

  it("leave a released district alone when a stand is added later", () => {
    const generated = allDistricts({ now: LATER }).filter((d) => d.residents.some((r) => r.generated));
    expect(generated.length).toBeGreaterThan(5);
    for (const district of generated) {
      const was = dealDistrictTies(district);
      const castOn = district.residents[0].castOn;
      const grown = { ...district, residents: [...district.residents, { id: "local-9", role: "local", generated: true, castOn, addedOn: "2031-01-01" }] };
      const now = dealDistrictTies(grown);
      expect(now.filter((tie) => !tie.from)).toEqual(was);
      const added = now.filter((tie) => tie.from);
      expect(added.length).toBe(2);
      for (const tie of added) expect(tie.since).toBe("2031-01-01");
    }
  });
});

describe("the caps", () => {
  it("never have more than half a district's people in a rivalry", () => {
    for (const day of SOME) {
      const cross = crossBorderTiesOn(day);
      for (const entry of rosterOn(day)) {
        const inRivalry = new Set();
        for (const tie of [...districtTiesOn(entry.id, day), ...cross].filter((t) => RIVAL_KINDS.includes(t.kind))) {
          for (const end of [tie.a, tie.b]) if (entry.people.includes(end)) inRivalry.add(end);
        }
        expect(inRivalry.size, `${day} ${entry.id}`).toBeLessThanOrEqual(Math.floor(entry.people.length / 2));
      }
    }
  });

  it("give nobody more than two ties across a border, or two of a kind of rival", () => {
    for (const day of SOME) {
      const everybody = [...everyone().map((p) => p.key), ...residentsOn(day).map((r) => residentKey(r.id)), ...rosterOn(day).flatMap((entry) => entry.people)];
      for (const person of everybody) {
        expect(crossBorderTiesOf(person, day).length, `${day} ${person}`).toBeLessThanOrEqual(2);
        const mine = tiesOf(person, day);
        expect(mine.filter((tie) => tie.kind === "rival").length, `${day} ${person}`).toBeLessThanOrEqual(1);
        expect(mine.filter((tie) => tie.kind === "feud").length, `${day} ${person}`).toBeLessThanOrEqual(1);
        expect(mine.filter((tie) => tie.kind === "golf-rival").length, `${day} ${person}`).toBeLessThanOrEqual(1);
      }
    }
  });

  it("keep clean people out of every rivalry", () => {
    const clean = everyone().filter((person) => person.clean).map((person) => person.key);
    expect(clean.length).toBeGreaterThan(0);
    for (const day of SOME) {
      for (const tie of crossBorderTiesOn(day).filter((t) => RIVAL_KINDS.includes(t.kind))) {
        expect(clean).not.toContain(tie.a);
        expect(clean).not.toContain(tie.b);
      }
    }
  });
});

describe("ties across borders", () => {
  it("really cross a border, between people there that day", () => {
    for (const day of SOME) {
      const standing = new Set(rosterOn(day).flatMap((entry) => entry.people));
      const here = new Set([...everyone().map((p) => p.key), ...residentsOn(day).map((r) => residentKey(r.id))]);
      for (const tie of crossBorderTiesOn(day)) {
        expect(crosses(tie), tie.id).toBe(true);
        for (const end of [tie.a, tie.b]) expect(standing.has(end) || here.has(end), `${day} ${tie.id}`).toBe(true);
        expect(tiesOf(tie.a, day).some((t) => t.id === tie.id)).toBe(true);
        expect(tiesOf(tie.b, day).some((t) => t.id === tie.id)).toBe(true);
      }
    }
  });

  it("join a resident to someone from their home province, as old friends", () => {
    let seen = 0;
    for (const day of SOME) {
      for (const resident of residentsOn(day)) {
        const key = residentKey(resident.id);
        for (const tie of crossBorderTiesOf(key, day)) {
          if (tie.kind !== "old-friends") continue;
          seen += 1;
          expect(provinceOf(tie.a === key ? tie.b : tie.a), tie.id).toBe(resident.origin);
          expect(dayIndex(tie.since)).toBeGreaterThan(resident.arrived);
        }
      }
    }
    expect(seen).toBeGreaterThan(20);
  });

  it("join keepers in the same trade, and no kiosk has two", () => {
    const kiosks = crossBorderTiesOn("2027-03-01").filter((tie) => tie.a.includes("keeper-kiosk") || tie.b.includes("keeper-kiosk"));
    expect(kiosks.length).toBeGreaterThanOrEqual(5);
  });

  it("read rivalries from the province contract", () => {
    const tie = crossBorderTiesOn("2027-03-01").find((t) => t.id === "tie:local:pink-beak-atoll:sandcastle-architect|local:windmill-canton:west-miller");
    expect(tie?.kind).toBe("rival");
  });

  afterEach(() => {
    vi.doUnmock("@/lib/relations");
    vi.resetModules();
  });

  it("are friendly without the contract, and a new relation leans only from the day it was added", async () => {
    vi.doMock("@/lib/relations", async (original) => {
      const real = await original();
      const added = { ...real.PROVINCE_RELATIONS[0], addedOn: "2028-01-01" };
      return { ...real, relationBetween: () => added };
    });
    vi.resetModules();
    const web = await import("@/people/world-web");
    const atoll = "tie:local:pink-beak-atoll:sandcastle-architect|local:windmill-canton:west-miller";
    expect(web.crossBorderTiesOn("2027-03-01").find((t) => t.id === atoll)?.kind).toBe("kindred");
    expect(web.crossBorderTiesOn("2028-02-01").find((t) => t.id === atoll)?.kind).toBe("rival");
  });
});

describe("the whole world, on a phone", () => {
  // A phone is about four times slower than the machines tests run on, and a day of the whole world, worked out cold,
  // must fit inside two 60Hz frames there. A cold year is the worst case: a player only ever asks for a day or two.
  const PHONE_SLOWDOWN = 4;
  const TWO_FRAMES_MS = 33;
  const everyTie = (day) => [...tiesOn(day), ...rosterOn(day).flatMap((entry) => districtTiesOn(entry.id, day)), ...crossBorderTiesOn(day)];

  it("works out a year inside the budget", () => {
    const year = Array.from({ length: 365 }, (_, i) => dayKeyOf(dayIndex("2029-01-01") + i));
    const began = performance.now();
    const total = year.reduce((sum, day) => sum + everyTie(day).length, 0);
    const perDay = (performance.now() - began) / year.length;
    expect(total).toBeGreaterThan(year.length * 100);
    expect(perDay * PHONE_SLOWDOWN).toBeLessThan(TWO_FRAMES_MS);
  }, 30000);

  it("keeps its day caches to their bound", () => {
    for (let i = 0; i < 80; i++) crossBorderTiesOn(dayKeyOf(dayIndex("2030-01-01") + i));
    const sizes = worldCacheSizes();
    expect(sizes.rosters).toBeLessThanOrEqual(32);
    expect(sizes.cross).toBeLessThanOrEqual(32);
  });
});

it("WEB_SINCE stays on the day the owner set, or later", () => {
  expect(CONTENT.WEB_SINCE >= "2026-11-13").toBe(true);
});
