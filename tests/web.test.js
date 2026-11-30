import { mkdirSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { join, sep } from "node:path";
import { Worker } from "node:worker_threads";
import { build } from "esbuild";
import { afterAll, afterEach, describe, expect, it, vi } from "vitest";
import before from "./fixtures/residents-before-web.json";
import golden from "./fixtures/web-golden.json";
import * as CONTENT from "@/chronicle/content";
import { dayIndex, dayKeyOf, makeResident, rememberedOn, residentKey, residentsOn } from "@/chronicle/chronicle";
import { FEUD_ABOUT, FEUD_BY_TEMPERAMENT, FEUD_HEARD, GOSSIP_BY_TEMPERAMENT, RIVAL, linesFor } from "@/chronicle/sayings";
import * as WORDS from "@/chronicle/words";
import { contextOn } from "@/dialogue/context";
import { MAX_LINE_LENGTH, blockedWords, voiceProblems } from "@/dialogue/voice";
import { STANDS } from "@/game/district-cast";
import { DISTRICTS, allDistricts } from "@/game/district-layout";
import { hashString } from "@/game/rng";
import { townDay } from "@/lib/town-day";
import { PENDING_ANCHORS, ROLE_TEMPERAMENTS, TEMPERAMENT_WEIGHTS } from "@/lib/story-roles";
import { personalPaper, makeLens } from "@/chronicle/lens";
import { townPages } from "@/chronicle/pages";
import { CAST } from "@/people/cast";
import { allLocals, everyone, townResidents } from "@/people/registry";
import { SETTLE_DAYS, TEMPERAMENTS, TIE_KINDS, dealTemperament, districtTemperaments, feudNoticesOn, feudsOn, hasWorkingMix, otherEnd, temperamentOf, tiesOf, tiesOn, webOf } from "@/people/web";
import { webNoticesOn } from "@/people/web-news";
import { crossBorderTiesOn, districtTiesOn, rosterOn } from "@/people/world-web";

const START = dayIndex(CONTENT.CHRONICLE_EPOCH);
const YEARS = 5;
// How many stands the generated cast had when temperaments were first dealt.
const ORIGINAL_STANDS = 6;
const DAYS = Array.from({ length: 365 * YEARS }, (_, i) => dayKeyOf(START + i));
const FIXED = everyone().map((person) => person.key);
const CLEAN = everyone().filter((person) => person.clean).map((person) => person.key);

// Every day of the five years, worked out once: the town, its ties, and how many each person has.
const HISTORY = DAYS.map((day) => {
  const town = residentsOn(day).map((resident) => ({ ...resident, key: residentKey(resident.id) }));
  const ties = tiesOn(day);
  const count = new Map();
  const rivals = new Map();
  for (const tie of ties) {
    for (const end of [tie.a, tie.b]) {
      count.set(end, (count.get(end) || 0) + 1);
      if (tie.kind === "rival" || tie.kind === "feud") rivals.set(end, (rivals.get(end) || 0) + 1);
    }
  }
  return { day, index: dayIndex(day), town, ties, count, rivals, feuds: feudsOn(day) };
});

const ALL_FEUDS = [...new Map(HISTORY.flatMap((entry) => entry.feuds).map((feud) => [feud.id, feud])).values()];

const scratch = join(process.cwd(), "node_modules", ".cache", "web-test");
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

describe("the web is the same for everyone", () => {
  const SOME = ["2026-11-20", "2027-03-14", "2028-07-02"];
  const snapshot = (api) => SOME.map((day) => ({ ties: api.tiesOn(day), feuds: api.feudsOn(day), one: api.tiesOf("keeper:post", day) }));

  it("gives the same web on a second look, and after starting from nothing", async () => {
    const first = snapshot({ tiesOn, feudsOn, tiesOf });
    expect(snapshot({ tiesOn, feudsOn, tiesOf })).toEqual(first);
    vi.resetModules();
    expect(snapshot(await import("@/people/web"))).toEqual(first);
  });

  it("gives the same web in a worker as on the page", async () => {
    mkdirSync(scratch, { recursive: true });
    const outfile = join(scratch, "web-worker.mjs");
    await build({
      stdin: {
        contents: `import { workerData, parentPort } from "node:worker_threads"; import { tiesOn, feudsOn, tiesOf } from "@/people/web";
          parentPort.postMessage(workerData.map((day) => ({ ties: tiesOn(day), feuds: feudsOn(day), one: tiesOf("keeper:post", day) })));`,
        resolveDir: process.cwd(),
      },
      alias: { "@": join(process.cwd(), "src") },
      bundle: true,
      format: "esm",
      platform: "node",
      outfile,
      logLevel: "silent",
    });
    const result = await new Promise((resolve, reject) => {
      const worker = new Worker(outfile, { workerData: SOME });
      worker.once("message", resolve);
      worker.once("error", reject);
    });
    expect(result).toEqual(snapshot({ tiesOn, feudsOn, tiesOf }));
  }, 60000);
});

describe("ties", () => {
  it("run both ways, with the same kind, under an id that ignores the order", () => {
    for (const { day, ties } of HISTORY.filter((_, i) => i % 7 === 0)) {
      for (const tie of ties) {
        expect(tie.a < tie.b, tie.id).toBe(true);
        expect(tie.id).toBe(`tie:${tie.a}|${tie.b}`);
        expect(TIE_KINDS).toContain(tie.kind);
        expect(tiesOf(tie.a, day).find((t) => t.id === tie.id)?.kind).toBe(tie.kind);
        expect(tiesOf(tie.b, day).find((t) => t.id === tie.id)?.kind).toBe(tie.kind);
        expect(otherEnd(tie, tie.a)).toBe(tie.b);
      }
      expect(new Set(ties.map((t) => t.id)).size).toBe(ties.length);
    }
  });

  it("list a person's closest first", () => {
    for (const { day, town } of HISTORY.filter((_, i) => i % 30 === 0)) {
      for (const person of town) {
        const ranks = tiesOf(person.key, day).map((tie) => TIE_KINDS.indexOf(tie.kind));
        expect(ranks).toEqual([...ranks].sort((p, q) => p - q));
      }
    }
  });

  it("give everyone two to five after their first fortnight, and at most one rival", () => {
    for (const { day, index, town, count, rivals } of HISTORY) {
      for (const key of FIXED) {
        expect(count.get(key) || 0, `${day} ${key}`).toBeGreaterThanOrEqual(2);
        expect(count.get(key) || 0, `${day} ${key}`).toBeLessThanOrEqual(5);
      }
      for (const person of town) {
        const ties = count.get(person.key) || 0;
        if (index - person.arrived >= SETTLE_DAYS) expect(ties, `${day} ${person.key}`).toBeGreaterThanOrEqual(2);
        expect(ties, `${day} ${person.key}`).toBeLessThanOrEqual(5);
      }
      for (const [key, n] of rivals) expect(n, `${day} ${key}`).toBe(1);
    }
  });

  it("start with a newcomer's neighbours only", () => {
    for (const { day, index, town } of HISTORY) {
      for (const person of town.filter((p) => p.arrived === index)) {
        for (const tie of tiesOf(person.key, day)) expect(tie.kind, `${day} ${tie.id}`).toBe("neighbour");
      }
    }
  });

  it("only ever join people who are in town that day, and never the dead", () => {
    for (const { day, town, ties } of HISTORY) {
      const here = new Set([...FIXED, ...town.map((p) => p.key)]);
      const gone = new Set(rememberedOn(day).map((p) => residentKey(p.id)));
      for (const tie of ties) {
        for (const end of [tie.a, tie.b]) {
          expect(here.has(end), `${day} ${tie.id}`).toBe(true);
          expect(gone.has(end)).toBe(false);
        }
      }
    }
  });

  it("never give the fixed cast's clean people a rival or a feud", () => {
    expect(CLEAN.length).toBeGreaterThan(0);
    for (const { day, ties } of HISTORY) {
      for (const tie of ties.filter((t) => t.kind === "rival" || t.kind === "feud")) {
        expect(CLEAN, `${day} ${tie.id}`).not.toContain(tie.a);
        expect(CLEAN, `${day} ${tie.id}`).not.toContain(tie.b);
      }
    }
  });

  it("are written by hand for the fixed cast, between real people", () => {
    const seen = new Set();
    const firm = new Map();
    for (const [a, b, kind] of CAST.ties) {
      expect(TIE_KINDS).toContain(kind);
      expect(a, "a written tie names the person first").not.toMatch(/^slot:/);
      expect(FIXED, a).toContain(a);
      if (b.startsWith("slot:")) {
        expect(CONTENT.itemsOn(CONTENT.SLOTS, "9999-12-31").map((slot) => slot.id)).toContain(b.slice(5));
      } else {
        expect(FIXED, b).toContain(b);
        firm.set(a, (firm.get(a) || 0) + 1);
        firm.set(b, (firm.get(b) || 0) + 1);
      }
      const id = [a, b].sort().join("|");
      expect(seen.has(id), id).toBe(false);
      seen.add(id);
      if (CLEAN.includes(a) || CLEAN.includes(b)) expect(["neighbour", "old-friends", "kindred"]).toContain(kind);
    }
    // A slot can stand empty, so nobody may rely on one to reach two.
    for (const key of FIXED) expect(firm.get(key) || 0, key).toBeGreaterThanOrEqual(2);
  });
});

describe("feuds", () => {
  it("happen, a few a year", () => {
    expect(ALL_FEUDS.length).toBeGreaterThan(YEARS * 4);
  });

  it("are never more than two at once, and each person in only one", () => {
    for (const { day, feuds } of HISTORY) {
      expect(feuds.length, day).toBeLessThanOrEqual(2);
      expect(new Set(feuds.flatMap((f) => [f.a, f.b])).size, day).toBe(feuds.length * 2);
    }
  });

  it("last ten to thirty days, and are about something from the list", () => {
    const subjects = CONTENT.itemsOn(CONTENT.FEUD_SUBJECTS, "9999-12-31");
    for (const feud of ALL_FEUDS) {
      const days = dayIndex(feud.until) - dayIndex(feud.since);
      expect(days, feud.id).toBeGreaterThanOrEqual(10);
      expect(days, feud.id).toBeLessThanOrEqual(30);
      expect(subjects).toContain(feud.subject);
      expect(WORDS.FEUD_SUBJECTS[feud.subject], feud.subject).toBeTruthy();
    }
    for (const subject of subjects) expect(FEUD_ABOUT[subject], subject).toBeTruthy();
  });

  it("show as a feud tie on every day they run, and not before the first subject", () => {
    for (const { day, feuds, ties } of HISTORY) {
      for (const feud of feuds) {
        const tie = ties.find((t) => t.id === `tie:${feud.a}|${feud.b}`);
        expect(tie?.kind, `${day} ${feud.id}`).toBe("feud");
        expect(tie.subject).toBe(feud.subject);
      }
      expect(ties.filter((t) => t.kind === "feud").length, day).toBe(feuds.length);
      if (day < CONTENT.WEB_SINCE) expect(feuds).toEqual([]);
    }
  });

  it("never involve a newcomer in their first week or anyone in their last", () => {
    for (const feud of ALL_FEUDS) {
      const start = dayIndex(feud.since);
      const town = residentsOn(feud.since).map((r) => ({ ...r, key: residentKey(r.id) }));
      for (const end of [feud.a, feud.b]) {
        const person = town.find((r) => r.key === end);
        expect(person, feud.id).toBeTruthy();
        expect(start - person.arrived, feud.id).toBeGreaterThanOrEqual(7);
        expect(person.leaves - dayIndex(feud.until), feud.id).toBeGreaterThanOrEqual(7);
      }
    }
  });

  it("grow from rivals who lean prickly or mischievous", () => {
    const ends = HISTORY.flatMap(({ ties }) => ties.filter((t) => t.kind === "rival" && t.a.startsWith("resident:")).flatMap((t) => [t.a, t.b]));
    expect(ends.length).toBeGreaterThan(100);
    const share = ends.filter((key) => ["prickly", "mischief"].includes(temperamentOf(key))).length / ends.length;
    expect(share).toBeGreaterThan((TEMPERAMENT_WEIGHTS.prickly + TEMPERAMENT_WEIGHTS.mischief) / 100);
  });

  it("lean on the prickly and the mischievous", () => {
    const share = (kinds) => ALL_FEUDS.flatMap((f) => [f.a, f.b]).filter((key) => kinds.includes(temperamentOf(key))).length / (ALL_FEUDS.length * 2);
    expect(share(["prickly", "mischief"])).toBeGreaterThan(0.3);
    expect(share(["prickly", "mischief"])).toBeGreaterThan(share(["sunny", "shy"]));
  });
});

describe("temperament", () => {
  it("is one of five, the same every time, for everyone in the register", () => {
    expect([...TEMPERAMENTS].sort()).toEqual(["mischief", "prickly", "proper", "shy", "sunny"]);
    const people = [...everyone(), ...allLocals()].map((p) => p.key);
    for (const key of people) {
      expect(TEMPERAMENTS, key).toContain(temperamentOf(key));
      expect(temperamentOf(key)).toBe(temperamentOf(key));
    }
    for (const person of HISTORY[500].town) expect(TEMPERAMENTS).toContain(temperamentOf(person.key));
  });

  it("is the hand-written one for everyone who has one", () => {
    for (const [kind, section] of [["keeper", CAST.keepers], ["walker", CAST.walkers], ["home", CAST.households]]) {
      for (const [id, entry] of Object.entries(section)) {
        expect(TEMPERAMENTS, `${kind}:${id}`).toContain(entry.temperament);
        expect(temperamentOf(`${kind}:${id}`)).toBe(entry.temperament);
      }
    }
    for (const [district, people] of Object.entries(CAST.locals)) {
      for (const [id, entry] of Object.entries(people)) {
        if (entry.temperament) expect(temperamentOf(`local:${district}:${id}`)).toBe(entry.temperament);
      }
    }
  });

  it("is read from the cast when a province person gets one, and dealt until then", () => {
    const person = CAST.locals["pink-beak-atoll"].swimmer;
    const was = person.temperament;
    try {
      delete person.temperament;
      expect(TEMPERAMENTS).toContain(temperamentOf("local:pink-beak-atoll:swimmer"));
      person.temperament = "mischief";
      expect(temperamentOf("local:pink-beak-atoll:swimmer")).toBe("mischief");
    } finally {
      if (was) person.temperament = was;
      else delete person.temperament;
    }
  });

  const shares = (deal, n = 40000) => {
    const out = Object.fromEntries(TEMPERAMENTS.map((kind) => [kind, 0]));
    for (let i = 0; i < n; i++) out[deal(i)] += 100 / n;
    return out;
  };

  it("deals the town's weights over a large simulated town", () => {
    const seen = shares((i) => temperamentOf(`resident:simulated-${i}`));
    for (const kind of TEMPERAMENTS) expect(Math.abs(seen[kind] - TEMPERAMENT_WEIGHTS[kind]), kind).toBeLessThan(2);
  });

  it("deals by role for province people", () => {
    for (const [role, weights] of Object.entries(ROLE_TEMPERAMENTS)) {
      expect(Object.values(weights).reduce((sum, w) => sum + w, 0), role).toBe(100);
      const seen = shares((i) => dealTemperament(`local:simulated:${role}-${i}`, role));
      for (const kind of TEMPERAMENTS) expect(Math.abs(seen[kind] - weights[kind]), `${role} ${kind}`).toBeLessThan(2);
    }
  });

  const localsOf = (district, dealt) => district.residents.filter((r) => r.role === "local").map((r) => dealt[r.id]);

  it("gives every generated district a working mix among its locals", () => {
    const generated = allDistricts().filter((district) => district.residents.some((r) => r.generated));
    expect(generated.length).toBeGreaterThan(0);
    for (const district of generated) {
      const dealt = Object.fromEntries(district.residents.map((r) => [r.id, temperamentOf(`local:${district.id}:${r.id}`)]));
      expect(hasWorkingMix(localsOf(district, dealt)), district.id).toBe(true);
    }
  });

  it("re-deals only the last locals when a generated district misses the mix", () => {
    const district = (n, locals) => ({
      id: `simulated-${locals}-${n}`,
      residents: [
        { id: "keeper-kiosk", role: "keeper", generated: true },
        { id: "greeter", role: "greeter", generated: true },
        { id: "custodian", role: "custodian", generated: true },
        ...Array.from({ length: locals }, (_, i) => ({ id: `local-${i + 1}`, role: "local", generated: true })),
      ],
    });
    const covers = (list) => list.some((t) => t === "prickly" || t === "mischief" || t === "shy" || t === "sunny");
    let mended = 0;
    let twice = 0;
    for (const locals of [2, 3]) {
      for (let n = 0; n < 6000; n++) {
        const d = district(n, locals);
        const plain = Object.fromEntries(d.residents.map((r) => [r.id, dealTemperament(`local:${d.id}:${r.id}`, r.role)]));
        const dealt = districtTemperaments(d);
        expect(hasWorkingMix(localsOf(d, dealt)), d.id).toBe(true);
        const last = `local-${locals}`;
        const prior = `local-${locals - 1}`;
        for (const r of d.residents.filter((r) => r.id !== last && r.id !== prior)) expect(dealt[r.id], `${d.id} ${r.id}`).toBe(plain[r.id]);
        if (hasWorkingMix(localsOf(d, plain))) {
          expect(dealt).toEqual(plain);
        } else {
          mended += 1;
          const others = localsOf(d, plain).slice(0, -1);
          if (covers(others)) expect(dealt[prior], d.id).toBe(plain[prior]);
          else twice += 1;
        }
      }
    }
    expect(mended).toBeGreaterThan(0);
    expect(twice).toBeGreaterThan(0);
  });

  it("reads an owner's override for a generated province, and it counts towards the mix", () => {
    const district = allDistricts().find((d) => d.residents.some((r) => r.generated));
    const person = district.residents.find((r) => r.role === "greeter");
    try {
      CAST.temperamentOverrides[district.id] = { [person.id]: "proper" };
      expect(temperamentOf(`local:${district.id}:${person.id}`)).toBe("proper");
    } finally {
      delete CAST.temperamentOverrides[district.id];
    }
  });

  it("keeps every override to a real person and a real temperament", () => {
    for (const [province, people] of Object.entries(CAST.temperamentOverrides)) {
      for (const [id, temperament] of Object.entries(people)) {
        expect(TEMPERAMENTS, `${province} ${id}`).toContain(temperament);
        expect(allLocals({ now: new Date("9999-12-31T12:00:00Z") }).map((p) => p.key), `${province} ${id}`).toContain(`local:${province}:${id}`);
      }
    }
  });

  it("gives every authored district a working mix once its people are written", () => {
    for (const district of Object.values(DISTRICTS)) {
      const people = CAST.locals[district.id] || {};
      const written = district.residents.length > 0 && district.residents.every((r) => people[r.id]?.temperament);
      if (!written && PENDING_ANCHORS[district.id]) continue;
      const temperaments = district.residents.map((r) => temperamentOf(`local:${district.id}:${r.id}`));
      expect(hasWorkingMix(temperaments), district.id).toBe(true);
    }
  });

  it("is never shown: no label in the words, the screens or a person's entry", () => {
    const walk = (dir) => readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? walk(path) : [path];
    });
    // The owner's desk is the one exception: it is admin only, and reviewing a province's temperaments is its job
    // (docs/owners-desk.md). Every screen a player can reach is still held to this.
    const ownersDesk = (file) => file.split(sep).join("/").startsWith("src/components/game/desk/") || file.split(sep).join("/") === "src/routes/surveyor.jsx";
    for (const file of [...walk("src/components"), ...walk("src/routes")].filter((path) => !ownersDesk(path))) {
      expect(readFileSync(file, "utf8").toLowerCase().includes("temperament"), file).toBe(false);
    }
    const playerStrings = readFileSync("src/lib/strings.js", "utf8").split("\n").filter((line) => !/^\s*desk[A-Z]/.test(line));
    expect(playerStrings.join("\n").toLowerCase().includes("temperament"), "src/lib/strings.js").toBe(false);
    for (const person of [...everyone(), ...townResidents("2027-03-01")]) expect(person).not.toHaveProperty("temperament");
  });

  it("reaches speech through the day's context, without changing a context that names nobody", () => {
    const plain = contextOn("2027-03-01");
    expect(Object.keys(plain).sort()).toEqual(["day", "tags", "weather"]);
    const context = contextOn("2027-03-01", { person: "keeper:post" });
    expect(context.temperament).toBe("proper");
    expect(context.tags.has("temperament:proper")).toBe(true);
  });
});

describe("once players have it, the web is frozen", () => {
  afterEach(() => {
    vi.doUnmock("@/chronicle/content");
    vi.useRealTimers();
    vi.resetModules();
  });

  // The web as tests/fixtures/web-golden.json records it, for any copy of the module.
  const pinned = (web) => {
    const ties = {};
    for (const day of Object.keys(golden.ties)) {
      const list = web.tiesOn(day).filter((t) => t.a.startsWith("resident:") || t.b.startsWith("resident:")).map((t) => `${t.id}=${t.kind}=${t.since}=${t.subject || ""}`);
      ties[day] = `${list.length}:${hashString(list.join(";"))}`;
    }
    const feuds = new Map();
    const notices = {};
    for (let i = 0; i < 1095; i++) {
      const day = dayKeyOf(START + i);
      for (const feud of web.feudsOn(day)) feuds.set(feud.id, feud);
      const printed = web.feudNoticesOn(day).map((item) => item.text);
      if (printed.length) notices[day] = printed;
    }
    // The second pass (docs/social-web-2.md): the steps, the world's ties and everything else the web prints.
    const world = {};
    const printedWeb = {};
    for (let i = 0; i < 1095; i++) {
      const day = dayKeyOf(START + i);
      if (i % 7 === 0) {
        const list = [...web.tiesOn(day), ...web.rosterOn(day).flatMap((entry) => web.districtTiesOn(entry.id, day)), ...web.crossBorderTiesOn(day)].map((t) => `${t.id}=${t.kind}=${t.since}=${t.subject || ""}=${t.step}`);
        world[day] = `${list.length}:${hashString(list.join(";"))}`;
      }
      const texts = web.webNoticesOn(day).map((item) => item.text);
      if (texts.length) printedWeb[day] = texts;
    }
    return { ties, feuds: [...feuds.values()], notices, world, webNotices: printedWeb };
  };
  const expectPinned = (web) => {
    const now = pinned(web);
    expect(now.ties).toEqual(golden.ties);
    expect(now.feuds).toEqual(golden.feuds);
    expect(now.notices).toEqual(golden.notices);
    expect(now.world).toEqual(golden.world);
    expect(now.webNotices).toEqual(golden.webNotices);
  };
  const freshWeb = async () => ({ ...(await import("@/people/web")), ...(await import("@/people/web-news")), ...(await import("@/people/world-web")) });

  it("matches what was recorded: ties, feuds, notices and temperaments", () => {
    expectPinned({ tiesOn, feudsOn, feudNoticesOn, webNoticesOn, crossBorderTiesOn, districtTiesOn, rosterOn });
    for (const [key, temperament] of Object.entries(golden.temperaments)) expect(temperamentOf(key), key).toBe(temperament);
  });

  it("gives everyone the same temperament whatever today's date is", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    for (const moment of ["2026-11-08T12:00:00Z", "2027-07-08T12:00:00Z", "2035-01-15T12:00:00Z"]) {
      vi.setSystemTime(new Date(moment));
      vi.resetModules();
      const web = await import("@/people/web");
      for (const [key, temperament] of Object.entries(golden.temperaments)) expect(web.temperamentOf(key), `${moment} ${key}`).toBe(temperament);
    }
  }, 60000);

  it("is unchanged by a new room, dated later, with its new ring", async () => {
    vi.doMock("@/chronicle/content", async (original) => {
      const real = await original();
      const [lodging, flats] = real.NEIGHBOUR_RINGS[0].items;
      return { ...real, SLOTS: [...real.SLOTS, real.era("2031-01-01", [{ id: "lodging-11", kind: "lodging", place: "lodging" }])], NEIGHBOUR_RINGS: [...real.NEIGHBOUR_RINGS, real.era("2031-01-01", [[...lodging, "lodging-11"], flats])] };
    });
    vi.resetModules();
    expectPinned(await freshWeb());
  }, 60000);

  it("is unchanged before a dated retune, and changed after it", async () => {
    vi.doMock("@/chronicle/content", async (original) => {
      const real = await original();
      return { ...real, WEB_RULES: [...real.WEB_RULES, real.era("2031-01-01", { ...real.WEB_RULES[0].items, oldFriends: 1, kindred: 1 })] };
    });
    vi.resetModules();
    const web = await freshWeb();
    expectPinned(web);
    const later = "2031-06-01";
    expect(web.tiesOn(later).map((t) => t.id)).not.toEqual(tiesOn(later).map((t) => t.id));
  }, 60000);

  it("has a ring for every room and flat, and only real slots in a ring", () => {
    const slots = new Map(CONTENT.itemsOn(CONTENT.SLOTS, "9999-12-31").map((slot) => [slot.id, slot]));
    for (const entry of CONTENT.NEIGHBOUR_RINGS) {
      for (const id of entry.items.flat()) expect(slots.has(id), id).toBe(true);
    }
    for (const entry of CONTENT.SLOTS) {
      for (const slot of entry.items.filter((s) => s.kind === "lodging" || s.kind === "flat")) {
        expect(CONTENT.latestOn(CONTENT.NEIGHBOUR_RINGS, entry.since).flat(), slot.id).toContain(slot.id);
      }
    }
  });

  it("leaves a released district alone when a stand is added later", async () => {
    for (const original of allDistricts().filter((d) => d.residents.some((r) => r.generated))) {
      const was = districtTemperaments(original);
      const castOn = original.residents[0].castOn;
      const grown = { ...original, residents: [...original.residents, { id: "local-9", role: "local", generated: true, castOn, addedOn: "2031-01-01" }] };
      vi.resetModules();
      const web = await import("@/people/web");
      const now = web.districtTemperaments(grown);
      for (const [id, temperament] of Object.entries(was)) expect(now[id], `${original.id} ${id}`).toBe(temperament);
    }
  }, 60000);

  it("makes any stand added to the plan say when it was added", () => {
    STANDS.forEach((stand, i) => {
      if (i >= ORIGINAL_STANDS) expect(stand.addedOn, stand.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    });
  });
});

describe("the web changes nobody", () => {
  it("leaves every resident exactly as they were", () => {
    const slots = CONTENT.SLOTS.flatMap((entry) => entry.items.map((slot) => ({ ...slot, since: entry.since })));
    const now = {};
    for (const slot of slots) {
      for (let n = 0; n < 8; n++) {
        const r = makeResident(slot, n, START + n * 30);
        now[r.id] = [r.name, r.figure, r.body, r.build, r.expression, r.origin, r.hobby, r.likes.join("+"), r.puzzle, r.voice, r.arriveAge, r.birthday].join("|");
      }
    }
    expect(now).toEqual(before);
  });
});

describe("what residents say about each other", () => {
  const SAMPLED = HISTORY.filter((_, i) => i % 3 === 0).map((entry) => entry.day);

  it("names only someone they are tied to that day, a neighbour or kindred", () => {
    let said = 0;
    for (const day of SAMPLED) {
      const town = residentsOn(day);
      for (const entry of townResidents(day)) {
        const text = entry.lines.gossip;
        if (!text) continue;
        said += 1;
        const tied = tiesOf(entry.key, day)
          .filter((tie) => tie.kind === "neighbour" || tie.kind === "kindred")
          .map((tie) => town.find((r) => residentKey(r.id) === otherEnd(tie, entry.key)))
          .filter(Boolean);
        expect(tied.some((r) => text.includes(r.name)), `${day} ${entry.key}: ${text}`).toBe(true);
      }
    }
    expect(said).toBeGreaterThan(100);
  });

  it("stays quiet about the neighbours when there is nobody to name", () => {
    const [resident] = residentsOn("2027-03-01");
    const said = linesFor(resident, { town: residentsOn("2027-03-01"), day: "2027-03-01", words: WORDS, hash: hashString, web: { gossip: [], rival: null, feud: null, heard: null }, temperament: "sunny" });
    expect(said.lines.gossip).toBeUndefined();
  });

  it("lets a shy person gossip less often", () => {
    const [resident, other] = residentsOn("2027-03-01");
    const days = HISTORY.slice(0, 365).map((entry) => entry.day);
    const rate = (temperament) => days.filter((day) => linesFor(resident, { town: [], day, words: WORDS, hash: hashString, web: { gossip: [other], rival: null, feud: null, heard: null }, temperament }).lines.gossip).length;
    expect(rate("sunny")).toBe(days.length);
    expect(rate("shy")).toBeLessThan(days.length / 2);
    expect(rate("shy")).toBeGreaterThan(0);
  });

  it("gives a feud line to anyone feuding, naming the other side, and news of it to those who know them", () => {
    let feuding = 0;
    let heard = 0;
    for (const { day, feuds, town } of HISTORY) {
      if (!feuds.length) continue;
      const names = new Map(town.map((r) => [r.key, r.name]));
      for (const resident of town) {
        const web = webOf(resident, day);
        if (web.heard) {
          heard += 1;
          expect(web.feud?.rival.id).not.toBe(web.heard.rival.id);
        }
        const mine = feuds.find((f) => f.a === resident.key || f.b === resident.key);
        expect(Boolean(web.feud), `${day} ${resident.key}`).toBe(Boolean(mine));
        if (!mine) continue;
        feuding += 1;
        const said = linesFor(resident, { town, day, words: WORDS, hash: hashString, web, temperament: temperamentOf(resident.key) });
        const rival = names.get(mine.a === resident.key ? mine.b : mine.a);
        expect(said.lines.feud, `${day} ${resident.key}`).toContain(rival);
        expect(said.quips).toContain("feud");
      }
    }
    expect(feuding).toBeGreaterThan(0);
    expect(heard).toBeGreaterThan(0);
  });

  it("keeps the voice rules, in every new line", () => {
    const sets = [...Object.values(GOSSIP_BY_TEMPERAMENT), ...Object.values(FEUD_ABOUT), ...Object.values(FEUD_BY_TEMPERAMENT), RIVAL, FEUD_HEARD];
    const lines = sets.flatMap((set) => CONTENT.itemsOn(set, "9999-12-31"));
    expect(lines.length).toBeGreaterThan(15);
    for (const text of lines) {
      expect(text.length, text).toBeLessThanOrEqual(MAX_LINE_LENGTH - 20);
      expect(blockedWords(text), text).toEqual([]);
      expect(text, text).not.toMatch(/\{player|\{name\}/);
      expect(text, text).not.toMatch(/\byou(r)?\b/i);
    }
    for (const list of [GOSSIP_BY_TEMPERAMENT, FEUD_BY_TEMPERAMENT]) expect(Object.keys(list).sort()).toEqual([...TEMPERAMENTS].sort());
  });

  it("keeps the voice rules when filled in, and stays clean", () => {
    for (const day of HISTORY.filter((entry) => entry.feuds.length).slice(0, 200).map((entry) => entry.day)) {
      for (const entry of townResidents(day, { max: 40 })) {
        expect(voiceProblems(entry, (key) => entry.lines[key]), `${day} ${entry.key}`).toEqual([]);
        expect(entry.cheeky).toBe(null);
        for (const text of Object.values(entry.lines)) expect(text, text).not.toMatch(/\{\w+\}/);
      }
    }
  });

  it("keeps a feud's words filled for the longest names and subjects, in the bubble", () => {
    const longest = "Bartholomew Birdwhistle";
    const subject = Object.values(WORDS.FEUD_SUBJECTS).reduce((a, b) => (a.length > b.length ? a : b));
    const lists = [...Object.values(FEUD_ABOUT), ...Object.values(FEUD_BY_TEMPERAMENT), FEUD_HEARD];
    for (const text of lists.flatMap((list) => CONTENT.itemsOn(list, "9999-12-31"))) {
      const filled = text.replaceAll("{rival}", longest).replaceAll("{neighbour}", longest).replaceAll("{subject}", subject);
      expect(filled.length, filled).toBeLessThanOrEqual(MAX_LINE_LENGTH);
    }
  });
});

describe("the Gazette", () => {
  const WORDLISTS = [WORDS.FEUD_STARTS, WORDS.FEUD_MADE_UP, WORDS.FEUD_FORGOTTEN];

  it("prints nothing about feuds in any paper already printed when they began", () => {
    expect(CONTENT.FEUD_NOTICES_SINCE >= "2026-11-09").toBe(true);
    expect(CONTENT.FEUD_NOTICES_SINCE >= CONTENT.WEB_SINCE).toBe(true);
    for (const { day } of HISTORY.filter((entry) => entry.day < CONTENT.FEUD_NOTICES_SINCE)) expect(feudNoticesOn(day), day).toEqual([]);
  });

  it("reports a feud starting and ending, in the Ministry's voice", () => {
    const printed = HISTORY.flatMap(({ day }) => feudNoticesOn(day).map((item) => ({ ...item, day })));
    expect(printed.some((item) => item.kind === "feudStart")).toBe(true);
    expect(printed.some((item) => item.kind === "feudEnd")).toBe(true);
    for (const item of printed) {
      expect(blockedWords(item.text), item.text).toEqual([]);
      expect(item.text, item.text).not.toMatch(/\{\w+\}/);
      expect(item.day >= CONTENT.FEUD_NOTICES_SINCE).toBe(true);
    }
    for (const list of WORDLISTS) expect(WORDS.linesOn(list, "9999-12-31").length).toBeGreaterThanOrEqual(2);
  });

  it("carries the notices through to the paper, with or without a lens", () => {
    const entry = HISTORY.find(({ day }) => feudNoticesOn(day).length);
    const notices = feudNoticesOn(entry.day);
    expect(townDay(entry.day).paper.around.slice(-notices.length)).toEqual(notices);
    const [someone] = entry.town;
    const paper = personalPaper(entry.day, makeLens({ friends: [someone.key] }));
    expect(paper.around.slice(-notices.length)).toEqual(notices);
    const edition = townPages(entry.day).sections.find((section) => section.id === "around");
    expect(edition.items.at(-1).parts.map((part) => part.text).join("")).toBe(notices.at(-1).text);
  });
});
