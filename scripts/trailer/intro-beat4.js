// The first-time intro's golf beat, rough (2026-11-27): in the Workshop a citizen puts molasses in front of the cup,
// presses Test play, and putts into it. Two filmed shots:
//   out/intro-beat4/build/*.jpg   the builder (whole screen; the edit cuts it to the list and the plan)
//   out/intro-beat4/play/*.jpg    the putt on the hole just built
// The lip-out itself is the cinema kit's and not on main yet: here the ball simply stops short.
//
//   node scripts/trailer/intro-beat4.js
import { join } from "node:path";
import { existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { FILM_DAY, seedDevice } from "./cast.js";
import { OUT, openRig } from "./rig.js";

// `plan` searches for the hole and the putt and writes out/intro-beat4-plan.json; with no argument the film reads it.
const mode = process.argv[2] || "film";
const PLAN_FILE = join(OUT, "intro-beat4-plan.json");
// `build` films only the Workshop, laid out as a phone (a third the size) so it fills a tall frame.
const rig = await openRig(mode === "build" ? { now: FILM_DAY, scale: 3 } : { now: FILM_DAY, density: mode === "plan" ? 1 : 2 });
const { page } = rig;
const folder = join(OUT, "intro-beat4");
if (mode === "film") rmSync(folder, { recursive: true, force: true });
if (mode === "build") rmSync(join(folder, "build-phone"), { recursive: true, force: true });
const notes = {};

// A pointer to film: the browser draws none of its own.
const showPointer = () =>
  page.evaluate(() => {
    const dot = document.createElement("div");
    dot.id = "film-pointer";
    dot.style.cssText = "position:fixed;left:0;top:0;width:44px;height:44px;pointer-events:none;z-index:99999;transform:translate(-100px,-100px);transform-origin:0 0";
    dot.innerHTML = '<svg viewBox="0 0 24 24" width="44" height="44"><path d="M4 2 L4 19 L8.5 15 L11.5 22 L14.5 20.7 L11.6 14 L18 14 Z" fill="#fff" stroke="#1e1b4b" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    document.body.appendChild(dot);
    const follow = (event) => {
      dot.style.transform = `translate(${event.clientX}px,${event.clientY}px) scale(${event.buttons ? 0.86 : 1})`;
    };
    for (const kind of ["pointermove", "pointerdown", "pointerup"]) document.addEventListener(kind, follow, true);
  });

const centre = async (locator) => {
  const box = await locator.boundingBox();
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
};
const ease = (t) => t * t * (3 - 2 * t);
const between = (a, b, t) => ({ x: a.x + (b.x - a.x) * ease(t), y: a.y + (b.y - a.y) * ease(t) });

try {
  await rig.goto("/terms");
  notes.cast = await seedDevice(page);
  if (mode === "plan") {
    // Owner, 2026-11-27: the ball should knock about a few obstacles before it sticks. Many lanes are dealt (four
    // posts, gnomes and flamingos, between the tee and the molasses) and on each every pull is tried on the game's own
    // physics. Kept: a putt that strikes at least three times, touches nothing that moves, and stops in the molasses
    // by the cup, and whose near neighbours (a hair more or less pull, a hair either side) do the same.
    const found = await page.evaluate(async () => {
      const { draftToHole } = await import("/src/lib/holes.js");
      const { PHYS, createWorld, stepWorld, puttWorld } = await import("/src/game/physics.js");
      let seed = 20261127;
      const rand = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
      const fixed = [
        { type: "boost", x: -2.4, z: 5.2 },
        { type: "windmill", x: 2.3, z: 4.6 },
        { type: "molasses", x: 0, z: -5.2 },
      ];
      const run = (hole, angle, power) => {
        const world = createWorld(hole);
        const speed = power * PHYS.maxPuttSpeed;
        puttWorld(world, Math.sin(angle) * speed, Math.cos(angle) * speed);
        const struck = [];
        let sticky = false;
        let bad = false;
        let walls = 0;
        let ticks = 0;
        let last = -99;
        for (; ticks < 2400 && world.moving && !bad; ticks++) {
          for (const event of stepWorld(world)) {
            const type = event.obstacle?.type;
            if (event.type === "hit" && (type === "gnome" || type === "flamingo")) {
              // One knock is one strike, however many ticks the two are in touch.
              if (struck.at(-1) !== event.obstacle.id || ticks - last > 12) struck.push(event.obstacle.id);
              last = ticks;
            }
            else if (event.type === "zone" && type === "molasses") sticky = true;
            else if (event.type === "wall") walls++;
            else if (event.type !== "stopped" && event.type !== "sunk") bad = true;
          }
        }
        const gap = Math.hypot(world.ball.x - hole.cup.x, world.ball.z - hole.cup.z);
        const inPatch = Math.hypot(world.ball.x, world.ball.z + 5.2) < 1.3;
        return { ok: !bad && sticky && !world.sunk && !world.moving && inPatch, struck, walls, ticks, gap, x: world.ball.x, z: world.ball.z };
      };
      let best = null;
      for (let lane = 0; lane < 120; lane++) {
        const posts = [];
        for (let tries = 0; posts.length < 4 && tries < 200; tries++) {
          const post = { type: rand() < 0.5 ? "gnome" : "flamingo", x: Number((rand() * 4.6 - 2.3).toFixed(1)), z: Number((rand() * 7.6 - 3.8).toFixed(1)) };
          if (posts.every((other) => Math.hypot(other.x - post.x, other.z - post.z) > 1.7)) posts.push(post);
        }
        const obstacles = [...fixed.slice(0, 2), ...posts, fixed[2]].map((o, i) => ({ id: `obs-film-${i}`, speed: 1.2, ...o }));
        const hole = draftToHole({ title: "", par: 3, themeId: "candyland-duchy", obstacles });
        for (let deg = 135; deg <= 225; deg += 0.5) {
          for (let power = 0.62; power <= 1.0001; power += 0.02) {
            const angle = (deg * Math.PI) / 180;
            const main = run(hole, angle, power);
            if (!main.ok || main.struck.length < 2 || new Set(main.struck).size < 2) continue;
            let steady = true;
            for (const [da, dp] of [[0.3, 0], [-0.3, 0], [0, 0.012], [0, -0.012], [0.3, 0.012], [-0.3, -0.012]]) {
              const near = run(hole, angle + (da * Math.PI) / 180, Math.min(1, power + dp));
              if (!near.ok || near.struck.length < 1) steady = false;
            }
            if (!steady) continue;
            const score = Math.min(main.struck.length, 4) * 2 + new Set(main.struck).size * 3 + Math.min(main.walls, 2) - main.gap * 1.5;
            if (!best || score > best.score) best = { score, lane, obstacles, deg, power: Number(power.toFixed(2)), strikes: main.struck, walls: main.walls, ticks: main.ticks, gap: Number(main.gap.toFixed(2)), rest: [Number(main.x.toFixed(2)), Number(main.z.toFixed(2))] };
          }
        }
      }
      return best;
    });
    console.log("plan:", JSON.stringify(found));
    if (!found) throw new Error("no lane gave a steady putt that knocks about and sticks");
    writeFileSync(PLAN_FILE, JSON.stringify(found, null, 2));
    notes.plan = found;
    throw Object.assign(new Error("planned"), { planned: true });
  }
  if (!existsSync(PLAN_FILE)) throw new Error("run `intro-beat4.js plan` first");
  const planned = JSON.parse(readFileSync(PLAN_FILE, "utf8"));
  await rig.small(true);
  await rig.goto("/builder");
  await rig.until("main, h1", { settle: 3000 });
  await rig.small(false);
  await rig.until(() => true, { settle: 800 });

  // An empty lane to begin with: the starter's four obstacles are taken away as a player would, with Delete.
  const lane = page.locator('[role="group"]').filter({ has: page.locator('[role="img"]') }).first();
  for (let i = 0; i < 8; i++) {
    const first = lane.locator("button[aria-pressed]").first();
    if (!(await first.count())) break;
    await first.focus();
    await page.keyboard.press("Delete");
    await rig.until(() => true, { settle: 200 });
  }
  notes.left = await lane.locator("button[aria-pressed]").count();
  await page.evaluate(() => document.activeElement?.blur());
  await showPointer();

  // A full hole, then the mistake: the molasses goes down last, on the line, in front of the cup.
  const NAMES = { boost: "Boost pad", windmill: "Windmill", gnome: "Gnome", flamingo: "Flamingo", molasses: "Molasses" };
  const PLAN = planned.obstacles.map((o) => [NAMES[o.type], o.x, o.z]);
  const play = page.getByRole("button", { name: /Test play/ }).first();
  const rect = await lane.boundingBox();
  const at = (x, z) => ({ x: rect.x + (x / 7.5 + 0.5) * rect.width, y: rect.y + (z / 18 + 0.5) * rect.height });
  const playAt = await centre(play);
  const tiles = [];
  for (const [name] of PLAN) tiles.push(await centre(page.locator("button").filter({ hasText: name }).first()));
  notes.points = { rect, tiles, playAt };
  let cur = { x: rect.x + rect.width * 0.5, y: rect.y + rect.height * 0.78 };
  let from = cur;
  let patchAt = cur;
  await page.mouse.move(cur.x, cur.y);
  const move = async (p) => {
    cur = p;
    await page.mouse.move(p.x, p.y);
  };
  const STEP = 22;
  const end = 8 + PLAN.length * STEP;
  notes.buildFrames = end + 22;
  await rig.film(join(folder, mode === "build" ? "build-phone" : "build"), notes.buildFrames, async (i) => {
    const k = Math.floor((i - 8) / STEP);
    const j = (i - 8) % STEP;
    if (i >= 8 && k < PLAN.length) {
      const [, x, z] = PLAN[k];
      if (j === 0) from = cur;
      if (j <= 6) await move(between(from, tiles[k], j / 6));
      if (j === 7) await page.mouse.down();
      if (j === 8) await page.mouse.up();
      if (j === 10) {
        patchAt = await centre(lane.locator('button[aria-pressed="true"]').first());
        from = cur;
      }
      if (j >= 11 && j <= 13) await move(between(from, patchAt, (j - 10) / 3));
      if (j === 14) await page.mouse.down();
      if (j >= 15 && j <= 20) await move(between(patchAt, at(x, z), (j - 14) / 6));
      if (j === 21) await page.mouse.up();
    }
    if (i === end) from = cur;
    if (i >= end && i <= end + 12) await move(between(from, playAt, (i - end) / 12));
    if (i === end + 15) await page.mouse.down();
    if (i === end + 17) await page.mouse.up();
  });
  if (mode === "build") throw Object.assign(new Error("built"), { planned: true });
  notes.draft = await page.evaluate(() => window.sessionStorage.getItem("puttlandia_draft_hole_v1"));

  // The hole just built, in play. The page got there by the builder's own Test play.
  await rig.small(true);
  await rig.until(() => Boolean(window.game && document.querySelector("canvas")), { settle: 9000 });
  await rig.small(false);
  await rig.hud(false);
  await rig.until(() => true, { settle: 800 });
  // The planned putt as a player's own pull: the pointer goes down, draws back and lets go. A drag of MAX_DRAG_PX
  // (150) is full power, and from the tee the camera looks straight down the lane, so the drag needs no turning.
  const view = page.viewportSize();
  const grip = { x: view.width / 2, y: Math.round(view.height * 0.52) };
  const angle = (planned.deg * Math.PI) / 180;
  // Full power is any drag of 150 or more: a full-power pull goes a little past, as a hand would.
  const reach = (planned.power >= 0.995 ? 1.2 : planned.power) * 150;
  const pull = { x: grip.x - Math.sin(angle) * reach, y: grip.y - Math.cos(angle) * reach };
  notes.pull = pull;
  let rested = null;
  const path = [];
  const frames = 60 + Math.ceil(planned.ticks / 2) + 45;
  notes.playFrames = frames;
  await rig.film(join(folder, "play"), frames, async (i) => {
    if (i === 8) await page.mouse.move(grip.x, grip.y);
    if (i === 12) await page.mouse.down();
    if (i > 12 && i <= 34) {
      const t = ease((i - 12) / 22);
      await page.mouse.move(grip.x + (pull.x - grip.x) * t, grip.y + (pull.y - grip.y) * t);
    }
    if (i === 46) await page.mouse.up();
    if (i > 46 && i % 10 === 0) path.push(await page.evaluate(() => { const b = window.game.getState().ballPos; return [Number(b.x.toFixed(2)), Number(b.z.toFixed(2))]; }));
    if (i > 54 && rested === null && !(await page.evaluate(() => window.game.getState().moving))) rested = i;
  });
  notes.path = path;
  notes.rested = rested;
  notes.rest = await page.evaluate(() => { const s = window.game.getState(); return { ball: s.ballPos, cup: s.cupPos, strokes: s.strokes, sunk: s.sunk }; });
  if (rig.errors.length) notes.errors = rig.errors.slice(0, 3);
} catch (error) {
  if (!error.planned) throw error;
} finally {
  writeFileSync(join(OUT, "intro-beat4-notes.json"), JSON.stringify(notes, null, 2));
  console.log("notes:", JSON.stringify(notes).slice(0, 900));
  await rig.close();
}
