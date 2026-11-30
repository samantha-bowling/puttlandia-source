// The first-time intro's closing picture (owner, 2026-11-27): behind a ball as it rolls into the cup, and what the
// game does about it. A second stroke on a founding green: the first is played off camera, to a spot with a clear
// straight line; the second is a player's own pull. Films out/intro-close/sink.
//   node scripts/trailer/intro-close.js [poi]
import { join } from "node:path";
import { rmSync, writeFileSync } from "node:fs";
import { FILM_DAY, seedDevice, seedMinistry } from "./cast.js";
import { OUT, openRig } from "./rig.js";

const ON = "ministry=preview&conversations=preview";
const rig = await openRig({ now: FILM_DAY });
const { page } = rig;
const folder = join(OUT, "intro-close", "sink");
rmSync(folder, { recursive: true, force: true });
const notes = {};
try {
  await rig.goto(`/terms?${ON}`);
  await seedDevice(page);
  await rig.goto(`/terms?${ON}`);
  await rig.until(() => true, { settle: 1500 });
  await seedMinistry(page);
  // Every open founding green: a first putt that comes to rest two to five away with nothing struck, then a second,
  // straight at the cup, that drops, and still drops a little firmer, softer or wide.
  const found = await page.evaluate(async (asked) => {
    const { worldState } = await import("/src/lib/world.js");
    const { getWorldProgress } = await import("/src/lib/world-store.js");
    const { runHoleJob } = await import("/src/lib/hole-jobs.js");
    const { PHYS, createWorld, stepWorld, puttWorld } = await import("/src/game/physics.js");
    const pois = asked ? [asked] : worldState(getWorldProgress(), { now: new Date() }).provinces.slice(0, 4).flatMap((entry) => entry.pois.filter((poi) => poi.state === "open").map((poi) => poi.id));
    const roll = (world, angle, power) => {
      const speed = power * PHYS.maxPuttSpeed;
      puttWorld(world, Math.sin(angle) * speed, Math.cos(angle) * speed);
      let ticks = 0;
      let touched = 0;
      for (; ticks < 2400 && world.moving; ticks++) for (const event of stepWorld(world)) if (event.type !== "stopped" && event.type !== "sunk") touched++;
      return { ticks, touched };
    };
    const out = [];
    for (const poi of pois) {
      const hole = runHoleJob({ kind: "world", poi, tier: 1, now: Date.now() });
      if (!hole) continue;
      let best = null;
      for (let deg = 0; deg < 360 && !best; deg += 2) {
        for (let power = 0.3; power <= 1.0001 && !best; power += 0.05) {
          const first = (deg * Math.PI) / 180;
          const make = () => { const world = createWorld(hole); const one = roll(world, first, power); return { world, one }; };
          const { world, one } = make();
          if (world.sunk || one.touched) continue;
          const gap = Math.hypot(hole.cup.x - world.ball.x, hole.cup.z - world.ball.z);
          if (gap < 2.4 || gap > 5) continue;
          const at = Math.atan2(hole.cup.x - world.ball.x, hole.cup.z - world.ball.z);
          for (let second = 0.25; second <= 0.7; second += 0.03) {
            const tryIt = (da, dp) => { const again = make().world; const two = roll(again, at + (da * Math.PI) / 180, second + dp); return { sunk: again.sunk, ...two }; };
            const main = tryIt(0, 0);
            if (!main.sunk || main.touched || main.ticks < 45) continue;
            if (![[1.5, 0], [-1.5, 0], [0, 0.03], [0, -0.03]].every(([da, dp]) => tryIt(da, dp).sunk)) continue;
            best = { poi, title: hole.title || hole.name, par: hole.par, first: { deg, power: Number(power.toFixed(2)) }, rest: [Number(world.ball.x.toFixed(2)), Number(world.ball.z.toFixed(2))], gap: Number(gap.toFixed(2)), second: Number(second.toFixed(2)), ticks: main.ticks };
            break;
          }
        }
      }
      if (best) out.push(best);
    }
    return out;
  }, process.argv[2] || null);
  for (const row of found) console.log("found:", JSON.stringify(row));
  const pick = found.find((row) => row.par >= 3) || found[0];
  if (!pick) throw new Error("no open green gives a clean two");
  notes.pick = pick;
  await rig.small(true);
  await rig.goto(`/play?mode=world&poi=${encodeURIComponent(pick.poi)}&tier=1&${ON}`);
  await rig.until(() => Boolean(window.game && document.querySelector("canvas")), { settle: 9000 });
  await rig.small(false);
  await rig.until(() => true, { settle: 600 });
  // The first stroke, off camera.
  await page.evaluate((go) => {
    const speed = go.power * 1; // scaled in the page below
    return speed;
  }, pick.first);
  await page.evaluate(async (go) => {
    const { PHYS } = await import("/src/game/physics.js");
    const angle = (go.deg * Math.PI) / 180;
    window.game.putt(Math.sin(angle) * go.power * PHYS.maxPuttSpeed, Math.cos(angle) * go.power * PHYS.maxPuttSpeed);
  }, pick.first);
  await rig.until(() => !window.game.getState().moving, { limit: 600 });
  await rig.until(() => true, { settle: 2500 });
  notes.afterFirst = await page.evaluate(() => { const s = window.game.getState(); return { ball: s.ballPos, strokes: s.strokes }; });
  console.log("after first:", JSON.stringify(notes.afterFirst));
  // The second: straight back is straight at wherever the camera faces, and after a stroke it faces the cup.
  const view = page.viewportSize();
  const grip = { x: view.width / 2, y: Math.round(view.height * 0.52) };
  const reach = pick.second * 150;
  let sunkAt = null;
  const frames = 44 + Math.ceil(pick.ticks / 2) + 120;
  await rig.film(folder, frames, async (i) => {
    if (i === 6) await page.mouse.move(grip.x, grip.y);
    if (i === 10) await page.mouse.down();
    if (i > 10 && i <= 28) await page.mouse.move(grip.x, grip.y + (reach * (i - 10)) / 18);
    if (i === 36) await page.mouse.up();
    if (i > 36 && sunkAt === null && (await page.evaluate(() => window.game.getState().sunk))) sunkAt = i;
  });
  notes.sunkAt = sunkAt;
  notes.frames = frames;
  notes.end = await page.evaluate(() => { const s = window.game.getState(); return { ball: s.ballPos, strokes: s.strokes, sunk: s.sunk, text: document.body.innerText.slice(0, 200).replace(/\n+/g, " | ") }; });
} finally {
  writeFileSync(join(OUT, "intro-close-notes.json"), JSON.stringify(notes, null, 2));
  console.log("notes:", JSON.stringify(notes).slice(0, 900));
  await rig.close();
}
