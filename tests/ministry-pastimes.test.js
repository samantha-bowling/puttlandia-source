import { describe, expect, it } from "vitest";
import { MAX_FAVOURS_DONE, MAX_FISH, MAX_GNOMES, MAX_PINNED, MAX_POUCH, MAX_RACK, MAX_RIDES, MAX_SHOW_MONTHS, emptyMinistry, mergeMinistry, sanitizeMinistry } from "@/lib/ministry-record";

// Milestone 5's six record fields (docs/design/m5-pastimes.md 2.8, 3.8, 4.8, 5.8, 6.8, 7.9; reconciliation 4.3),
// published before anything writes them. Each: what cleaning keeps, a join that never counts twice and is the same
// either way round, and the caps.

const record = (fields) => ({ ...emptyMinistry(), ...fields });
const join = (a, b) => mergeMinistry(record(a), record(b));

// The same either way round, and joining again changes nothing (a copy joined with itself, or twice, never doubles).
function wellJoined(a, b, key) {
  const ab = join(a, b);
  expect(ab[key]).toEqual(join(b, a)[key]);
  expect(mergeMinistry(ab, record(b))[key]).toEqual(ab[key]);
  expect(mergeMinistry(ab, ab)[key]).toEqual(ab[key]);
  expect(sanitizeMinistry(JSON.parse(JSON.stringify(ab)))[key]).toEqual(ab[key]);
  return ab[key];
}

const days = (n, from = "2026-01-01") => {
  const start = Date.parse(`${from}T12:00:00Z`);
  return Array.from({ length: n }, (_, i) => new Date(start + i * 864e5).toISOString().slice(0, 10));
};

describe("the six fields are absent until written", () => {
  it("an empty record has none, and an old record cleans unchanged", () => {
    const clean = sanitizeMinistry(record({}));
    for (const key of ["fishing", "gnomes", "views", "favours", "rides", "show"]) expect(clean).not.toHaveProperty(key);
    expect(join({}, {})).toEqual(sanitizeMinistry(record({})));
  });
});

describe("fishing", () => {
  const a = {
    fishing: {
      log: { roach: { first: "2026-11-20", best: 312, at: "puttington:duck-pond", n: 4 }, koi: { first: "2026-11-22", best: 200, n: 1 } },
      junk: { ball: 2, boot: 0 },
      pity: { day: "2026-11-22", roach: 2 },
    },
  };
  const b = {
    fishing: {
      log: { roach: { first: "2026-11-18", best: 280, at: "stoneburrow:brook", n: 6 }, perch: { first: "2026-11-21", best: 150, at: "x:y", n: 2 } },
      junk: { ball: 1, duckling: 1 },
      pity: { day: "2026-11-22", koi: 3 },
      proved: "2026-12-03",
    },
  };

  it("cleans", () => {
    const clean = sanitizeMinistry(record({ fishing: { log: { Roach: { first: "2026-11-20", best: 1 }, carp: { first: "x", best: 3 }, tench: { first: "2026-11-20", best: 9999, n: -3, at: "nowhere" }, eel: { first: "2026-11-20", best: 0 } }, junk: { boot: 0, ball: 1.5, can: 2 }, proved: "soon" } }));
    expect(clean.fishing).toEqual({ log: { tench: { first: "2026-11-20", best: 2000, n: 1 } }, junk: { can: 2 }, pity: { day: "" } });
  });

  it("joins: the earlier first, the larger best with its water, the larger count, never the sum", () => {
    const fishing = wellJoined(a, b, "fishing");
    expect(fishing.log.roach).toEqual({ first: "2026-11-18", best: 312, at: "puttington:duck-pond", n: 6 });
    expect(Object.keys(fishing.log).sort()).toEqual(["koi", "perch", "roach"]);
    expect(fishing.junk).toEqual({ ball: 2, duckling: 1 });
    expect(fishing.pity).toEqual({ day: "2026-11-22", roach: 2, koi: 3 });
    expect(fishing.proved).toBe("2026-12-03");
  });

  it("keeps only the newer day's pity", () => {
    expect(wellJoined(a, { fishing: { log: {}, junk: {}, pity: { day: "2026-11-23", koi: 1 } } }, "fishing").pity).toEqual({ day: "2026-11-23", koi: 1 });
  });

  it("caps the log, keeping the earliest catches", () => {
    const log = Object.fromEntries(days(MAX_FISH + 10).map((day, i) => [`fish-${i}`, { first: day, best: 10, n: 1 }]));
    const clean = sanitizeMinistry(record({ fishing: { log } }));
    expect(Object.keys(clean.fishing.log)).toHaveLength(MAX_FISH);
    expect(clean.fishing.log["fish-0"]).toBeTruthy();
    expect(clean.fishing.log[`fish-${MAX_FISH + 9}`]).toBeUndefined();
  });
});

describe("gnomes", () => {
  const a = { gnomes: { reg: { humphrey: { first: "2026-11-18", seen: 5, last: "fondant-hills" }, dimity: { first: "2026-11-20", seen: 1, last: "puttington" } }, today: { day: "2026-11-30", found: ["humphrey"] } } };
  const b = { gnomes: { reg: { humphrey: { first: "2026-11-19", seen: 6, last: "stoneburrow" } }, today: { day: "2026-11-30", found: ["dimity", "humphrey"] } } };

  it("cleans", () => {
    const clean = sanitizeMinistry(record({ gnomes: { reg: { Agnes: { first: "2026-11-01" }, mabel: { first: "2026-11-01", seen: 0, last: "Up The Hill" } }, today: { day: "2026-11-02", found: ["mabel", "mabel", 7] } } }));
    expect(clean.gnomes).toEqual({ reg: { mabel: { first: "2026-11-01", seen: 1 } }, today: { day: "2026-11-02", found: ["mabel"] } });
  });

  it("joins: the earlier first, the larger seen, today's finds together", () => {
    const gnomes = wellJoined(a, b, "gnomes");
    expect(gnomes.reg.humphrey.first).toBe("2026-11-18");
    expect(gnomes.reg.humphrey.seen).toBe(6);
    expect(gnomes.today.found).toEqual(["dimity", "humphrey"]);
  });

  it("a newer day replaces today, and says where a gnome was last seen", () => {
    const later = { gnomes: { reg: { humphrey: { first: "2026-11-18", seen: 7, last: "windmill-canton" } }, today: { day: "2026-12-01", found: ["humphrey"] } } };
    const gnomes = wellJoined(a, later, "gnomes");
    expect(gnomes.today).toEqual({ day: "2026-12-01", found: ["humphrey"] });
    expect(gnomes.reg.humphrey.last).toBe("windmill-canton");
    expect(gnomes.reg.dimity.last).toBe("puttington");
  });

  it("caps the register", () => {
    const reg = Object.fromEntries(Array.from({ length: MAX_GNOMES + 5 }, (_, i) => [`g${i}`, { first: "2026-11-01", seen: 1 }]));
    expect(Object.keys(sanitizeMinistry(record({ gnomes: { reg } })).gnomes.reg)).toHaveLength(MAX_GNOMES);
  });
});

describe("views", () => {
  const a = { views: { rack: { "puttington:duck": { tier: 1, first: "2026-11-21", day: "2026-11-25" } }, pouch: { "puttington:square": { tier: 0, day: "2026-12-02", dev: "phone" } } } };
  const b = {
    views: {
      rack: { "puttington:duck": { tier: 2, first: "2026-11-22", day: "2026-11-23" }, "puttington:square": { tier: 1, first: "2026-12-03", day: "2026-12-03" } },
      pouch: { "puttington:gill": { tier: 2, day: "2026-12-04", dev: "laptop" } },
    },
  };

  it("cleans", () => {
    const clean = sanitizeMinistry(record({ views: { rack: { duck: { tier: 1, first: "2026-11-21" }, "a:b": { tier: 9, first: "2026-11-21", day: "2026-11-01" } }, pouch: { "a:b": { tier: 1, day: "2026-11-20" }, "c:d": { tier: 0, day: "2026-11-22", dev: "a b" } } } }));
    expect(clean.views).toEqual({ rack: { "a:b": { tier: 2, first: "2026-11-21", day: "2026-11-21" } }, pouch: { "c:d": { tier: 0, day: "2026-11-22" } } });
  });

  it("joins: the better tier, the earlier first and the later day; a view franked elsewhere leaves the pouch", () => {
    const views = wellJoined(a, b, "views");
    expect(views.rack["puttington:duck"]).toEqual({ tier: 2, first: "2026-11-21", day: "2026-11-25" });
    expect(views.pouch).toEqual({ "puttington:gill": { tier: 2, day: "2026-12-04", dev: "laptop" } });
  });

  it("keeps a better picture in the pouch than the one franked", () => {
    const pouch = { views: { rack: {}, pouch: { "puttington:duck": { tier: 2, day: "2026-11-30", dev: "phone" } } } };
    expect(wellJoined(a, pouch, "views").pouch).toHaveProperty("puttington:duck");
  });

  it("caps the rack and the pouch (the latest twelve)", () => {
    const list = days(MAX_RACK + 20);
    const rack = Object.fromEntries(list.map((day, i) => [`p:v${i}`, { tier: 0, first: day }]));
    const pouch = Object.fromEntries(list.slice(0, 20).map((day, i) => [`q:v${i}`, { tier: 0, day }]));
    const clean = sanitizeMinistry(record({ views: { rack, pouch } })).views;
    expect(Object.keys(clean.rack)).toHaveLength(MAX_RACK);
    expect(Object.keys(clean.pouch)).toHaveLength(MAX_POUCH);
    expect(clean.pouch).toHaveProperty("q:v19");
    expect(clean.pouch).not.toHaveProperty("q:v0");
  });
});

describe("favours", () => {
  const a = { favours: { pinned: [{ id: "2026-11-20.angler", at: 100 }, { id: "2026-11-21.walker:trainspotter", at: 300 }], done: { "2026-11-19.baker": "2026-11-20" }, chain: { id: "2026-W47", link: 2, done: "" } } };
  const b = { favours: { pinned: [{ id: "2026-11-22.knitter", at: 200 }, { id: "2026-11-23.vicar", at: 400 }], done: { "2026-11-20.angler": "2026-11-22", "2026-11-19.baker": "2026-11-21" }, chain: { id: "2026-W47", link: 3, done: "" } } };

  it("cleans", () => {
    const clean = sanitizeMinistry(record({ favours: { pinned: [{ id: "nope", at: 1 }, { id: "2026-11-20.angler", at: 5 }, { id: "2026-11-20.angler", at: 2 }, { id: "2026-11-21.baker" }], done: { "2026-11-19.baker": "later" }, chain: { id: "2026-47", link: 2 } } }));
    expect(clean.favours).toEqual({ pinned: [{ id: "2026-11-20.angler", at: 2 }], done: {} });
  });

  // The open chain takes one of the three places (M5-06): two pinned, earliest first.
  it("joins: done by union at the earlier day, pins without the done ones, the earliest pinned beside an open chain, the chain further along", () => {
    const favours = wellJoined(a, b, "favours");
    expect(favours.done).toEqual({ "2026-11-19.baker": "2026-11-20", "2026-11-20.angler": "2026-11-22" });
    expect(favours.pinned.map((p) => p.id)).toEqual(["2026-11-22.knitter", "2026-11-21.walker:trainspotter"]);
    expect(favours.pinned).toHaveLength(MAX_PINNED - 1);
    expect(favours.chain).toEqual({ id: "2026-W47", link: 3, done: "" });
  });

  it("takes a newer week's chain only once the older is finished", () => {
    const newer = { favours: { pinned: [], done: {}, chain: { id: "2026-W48", link: 1, done: "" } } };
    expect(wellJoined(a, newer, "favours").chain.id).toBe("2026-W47");
    const finished = { favours: { ...a.favours, chain: { id: "2026-W47", link: 3, done: "2026-11-24" } } };
    expect(wellJoined(finished, newer, "favours").chain.id).toBe("2026-W48");
  });

  it("keeps the last sixty done", () => {
    const list = days(MAX_FAVOURS_DONE + 15);
    const done = Object.fromEntries(list.map((day) => [`${day}.baker`, day]));
    const clean = sanitizeMinistry(record({ favours: { done } })).favours.done;
    expect(Object.keys(clean)).toHaveLength(MAX_FAVOURS_DONE);
    expect(clean).toHaveProperty(`${list.at(-1)}.baker`);
    expect(clean).not.toHaveProperty(`${list[0]}.baker`);
  });
});

describe("rides", () => {
  const ride = (id, remark) => ({ id, who: "walker:trainspotter", from: "puttington", to: "windmill-canton", remark });
  const a = { rides: { day: "2026-11-30", out: { n: 2, who: "walker:trainspotter", to: "windmill-canton", secs: 41, worst: 0, scenic: true, wish: "windmill-canton:windmills" }, log: [ride("2026-11-30.1", "smooth")] } };
  const b = { rides: { day: "2026-11-30", out: null, log: [ride("2026-11-30.1", "scenic"), ride("2026-11-30.2", "arrived")] } };

  it("cleans", () => {
    const clean = sanitizeMinistry(record({ rides: { day: "2026-11-30", out: { n: 0, who: "x", to: "y" }, log: [{ ...ride("2026-11-30.1"), remark: "Mumbled" }, ride("monday.1", "smooth"), { ...ride("2026-11-30.2", "smooth"), who: "Not A Key" }] } }));
    expect(clean.rides).toEqual({ day: "2026-11-30", out: null, log: [ride("2026-11-30.1", "arrived")] });
    expect(clean.rides.log[0].remark).toBe("arrived");
    expect(sanitizeMinistry(record({ rides: { out: null, log: [] } }))).not.toHaveProperty("rides");
  });

  it("joins: one ride per id with the better remark, and a fare finished elsewhere leaves the car", () => {
    const rides = wellJoined(a, b, "rides");
    expect(rides.log).toEqual([ride("2026-11-30.1", "scenic"), ride("2026-11-30.2", "arrived")]);
    expect(rides.out).toBe(null);
  });

  it("the newer day's fare is the one in the car", () => {
    const tomorrow = { rides: { day: "2026-12-01", out: { n: 1, who: "angler", to: "stoneburrow", secs: 3, worst: 1, scenic: false }, log: [] } };
    expect(wellJoined(a, tomorrow, "rides").out).toMatchObject({ n: 1, to: "stoneburrow" });
  });

  it("keeps the last thirty, in order", () => {
    const list = days(MAX_RIDES + 5).flatMap((day) => [ride(`${day}.1`, "smooth"), ride(`${day}.10`, "arrived")]);
    const clean = sanitizeMinistry(record({ rides: { day: "2026-11-30", log: list.reverse() } })).rides.log;
    expect(clean).toHaveLength(MAX_RIDES);
    expect(clean.at(-1).id).toMatch(/\.10$/);
  });
});

describe("show", () => {
  const a = { show: { "2026-11": { best: 2, at: "2026-11-28" }, "2026-12": { best: 1, at: "2026-12-26" } } };
  const b = { show: { "2026-11": { best: 3, at: "2026-11-29" }, "2026-12": { best: 1, at: "2026-12-27" } } };

  it("cleans", () => {
    expect(sanitizeMinistry(record({ show: { "2026-11": { best: 9, at: "2026-11-28" }, "2026-12": { best: 1, at: "2026-11-30" }, november: { best: 1, at: "2026-11-28" } } })).show).toEqual({ "2026-11": { best: 3, at: "2026-11-28" } });
  });

  it("joins: the better rosette and its day", () => {
    expect(wellJoined(a, b, "show")).toEqual({ "2026-11": { best: 3, at: "2026-11-29" }, "2026-12": { best: 1, at: "2026-12-26" } });
  });

  it("keeps the last 24 months", () => {
    const show = Object.fromEntries(Array.from({ length: 30 }, (_, i) => {
      const month = `${2024 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`;
      return [month, { best: 0, at: `${month}-28` }];
    }));
    const clean = sanitizeMinistry(record({ show })).show;
    expect(Object.keys(clean)).toHaveLength(MAX_SHOW_MONTHS);
    expect(clean).not.toHaveProperty("2024-01");
    expect(clean).toHaveProperty("2026-06");
  });
});

describe("a year of play", () => {
  it("stays about 20 KB (m5 1.10)", () => {
    const year = days(365);
    const full = sanitizeMinistry(
      record({
        fishing: { log: Object.fromEntries(Array.from({ length: 70 }, (_, i) => [`fish-${i}`, { first: year[i], best: 1234, at: "pink-beak-atoll:south-beach", n: 99 }])), junk: { ball: 40, duckling: 12, boot: 9 }, pity: { day: year[0] } },
        gnomes: { reg: Object.fromEntries(Array.from({ length: 24 }, (_, i) => [`gnome-${i}`, { first: year[i], seen: 50, last: "fondant-hills" }])), today: { day: year[364], found: ["gnome-1", "gnome-2", "gnome-3", "gnome-4", "gnome-5", "gnome-6"] } },
        views: { rack: Object.fromEntries(Array.from({ length: 100 }, (_, i) => [`windmill-canton:v${i}`, { tier: 2, first: year[i], day: year[i + 100] }])), pouch: Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`puttington:view-${i}`, { tier: 1, day: year[300 + i], dev: "a1b2c3d4e5f6" }])) },
        favours: { pinned: [1, 2, 3].map((i) => ({ id: `${year[360 + i]}.walker:trainspotter`, at: 1.7e12 + i })), done: Object.fromEntries(year.slice(-60).map((day) => [`${day}.walker:trainspotter`, day])), chain: { id: "2026-W52", link: 3, done: "" } },
        rides: { day: year[364], out: null, log: year.slice(-30).map((day) => ({ id: `${day}.1`, who: "walker:trainspotter", from: "puttington", to: "windmill-canton", remark: "scenic" })) },
        show: Object.fromEntries(Array.from({ length: 24 }, (_, i) => [`${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`, { best: 3, at: `${2025 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}-28` }])),
      })
    );
    const size = ["fishing", "gnomes", "views", "favours", "rides", "show"].reduce((sum, key) => sum + JSON.stringify(full[key]).length, 0);
    expect(size).toBeLessThan(24000);
  });
});
