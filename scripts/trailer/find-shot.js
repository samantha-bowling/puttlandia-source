// Scouting for the trailer's show-off putt: on the founding provinces' holes, which single putts drop for a hole in
// one by the longest way round (walls, obstacles, boost pads, ramps, pipes), whatever the moving obstacles are doing.
// Prints the eventful lines per hole; changes nothing.
//
//   node scripts/trailer/find-shot.js          tier 1 of every founding hole
//   node scripts/trailer/find-shot.js 1 2 3    those tiers
//
// The search runs the game's own physics in the page (src/game/physics.js), on the hole the game itself builds
// (src/lib/hole-jobs.js), so a line found here is a line the engine plays.
import { FILM_DAY } from "./cast.js";
import { openRig } from "./rig.js";

const LINE = process.argv[2] === "line";
const tiers = LINE ? [] : process.argv.slice(2).map(Number).filter(Boolean);
const rig = await openRig({ now: FILM_DAY, fakeClock: false });
try {
  await rig.goto("/terms");
  if (LINE) {
    // What one putt meets and when, in ticks (sixty a second) from the stroke: the sound mix's cue sheet.
    //   node scripts/trailer/find-shot.js line windmill-canton:0 <vx> <vz>
    const met = await rig.page.evaluate(
      async ({ poi, vx, vz }) => {
        const { runHoleJob } = await import("/src/lib/hole-jobs.js");
        const { createWorld, stepWorld, puttWorld } = await import("/src/game/physics.js");
        const world = createWorld(runHoleJob({ kind: "world", poi, tier: 1, now: Date.now() }));
        puttWorld(world, vx, vz);
        const out = [];
        for (let tick = 0; tick < 1500 && world.moving; tick++) {
          for (const event of stepWorld(world)) if (event.type !== "stopped") out.push([tick, event.type, event.obstacle?.type || ""]);
        }
        return { sunk: world.sunk, events: out };
      },
      { poi: process.argv[3], vx: Number(process.argv[4]), vz: Number(process.argv[5]) }
    );
    console.log(JSON.stringify(met));
  }
  const pois = await rig.page.evaluate(async () => {
    const { worldState } = await import("/src/lib/world.js");
    const { getWorldProgress } = await import("/src/lib/world-store.js");
    return worldState(getWorldProgress(), { now: new Date() })
      .provinces.slice(0, 4)
      .flatMap((entry) => entry.pois.map((poi) => poi.id));
  });
  for (const tier of LINE ? [] : tiers.length ? tiers : [1]) {
    for (const poi of pois) {
      const row = await rig.page.evaluate(
        async ({ poi, tier }) => {
          const { runHoleJob } = await import("/src/lib/hole-jobs.js");
          const { PHYS, createWorld, stepWorld, puttWorld } = await import("/src/game/physics.js");
          const { cloneWorld } = await import("/src/game/caddie.js");
          const hole = runHoleJob({ kind: "world", poi, tier, now: Date.now() });
          if (!hole) return { poi, tier, none: true };
          const aged = (ticks) => {
            const world = createWorld(hole);
            for (let i = 0; i < ticks; i++) stepWorld(world);
            return world;
          };
          const starts = [0, 37, 91, 173, 311, 487].map(aged);
          // One putt, played to rest: whether it dropped in one, how long it took, and what it met on the way.
          const play = (start, vx, vz) => {
            const world = cloneWorld(start);
            if (!puttWorld(world, vx, vz)) return null;
            const met = { wall: 0, hit: 0, launch: 0, zone: 0, pipe: 0 };
            let ticks = 0;
            for (; ticks < 1500 && world.moving; ticks++) {
              for (const event of stepWorld(world)) {
                if (event.type === "pipe-out") met.pipe += 1;
                else if (event.type in met) met[event.type] += 1;
              }
            }
            return world.sunk && world.strokes === 1 && !world.penalties ? { ticks, met } : null;
          };
          const lines = [];
          for (let a = 0; a < 720; a++) {
            const angle = (a * 0.5 * Math.PI) / 180;
            for (let p = 8; p <= 24; p++) {
              const speed = (PHYS.maxPuttSpeed * p) / 24;
              const vx = Math.sin(angle) * speed;
              const vz = Math.cos(angle) * speed;
              const first = play(starts[0], vx, vz);
              if (!first) continue;
              const score = first.met.wall + first.met.hit * 1.5 + first.met.launch * 2 + first.met.pipe * 2 + first.met.zone;
              if (score < 3 || first.ticks > 480) continue;
              if (!starts.slice(1).every((start) => play(start, vx, vz))) continue;
              lines.push({ angle: a * 0.5, power: Number((p / 24).toFixed(3)), vx, vz, ticks: first.ticks, score, ...first.met });
            }
          }
          lines.sort((one, other) => other.score - one.score || one.ticks - other.ticks);
          return { poi, tier, title: hole.title || hole.name || "", par: hole.par, obstacles: [...new Set((hole.obstacles || []).map((o) => o.type))].join(" "), found: lines.length, lines: lines.slice(0, 5) };
        },
        { poi, tier }
      );
      const { lines = [], ...rest } = row;
      console.log(JSON.stringify(rest));
      for (const line of lines) console.log("   ", JSON.stringify(line));
    }
  }
  if (rig.errors.length) console.log("page errors:", rig.errors.slice(0, 3));
} finally {
  await rig.close();
}
