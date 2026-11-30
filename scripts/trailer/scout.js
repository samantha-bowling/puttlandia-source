// Scouting stills: one full-size frame of each screen named, with the cast's device and the Ministry layer on, to
// choose what is worth filming. Writes out/scout/<id>.jpg.
//
//   node scripts/trailer/scout.js home town world tee builder
import { join } from "node:path";
import { mkdirSync } from "node:fs";
import { FILM_DAY, seedDevice, seedMinistry } from "./cast.js";
import { OUT, openRig } from "./rig.js";

const ON = "ministry=preview&conversations=preview";
const SCREENS = {
  home: { path: `/home?${ON}`, settle: 9000 },
  town: { path: `/town?${ON}`, settle: 12000 },
  world: { path: `/world?${ON}`, settle: 12000 },
  tee: { path: `/play?mode=daily&${ON}`, settle: 9000 },
  builder: { path: `/builder?${ON}`, settle: 3000 },
  passport: { path: `/passport?${ON}`, settle: 3000 },
  menu: { path: `/?${ON}`, settle: 9000 },
};

const wanted = process.argv.slice(2).filter((id) => SCREENS[id]);
const rig = await openRig({ now: FILM_DAY });
const folder = join(OUT, "scout");
mkdirSync(folder, { recursive: true });
try {
  const { page } = rig;
  await rig.goto(`/terms?${ON}`);
  console.log("cast:", JSON.stringify(await seedDevice(page)));
  await rig.goto(`/terms?${ON}`);
  await rig.until(() => true, { settle: 1500 });
  console.log("ministry:", JSON.stringify(await seedMinistry(page)));
  for (const id of wanted) {
    const screen = SCREENS[id];
    await rig.small(true);
    await rig.goto(screen.path);
    await rig.until("canvas, main, h1", { settle: screen.settle });
    await rig.small(false);
    await rig.until(() => true, { settle: 1200 });
    await rig.syncAnimations(true);
    await page.screenshot({ path: join(folder, `${id}.jpg`), type: "jpeg", quality: 90 });
    const text = await page.evaluate(() => document.body.innerText.slice(0, 260).replace(/\n+/g, " | "));
    console.log(id, "::", text);
  }
  if (rig.refused.size) console.log("refused:", JSON.stringify([...rig.refused]).slice(0, 500));
  if (rig.errors.length) console.log("page errors:", rig.errors.length, rig.errors[0].slice(0, 160));
} finally {
  await rig.close();
}
