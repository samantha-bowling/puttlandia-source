// The founding provinces on foot (src/routes/district.$districtId.jsx): one overview of each, the screen's own
// furniture hidden, the citizen walked to the middle, filmed by a camera drawn back and up from the district's own
// and drifting sideways.
//
//   node scripts/trailer/beat3-districts.js look    one still of each from several places, out/district-look/
//   node scripts/trailer/beat3-districts.js         out/district-1..4.mp4, 2.5 s each
import { join } from "node:path";
import { FILM_DAY, seedDevice } from "./cast.js";
import { FPS, OUT, clean, encode, note, openRig } from "./rig.js";

const LOOK = process.argv[2] === "look";
// Places to try the camera, as [forward, up].
const LOOKS = [[0, 0], [-8, 4], [-16, 8], [-26, 14]];
// The move each district is filmed with: where the camera starts and where it ends.
const MOVE = { from: { forward: Number(process.argv[3] ?? -8), right: -3, up: Number(process.argv[4] ?? 4) }, forward: Number(process.argv[3] ?? -8), right: 3, up: Number(process.argv[4] ?? 4) };
const SECONDS = 2.5;

const rig = await openRig({ now: FILM_DAY });
try {
  const { page } = rig;
  await rig.goto("/terms");
  const cast = await seedDevice(page);
  const ids = await page.evaluate(async () => {
    const { worldState } = await import("/src/lib/world.js");
    const { getWorldProgress } = await import("/src/lib/world-store.js");
    return worldState(getWorldProgress(), { now: new Date() }).provinces.slice(0, 4).map((entry) => entry.id);
  });
  const only = LOOK ? null : process.argv[5];
  for (const [n, id] of ids.entries()) {
    if (only && only !== id) continue;
    await rig.small(true);
    await rig.goto(`/district/${id}`);
    await rig.until(() => Boolean(document.querySelector("canvas")), { settle: 12000 });
    // The citizen comes in by a gate, at the edge: they walk to the middle first, so the district's own camera
    // (which follows them) has the town on every side.
    await page.evaluate(() => window.district.walkTo(0, 0));
    await rig.until(() => true, { settle: 800 });
    await rig.until(() => !window.district.getState().moving, { settle: 1500, limit: 900 });
    await rig.small(false);
    await rig.hud(false);
    await rig.until(() => true, { settle: 1000 });
    if (LOOK) {
      for (const [index, [forward, up]] of LOOKS.entries()) {
        const place = { forward, right: 0, up };
        await rig.dolly({ seconds: 1000, from: place, ...place });
        await rig.film(join(OUT, "district-look", `${n + 1}-${index}`), 1);
      }
    } else {
      const folder = join(OUT, `district-${n + 1}`);
      clean(folder);
      await rig.dolly({ seconds: SECONDS, ...MOVE });
      await rig.film(folder, FPS * SECONDS);
      encode(folder, join(OUT, `district-${n + 1}.mp4`));
    }
    console.log("filmed", id, "refused", rig.refused.size, "errors", rig.errors.length);
  }
  note(join(OUT, "districts.json"), { day: FILM_DAY, cast, ids, move: MOVE, refused: [...rig.refused], errors: rig.errors.slice(0, 5) });
  console.log("done");
} finally {
  await rig.close();
}
