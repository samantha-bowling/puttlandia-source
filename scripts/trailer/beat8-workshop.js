// Beat 8, the Workshop: a hole named and furnished on the blueprint, its pieces slid about, then test-played in 3D.
//
//   node scripts/trailer/beat8-workshop.js      films out/beat8a/ (the blueprint) and out/beat8b/ (the test play)
//
// The Workshop is a screen of controls, so it is laid out at 1280x720 and drawn at one and a half times the size
// (`scale`): the film is still 1920x1080 and the controls are large enough to read.
import { join } from "node:path";
import { FILM_DAY, seedDevice } from "./cast.js";
import { FPS, OUT, clean, encode, note, openRig } from "./rig.js";

const TITLE = "Paperwork Peak";
// Each is added, then slid aside with the arrow keys (the blueprint's own way of moving a piece without a finger), so
// the lane the default draft leaves down the middle stays open for the test play: [name, key, presses].
const ADD = [
  ["Bumper", "ArrowRight", 7],
  ["Ramp", "ArrowLeft", 7],
];
const PROVINCE = "Pink Beak Atoll";

const rig = await openRig({ now: FILM_DAY, scale: 1.5 });
const { page } = rig;
const a = join(OUT, "beat8a");
const b = join(OUT, "beat8b");
try {
  await rig.goto("/terms");
  const cast = await seedDevice(page);
  await rig.goto("/builder");
  await rig.until("input", { settle: 1500 });
  clean(a);
  clean(b);

  // The blueprint: the name typed a letter at a time, three obstacles added, the province chosen, then Test play.
  const typeFrom = 8;
  const addFrom = typeFrom + TITLE.length * 2 + 8;
  const each = 26; // frames an obstacle takes: added, then slid aside
  const provinceAt = addFrom + ADD.length * each + 4;
  const testAt = provinceAt + 20;
  // What is on the blueprint, as its own buttons (not the palette's "Add ..." ones).
  const pieces = page.locator('button[aria-label]:not([aria-label^="Add"])');
  const laid = async () => (await pieces.evaluateAll((all) => all.map((b) => b.getAttribute("aria-label")))).length;
  await rig.film(a, testAt + 6, async (i) => {
    if (i === typeFrom - 2) await page.click("input");
    const letter = (i - typeFrom) / 2;
    if (Number.isInteger(letter) && letter >= 0 && letter < TITLE.length) await page.keyboard.type(TITLE[letter]);
    for (let n = 0; n < ADD.length; n++) {
      const [name, key, presses] = ADD[n];
      const at = i - (addFrom + n * each);
      if (at === 0) {
        const before = await laid();
        await page.getByRole("button", { name: new RegExp(`^Add .*${name}`, "i") }).first().click({ timeout: 8000 });
        // The new piece is the one the blueprint has just selected: its button takes the keys.
        await page.locator('button[aria-pressed="true"], button[data-selected="true"]').first().focus({ timeout: 2000 }).catch(() => {});
        if ((await laid()) <= before) console.log("not added:", name);
      }
      if (at >= 6 && at < 6 + presses * 2 && (at - 6) % 2 === 0) await page.keyboard.press(key);
    }
    if (i === provinceAt) await page.getByRole("button", { name: new RegExp(PROVINCE, "i") }).first().click({ timeout: 8000 });
    if (i === testAt) await page.getByRole("button", { name: /Test play/i }).first().click({ timeout: 8000 });
  });
  encode(a, join(OUT, "beat8a.mp4"));

  // The test play: the same hole in 3D, and one putt at the cup.
  await rig.until(() => Boolean(window.game && document.querySelector("canvas")), { settle: 7000 });
  const state = await page.evaluate(() => window.game.getState());
  const putt = await page.evaluate(async () => {
    const { PHYS } = await import("/src/game/physics.js");
    const { ballPos, cupPos } = window.game.getState();
    const dx = cupPos.x - ballPos.x;
    const dz = cupPos.z - ballPos.z;
    const far = Math.hypot(dx, dz) || 1;
    const speed = PHYS.maxPuttSpeed * 0.8;
    return { vx: (dx / far) * speed, vz: (dz / far) * speed };
  });
  await rig.film(b, FPS * 5, async (i) => {
    if (i === 12) await page.evaluate((go) => window.game.putt(go.vx, go.vz), putt);
  });
  encode(b, join(OUT, "beat8b.mp4"));
  note(join(OUT, "beat8.json"), { day: FILM_DAY, cast, title: TITLE, add: ADD, province: PROVINCE, hole: state.holeName, putt, refused: [...rig.refused], errors: rig.errors.slice(0, 5) });
  console.log("done", state.holeName);
} catch (error) {
  console.log("FAILED:", error.message);
  await page.screenshot({ path: join(OUT, "beat8-failed.jpg"), type: "jpeg", quality: 90 }).catch(() => {});
} finally {
  await rig.close();
}
