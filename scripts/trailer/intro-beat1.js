// The first-time intro's opening picture (owner, 2026-11-27): the whole country, wide, straight after the title.
// The map follows the car along the road, then its own zoom draws out as far as a player can take it; the signs stay. Films out/intro-beat1/map.
//   node scripts/trailer/intro-beat1.js
import { join } from "node:path";
import { rmSync, writeFileSync } from "node:fs";
import { FILM_DAY, seedDevice, seedMinistry } from "./cast.js";
import { OUT, openRig } from "./rig.js";

const ON = "ministry=preview&conversations=preview";
const rig = await openRig({ now: FILM_DAY });
const { page } = rig;
const folder = join(OUT, "intro-beat1", "map");
rmSync(folder, { recursive: true, force: true });
const notes = {};
const NEAR = 1;
// A tall frame pulled as far out as a wide one runs past the edge of the sea (owner, 2026-11-28): it stops where the
// land fills it.
const FAR = /^1080x1920$/.test(process.env.TRAILER_SIZE || "") ? 6.2 : 10.9;
// 36 frames longer than the pull needs: the title is drawn over the car setting off (owner, 2026-11-28).
const FRAMES = 151;
const FOLLOW = 81; // frames riding with the car before the map draws out
try {
  await rig.goto(`/terms?${ON}`);
  await seedDevice(page);
  await rig.goto(`/terms?${ON}`);
  await rig.until(() => true, { settle: 1500 });
  await seedMinistry(page);
  await rig.small(true);
  await rig.goto(`/world?${ON}`);
  await rig.until('[data-testid="three-world-mount"] canvas', { settle: 9000 });
  if (!(await rig.engine('[data-testid="three-world-mount"]', ["driveTo", "setZoom"]))) throw new Error("no map engine handle");
  await page.evaluate((zoom) => window.__trailerEngine.setZoom(zoom), NEAR);
  await rig.until(() => true, { settle: 2500 });
  await rig.small(false);
  await rig.hud(false, "[data-sign]");
  await rig.until(() => true, { settle: 600 });
  const green = await page.evaluate(async () => {
    const { worldState } = await import("/src/lib/world.js");
    const { getWorldProgress } = await import("/src/lib/world-store.js");
    const state = worldState(getWorldProgress(), { now: new Date() });
    const car = window.__trailerEngine.getState().car;
    const open = state.provinces.flatMap((province) => province.pois.filter((poi) => poi.state === "open").map((poi) => ({ id: poi.id, far: Math.hypot(poi.x - car.x, poi.z - car.z) })));
    return open.sort((one, other) => other.far - one.far)[0] || null;
  });
  notes.green = green;
  await rig.film(folder, FRAMES, async (i) => {
    if (i === 2 && green) await page.evaluate((to) => window.__trailerEngine.driveTo({ kind: "poi", id: to.id }), green);
    // Close on the car as it takes the road, then out, slow at both ends, by the zoom a player's own pinch works.
    const t = Math.min(1, Math.max(0, (i - FOLLOW) / (FRAMES - FOLLOW - 12)));
    const eased = t * t * (3 - 2 * t);
    await page.evaluate((zoom) => window.__trailerEngine.setZoom(zoom), NEAR * (FAR / NEAR) ** eased);
  });
} finally {
  writeFileSync(join(OUT, "intro-beat1-notes.json"), JSON.stringify(notes, null, 2));
  console.log("notes:", JSON.stringify(notes).slice(0, 300));
  await rig.close();
}
