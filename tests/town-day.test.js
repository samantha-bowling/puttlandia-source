import { describe, expect, it } from "vitest";
import { TOWN, homeSpots, placedModels, townBallSpot, villagePieces } from "@/game/town-layout";
import { CHRONICLE_EPOCH, itemsOn, SLOTS } from "@/chronicle/content";
import { dayIndex, dayKeyOf, gazetteOn, residentsOn } from "@/chronicle/chronicle";
import { HOMES, LANDMARKS, PLACES } from "@/chronicle/words";
import { MAX_LINE_LENGTH, voiceProblems } from "@/dialogue/voice";
import { homeOfPlace, townDay } from "@/lib/town-day";
import { tappableHomes } from "@/people/registry";

const START = dayIndex(CHRONICLE_EPOCH);
const DAYS = Array.from({ length: 240 }, (_, i) => dayKeyOf(START + i));

describe("the Chronicle's homes in the village", () => {
  it("stand in the village, single storey, with a place for every slot that is not a flat", () => {
    const village = new Set(TOWN.village.filter((spot) => spot.kind === "home").map((spot) => spot.id));
    for (const id of Object.keys(TOWN.chronicleHomes)) {
      expect(village.has(id), id).toBe(true);
      expect(HOMES[id]?.name, id).toBeTruthy();
    }
    for (const slot of itemsOn(SLOTS, "9999-12-31")) {
      expect(PLACES[slot.place], slot.id).toBeTruthy();
      if (!slot.place.startsWith("flat")) expect(homeOfPlace(slot.place), slot.id).toBeTruthy();
    }
    expect(tappableHomes().map((h) => h.id).sort()).toEqual(homeSpots().map((h) => h.id).sort());
  });

  it("put a van and a sign down only where they are asked for, and every one of them in the footprint test", () => {
    expect(villagePieces().filter((p) => p.kind === "van" || p.kind === "sign")).toEqual([]);
    expect(villagePieces({ chronicle: { vans: ["lodging-house"], vacant: [] } }).filter((p) => p.kind === "van").map((p) => p.id)).toEqual(["lodging-house:van"]);
    const all = placedModels().filter((m) => m.kind === "van" || m.kind === "sign").map((m) => m.id).sort();
    const expected = Object.entries(TOWN.chronicleHomes).flatMap(([id, home]) => [home.van && `${id}:van`, home.sign && `${id}:sign`].filter(Boolean)).sort();
    expect(all).toEqual(expected);
  });
});

describe("Puttington on a day", () => {
  it("is the same every time it is asked for", () => {
    expect(townDay("2027-01-10")).toBe(townDay("2027-01-10"));
    expect(townDay("2027-01-10").residents).toEqual(residentsOn("2027-01-10"));
    expect(townDay("2027-01-10").ball).toEqual(townBallSpot("2027-01-10"));
  });

  it("parks a van outside a home on the day someone moves in, and only then", () => {
    let vans = 0;
    for (const day of DAYS) {
      const town = townDay(day);
      const arriving = gazetteOn(day).comings.filter((item) => item.kind === "arrival").map((item) => item.id);
      for (const id of town.chronicle.vans) {
        vans += 1;
        expect(town.homes[id].movingIn.some((r) => arriving.includes(r.id)), `${day} ${id}`).toBe(true);
      }
    }
    expect(vans).toBeGreaterThan(20);
  });

  it("puts the sign up while a home with one stands empty, and says so in the Notices", () => {
    let empty = 0;
    for (const day of DAYS) {
      const town = townDay(day);
      for (const [id, home] of Object.entries(town.homes)) {
        expect(home.vacant, `${day} ${id}`).toBe(home.occupants.length === 0);
        expect(town.chronicle.vacant.includes(id)).toBe(home.vacant);
        const notice = town.paper.notices.some((n) => n.kind === "vacant" && n.id === id);
        expect(notice, `${day} ${id}`).toBe(home.vacant && Boolean(TOWN.chronicleHomes[id].sign));
        if (home.vacant && TOWN.chronicleHomes[id].sign) empty += 1;
      }
    }
    expect(empty).toBeGreaterThan(0);
  });

  // Owner, 2026-11-29: the notice never says where the golden ball is (it used to name the attraction it was lost by).
  it("prints the golden ball as lost every day, without saying where", () => {
    for (const landmark of TOWN.landmarks.filter((l) => l.stop !== false)) expect(LANDMARKS[landmark.id], landmark.id).toBeTruthy();
    for (const day of DAYS.slice(0, 30)) {
      const notice = townDay(day).paper.notices[0];
      expect(notice.kind).toBe("lostBall");
      expect(notice.text).toMatch(/^Lost:/);
      expect(notice.text).not.toContain(LANDMARKS[townBallSpot(day).landmark]);
    }
  });

  it("dedicates a bench the day after an obituary", () => {
    const year = Array.from({ length: 365 }, (_, i) => dayKeyOf(START + i));
    const died = year.find((day) => gazetteOn(day).memoriam.length);
    expect(died).toBeTruthy();
    const name = gazetteOn(died).memoriam[0].name;
    const next = townDay(dayKeyOf(dayIndex(died) + 1)).paper.notices.find((n) => n.kind === "plaque");
    expect(next?.text).toContain(name);
    expect(townDay(died).paper.notices.some((n) => n.kind === "plaque" && n.text.includes(name))).toBe(false);
  });

  it("gives every Chronicle home something to say, in the voice, empty or not", () => {
    for (const day of DAYS.filter((_, i) => i % 4 === 0)) {
      for (const voice of townDay(day).voices) {
        expect(voice.key).toBe(`home:${voice.id}`);
        expect(voice.quips.length + voice.topical.length).toBeGreaterThan(0);
        expect(voiceProblems(voice, (key) => voice.lines[key])).toEqual([]);
        for (const text of Object.values(voice.lines)) {
          expect(text).not.toMatch(/\{\w+\}/);
          expect(text.length).toBeLessThanOrEqual(MAX_LINE_LENGTH);
        }
      }
    }
  });
});
