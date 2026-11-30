// More moments for the first-time intro (owner, 2026-11-27): the companion front and centre, fishing, the car show,
// the Produce Show, the student in person, and Puttington through its arch. Stills in out/intro-moments/, and
// out/intro-beat2/gate filmed.
//   node scripts/trailer/intro-moments2.js duck|fishing|student|gate|carshow|produce [day]
import { join } from "node:path";
import { mkdirSync, rmSync } from "node:fs";
import { FILM_DAY, seedDevice, seedMinistry } from "./cast.js";
import { OUT, openRig } from "./rig.js";

const ON = "ministry=preview&conversations=preview";
const mode = process.argv[2];
const DAYS = { carshow: "2026-11-28", produce: "2026-12-12", veg: "2026-12-13" };
const day = process.argv[3] || DAYS[mode];
const rig = await openRig({ now: day ? `${day}T12:00:00.000Z` : FILM_DAY, density: mode === "duck" ? 4 : mode === "heel" ? 2 : 1 });
const { page } = rig;
const folder = join(OUT, "intro-moments");
mkdirSync(folder, { recursive: true });
const still = async (name, clip) => {
  await rig.syncAnimations(true);
  await page.screenshot({ path: join(folder, `${name}.jpg`), type: "jpeg", quality: 90, ...(clip ? { clip } : {}) });
  console.log("still:", name);
};
const clip = (name, frames = 14, each) => rig.film(join(OUT, "intro-clips", name), frames, each);
const town = async () => {
  await rig.small(true);
  await rig.goto(`/town?${ON}`);
  await rig.until('[data-testid="three-town-mount"] canvas', { settle: 12000 });
  if (!(await rig.engine('[data-testid="three-town-mount"]', ["walkTo", "talkTo", "frameSpot"]))) throw new Error("no town engine handle");
  await page.evaluate(() => window.__trailerEngine.setCue?.(null));
  await rig.small(false);
  await rig.until(() => true, { settle: 600 });
};
try {
  await rig.goto(`/terms?${ON}`);
  await seedDevice(page);
  await rig.goto(`/terms?${ON}`);
  await rig.until(() => true, { settle: 1500 });
  console.log("ministry:", JSON.stringify(await seedMinistry(page)).slice(0, 160));

  if (mode === "duck") {
    await rig.small(true);
    await rig.goto(`/play?mode=daily&${ON}`);
    await rig.until("canvas", { settle: 9000 });
    await rig.small(false);
    await rig.hud(false);
    await rig.until(() => true, { settle: 1200 });
    // The companion sits by the tee: the same picture, drawn four times as fine and cut to the duck.
    await still("companion", { x: 1030, y: 585, width: 480, height: 270 });
  }

  if (mode === "carshow" || mode === "produce") {
    await town();
    const spot = mode === "carshow" ? "green" : "school";
    console.log("weather:", await page.evaluate(() => document.body.innerText.match(/(Daytime|Evening|Night)[^|\n]*/)?.[0] || ""));
    console.log("where:", await page.evaluate((id) => JSON.stringify(window.__trailerEngine.whereIs(id)), spot));
    console.log("placed:", await page.evaluate(async () => { const { getPlaced } = await import("/src/lib/placed.js"); return getPlaced().map((thing) => thing.id).join(" ").slice(0, 400); }));
    await still(`${mode}-town`);
    await rig.hud(false);
    if (mode === "carshow") await clip("rain", 12);
    console.log("framed:", await page.evaluate((id) => window.__trailerEngine.frameSpot(id, "photo"), spot));
    await rig.until(() => true, { settle: 3000 });
    await still(mode);
    await clip(mode);
  }

  if (mode === "fishing") {
    await page.evaluate(async () => {
      const { updateState } = await import("/src/rpg/store.js");
      const { meetFishing } = await import("/src/rpg/ui/Fishing.jsx");
      updateState(meetFishing);
    });
    await town();
    const board = await page.evaluate(async () => {
      const { tapPlaced, getPlaced } = await import("/src/lib/placed.js");
      const found = getPlaced().find((thing) => String(thing.id).startsWith("board:"));
      if (found) tapPlaced("rpg-fishing", found.id);
      return found ? found.id : null;
    });
    console.log("board:", board);
    await rig.until('[data-testid="fish-box"]', { settle: 2500, limit: 500 });
    await still("fishing");
  }

  if (mode === "student") {
    // The student has said their other lines this cycle: the geography one is next.
    await page.evaluate(() => window.localStorage.setItem("puttlandia_chatter_v1", JSON.stringify({ "walker:student": { cycle: 0, heard: ["quipStudent", "quipStudent2"], last: "quipStudent", topical: {} } })));
    await town();
    await rig.hud(false, "[data-speaker]");
    console.log("where:", await page.evaluate(() => JSON.stringify(window.__trailerEngine.whereIs("walker:student"))));
    console.log("framed:", await page.evaluate(() => window.__trailerEngine.frameSpot("walker:student", "photo")));
    await rig.until(() => true, { settle: 2500 });
    await still("student");
    await page.evaluate(() => window.__trailerEngine.talkTo("walker:student"));
    await rig.until(() => true, { settle: 2600 });
    console.log("said:", await page.evaluate(() => [...document.querySelectorAll("[data-speaker]")].map((el) => el.textContent).join(" || ")));
    await still("student-says");
  }

  if (mode === "veg") {
    // The Produce Show by hand: the citizen walks into the schoolyard and the camera stands behind them, looking over
    // the tables at the schoolhouse.
    await town();
    const at = await page.evaluate(() => window.__trailerEngine.whereIs("school"));
    console.log("weather:", await page.evaluate(() => document.body.innerText.match(/(Daytime|Evening|Night)[^|\n]*/)?.[0] || ""), "at:", JSON.stringify(at));
    await page.evaluate(() => window.__trailerEngine.walkToSpot("school"));
    await rig.until(() => window.__trailerEngine.getState().moving, { limit: 60 }).catch(() => {});
    await rig.until(() => !window.__trailerEngine.getState().moving, { limit: 900 });
    await rig.until(() => true, { settle: 600 });
    await rig.hud(false);
    const far = Math.hypot(at.look.x - at.x, at.look.z - at.z);
    const ux = (at.look.x - at.x) / far;
    const uz = (at.look.z - at.z) / far;
    // (Owner, 2026-11-28: from the citizen's other shoulder, so the different vegetables show.)
    // The entries sit on the table about 3.3 ahead of the citizen and 2 to their right: the camera stands at the left
    // shoulder and looks across them at it. [name, back, up, side, aim ahead, aim side]
    // A tall frame is narrow: a step further back and aimed straight at the table.
    const VIEWS = page.viewportSize().height > page.viewportSize().width ? [["veg-j", -1.4, 2.4, -0.6, 3.3, 1.2]] : [["veg-j", -0.8, 2.1, -0.8, 3.3, 2.2]];
    for (const [name, back, up, side, a, b] of VIEWS) {
      await rig.track({ east: ux * back - uz * side, up, south: uz * back + ux * side, look: 0.9, aim: [ux * a - uz * b, uz * a + ux * b] });
      await rig.until(() => true, { settle: 400 });
      await still(name);
      await clip("veg");
    }
  }

  if (mode === "heel") {
    // The companion beside the citizen, in town, where it walks at heel.
    await town();
    await page.evaluate(() => window.__trailerEngine.walkTo({ x: -1.5, z: -6.5 }));
    await rig.until(() => window.__trailerEngine.getState().moving, { limit: 60 }).catch(() => {});
    await rig.until(() => !window.__trailerEngine.getState().moving, { limit: 900 });
    await rig.until(() => true, { settle: 1500 });
    await rig.hud(false);
    // A tall frame is narrow: from further back, so the duck is not cut off at its edge.
    const tall = page.viewportSize().height > page.viewportSize().width;
    const VIEWS = tall ? [["heel-d", 0, 1.3, -6.5], ["heel-e", 0, 1.3, -5], ["heel-f", 2.2, 1.3, -5], ["heel-g", -2.2, 1.3, -5]] : [["heel-d", 0, 1.2, -3.2]];
    for (const [name, east, up, south] of VIEWS) {
      await rig.track({ east, up, south, look: 0.8 });
      await rig.until(() => true, { settle: 400 });
      await still(name);
    }
    // (Owner, 2026-11-28: a still of the two of them that pushes in on the duck, not a walk. The edit makes the push
    // from this frame, which is drawn twice as fine for it.)
  }

  if (mode === "golf") {
    // A ball on its way on three founding greens.
    for (const poi of ["pink-beak-atoll:0", "lunar-dairy:0", "windmill-canton:0"]) {
      try {
        await rig.small(true);
        await rig.goto(`/play?mode=world&poi=${encodeURIComponent(poi)}&tier=1&${ON}`);
        await rig.until(() => Boolean(window.game && document.querySelector("canvas")), { settle: 9000 });
        await rig.small(false);
        await rig.hud(false);
        await rig.until(() => true, { settle: 800 });
        await page.evaluate(async () => {
          const { PHYS } = await import("/src/game/physics.js");
          const s = window.game.getState();
          const dx = s.cupPos.x - s.ballPos.x;
          const dz = s.cupPos.z - s.ballPos.z;
          const far = Math.hypot(dx, dz) || 1;
          window.game.putt((dx / far) * 0.7 * PHYS.maxPuttSpeed, (dz / far) * 0.7 * PHYS.maxPuttSpeed);
        });
        await clip(`golf-${poi.split(":")[0]}`, 16);
        await still(`golf-${poi.split(":")[0]}`);
      } catch (error) {
        console.log("failed:", poi, error.message.slice(0, 120));
      }
    }
  }

  if (mode === "gate") {
    await town();
    await rig.hud(false);
    const shot = join(OUT, "intro-beat2", "gate");
    rmSync(shot, { recursive: true, force: true });
    // In under the arch (owner, 2026-11-27: "more interesting/engaging"): the citizen and the duck walk up the road
    // into the square and the camera goes with them, level and dead centre, so TO THE SQUARE passes overhead and the
    // square opens out.
    console.log("start:", await page.evaluate(() => JSON.stringify(window.__trailerEngine.whereIs?.("gate") ?? null)));
    await page.evaluate(() => window.__trailerEngine.walkTo({ x: 0, z: 20 }));
    await rig.until(() => window.__trailerEngine.getState().moving, { limit: 60 }).catch(() => {});
    await rig.until(() => !window.__trailerEngine.getState().moving, { limit: 900 });
    await rig.until(() => true, { settle: 500 });
    await rig.track({ east: 0, up: 3.4, south: 9.5, look: 1.6 });
    await rig.until(() => true, { settle: 400 });
    await rig.film(shot, 100, async (i) => {
      if (i === 6) await page.evaluate(() => window.__trailerEngine.walkTo({ x: 0, z: 1.5 }));
    });
  }
  if (rig.errors.length) console.log("page errors:", rig.errors.length, rig.errors[0].slice(0, 160));
} finally {
  await rig.close();
}
