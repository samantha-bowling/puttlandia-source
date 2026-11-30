// Fight temperaments and size-scaled pull (the owner, 2026-11-27: planning doc new-waters-fish-approved-2026-11-27,
// "Temperaments"; the sprinter's fast reel ruled the same day). Shorter fights that always end, by tier (the owner,
// 2026-11-28: planning doc fishing-fun-review-2026-11-28).
import { describe, expect, it } from "vitest";
import { FIGHT_LINE, FIGHT_TIRE, FIGHT_PHASES, TEMPERS, tiredAt, restTone, temperOf, sizeAt, sizePull, fights, fightFor, fightStart, fightStep, fightPhase, FOUNDING_FISH } from "@/rpg/pastimes/fishing";

const fishOf = (extra = {}) => ({ id: "test-fish", size: [20, 40], ...extra });
const mmAt = (f, at) => Math.round((f.size[0] + (f.size[1] - f.size[0]) * at) * 10);
const runs = (fight) => fight.script.filter((p) => p.kind === "run");
const rests = (fight) => fight.script.filter((p) => p.kind === "rest");
const near = (a, b) => expect(Math.abs(a - b)).toBeLessThanOrEqual(0.02); // the script is rounded to hundredths, and a multiplier carries the rounding

const play = (fight, seconds = 200) => {
  let st = fightStart(fight);
  const dt = 1 / 30;
  let tightSeen = false;
  while (st.t < seconds && !st.landed) {
    const phase = fightPhase(fight, st.t);
    st = fightStep(fight, st, phase.kind === "run" ? { pull: -phase.dir, hold: false } : { pull: 0, hold: true }, dt);
    tightSeen ||= st.tight;
  }
  return { ...st, tightSeen };
};

describe("fight temperaments", () => {
  it("the table holds the approved multipliers, frozen", () => {
    expect(Object.isFrozen(TEMPERS)).toBe(true);
    expect(TEMPERS).toEqual({
      steady: { run: 1, rest: 1, reel: 1, flip: false },
      sprinter: { run: 1.45, rest: 0.6, reel: 2.35, flip: false },
      sulker: { run: 0.7, rest: 1.6, reel: 0.6, flip: false },
      zigzag: { run: 0.6, rest: 0.7, reel: 1, flip: true },
    });
  });

  it("each temper scales the steady fight's runs and rests by its own multipliers, from the same draws", () => {
    for (const tier of [{}, { rare: true }, { legendary: true }]) {
      const steady = fightFor({ seed: "t", fish: fishOf(tier), mm: 300 });
      for (const [name, how] of Object.entries(TEMPERS)) {
        const fight = fightFor({ seed: "t", fish: fishOf({ ...tier, temper: name }), mm: 300 });
        expect(fight.temper).toBe(name);
        expect(fight.reel).toBe(how.reel);
        expect(fight.line).toBe(steady.line);
        runs(fight).forEach((p, i) => near(p.dur, runs(steady)[i].dur * how.run));
        rests(fight).forEach((p, i) => near(p.dur, rests(steady)[i].dur * how.rest));
      }
    }
  });

  it("only a sulker's rests are heavy, and reeling in one is slower; a sprinter's reels faster", () => {
    const reeled = (temper) => {
      const fight = fightFor({ seed: "r", fish: fishOf({ rare: true, temper }), mm: 300 });
      const rest = fight.script.findIndex((p) => p.kind === "rest");
      const t = fight.script.slice(0, rest).reduce((n, p) => n + p.dur, 0) + 0.01;
      const st = { ...fightStart(fight), t };
      return { fight, gone: st.line - fightStep(fight, st, { pull: 0, hold: true }, 0.1).line };
    };
    const steady = reeled("steady");
    const sulker = reeled("sulker");
    const sprinter = reeled("sprinter");
    expect(rests(sulker.fight).every((p) => p.heavy === true)).toBe(true);
    for (const name of ["steady", "sprinter", "zigzag"]) expect(fightFor({ seed: "r", fish: fishOf({ temper: name }), mm: 300 }).script.some((p) => p.heavy)).toBe(false);
    near(sulker.gone, steady.gone * 0.6);
    near(sprinter.gone, steady.gone * 2.35);
  });

  it("a zigzagger changes direction on every run", () => {
    for (const seed of ["a", "b", "c", "d", "e"]) {
      const dirs = runs(fightFor({ seed, fish: fishOf({ temper: "zigzag" }), mm: 300 })).map((p) => p.dir);
      dirs.slice(1).forEach((dir, i) => expect(dir, seed).toBe(-dirs[i]));
    }
  });

  it("a zigzagger still alternates when the script loops round", () => {
    expect(FIGHT_PHASES % 2).toBe(0);
    for (const seed of ["a", "b", "c"]) {
      const fight = fightFor({ seed, fish: fishOf({ temper: "zigzag" }), mm: 300 });
      const total = fight.script.reduce((n, p) => n + p.dur, 0);
      const dirs = [];
      let t = 0.001;
      for (let lap = 0; lap < 3; lap++) for (const p of fight.script) {
        const phase = fightPhase(fight, t);
        if (phase.kind === "run") dirs.push(phase.dir);
        t += p.dur;
      }
      expect(t).toBeGreaterThan(total * 2);
      dirs.slice(1).forEach((dir, i) => expect(dir, `${seed} run ${i + 1}`).toBe(-dirs[i]));
    }
  });

  it("each fight's rests show as one tone throughout: heavy for a sulker, quick for a sprinter", () => {
    const tone = (temper) => restTone(fightFor({ seed: "a", fish: fishOf({ temper }), mm: 300 }));
    expect([tone("steady"), tone("sprinter"), tone("sulker"), tone("zigzag"), tone(undefined)]).toEqual(["rest", "quick", "heavy", "rest", "rest"]);
    expect(restTone({})).toBe("rest");
  });

  it("the other tempers run the way the cast deals, as today", () => {
    for (const seed of ["a", "b", "c"]) {
      const steady = runs(fightFor({ seed, fish: fishOf(), mm: 300 })).map((p) => p.dir);
      for (const name of ["sprinter", "sulker"]) expect(runs(fightFor({ seed, fish: fishOf({ temper: name }), mm: 300 })).map((p) => p.dir)).toEqual(steady);
    }
  });

  it("a fish with no temper (or one not in the table) fights exactly as a steady one", () => {
    expect(temperOf(fishOf())).toBe("steady");
    expect(temperOf(fishOf({ temper: "grumpy" }))).toBe("steady");
    for (const temper of ["toString", "constructor", "__proto__", "hasOwnProperty", 1, null]) expect(temperOf(fishOf({ temper })), String(temper)).toBe("steady");
    for (const seed of ["a", "b"]) for (const mm of [200, 310, 400]) {
      const steady = fightFor({ seed, fish: fishOf({ temper: "steady" }), mm });
      expect(fightFor({ seed, fish: fishOf(), mm })).toEqual(steady);
      expect(fightFor({ seed, fish: fishOf({ temper: "grumpy" }), mm })).toEqual(steady);
    }
  });

  it("is the same from the same seed, fish and size, and differs with the seed", () => {
    for (const temper of Object.keys(TEMPERS)) {
      const f = fishOf({ temper, rare: true });
      expect(fightFor({ seed: "s", fish: f, mm: 333 })).toEqual(fightFor({ seed: "s", fish: f, mm: 333 }));
      expect(fightFor({ seed: "s", fish: f, mm: 333 })).not.toEqual(fightFor({ seed: "t", fish: f, mm: 333 }));
    }
  });
});

describe("size sets how hard it pulls", () => {
  it("where the catch sits in its range, from 0 to 1", () => {
    const f = fishOf();
    expect(sizeAt(f, 200)).toBe(0);
    expect(sizeAt(f, 300)).toBe(0.5);
    expect(sizeAt(f, 400)).toBe(1);
    expect(sizeAt(f, 100)).toBe(0);
    expect(sizeAt(f, 500)).toBe(1);
    expect(sizePull(f, 200).run).toBeCloseTo(0.95);
    expect(sizePull(f, 400).run).toBeCloseTo(1.1);
    expect(sizePull(f, 200).line).toBeCloseTo(0.85);
    expect(sizePull(f, 400).line).toBeCloseTo(1.25);
  });

  it("scales the runs a little and the line out fully, never the rests; tier strength still applies", () => {
    for (const temper of Object.keys(TEMPERS)) for (const tier of [{}, { rare: true }, { legendary: true }]) {
      // The same draws need the same mm in the seed, so compare a fish against a copy whose range moves round it.
      const small = fishOf({ ...tier, temper, size: [30, 50] }); // 30 cm is its smallest
      const big = fishOf({ ...tier, temper, size: [10, 30] }); // 30 cm is its biggest
      const a = fightFor({ seed: "z", fish: small, mm: 300 });
      const b = fightFor({ seed: "z", fish: big, mm: 300 });
      expect(a.size).toEqual({ run: 0.95, line: 0.85 });
      expect(b.size).toEqual({ run: 1.1, line: 1.25 });
      const line = FIGHT_LINE[tier.legendary ? "legendary" : tier.rare ? "rare" : "common"];
      near(a.line, line * 0.85);
      near(b.line, line * 1.25);
      runs(b).forEach((p, i) => near(p.dur, (runs(a)[i].dur / 0.95) * 1.1));
      expect(rests(b).map((p) => p.dur)).toEqual(rests(a).map((p) => p.dur));
      expect(runs(b).map((p) => p.dir)).toEqual(runs(a).map((p) => p.dir));
    }
  });

  it("does not change which fish fight: a small common fish still comes straight in", () => {
    for (const temper of Object.keys(TEMPERS)) {
      const f = fishOf({ temper });
      expect(fights(f, 200)).toBe(false);
      expect(fights(f, 400)).toBe(true);
      expect(fights(fishOf({ temper, rare: true }), 200)).toBe(true);
    }
  });
});

// Landing times by temper and tier, so a retune can never leave a fish that cannot be landed. A well-played fight is
// held against each run and reeled in each rest, as in tests/fishing.test.js.
describe("every temper can be landed, at every tier", () => {
  const SEEDS = Array.from({ length: 60 }, (_, i) => `land-${i}`);
  const times = (fish, at) => SEEDS.map((seed) => play(fightFor({ seed, fish, mm: mmAt(fish, at) }))).map((st) => {
    expect(st.landed).toBe(true);
    expect(st.tightSeen).toBe(false);
    return st.t;
  });
  const median = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];

  for (const temper of Object.keys(TEMPERS)) {
    it(`a ${temper}: common and rare in good time, even the biggest; legendary in the end`, () => {
      for (const tier of [{}, { rare: true }]) for (const at of [2 / 3, 1]) {
        const list = times(fishOf({ ...tier, temper }), at);
        expect(median(list), `${temper} ${JSON.stringify(tier)} ${at}`).toBeLessThan(30);
        expect(Math.max(...list), `${temper} ${JSON.stringify(tier)} ${at}`).toBeLessThan(40);
      }
      for (const at of [0.5, 1]) {
        const list = times(fishOf({ legendary: true, temper }), at);
        expect(median(list), `${temper} legendary ${at}`).toBeLessThan(50);
        expect(Math.max(...list), `${temper} legendary ${at}`).toBeLessThan(120);
      }
    });
  }

  it("left alone, only pulled, or held off the middle, no fish of any tier ever lands, even long after it tires", () => {
    const hands = [{ pull: 0, hold: false }, { pull: -1, hold: false }, { pull: 1, hold: false }, { pull: 0.8, hold: true }, { pull: -0.8, hold: true }];
    for (const temper of Object.keys(TEMPERS)) for (const tier of [{}, { rare: true }, { legendary: true }]) for (const hand of hands) for (const dt of [1 / 30, 0.1]) {
      const fight = fightFor({ seed: "alone", fish: fishOf({ ...tier, temper }), mm: 400 });
      let st = fightStart(fight);
      while (st.t < 600) st = fightStep(fight, st, hand, dt);
      expect(st.landed, `${temper} ${JSON.stringify(tier)} ${JSON.stringify(hand)} ${dt}`).toBe(false);
      expect(st.tired).toBe(1);
    }
  });

  it("a fight left alone never lands", () => {
    for (const temper of Object.keys(TEMPERS)) {
      const fight = fightFor({ seed: "idle", fish: fishOf({ temper, rare: true }), mm: 400 });
      let st = fightStart(fight);
      for (let i = 0; i < 60 * 30; i++) st = fightStep(fight, st, { pull: 0, hold: false }, 1 / 30);
      expect(st.landed).toBe(false);
    }
  });
});

describe("Timber Run's fish fight as approved", () => {
  it("sawdust dace steady, lumberjack perch sprinter, knotty gudgeon sulker, log flume eel zigzag", () => {
    const of = (id) => FOUNDING_FISH.find((f) => f.id === id).temper;
    expect([of("sawdust-dace"), of("lumberjack-perch"), of("knotty-gudgeon"), of("log-flume-eel")]).toEqual(["steady", "sprinter", "sulker", "zigzag"]);
  });

  it("every temper given to a fish is in the table", () => {
    for (const f of FOUNDING_FISH) if (f.temper !== undefined) expect(TEMPERS[f.temper], f.id).toBeDefined();
  });
});

// A typical player (the owner, 2026-11-27: tune the fight to real players, not frame-perfect play; 2026-11-28: half a
// second behind, as a thumb on a phone is, and shorter fights). They pull against a run, and hold to reel in a rest,
// as the fish was 0.5 s ago. Every fish that fights, at the top of its size range, over 200 casts each. The targets
// (planning doc fishing-fun-review-2026-11-28): a common fish's median about 6 s, a rare one's 15, a legendary one's 30
// (TARGET, with a little room); the slowest cast in twenty no more than twice the target; nothing unlandable. At 30
// frames a second, and again at the engine's slowest step (0.1 s).
describe("a typical player lands every fish in good time", () => {
  const REACTION = 0.5;
  const CASTS = 200;
  const GIVE_UP = 300;
  const TARGET = { common: 6.5, rare: 17, legendary: 34 };
  const SPREAD = 2;
  const tierOf = (f) => (f.legendary ? "legendary" : f.rare ? "rare" : "common");
  const human = (fight, dt) => {
    let st = fightStart(fight);
    while (st.t < GIVE_UP && !st.landed) {
      const phase = fightPhase(fight, Math.max(0, st.t - REACTION));
      st = fightStep(fight, st, phase.kind === "run" ? { pull: -phase.dir, hold: false } : { pull: 0, hold: true }, dt);
    }
    return st.landed ? st.t : Infinity;
  };
  const at = (list, q) => list[Math.min(list.length - 1, Math.floor(list.length * q))];
  const fighters = FOUNDING_FISH.filter((f) => fights(f, f.size[1] * 10));

  for (const [dt, label] of [[1 / 30, "30 frames a second"], [0.1, "the slowest step, 0.1 s"]]) {
    it(`at ${label}`, () => {
      const groups = {};
      const problems = [];
      const named = {};
      for (const f of fighters) {
        const times = Array.from({ length: CASTS }, (_, i) => human(fightFor({ seed: `typical-${i}`, fish: f, mm: f.size[1] * 10 }), dt)).sort((a, b) => a - b);
        const tier = tierOf(f);
        const median = at(times, 0.5);
        const p95 = at(times, 0.95);
        if (!Number.isFinite(times[times.length - 1])) problems.push(`${f.id}: not landed in ${GIVE_UP} s`);
        if (median > TARGET[tier]) problems.push(`${f.id} (${tier}): median ${median.toFixed(1)} s over ${TARGET[tier]}`);
        if (p95 > SPREAD * TARGET[tier]) problems.push(`${f.id}: p95 ${p95.toFixed(1)} s over ${SPREAD} x the target ${TARGET[tier]}`);
        (groups[`${tier} ${temperOf(f)}`] ||= []).push(...times);
        if (f.legendary) named[f.id] = { median, p95 };
      }
      const rows = Object.entries(groups)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, list]) => {
          list.sort((a, b) => a - b);
          return `${key.padEnd(20)} ${String(list.length / CASTS).padStart(3)} fish  median ${at(list, 0.5).toFixed(1).padStart(5)} s  p95 ${at(list, 0.95).toFixed(1).padStart(5)} s`;
        });
      const legends = Object.entries(named).map(([id, { median, p95 }]) => `${id.padEnd(20)}        median ${median.toFixed(1).padStart(5)} s  p95 ${p95.toFixed(1).padStart(5)} s`);
      console.log([`A typical player (${REACTION} s late, step ${dt.toFixed(3)} s), top of each fish's range, ${CASTS} casts a fish:`, ...rows, ...legends].join("\n"));
      expect(named.coelacanth, "the coelacanth fights").toBeDefined();
      expect(named["the-wanderer"], "the Wanderer fights").toBeDefined();
      expect(problems).toEqual([]);
    }, 300000);
  }
});

// Every fight ends (the owner, 2026-11-28): a slow player, or one who only ever holds the reel, still lands the fish,
// because it tires; one who does nothing at all never does (the test above, "a fight left alone never lands").
describe("the fish tires, so every fight ends", () => {
  const land = (fight, how, dt = 1 / 30, most = 300) => {
    let st = fightStart(fight);
    while (st.t < most && !st.landed) st = fightStep(fight, st, how(fight, st), dt);
    return st.landed ? st.t : Infinity;
  };
  const late = (reaction) => (fight, st) => {
    const phase = fightPhase(fight, Math.max(0, st.t - reaction));
    return phase.kind === "run" ? { pull: -phase.dir, hold: false } : { pull: 0, hold: true };
  };
  const holdOnly = () => ({ pull: 0, hold: true });
  const tier = (f) => (f.legendary ? "legendary" : f.rare ? "rare" : "common");
  const fighters = FOUNDING_FISH.filter((f) => fights(f, f.size[1] * 10));

  it("tires from its tier's time, and is spent its ramp later", () => {
    for (const [name, [after, ramp]] of Object.entries(FIGHT_TIRE)) {
      const fight = fightFor({ seed: "tire", fish: fishOf(name === "common" ? {} : { [name]: true }), mm: 400 });
      expect(fight.tire).toEqual([after, ramp]);
      expect(tiredAt(fight, 0)).toBe(0);
      expect(tiredAt(fight, after)).toBe(0);
      expect(tiredAt(fight, after + ramp / 2)).toBeCloseTo(0.5);
      expect(tiredAt(fight, after + ramp)).toBe(1);
      expect(tiredAt(fight, after + ramp * 9)).toBe(1);
    }
  });

  it("a slow player (0.8 s behind) lands every fighter, the biggest too, inside three times its tier's target", () => {
    const most = { common: 20, rare: 50, legendary: 100 };
    for (const f of fighters) for (let i = 0; i < 40; i++) {
      const t = land(fightFor({ seed: `slow-${i}`, fish: f, mm: f.size[1] * 10 }), late(0.8));
      expect(t, `${f.id}/${i}`).toBeLessThan(most[tier(f)]);
    }
  });

  it("holding the reel the whole time lands it in the end, but slower than reading the fish", () => {
    for (const f of fighters.filter((x) => x.rare || x.legendary)) for (let i = 0; i < 10; i++) {
      const fight = fightFor({ seed: `hold-${i}`, fish: f, mm: f.size[1] * 10 });
      const held = land(fight, holdOnly);
      expect(held, `${f.id}/${i}`).toBeLessThan(120);
      expect(held, `${f.id}/${i}`).toBeGreaterThan(land(fight, late(0)));
    }
  });
});
