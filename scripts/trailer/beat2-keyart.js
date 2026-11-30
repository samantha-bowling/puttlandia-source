// The key art island behind the main menu, with the menu hidden: beat 2 (the wordmark, a slow push in) and beat 10
// (the end card, wider, drawing slowly back). The wordmark and the lines are title cards, added in the edit.
//
//   node scripts/trailer/beat2-keyart.js          beat 2: out/beat2.mp4
//   node scripts/trailer/beat2-keyart.js end      beat 10: out/beat10.mp4
//   node scripts/trailer/beat2-keyart.js look     one still from each place in LOOKS, out/keyart-look/, to choose a move
//
// The menu frames the island right of centre, to leave room for its card. With no card, the camera is carried a
// little to the right for the whole shot, so the island sits in the middle and stays there as the camera closes.
// Beat 2 starts well back and high, so the whole island sits in the lower two thirds of the frame and the wordmark
// has the sky above the windmill to itself (`look` is how that place was found).
import { join } from "node:path";
import { FILM_DAY, seedDevice } from "./cast.js";
import { FPS, OUT, clean, encode, note, openRig } from "./rig.js";

const END = process.argv[2] === "end";
const NAME = END ? "beat10" : "beat2";
const SECONDS = END ? 8 : 5;
const CENTRE = 4.2;
const MOVE = END ? { from: { forward: -7, right: CENTRE, up: 0.5 }, forward: -12.33, right: CENTRE, up: 0.5 } : { from: { forward: -14, right: CENTRE, up: 5 }, forward: -10, right: CENTRE, up: 6 };

// Places to try the camera, as [forward, up]: how far back and how high decides where the island sits in the frame.
const LOOK = process.argv[2] === "look";
const LOOKS = [[-10, 3], [-10, 4], [-12, 2], [-12, 3], [-12, 4], [-14, 3], [-14, 5], [-16, 4]];

const rig = await openRig({ now: FILM_DAY });
const folder = join(OUT, NAME);
try {
  const { page } = rig;
  await rig.goto("/terms");
  const cast = await seedDevice(page);
  await rig.small(true);
  await rig.goto("/");
  await rig.until('[data-testid="three-keyart-mount"] canvas', { settle: 9000 });
  await rig.small(false);
  await rig.hud(false);
  await rig.until(() => true, { settle: 1500 });
  if (LOOK) {
    const looks = join(OUT, "keyart-look");
    clean(looks);
    for (const [index, [forward, up]] of LOOKS.entries()) {
      const place = { forward, right: CENTRE, up };
      await rig.dolly({ seconds: 1000, from: place, ...place });
      await rig.film(join(looks, String(index)), 1);
      console.log(`look ${index}: forward ${forward}, up ${up}`);
    }
  } else {
    clean(folder);
    await rig.dolly({ seconds: SECONDS, ...MOVE });
    await rig.film(folder, FPS * SECONDS);
    const moved = await page.evaluate(() => window.__trailerDolly.moved);
    console.log(`the camera was moved on ${moved} draws`);
    encode(folder, join(OUT, `${NAME}.mp4`));
    note(join(OUT, `${NAME}.json`), { day: FILM_DAY, move: MOVE, cast, refused: [...rig.refused], errors: rig.errors.slice(0, 3) });
  }
  console.log("done");
} finally {
  await rig.close();
}
