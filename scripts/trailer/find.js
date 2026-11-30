// Scouting for the trailer: which days are fair, and which of their daily holes can be aced in a way that does not
// depend on where the moving obstacles happen to be. Prints a table; changes nothing.
//
//   node scripts/trailer/find.js 2026-11-17 21
//
// The search runs the game's own physics in the page (src/game/physics.js, src/game/caddie.js), so a line found here
// is a line the engine plays.
import { openRig } from "./rig.js";

const from = process.argv[2] || "2026-11-17";
const days = Number(process.argv[3] || 14);

const rig = await openRig({ now: `${from}T12:00:00.000Z`, fakeClock: false });
try {
  await rig.goto("/terms");
  const found = await rig.page.evaluate(
    async ({ from, days }) => {
      const { weatherOn } = await import("/src/weather/weather.js");
      const { getDeterministicCalendar } = await import("/src/lib/game-data/calendar.js");
      const { getDailyHole } = await import("/src/lib/holes.js");
      const { PHYS, createWorld, stepWorld } = await import("/src/game/physics.js");
      const { cloneWorld, roll } = await import("/src/game/caddie.js");
      const PHASES = [0, 37, 91, 173, 311, 487];
      const rows = [];
      for (let d = 0; d < days; d++) {
        const date = new Date(Date.parse(`${from}T12:00:00.000Z`) + d * 86400000);
        const key = date.toISOString().slice(0, 10);
        const weather = weatherOn(key);
        const row = { key, weather: weather.kind, event: weather.event || "" };
        rows.push(row);
        if (weather.kind !== "fair" || weather.event) continue;
        const calendar = getDeterministicCalendar(date);
        const hole = await getDailyHole(calendar);
        if (!hole) continue;
        row.title = hole.title || hole.name || "";
        row.theme = calendar.activeTheme?.id || "";
        row.par = hole.par;
        row.obstacles = [...new Set((hole.obstacles || []).map((o) => o.type))].join(" ");
        // The world as the engine has it after `ticks` of standing about: the obstacles keep moving, the ball waits.
        const aged = (ticks) => {
          const world = createWorld(hole);
          for (let i = 0; i < ticks; i++) stepWorld(world);
          return world;
        };
        const fresh = aged(0);
        const later = PHASES.slice(1).map(aged);
        const aces = [];
        for (let a = 0; a < 720; a++) {
          const angle = (a * 0.5 * Math.PI) / 180;
          for (let p = 6; p <= 24; p++) {
            const speed = (PHYS.maxPuttSpeed * p) / 24;
            const vx = Math.sin(angle) * speed;
            const vz = Math.cos(angle) * speed;
            const world = cloneWorld(fresh);
            const t0 = world.tick || 0;
            let ticks = 0;
            if (!roll(world, vx, vz) || !world.sunk || world.strokes !== 1 || world.penalties) continue;
            ticks = (world.tick || 0) - t0;
            if (!later.every((start) => { const w = cloneWorld(start); return roll(w, vx, vz) && w.sunk && !w.penalties; })) continue;
            aces.push({ angle: a * 0.5, power: p / 24, vx, vz, ticks });
          }
        }
        row.aces = aces.length;
        // The most watchable: neither a tap-in nor a marathon. Kept with their neighbours' count, since a line whose
        // neighbours also drop is one that forgives a rounding error.
        row.lines = aces.slice(0, 400);
      }
      return rows;
    },
    { from, days }
  );
  for (const row of found) {
    const lines = row.lines || [];
    delete row.lines;
    console.log(JSON.stringify(row));
    const spread = new Map();
    for (const line of lines) spread.set(Math.round(line.angle / 5) * 5, (spread.get(Math.round(line.angle / 5) * 5) || 0) + 1);
    if (lines.length) console.log("   by angle:", JSON.stringify([...spread]), "sample:", JSON.stringify(lines.filter((_, i) => i % Math.ceil(lines.length / 6) === 0)));
  }
  if (rig.errors.length) console.log("page errors:", rig.errors.slice(0, 3));
} finally {
  await rig.close();
}
