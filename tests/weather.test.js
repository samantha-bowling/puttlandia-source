import { describe, expect, it } from "vitest";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { THREE_MODULE_URL } from "@/game/cdn";
import { createWeatherFx, sceneTint } from "@/game/weather-fx";
import { BAND_OF, EVENTS, KINDS, LOOKS, MAX_DOWNPOURS, MAX_SOFT_RUN, STRETCH, WHIMSY_GAP, frontAt, weatherAfter, weatherLabel, weatherOn } from "@/weather/weather";
import { EVENT_SAYINGS, FORECAST, MAP_EVENT_LINES, MAP_LINES, OBSERVED, SAYINGS, STORIES, mapLine, weatherReport, weatherSaying } from "@/weather/words";
import { MAX_LINE_LENGTH, blockedWords } from "@/dialogue/voice";
import { TRANSLATIONS } from "@/lib/strings";
import { townDay } from "@/lib/town-day";
import { townResidents } from "@/people/registry";

const THREE = await import(pathToFileURL(resolve("public", `.${THREE_MODULE_URL}`)).href);

const DAY_MS = 86400000;
const START = Date.UTC(2026, 10, 1) / DAY_MS;
const key = (d) => new Date(d * DAY_MS).toISOString().slice(0, 10);
const YEARS = Array.from({ length: 731 }, (_, i) => weatherOn(key(START + i)));

describe("the weather", () => {
  it("is the same for everyone on the same day", () => {
    expect(weatherOn("2027-02-14")).toEqual(weatherOn("2027-02-14"));
    expect(weatherAfter("2027-02-13")).toEqual(weatherOn("2027-02-14"));
  });

  it("is always a known kind, with a look", () => {
    for (const w of YEARS) {
      expect(KINDS).toContain(w.kind);
      expect(w.look.kind).toBe(w.kind);
      if (w.event) expect(EVENTS).toContain(w.event);
    }
  });

  it("keeps to its seasons: snow in the frost, haze in summer", () => {
    for (const w of YEARS) {
      if (w.kind === "snow") expect(w.season, w.day).toBe("frost");
      if (w.kind === "heat") expect(w.season, w.day).toBe("summer");
    }
    for (const kind of KINDS) expect(YEARS.some((w) => w.kind === kind), kind).toBe(true);
  });

  // Owner, 2026-11-17: people don't putt in bad weather, so it is mostly fine and bad weather never lasts.
  it("is mostly fine: about three days in five, grey about one in five, wet fewer than one in six", () => {
    const share = (band) => YEARS.filter((w) => BAND_OF[w.kind] === band).length / YEARS.length;
    expect(share("fine")).toBeGreaterThan(0.55);
    expect(share("soft")).toBeGreaterThan(0.15);
    expect(share("soft")).toBeLessThan(0.3);
    expect(share("wet")).toBeGreaterThan(0.08);
    expect(share("wet")).toBeLessThan(0.18);
    for (const kind of KINDS) expect(BAND_OF[kind], kind).toBeTruthy();
  });

  it("never rains two days running, and the day after rain is fine", () => {
    for (let i = 1; i < YEARS.length; i += 1) {
      if (BAND_OF[YEARS[i - 1].kind] === "wet") expect(BAND_OF[YEARS[i].kind], YEARS[i].day).toBe("fine");
    }
  });

  it("is never grey more than two days in a row", () => {
    let run = 0;
    for (const w of YEARS) {
      run = BAND_OF[w.kind] === "soft" ? run + 1 : 0;
      expect(run, w.day).toBeLessThanOrEqual(MAX_SOFT_RUN);
    }
  });

  it("pours at most twice in a four-week stretch", () => {
    const stretches = new Map();
    for (const w of YEARS) {
      if (w.kind !== "downpour") continue;
      const stretch = Math.floor(Date.parse(`${w.day}T00:00:00Z`) / DAY_MS / STRETCH);
      stretches.set(stretch, (stretches.get(stretch) || 0) + 1);
    }
    for (const n of stretches.values()) expect(n).toBeLessThanOrEqual(MAX_DOWNPOURS);
    expect(stretches.size).toBeGreaterThan(0);
  });

  it("brings a rainbow after rain now and then, and keeps the Lost Windmill rare (about twice a year)", () => {
    const count = (event) => YEARS.filter((w) => w.event === event).length / 2;
    expect(count("rainbow")).toBeGreaterThanOrEqual(2);
    expect(count("lostWindmill")).toBeGreaterThanOrEqual(1);
    expect(count("lostWindmill")).toBeLessThanOrEqual(3);
    // Never two Lost Windmills in one four-week stretch.
    const stretches = YEARS.filter((w) => w.event === "lostWindmill").map((w) => Math.floor(Date.parse(`${w.day}T00:00:00Z`) / DAY_MS / STRETCH));
    expect(new Set(stretches).size).toBe(stretches.length);
  });

  // Weather forever (owner, 2026-11-17): any date works the same, with nothing stored and no end to it.
  it("keeps its rules in any year, a century on as much as today", () => {
    for (const year of [1999, 2126, 2526]) {
      const start = Date.UTC(year, 0, 1) / DAY_MS;
      const days = Array.from({ length: 365 }, (_, i) => weatherOn(key(start + i)));
      let soft = 0;
      days.forEach((w, i) => {
        if (i && BAND_OF[days[i - 1].kind] === "wet") expect(BAND_OF[w.kind], w.day).toBe("fine");
        soft = BAND_OF[w.kind] === "soft" ? soft + 1 : 0;
        expect(soft, w.day).toBeLessThanOrEqual(MAX_SOFT_RUN);
        if (w.kind === "snow") expect(w.season, w.day).toBe("frost");
      });
      expect(days.filter((w) => BAND_OF[w.kind] === "fine").length / 365, String(year)).toBeGreaterThan(0.55);
      expect(days.some((w) => w.event), String(year)).toBe(true);
    }
  });

  it("still varies within the fine days: breezy spells, and it is not one kind for weeks", () => {
    let runs = 1;
    for (let i = 1; i < YEARS.length; i += 1) if (YEARS[i].kind !== YEARS[i - 1].kind) runs += 1;
    expect(YEARS.length / runs).toBeLessThan(4);
  });

  it("has a few whimsical days a season, never two within a week, each on its own terms", () => {
    const days = YEARS.map((w, i) => ({ ...w, i })).filter((w) => w.event);
    expect(days.length / 8).toBeGreaterThan(1.5);
    expect(days.length / 8).toBeLessThan(6);
    for (let j = 1; j < days.length; j += 1) expect(days[j].i - days[j - 1].i).toBeGreaterThanOrEqual(WHIMSY_GAP);
    for (const w of days) {
      if (w.event === "lostWindmill") expect(new Date(`${w.day}T12:00:00Z`).getUTCDay(), w.day).not.toBe(5);
      if (w.event === "leafParade") expect(w.season).toBe("harvest");
      if (w.event === "bubbleBreeze") expect(["blossom", "summer"]).toContain(w.season);
      if (w.event === "rainbow") expect(["showers", "downpour", "snow"]).toContain(YEARS[w.i - 1].kind);
      expect(w.look.rainbow || w.look.noWindmill || w.look.bubbles || w.look.leaves).toBe(true);
    }
    expect(new Set(days.map((w) => w.event)).size).toBe(EVENTS.length);
  });

  it("puts the system over Puttington, drifting across the map through the day", () => {
    const morning = frontAt("2027-01-01", 0, 1000);
    const noon = frontAt("2027-01-01", 0.5, 1000);
    const evening = frontAt("2027-01-01", 1, 1000);
    expect(Math.hypot(noon.x, noon.z)).toBeLessThan(1);
    expect(Math.sign(morning.x)).toBe(-Math.sign(evening.x));
    expect(noon.radius).toBeGreaterThan(0);
  });
});

describe("the weather's words", () => {
  const all = [
    ...Object.values(OBSERVED).flat(),
    ...Object.values(SAYINGS).flat(),
    ...Object.values(EVENT_SAYINGS).flat(),
    ...Object.values(STORIES).flatMap((s) => [s.headline, s.text]),
    ...Object.values(MAP_LINES),
    ...Object.values(MAP_EVENT_LINES),
  ];

  it("cover every kind and every whimsical day", () => {
    for (const kind of KINDS) {
      expect(OBSERVED[kind]?.length, kind).toBeGreaterThanOrEqual(2);
      expect(SAYINGS[kind]?.length, kind).toBeGreaterThanOrEqual(2);
      expect(MAP_LINES[kind], kind).toBeTruthy();
    }
    for (const event of EVENTS) {
      expect(STORIES[event]?.headline, event).toBeTruthy();
      expect(EVENT_SAYINGS[event]?.length, event).toBeGreaterThanOrEqual(2);
      expect(MAP_EVENT_LINES[event], event).toBeTruthy();
    }
  });

  it("keep the voice: nothing from the blocklist, no slots left, short enough", () => {
    for (const text of all) {
      expect(blockedWords(text), text).toEqual([]);
      expect(text).not.toMatch(/\{\w+\}/);
    }
    for (const text of [...Object.values(SAYINGS).flat(), ...Object.values(EVENT_SAYINGS).flat()]) expect(text.length, text).toBeLessThanOrEqual(MAX_LINE_LENGTH);
  });

  it("forecast Breezy every single day, and report what actually happened", () => {
    for (const w of YEARS.slice(0, 60)) {
      const report = weatherReport(w);
      expect(report.forecast).toBe(FORECAST);
      expect(OBSERVED[w.kind]).toContain(report.observed);
      expect(Boolean(report.story)).toBe(Boolean(w.event));
      expect(mapLine(w)).toBeTruthy();
      expect(weatherSaying(w, "x")).toBeTruthy();
    }
  });

  it("name the weather in the top bar in every language the game is complete in", () => {
    for (const name of [...KINDS, ...EVENTS]) {
      const label = weatherLabel({ kind: name, event: EVENTS.includes(name) ? name : null });
      expect(TRANSLATIONS.en[label], label).toBeTruthy();
    }
  });
});

describe("the weather in town", () => {
  it("is the town-day's, in the Gazette, and in what residents say first", () => {
    for (const w of YEARS.slice(0, 40)) {
      const town = townDay(w.day);
      expect(town.weather).toEqual(w);
      expect(town.paper.weather.forecast).toBe(FORECAST);
      for (const entry of townResidents(w.day)) expect(entry.topical.map(([, k]) => k)).toContain("wx");
    }
  });
});

describe("the weather, drawn", () => {
  const make = (look, options = {}) => {
    const scene = new THREE.Scene();
    const fx = createWeatherFx({ THREE, scene, look, ...options });
    return { scene, fx };
  };

  it("draws rain, and less of it on a phone, and none with reduced motion", () => {
    const desk = make(LOOKS.downpour).fx;
    const phone = make(LOOKS.downpour, { coarsePointer: true }).fx;
    const calm = make(LOOKS.downpour, { reducedMotion: true }).fx;
    expect(desk.particles).toBeGreaterThan(phone.particles);
    expect(phone.particles).toBeGreaterThan(0);
    expect(calm.particles).toBe(0);
    desk.update(0.1, { x: 3, z: 4 });
  });

  it("draws nothing that falls on a fair day, and a rainbow on Rainbow Day", () => {
    const fair = make(LOOKS.fair);
    expect(fair.fx.particles).toBe(0);
    const rainbow = make({ ...LOOKS.fair, rainbow: true, kind: "fair" });
    expect(rainbow.scene.children.length).toBe(2);
    rainbow.fx.placeRainbow(0, -50, 40, 0);
    rainbow.fx.dispose();
    expect(rainbow.scene.children.length).toBe(0);
  });

  it("keeps a fair day's own sky, and tints the rest", () => {
    expect(sceneTint({ ...LOOKS.fair, kind: "fair" }).fair).toBe(true);
    expect(sceneTint({ ...LOOKS.showers, kind: "showers" }).fair).toBe(false);
    for (const kind of KINDS) expect(LOOKS[kind].fogScale).toBeGreaterThan(0);
  });
});