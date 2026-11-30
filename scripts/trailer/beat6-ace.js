// Beat 6, the ace parade: the capture test that decides the method for the rest of the trailer.
//
//   node scripts/trailer/beat6-ace.js            films out/beat6/ and writes out/beat6.mp4
//   node scripts/trailer/beat6-ace.js look       stops before the putt and writes out/beat6-look.jpg
//   node scripts/trailer/beat6-ace.js ministry   the same, with the Ministry layer on: out/beat6-ministry.mp4
//
// The hole is the daily hole of FILM_DAY ("Proper Channels", Pink-Beak Atoll's week). The putt is one find.js found:
// it drops whatever the moving obstacles are doing, so the shot is the same on every run. It is struck through
// window.game.putt (development builds only), which is the engine's own putt with the same physics.
import { join } from "node:path";
import { FILM_DAY, seedDevice, seedMinistry } from "./cast.js";
import { FPS, OUT, clean, encode, note, openRig } from "./rig.js";

const LOOK = process.argv.includes("look");
// `gazette`: the ace is played without filming, then the Gazette is opened in Puttington and its front page filmed:
// the Extra, with the headline naming the citizen and the hole and the picture the game took of the parade.
const GAZETTE = process.argv.includes("gazette");
// With the Ministry layer on, the cast's companion sits by the tee and joins the parade.
const MINISTRY = process.argv.includes("ministry");
const ON = MINISTRY ? "ministry=preview&conversations=preview" : "";
const NAME = MINISTRY ? "beat6-ministry" : "beat6";
// find.js, 2026-11-24: angle 231 degrees, power 0.875.
const PUTT = { vx: -0.3128012494864309, vz: -0.2533014573975595 };
// Citizens the crowd is drawn from must already be on the page (src/game/ace-parade.js). A player normally arrives
// from Puttington with plenty; the shot opens on the hole, so it fetches the same people first.
const CROWD = 16;
const LEAD_IN = FPS / 2;
const FRAMES = FPS * 8;

const rig = await openRig({ now: FILM_DAY });
const folder = join(OUT, NAME);
try {
  const { page } = rig;
  await rig.goto(`/terms?${ON}`);
  const cast = await seedDevice(page);
  if (MINISTRY) {
    await rig.goto(`/terms?${ON}`);
    await rig.until(() => true, { settle: 1500 });
    cast.ministry = await seedMinistry(page);
  }
  await rig.small(true);
  if (GAZETTE) {
    // Since "No tell on an ace" (main, f402ed0) the parade is made ready as the hole opens, from the citizens then in
    // hand: a hole opened cold gets the stand-in gnomes, and the paper's picture is of them. A player comes to a hole
    // from Puttington with the townsfolk already loaded, so the shot does the same: the crowd is fetched on another
    // page first, and the hole is reached through the app's own router, without a reload.
    await rig.goto(`/terms?${ON}`);
    await page.evaluate(async (count) => {
      const { loadAssetModule, loadHelperModule, assetModuleReady } = await import("/src/game/polyfork.js");
      const { CITIZEN_POOL } = await import("/src/game/citizens.js");
      const ids = CITIZEN_POOL.slice(0, count).map((citizen) => citizen.id);
      Promise.all([...ids.map((id) => loadAssetModule(id)), loadHelperModule("clips.mjs")]).then(() => {
        window.__trailerEarly = ids.filter((id) => assetModuleReady(id)).length;
      });
    }, CROWD);
    await rig.until(() => typeof window.__trailerEarly === "number");
    const how = await page.evaluate((search) => {
      if (window.__TSR_ROUTER__?.navigate) {
        window.__TSR_ROUTER__.navigate({ to: "/play", search });
        return "router";
      }
      window.history.pushState({}, "", `/play?${new URLSearchParams(search)}`);
      window.dispatchEvent(new PopStateEvent("popstate"));
      return "history";
    }, { mode: "daily", ministry: "preview", conversations: "preview" });
    console.log(`to the hole by the ${how}, ${await page.evaluate(() => window.__trailerEarly)} citizens in hand`);
  } else {
    await rig.goto(`/play?mode=daily&${ON}`);
  }
  await rig.until(() => Boolean(window.game && document.querySelector("canvas")), { settle: 4000 });

  const crowd = await page.evaluate(async (count) => {
    const { loadAssetModule, loadHelperModule, assetModuleReady } = await import("/src/game/polyfork.js");
    const { CITIZEN_POOL } = await import("/src/game/citizens.js");
    const ids = CITIZEN_POOL.slice(0, count).map((citizen) => citizen.id);
    Promise.all([...ids.map((id) => loadAssetModule(id)), loadHelperModule("clips.mjs")]).then(() => {
      window.__trailerCrowd = ids.filter((id) => assetModuleReady(id)).length;
    });
    return ids.length;
  }, CROWD);
  // The models arrive in real time; film time moves on in small slices meanwhile.
  await rig.until(() => typeof window.__trailerCrowd === "number");
  console.log(`crowd: ${await page.evaluate(() => window.__trailerCrowd)} of ${crowd} citizens on the page`);
  await rig.until(() => true, { settle: 4000 });
  await rig.small(false);
  await rig.until(() => true, { settle: 1000 });
  const before = await page.evaluate(() => window.game.getState());
  console.log("cast:", JSON.stringify(cast), "state:", JSON.stringify(before).slice(0, 400));

  if (LOOK) {
    await rig.syncAnimations(true);
    await page.screenshot({ path: join(OUT, `${NAME}-look.jpg`), type: "jpeg", quality: 92 });
  } else if (GAZETTE) {
    const paper = join(OUT, "gazette");
    // Played as the filmed parade is, frame by frame, the putt on the same frame.
    await rig.film(join(OUT, "gazette-parade"), FPS * 7.5, async (i) => {
      if (i === LEAD_IN) await page.evaluate((putt) => window.game.putt(putt.vx, putt.vz), PUTT);
    });
    await rig.until(() => (JSON.parse(window.localStorage.getItem("puttlandia_save_v1") || "{}").aces || []).length > 0, { settle: 1500 });
    await rig.small(true);
    await rig.goto(`/town?at=gazette&open=1&${ON}`);
    await rig.until('[data-testid="gazette-extra"]', { settle: 6000, limit: 4000 });
    await rig.small(false);
    await rig.until(() => true, { settle: 1500 });
    const seen = await page.evaluate(() => {
      const extra = document.querySelector('[data-testid="gazette-extra"]');
      const box = extra.getBoundingClientRect();
      return { photo: Boolean(extra.querySelector("img")), words: extra.innerText.slice(0, 300), box: [box.x, box.y, box.width, box.height].map(Math.round) };
    });
    console.log("gazette:", JSON.stringify(seen));
    clean(paper);
    await rig.film(paper, FPS * 2.5);
    encode(paper, join(OUT, "gazette.mp4"));
    note(join(OUT, "gazette.json"), { day: FILM_DAY, cast, seen, refused: [...rig.refused], errors: rig.errors.slice(0, 5) });
  } else {
    clean(folder);
    const events = [];
    await rig.film(folder, FRAMES, async (i) => {
      if (i === LEAD_IN) events.push({ frame: i, putt: await page.evaluate((putt) => window.game.putt(putt.vx, putt.vz), PUTT) });
      // The engine's own word on where the shot is: when the ball drops and each beat of the parade begins.
      const state = await page.evaluate(() => window.game.getState());
      const mark = `${state.strokes}|${state.sunk}|${state.moving}|${JSON.stringify(state.ace)}|${state.slowMotion}`;
      if (mark !== events.mark) {
        events.mark = mark;
        events.push({ frame: i, strokes: state.strokes, sunk: state.sunk, moving: state.moving, ace: state.ace, slowMotion: state.slowMotion });
        console.log(JSON.stringify(events[events.length - 1]));
      }
    });
    encode(folder, join(OUT, `${NAME}.mp4`));
    note(join(OUT, `${NAME}.json`), { day: FILM_DAY, putt: PUTT, cast, events, refused: [...rig.refused], errors: rig.errors });
  }
  if (rig.refused.size) console.log("refused:", JSON.stringify([...rig.refused]).slice(0, 600));
  if (rig.errors.length) console.log("page errors:", rig.errors.slice(0, 3));
} finally {
  await rig.close();
}
