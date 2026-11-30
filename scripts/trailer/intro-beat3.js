// The first-time intro's third beat (owner, 2026-11-27): close on the Garage keeper over the citizen's shoulder, her
// line in the town's own speech bubble, not the conversation notebook. Laid out at half size so the bubble is large in
// the frame. Films out/intro-beat3/shoulder and out/intro-beat3/pov.
//   node scripts/trailer/intro-beat3.js
import { join } from "node:path";
import { rmSync, writeFileSync } from "node:fs";
import { FILM_DAY, seedDevice } from "./cast.js";
import { OUT, openRig } from "./rig.js";

const ON = "ministry=preview&conversations=preview";
const WANTED = "Do not lean on the cars";
// Laid out at half size so the bubble is large in the frame: 960x540 wide, 540x960 tall.
const rig = await openRig({ now: FILM_DAY, scale: 2 });
const { page } = rig;
const folder = join(OUT, "intro-beat3");
for (const shot of ["shoulder", "pov"]) rmSync(join(folder, shot), { recursive: true, force: true });
const notes = {};
const where = (key) => page.evaluate((k) => window.__trailerEngine.getState().people.find((p) => p.key === k) || null, key);
const said = () => page.evaluate(() => [...document.querySelectorAll("[data-speaker]")].map((el) => el.textContent).join(" || "));

try {
  await rig.goto(`/terms?${ON}`);
  await seedDevice(page);
  await rig.goto(`/terms?${ON}`);
  await rig.until(() => true, { settle: 1500 });
  // No Ministry here: a judge's errand would be the first thing she says. And she has, on this device, said every
  // other everyday line this cycle (the town's own no-repeat memory), so the wanted one is next.
  await page.evaluate(() => {
    const heard = [1, 2, 3, 4, 6, 7, 8, 9].map((n) => `quipGarage${n}`);
    window.localStorage.setItem("puttlandia_chatter_v1", JSON.stringify({ "keeper:garage": { cycle: 0, heard, last: "quipGarage1", topical: {} } }));
  });
  await rig.small(true);
  await rig.goto(`/town?${ON}`);
  await rig.until('[data-testid="three-town-mount"] canvas', { settle: 12000 });
  if (!(await rig.engine('[data-testid="three-town-mount"]', ["walkTo", "talkTo", "frameSpot"]))) throw new Error("no town engine handle");
  await page.evaluate(() => window.__trailerEngine.setCue?.(null));
  await rig.small(false);
  await rig.until(() => true, { settle: 600 });

  const keeper = await where("keeper:garage");
  console.log("keeper:", JSON.stringify(keeper));
  notes.keeper = keeper;
  notes.state = await page.evaluate(() => { const s = window.__trailerEngine.getState(); return Object.fromEntries(Object.entries(s).filter(([, v]) => typeof v !== "object" || v === null || !Array.isArray(v)).map(([k, v]) => [k, typeof v === "object" ? JSON.stringify(v).slice(0, 80) : v])); });
  // Stand in front of her, on the side of the square's middle.
  const far = Math.hypot(keeper.x, keeper.z) || 1;
  const spot = { x: keeper.x - (keeper.x / far) * 1.9, z: keeper.z - (keeper.z / far) * 1.9 };
  await page.evaluate((to) => window.__trailerEngine.walkTo(to), spot);
  await rig.until(() => window.__trailerEngine.getState().moving, { limit: 60 }).catch(() => {});
  await rig.until(() => !window.__trailerEngine.getState().moving, { limit: 600 });
  await rig.until(() => true, { settle: 500 });
  console.log("arrived");
  const me = await page.evaluate(() => { const s = window.__trailerEngine.getState(); return s.citizen || s.player || s.me || s.position || null; });
  notes.me = me;
  const at = me && typeof me.x === "number" ? me : spot;
  const dx = keeper.x - at.x;
  const dz = keeper.z - at.z;
  const d = Math.hypot(dx, dz);
  const ux = dx / d;
  const uz = dz / d;
  notes.gap = d;
  await rig.hud(false, "[data-speaker]");

  // Ask until she says the wanted line: a tap once she has finished gets a new one, as for any player.
  const ask = async () => {
    for (let tries = 0; tries < 2; tries++) {
      await page.evaluate(() => window.__trailerEngine.talkTo("keeper:garage"));
      await rig.until(() => true, { settle: 60 });
      const text = await said();
      (notes.heard ||= []).push(text.slice(0, 70));
      console.log("heard:", text.slice(0, 90));
      if (text.includes(WANTED)) return true;
      await rig.until(() => true, { settle: 5200 });
    }
    return false;
  };
  // Over the citizen's shoulder, facing her (owner, 2026-11-28). The town pins its speech bubble by its own camera,
  // so under the film's camera it lay across her face: the film re-pins the same bubble over her head, by the film
  // camera's own projection of a point above her. The bubble, its words and their typing are the game's.
  // Aimed above her head, so she stands low in the frame and the bubble has room over her.
  await rig.track({ east: -ux * 2.1 - uz * 1.0, up: 2.0, south: -uz * 2.1 + ux * 1.0, look: 2.15, aim: [dx, dz] });
  await page.evaluate((head) => { window.__trailerDolly.probe = head; }, [keeper.x, 2.3, keeper.z]);
  await page.addStyleTag({ content: "[data-speaker]{transform:translate(var(--film-x,-999px),var(--film-y,-999px)) translate(-50%,-100%) !important;}" });
  const pin = () => page.evaluate(() => {
    const seen = window.__trailerDolly.seen;
    if (!seen) return;
    document.documentElement.style.setProperty("--film-x", `${seen.x * window.innerWidth}px`);
    document.documentElement.style.setProperty("--film-y", `${seen.y * window.innerHeight}px`);
  });
  await rig.until(() => true, { settle: 300 });
  await pin();
  notes.shoulder = (await ask()) ? "said" : "never said it";
  console.log("shoulder", notes.shoulder, JSON.stringify(await page.evaluate(() => window.__trailerDolly.seen)));
  await rig.film(join(folder, "shoulder"), 110, pin);
  notes.chatter = await page.evaluate(() => window.localStorage.getItem("puttlandia_chatter_v1"));
  if (rig.errors.length) notes.errors = rig.errors.slice(0, 3);
} finally {
  writeFileSync(join(OUT, "intro-beat3-notes.json"), JSON.stringify(notes, null, 2));
  console.log("notes:", JSON.stringify(notes).slice(0, 1400));
  await rig.close();
}
