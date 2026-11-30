// Replacement moments for the first-time intro's montage (owner, 2026-11-28): a boat on the water, the car show seen
// head on, the home from close, a putt from behind the ball, a district at street level. Clips in out/intro-clips/.
//   node scripts/trailer/intro-moments3.js boat|carshow|home|golf|atoll
import { join } from "node:path";
import { mkdirSync } from "node:fs";
import { FILM_DAY, seedDevice, seedMinistry } from "./cast.js";
import { OUT, openRig } from "./rig.js";

const ON = "ministry=preview&conversations=preview";
const mode = process.argv[2];
const rig = await openRig({ now: mode === "carshow" ? "2026-11-28T12:00:00.000Z" : FILM_DAY });
const { page } = rig;
mkdirSync(join(OUT, "intro-clips"), { recursive: true });
const clip = (name, frames = 14, each) => rig.film(join(OUT, "intro-clips", name), frames, each);
const settled = async () => {
  await rig.until(() => window.__trailerEngine.getState().moving, { limit: 60 }).catch(() => {});
  await rig.until(() => !window.__trailerEngine.getState().moving, { limit: 900 });
};
try {
  await rig.goto(`/terms?${ON}`);
  await seedDevice(page);
  await rig.goto(`/terms?${ON}`);
  await rig.until(() => true, { settle: 1500 });
  await seedMinistry(page);

  if (mode === "boat") {
    await rig.small(true);
    await rig.goto(`/world?${ON}`);
    await rig.until('[data-testid="three-world-mount"] canvas', { settle: 9000 });
    if (!(await rig.engine('[data-testid="three-world-mount"]', ["driveTo", "setZoom"]))) throw new Error("no map engine handle");
    await rig.small(false);
    await rig.hud(false);
    const docks = await page.evaluate(() => (window.__trailerEngine.docks?.() || []).map((d) => ({ id: d.id, x: d.berth.x, z: d.berth.z, water: d.water, kind: d.kind })));
    console.log("docks:", JSON.stringify(docks).slice(0, 600));
    if (docks.length < 2) throw new Error("fewer than two docks on this map");
    // The boat is taken at its dock: drive there first, as a player does.
    console.log("drive:", await page.evaluate((id) => window.__trailerEngine.driveTo({ kind: "water", id }), "mere-jetty"));
    await rig.until(() => window.__trailerEngine.getState().near?.id === "mere-jetty" && !window.__trailerEngine.getState().moving, { limit: 2400 }).catch((error) => console.log("drive wait:", error.message.slice(0, 80)));
    console.log("near:", await page.evaluate(() => JSON.stringify(window.__trailerEngine.getState().near)));
    // With the player's own citizen at the oars, as the game's own key boards it (src/rpg/ui/Boating.jsx, rowerOf).
    console.log("board:", await page.evaluate(async (id) => {
      const { citizenById } = await import("/src/game/citizens.js");
      const { getSettings } = await import("/src/lib/settings.js");
      const me = citizenById(getSettings().citizen) || citizenById("villager-40255c");
      return [me?.id, window.__trailerEngine.board(id, me ? { asset: me.id, params: me.params || {} } : null)];
    }, "mere-jetty"));
    await rig.until(() => true, { settle: 800 });
    const far = docks.slice(1).sort((a, b) => Math.hypot(b.x - docks[0].x, b.z - docks[0].z) - Math.hypot(a.x - docks[0].x, a.z - docks[0].z))[0];
    console.log("rowTo:", far.id, await page.evaluate((id) => window.__trailerEngine.rowTo(id), far.id));
    await rig.until(() => true, { settle: 3500 });
    console.log("boat:", await page.evaluate(() => JSON.stringify(window.__trailerEngine.getState().boat)));
    // The film's own camera, riding with the boat (the engine's looks down on the map from far above). The boat is
    // drawn where the engine's state says it is, heading the way it says: a stand-in object kept there each frame is
    // what the rig's chase camera rides. [name, side, up, ahead, look] in boat lengths.
    await rig.dolly({ seconds: 0 });
    const LENGTH = Number(process.env.BOAT_LENGTH || 5);
    const ride = (side, up, ahead, look) => page.evaluate(({ side, up, ahead, look, length }) => {
      const { THREE } = window.__trailerDolly;
      const at = new THREE.Object3D();
      const base = at.updateWorldMatrix.bind(at);
      at.updateWorldMatrix = (parents, children) => {
        const boat = window.__trailerEngine.getState().boat;
        if (boat) { at.position.set(boat.x, 0, boat.z); at.rotation.y = boat.heading; }
        at.updateMatrix();
        base(parents, children);
      };
      window.__trailerDolly.chase = { object: at, offset: [side * length, up * length, ahead * length], look: look * length };
      return length;
    }, { side, up, ahead, look, length: LENGTH });
    const tall = page.viewportSize().height > page.viewportSize().width;
    const VIEWS = process.env.BOAT_VIEWS ? JSON.parse(process.env.BOAT_VIEWS) : [["boat-a", 1.6, 0.9, 1.4, 0.2], ["boat-b", -1.8, 0.7, -0.6, 0.2], ["boat-c", 0.8, 1.6, -2.2, 0.1], ["boat-d", 2.4, 1.2, 0.2, 0.15]];
    for (const [name, side, up, ahead, look] of VIEWS) {
      console.log(name, JSON.stringify(await ride(side, up, ahead, look)));
      await rig.until(() => true, { settle: 300 });
      await page.screenshot({ path: join(OUT, "intro-moments", `${name}.jpg`), type: "jpeg", quality: 90 });
    }
    if (process.env.BOAT_CLIP) {
      const [, side, up, ahead, look] = JSON.parse(process.env.BOAT_CLIP);
      await ride(side, up, ahead, look);
      await clip("boat", 45);
    }
    console.log("boat:", await page.evaluate(() => JSON.stringify(window.__trailerEngine.getState().boat)), tall);
  }

  if (mode === "carshow") {
    await rig.small(true);
    await rig.goto(`/town?${ON}`);
    await rig.until('[data-testid="three-town-mount"] canvas', { settle: 12000 });
    if (!(await rig.engine('[data-testid="three-town-mount"]', ["walkTo", "talkTo", "frameSpot"]))) throw new Error("no town engine handle");
    await page.evaluate(() => window.__trailerEngine.setCue?.(null));
    await rig.small(false);
    const at = await page.evaluate(() => window.__trailerEngine.whereIs("green"));
    console.log("green:", JSON.stringify(at));
    await page.evaluate(() => window.__trailerEngine.walkToSpot("green"));
    await settled();
    await rig.until(() => true, { settle: 500 });
    await rig.hud(false);
    // The show stands between where the citizen stops and what they look at. Four sides of it, level and near, to
    // choose the one that faces the cars.
    const mid = { x: (at.x + at.look.x) / 2 - at.x, z: (at.z + at.look.z) / 2 - at.z };
    const far = Math.hypot(at.look.x - at.x, at.look.z - at.z);
    const ux = (at.look.x - at.x) / far;
    const uz = (at.look.z - at.z) / far;
    const R = Math.max(8, far * 0.5 + 6);
    const SIDES = [["front", -ux, -uz], ["back", ux, uz], ["left", -uz, ux], ["right", uz, -ux]];
    for (const [name, sx, sz] of SIDES) {
      await rig.track({ east: mid.x + sx * R, up: 2.6, south: mid.z + sz * R, look: 1.1, aim: [mid.x, mid.z] });
      await rig.until(() => true, { settle: 400 });
      await clip(`carshow-${name}`, 12);
    }
  }

  if (mode === "home") {
    await rig.small(true);
    await rig.goto(`/home?${ON}`);
    await rig.until('[data-testid="three-home-mount"] canvas', { settle: 8000 });
    await rig.small(false);
    await rig.hud(false);
    await rig.until(() => true, { settle: 1000 });
    // A tap sends the citizen strolling and the garden's own camera comes down to walk with them.
    await clip("home-close", 110, async (i) => {
      // On the garden path: lower in a tall frame, where the garden sits.
      if (i === 6) await page.mouse.click(Math.round(page.viewportSize().width * 0.53), Math.round(page.viewportSize().height * (page.viewportSize().height > page.viewportSize().width ? 0.7 : 0.6)));
    });
  }

  if (mode === "golf") {
    await rig.small(true);
    await rig.goto(`/play?mode=world&poi=${encodeURIComponent("windmill-canton:0")}&tier=1&${ON}`);
    await rig.until(() => Boolean(window.game && document.querySelector("canvas")), { settle: 9000 });
    await rig.small(false);
    await rig.hud(false);
    await rig.until(() => true, { settle: 800 });
    // A player's own pull, straight and firm, from the camera the game gives for aiming.
    const view = page.viewportSize();
    const grip = { x: view.width / 2, y: Math.round(view.height * 0.52) };
    await clip("golf-follow", 90, async (i) => {
      if (i === 4) await page.mouse.move(grip.x, grip.y);
      if (i === 6) await page.mouse.down();
      if (i > 6 && i <= 20) await page.mouse.move(grip.x, grip.y + (150 * (i - 6)) / 14);
      if (i === 26) await page.mouse.up();
    });
    console.log("after:", await page.evaluate(() => JSON.stringify({ sunk: window.game.getState().sunk, strokes: window.game.getState().strokes })));
  }

  if (mode === "atoll") {
    await rig.small(true);
    await rig.goto(`/district/pink-beak-atoll?${ON}`);
    await rig.until("canvas", { settle: 12000 });
    await rig.small(false);
    await rig.hud(false);
    const people = await page.evaluate(() => (window.district?.getState?.().people || []).map((p) => p.key));
    console.log("people:", people.join(" ").slice(0, 300), "methods:", await page.evaluate(() => Object.keys(window.district || {}).join(" ").slice(0, 400)));
    if (people.length) {
      console.log("framed:", await page.evaluate((key) => window.district.frameSpot(key, "photo"), people[0]));
      await rig.until(() => true, { settle: 2500 });
    }
    await clip("atoll-street", 16);
  }
  if (rig.errors.length) console.log("page errors:", rig.errors.length, rig.errors[0].slice(0, 160));
} finally {
  await rig.close();
}
