import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { mapOf, worldState } from "@/lib/world";
import { createGround } from "@/game/overworld-ground";
import { emptyProgress } from "@/lib/world-progress";
import { APPROVED_TERRAIN } from "@/lib/approved-terrain";
import { WORLD_WATERS } from "@/lib/waters";
import { FISH_LOG } from "@/economy/sources";
import { COELACANTH_ONE_IN, FOUNDING_FISH, PITY_HOLD, anglerStop, anglerStops, biteFor, bitingToday, fishOf, landCatch } from "@/rpg/pastimes/fishing";
import { BOAT_ONLY_LANDINGS } from "@/lib/waters";
import { BUILT_IN_FRONTIER_IDS } from "@/lib/world-progress";
import { boatMended, dockName } from "@/rpg/ui/Boating";
import { WATER_COURSES } from "@/lib/water-courses";
import { canHold } from "@/lib/conditions";
import { heldScale } from "@/rpg/pastimes/fish-looks";
import { emptyMinistry } from "@/lib/ministry-record";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";
import { LOOKS, lookOf } from "@/rpg/pastimes/fish-looks";

// The new waters' fish (the owner, 2026-11-27: planning doc new-waters-fish-approved-2026-11-27). Each water is fished
// from its own landing, as it already stands: nothing on the map moves. A lake has seven, a river five, the last a
// rare eel. No fish waits for an hour (the town keeps one fair afternoon): weather and season only.

const root = join(import.meta.dirname, "..");
// Every new water, in the order it arrives (launch waters "now"). The Far Sound's legendary, the Wanderer, is listed
// before its rare, the moray, so each water's rare is its last. Each water has one more any-time fish (the owner,
// 2026-11-27), just before its rare: a lake seven, a river five.
const NEW = {
  "cinder-springs": ["ember-perch", "kettle-koi", "ash-dace", "soot-minnow", "spa-bream", "bubble-minnow", "springs-char"],
  "cinder-run": ["cinder-gudgeon", "run-roach", "smoke-dace", "kiln-chub", "lava-eel"],
  "tumbleweed-wash": ["dust-minnow", "prospector-perch", "dust-devil-chub", "saddle-gudgeon", "rattlesnake-eel"],
  "buttermilk-creek": ["curd-carp", "churn-dace", "buttercup-minnow", "pail-perch", "moonmilk-eel"],
  "timber-run": ["sawdust-dace", "lumberjack-perch", "knotty-gudgeon", "pinecone-minnow", "log-flume-eel"],
  "commons-cut": ["chrome-roach", "toll-pike", "neon-minnow", "rivet-gudgeon", "dynamo-eel"],
  "bleachers-overflow": ["mascot-koi", "pennant-perch", "halftime-bream", "floodlight-dace", "rain-delay-gudgeon", "season-ticket-roach", "trophy-bream"],
  "overflow-spillway": ["overspill-roach", "foam-minnow", "concourse-chub", "turnstile-dace", "overflow-eel"],
  "far-sound": ["foghorn-carp", "buoy-perch", "tidewatch-dace", "netmender-crab", "pebble-roach", "the-wanderer", "sound-moray"],
  "sound-channel": ["channel-roach", "deckhand-dace", "pier-perch", "bollard-bream", "lock-gate-eel"],
  "millrace": ["millwheel-minnow", "grist-gudgeon", "wheelwright-pike", "cog-minnow", "harvest-eel"],
  "koi-stream": ["petal-koi", "lantern-koi", "bonsai-minnow", "stepping-stone-gudgeon", "ribbon-eel"],
  "holding-pattern": ["circling-carp", "jet-lag-roach", "runway-minnow", "carry-on-carp", "red-eye-eel"],
  "toasting-pond": ["toasted-koi", "campfire-perch", "graham-gudgeon", "marshmallow-minnow", "ghost-story-char", "kindling-dace", "burnt-bream"],
  "soggy-fen": ["bog-bream", "wader-gudgeon", "reed-dace", "squelch-frog", "murky-perch", "puddle-minnow", "wisp-char"],
  "fen-creek": ["creek-roach", "lily-perch", "dank-gudgeon", "silt-dace", "bog-eel"],
  "tuesday-brook": ["tuesday-trout", "tick-minnow", "pendulum-perch", "calendar-carp", "last-tuesdays-eel"],
  "unclaimed-creek": ["lost-property-carp", "platform-perch", "odd-mitten-gudgeon", "timekeeper-roach", "unclaimed-eel"],
  "moonpool": ["moon-koi", "starry-perch", "owl-gudgeon", "crescent-dace", "dozy-roach", "yawning-gudgeon", "moonsilver-char"],
  "the-purl": ["knit-one-perch", "pikeman", "jester-minnow", "stitch-dace", "yarn-eel"],
  "sleigh-run": ["tinsel-minnow", "cocoa-carp", "sleighbell-dace", "snowball-minnow", "garland-eel"],
};
const en = TRANSLATIONS.en;
const tags = (when) => when.flatMap((c) => (Array.isArray(c) ? c : [c]));

describe("the new waters' fish", () => {
  it("gives each water its table: a lake seven, a river five, the last a rare eel", () => {
    for (const [id, ids] of Object.entries(NEW)) {
      const water = WORLD_WATERS.find((w) => w.id === id);
      const fish = fishOf(`hazard:${id}`);
      expect(fish.map((f) => f.id), id).toEqual(ids);
      expect(fish, id).toHaveLength(water.kind === "lake" ? 7 : 5);
      expect(fish.filter((f) => f.rare).map((f) => f.id), id).toEqual([ids.at(-1)]);
      if (water.kind === "river") expect(lookOf(fish.at(-1)).kind, id).toBe("eel");
    }
  });

  it("never waits for a time of day", () => {
    for (const ids of Object.values(NEW)) for (const f of FOUNDING_FISH.filter((x) => ids.includes(x.id))) expect(tags(f.when).filter((t) => t.startsWith("time:")), f.id).toEqual([]);
  });

  it("pays each one's first entry in the notes once, as Hazard's other waters do", () => {
    for (const ids of Object.values(NEW)) for (const id of ids) expect(FISH_LOG[id], id).toBe(30);
    for (const ids of Object.values(NEW)) for (const id of ids) expect(LOOKS[id], id).toBeTruthy();
  });

  it("is fished from the landing that is already there, which moves nowhere", () => {
    const at = (month) => ({ now: new Date(`${month}-10T12:00:00Z`), extras: APPROVED_TERRAIN });
    const before = createGround(mapOf(worldState(emptyProgress(), at("2026-11"))));
    expect(before.waters.stops.some((s) => s.water === "timber-run")).toBe(false);
    const after = createGround(mapOf(worldState(emptyProgress(), at("2026-12"))));
    const stops = after.waters.stops.filter((s) => s.water === "timber-run");
    expect(stops.map((s) => [s.id, s.kind])).toEqual([["timber-run-landing", "landing"]]);
    const [landing] = stops;
    for (const key of ["seat", "cast", "foot", "berth"]) expect(landing[key], key).toBeTruthy();
  });

  it("hands a landing with fish to the fishing card, which offers the boat as well", () => {
    const boating = readFileSync(join(root, "src/rpg/ui/Boating.jsx"), "utf8");
    expect(boating).toMatch(/!fishOf\(`hazard:\$\{landingWater\}`\)\.length/);
    const fishing = readFileSync(join(root, "src/rpg/ui/Fishing.jsx"), "utf8");
    expect(fishing).toMatch(/<BoatKey near=\{near\}/);
  });

  it("has every new water and every fish in it, 117 in all, each with a way to fight", () => {
    const tabled = WORLD_WATERS.filter((w) => w.arrives || w.landing).map((w) => w.id);
    expect(Object.keys(NEW).sort()).toEqual(tabled.sort());
    expect(Object.values(NEW).flat()).toHaveLength(117);
    for (const ids of Object.values(NEW)) for (const id of ids) expect(["steady", "sprinter", "sulker", "zigzag"], id).toContain(FOUNDING_FISH.find((f) => f.id === id).temper);
  });

  it("has the network's second legendary, the Wanderer on the Far Sound, and no other", () => {
    const legends = FOUNDING_FISH.filter((f) => f.legendary).map((f) => [f.water, f.id]);
    expect(legends).toEqual([["hazard:mere", "coelacanth"], ["hazard:far-sound", "the-wanderer"]]);
    const wanderer = FOUNDING_FISH.find((f) => f.id === "the-wanderer");
    expect(wanderer.rare).toBeFalsy();
    for (const id of Object.keys(NEW)) expect(fishOf(`hazard:${id}`).filter((f) => f.rare || f.legendary).length, id).toBe(id === "far-sound" ? 2 : 1);
    // Never dealt (it is found): not among the day's fish, nor asked for.
    for (let d = 1; d <= 31; d++) expect(bitingToday("hazard:far-sound", `2027-07-${String(d).padStart(2, "0")}`).some((f) => f.legendary)).toBe(false);
  });

  it("the Wanderer bites from the landing only, on a fair summer's day, at the coelacanth's odds, never from the boat", () => {
    const water = "hazard:far-sound";
    const fair = new Set(["weather:fair", "season:summer", "time:afternoon"]);
    let landing = 0;
    for (let n = 0; n < 3000; n++) {
      const from = biteFor({ seed: "w", day: "2027-07-10", water, n, tags: fair });
      const boat = biteFor({ seed: "w", day: "2027-07-10", water, n, tags: fair, legend: false });
      expect(boat.kind === "fish" && boat.fish.legendary, `cast ${n}`).toBeFalsy();
      if (from.kind === "fish" && from.fish.legendary) {
        landing += 1;
        expect(from.fish.id).toBe("the-wanderer");
        expect(from.window).toBe(PITY_HOLD);
      }
    }
    expect(landing / 3000).toBeGreaterThan(1 / (COELACANTH_ONE_IN[0] * 2.2));
    expect(landing / 3000).toBeLessThan(1 / (COELACANTH_ONE_IN[0] / 2.2));
    for (const tags of [new Set(["weather:breezy", "season:summer"]), new Set(["weather:fair", "season:blossom"])]) {
      for (let n = 0; n < 600; n++) {
        const bite = biteFor({ seed: "w", day: "2027-07-10", water, n, tags });
        expect(bite.kind === "fish" && bite.fish.legendary).toBeFalsy();
      }
    }
  });

  it("logs and pays the Wanderer as any fish, without the coelacanth's brass line", () => {
    const wanderer = FOUNDING_FISH.find((f) => f.id === "the-wanderer");
    const out = landCatch({ ...emptyMinistry(), fishing: { log: {}, junk: {}, pity: { day: "" } } }, { fish: wanderer, water: "hazard:far-sound", mm: 900, day: "2027-07-10" });
    expect(out.proved).toBe(false);
    expect(out.state.fishing.proved).toBeUndefined();
    expect(out.claims.once).toEqual([["fishlog:the-wanderer", 30]]);
  });

  it("gives every water two fish or more that bite whatever the weather or season", () => {
    for (const id of Object.keys(NEW)) expect(fishOf(`hazard:${id}`).filter((f) => !f.legendary && !f.when.length).length, id).toBeGreaterThanOrEqual(2);
  });

  it("never has a day, for a year, with fewer than two fish able to bite at any water", () => {
    for (let d = 0; d < 366; d++) {
      const day = new Date(Date.UTC(2026, 10, 27 + d)).toISOString().slice(0, 10);
      for (const id of Object.keys(NEW)) {
        const can = fishOf(`hazard:${id}`).filter((f) => !f.legendary && canHold(f.when, { day }));
        expect(can.length, `${id} ${day}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it("has enough biting the month each water arrives: two or more in that season, any weather", () => {
    for (const id of Object.keys(NEW)) {
      const month = WORLD_WATERS.find((w) => w.id === id).arrives || "2026-11";
      const [y, m] = month.split("-").map(Number);
      const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
      const can = fishOf(`hazard:${id}`).filter((f) => !f.legendary && canHold(f.when, { day: `${month}-01`, days }));
      expect(can.length, id).toBeGreaterThanOrEqual(2);
    }
  });

  it("names every fish and water in words that pass, mid-sentence too", () => {
    for (const [id, ids] of Object.entries(NEW)) {
      for (const key of [`fishWater_hazard_${id}`, `fishWaterMid_hazard_${id}`, `fishMapLine_${id}`]) {
        expect(en[key], key).toBeTruthy();
        expect(lineProblems(en[key]), key).toEqual([]);
      }
      expect(en[`fishWaterMid_hazard_${id}`]).not.toMatch(/^The /);
      for (const f of ids) for (const key of [`fish_${f}`, `fishNote_${f}`]) expect(lineProblems(en[key] || ""), key).toEqual([]);
      for (const f of ids) for (const key of [`fish_${f}`, `fishNote_${f}`]) expect(en[key], key).toBeTruthy();
      // A name that begins "The" has its bare and mid-sentence forms ("the Wanderer", not "the The Wanderer").
      for (const f of ids) if (/^The /.test(en[`fish_${f}`])) expect([en[`fishBare_${f}`], en[`fishMid_${f}`]], f).toEqual([en[`fish_${f}`].slice(4), `the ${en[`fish_${f}`].slice(4)}`]);
      for (const f of FOUNDING_FISH.filter((x) => ids.includes(x.id))) for (const tag of tags(f.when)) expect(en[`favWhen_${tag.replace(":", "_")}`], tag).toBeTruthy();
    }
    // A launch water's landing says when it opens (frontier-first, as the Mere's jetty does).
    for (const w of WORLD_WATERS.filter((x) => x.landing)) expect(en[`fishMapClosed_${w.id}`], w.id).toBeTruthy();
  });

  it("holds the crab, the frog and the turtle about as big as a koi of their size", () => {
    expect(heldScale({ id: "netmender-crab" })).toBeGreaterThan(1.3);
    expect(heldScale({ id: "squelch-frog" })).toBeGreaterThan(1.2);
    expect(heldScale({ id: "the-wanderer" })).toBeCloseTo(1, 1);
    expect(heldScale({ id: "sound-moray" })).toBe(1);
    // The pikes' slim barracuda bodies are held at their own height (the owner, 2026-11-30: a fish held a little over
    // life size; at a koi's height they came out far longer than life).
    for (const id of ["toll-pike", "wheelwright-pike", "pikeman", "lockkeepers-pike", "starting-pistol-pike"]) expect(heldScale({ id }), id).toBeCloseTo(0.58);
  });

  it("opens every water's landing the month the water arrives, never before, and never moves it", () => {
    const at = (month) => ({ now: new Date(`${month}-10T12:00:00Z`), extras: APPROVED_TERRAIN });
    const prev = (month) => {
      const [y, m] = month.split("-").map(Number);
      return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
    };
    const ground = new Map();
    const stopsOn = (month) => {
      if (!ground.has(month)) ground.set(month, createGround(mapOf(worldState(emptyProgress(), at(month)))).waters.stops);
      return ground.get(month);
    };
    for (const id of Object.keys(NEW)) {
      const water = WORLD_WATERS.find((w) => w.id === id);
      const month = water.arrives || "2026-11";
      if (water.arrives) expect(stopsOn(prev(month)).some((s) => s.water === id), `${id} before ${month}`).toBe(false);
      const stops = stopsOn(month).filter((s) => s.water === id);
      expect(stops.map((s) => [s.id, s.kind]), id).toEqual([[`${id}-landing`, "landing"]]);
      for (const key of ["seat", "cast", "foot", "berth"]) expect(stops[0][key], `${id}.${key}`).toBeTruthy();
      const later = stopsOn("2027-12").find((s) => s.id === `${id}-landing`);
      expect([later.seat.x, later.seat.z], id).toEqual([stops[0].seat.x, stops[0].seat.z]);
      // A landing stored boat-only is boat-only for everyone.
      if (WATER_COURSES[id]?.boatOnly) expect(stops[0].boatOnly, id).toBe(true);
    }
  });
});

// Boat-only landings (the owner, 2026-11-25; carried over from the Timber Run review): fished from the boat at anchor,
// never sat at from the car, and never the Angler's morning stop.
describe("the boat-only landings", () => {
  it("are boat-only when stored so, and for a player with no lane near, from the map's own stops", () => {
    const ground = createGround(mapOf(worldState(emptyProgress(), { now: new Date("2027-07-10T12:00:00Z"), extras: APPROVED_TERRAIN })));
    const stop = (water) => ground.waters.stops.find((s) => s.id === `${water}-landing`);
    expect(stop("toasting-pond").boatOnly).toBe(true);
    expect(stop("holding-pattern").boatOnly).toBe(true);
    // Not stored boat-only, but no lane of a new player's comes near it (src/game/overworld-ground.js, farPark).
    expect(WATER_COURSES["soggy-fen"].boatOnly).toBeFalsy();
    expect(stop("soggy-fen").boatOnly).toBe(true);
    // The Far Sound's landing is never boat-only, even for a new player: the Wanderer can always be fished for.
    expect(stop("far-sound").boatOnly).toBeFalsy();
  });

  it("pass from the map to the layer, and are left out of the Angler's pick and the car's seat", () => {
    const engine = readFileSync(join(root, "src/game/overworld.js"), "utf8");
    expect(engine).toMatch(/waterStops: \(\) => \(ground\.waters\?\.stops \|\| \[\]\)\.map\(\(\{ id, water, kind, park, bank, cast, boatOnly \}\)/);
    const fishing = readFileSync(join(root, "src/rpg/ui/Fishing.jsx"), "utf8");
    expect(fishing).toMatch(/anglerStops\(fishableStopsOf\(stops\)\)/);
    expect(fishing).toMatch(/open\.filter\(\(stop\) => !stop\.boatOnly\)/);
    expect(fishing).toMatch(/isOpen && met && !boatOnly && \(/);
    // Not told to row out before the boat is patched; not told to log fish without Hazard's notes or at a closed landing.
    expect(fishing).toMatch(/t\(boatMended\(state\) \? "fishMapBoatOnly" : "fishMapBoatOnlyNotYet", lang\)/);
    expect(fishing).toMatch(/\{landing && isOpen && met && !boatMended\(state\) && /);
    expect(fishing).toMatch(/if \(stop\.id !== "boat" && stops\.some\(\(s\) => s\.id === stop\.id && s\.boatOnly\)\) return;/);
  });
});

// Who can see which landing as boat-only: a player with more open has more lanes, so never more boat-only landings
// than a player with nothing open. That player's, in any month, are BOAT_ONLY_LANDINGS: one list for everyone.
describe("the landings that can be boat-only", () => {
  const months = (from, to) => {
    const out = [];
    for (let [y, m] = from.split("-").map(Number); `${y}-${String(m).padStart(2, "0")}` <= to; m === 12 ? (y++, (m = 1)) : m++) out.push(`${y}-${String(m).padStart(2, "0")}`);
    return out;
  };
  const everything = { v: 1, pois: {}, welcomed: [] };
  for (let i = 0; i < 200; i++) everything.pois[`fondant-hills:${i}`] = Object.fromEntries([1, 2, 3, 4, 5, 6].map((n) => [n, { stars: 3, best: 2, aced: false, plays: 1 }]));
  const PROFILES = {
    nothing: emptyProgress(),
    everything,
    kept: { ...emptyProgress(), kept: { on: "2026-11-20", ids: [...BUILT_IN_FRONTIER_IDS].sort() } },
  };
  const stopsCache = new Map();
  const stopsOf = (name, month) => {
    const key = `${name}|${month}`;
    if (!stopsCache.has(key)) stopsCache.set(key, createGround(mapOf(worldState(PROFILES[name], { now: new Date(`${month}-10T12:00:00Z`), extras: APPROVED_TERRAIN }))).waters.stops);
    return stopsCache.get(key);
  };
  const ALL = months("2026-11", "2028-12");

  it("are the same list for everyone: a new player's in any month, and nobody else has more", () => {
    const nothing = new Set(ALL.flatMap((month) => stopsOf("nothing", month).filter((s) => s.boatOnly).map((s) => s.water)));
    expect([...nothing].sort()).toEqual([...BOAT_ONLY_LANDINGS]);
    for (const name of ["everything", "kept"]) {
      for (const month of ALL) for (const stop of stopsOf(name, month).filter((s) => s.boatOnly)) expect(BOAT_ONLY_LANDINGS, `${name} ${month} ${stop.id}`).toContain(stop.water);
    }
    for (const [water, course] of Object.entries(WATER_COURSES)) if (course.boatOnly) expect(BOAT_ONLY_LANDINGS).toContain(water);
  });

  it("are never the Angler's stop, on any day", () => {
    const stops = stopsOf("everything", "2027-12");
    const candidates = anglerStops(stops);
    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates.some((s) => s.kind === "landing" && BOAT_ONLY_LANDINGS.includes(s.water))).toBe(false);
    expect(stops.filter((s) => !candidates.includes(s)).map((s) => s.water).sort()).toEqual([...BOAT_ONLY_LANDINGS]);
    for (let d = 0; d < 120; d++) {
      const day = new Date(Date.UTC(2027, 11, 1 + d)).toISOString().slice(0, 10);
      const id = anglerStop(candidates, day);
      expect(BOAT_ONLY_LANDINGS.some((w) => id === `${w}-landing`), day).toBe(false);
    }
  });

  it("never include the Far Sound's, from March 2027 to June 2028, whatever a player has open", () => {
    for (const name of Object.keys(PROFILES)) {
      for (const month of months("2027-03", "2028-06")) {
        const landing = stopsOf(name, month).find((s) => s.id === "far-sound-landing");
        expect(landing, `${name} ${month}`).toBeTruthy();
        expect(landing.boatOnly, `${name} ${month}`).toBeFalsy();
      }
    }
  });
});

describe("the boat's words", () => {
  it("names a dock mid-sentence with a lower-case the", () => {
    expect(dockName({ id: "far-sound-landing", kind: "landing", water: "far-sound" }, "en", { mid: true })).toBe("the Far Sound landing");
    expect(dockName({ id: "far-sound-landing", kind: "landing", water: "far-sound" }, "en")).toBe("The Far Sound landing");
    expect(dockName({ id: "cinder-springs-landing", kind: "landing", water: "cinder-springs" }, "en", { mid: true })).toBe("Cinder Springs landing");
    expect(dockName({ id: "mere-jetty", kind: "jetty", water: "mere" }, "en", { mid: true })).toBe(en.boatDockJetty_mere);
    const boating = readFileSync(join(root, "src/rpg/ui/Boating.jsx"), "utf8");
    for (const key of ["boatRowTo", "boatHopOff", "boatComing"]) expect(boating, key).toMatch(new RegExp(`tf\\("${key}", lang, \\{ place: dockName\\([a-z]+, lang, \\{ mid: true \\}\\) \\}\\)`));
  });

  it("is mended once a fish is logged on the Mere and one on the Duckway", () => {
    const at = (ids) => ({ optIn: "accepted", fishing: { log: Object.fromEntries(ids.map((id) => [id, { first: "2026-11-20", best: 100, at: "", n: 1 }])), junk: {}, pity: { day: "" } } });
    expect(boatMended(at(["far-rower-perch"]))).toBe(false);
    expect(boatMended(at(["racing-roach", "sawdust-dace"]))).toBe(false);
    expect(boatMended(at(["sawdust-dace", "far-rower-perch", "racing-roach"]))).toBe(true);
    expect(boatMended({ ...at(["far-rower-perch", "racing-roach"]), optIn: "declined" })).toBe(false);
  });
});

