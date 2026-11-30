// Beat 9, Ministry Permits: shots of the layer as it is on main, with the cast's companion (cast.js).
//
//   node scripts/trailer/beat9-ministry.js garden    the cottage and garden, the citizen strolling, the duck
//   node scripts/trailer/beat9-ministry.js talk      a conversation in Puttington: the two-shot and the notebook
//   node scripts/trailer/beat9-ministry.js heels     the duck at the citizen's heels across the square
//   node scripts/trailer/beat9-ministry.js car       the duck at the passenger window, out on the map
//   node scripts/trailer/beat9-ministry.js fishing   a first cast at the Duck Pond: the box, the float, the strike, the catch
//
// The layer is opened with ?ministry=preview and ?conversations=preview, which a development server allows.
import { join } from "node:path";
import { FILM_DAY, seedDevice, seedMinistry } from "./cast.js";
import { FPS, OUT, clean, encode, note, openRig } from "./rig.js";

const ON = "ministry=preview&conversations=preview";
const shot = process.argv[2] || "garden";
const rig = await openRig({ now: FILM_DAY });
const folder = join(OUT, `beat9-${shot}`);
const { page } = rig;

async function still(name) {
  await rig.syncAnimations(true);
  await page.screenshot({ path: join(OUT, `beat9-${shot}-${name}.jpg`), type: "jpeg", quality: 90 });
}

try {
  await rig.goto(`/terms?${ON}`);
  const cast = await seedDevice(page);
  await rig.goto(`/terms?${ON}`);
  await rig.until(() => true, { settle: 1500 });
  const ministry = await seedMinistry(page);
  console.log("ministry:", JSON.stringify(ministry));
  const notes = { day: FILM_DAY, cast, ministry };
  clean(folder);

  if (shot === "garden") {
    await rig.small(true);
    await rig.goto(`/home?${ON}`);
    await rig.until('[data-testid="three-home-mount"] canvas', { settle: 8000 });
    await rig.small(false);
    await rig.hud(false);
    await rig.until(() => true, { settle: 1000 });
    // No camera move of the rig's here: a tap sends the citizen strolling, and the garden's own camera comes down
    // from its overview to walk with them, which is the shot.
    await rig.film(folder, FPS * 5, async (i) => {
      if (i === 6) await page.mouse.click(1010, 640);
    });
  }

  if (shot === "bench") {
    // The garden again, the citizen taking the bench by the pond: the garden's own `sit` (a tap on the seat), which
    // walks them to its front and sits them down. The companion comes along and settles beside them.
    await rig.small(true);
    await rig.goto(`/home?${ON}`);
    await rig.until('[data-testid="three-home-mount"] canvas', { settle: 8000 });
    notes.engine = await rig.engine('[data-testid="three-home-mount"]', ["sit", "careFor"]);
    if (!notes.engine) throw new Error("no garden engine handle");
    await rig.small(false);
    await rig.hud(false);
    await rig.until(() => true, { settle: 1000 });
    // The garden's own camera stays up at its overview for this (it comes down for a stroll, not for a seat), so the
    // rig's camera stands over the pond, low, looking back at the bench.
    await rig.track({ east: Number(process.argv[3] || 1.2), up: Number(process.argv[4] || 1.5), south: Number(process.argv[5] || 4.2), look: 0.9 });
    await rig.film(folder, FPS * 7, async (i) => {
      if (i === 6) notes.sat = await page.evaluate(() => window.__trailerEngine.sit("bench-1"));
    });
    notes.after = await page.evaluate(() => JSON.stringify(window.__trailerEngine.getState()).slice(0, 400));
  }

  if (shot === "talk") {
    await rig.small(true);
    await rig.goto(`/town?${ON}`);
    await rig.until('[data-testid="three-town-mount"] canvas', { settle: 8000 });
    notes.engine = await rig.engine('[data-testid="three-town-mount"]', ["talkTo", "talkWith"]);
    if (!notes.engine) throw new Error("no town engine handle");
    await rig.small(false);
    await rig.until(() => true, { settle: 800 });
    // A hello first, as a tap on the clerk would give: their bubble, with the Chat key beside it.
    for (const key of ["keeper:records", "keeper:post", "keeper:clubhouse", "keeper:proshop"]) {
      await page.evaluate((who) => window.__trailerEngine.talkTo(who), key);
      await rig.until(() => true, { settle: 600 });
      if (await page.$('[data-testid="chat-key"]')) {
        notes.person = key;
        break;
      }
    }
    await still("bubble");
    if (!notes.person) throw new Error("no Chat key at any bubble");
    // The citizen walks over to them first; the shot begins when the town's camera has come round to the two of
    // them. Then one reply is chosen, which brings the reverse shot onto the citizen.
    await page.click('[data-testid="chat-key"]');
    // The engine does not say when a conversation's shot begins; it does say whether the citizen is walking. So: wait
    // for them to set off, then to arrive, then a little over a second for the camera to come round.
    await rig.until(() => window.__trailerEngine.getState().moving, { limit: 60 }).catch(() => {});
    await rig.until(() => !window.__trailerEngine.getState().moving, { limit: 200 });
    await rig.until(() => true, { settle: 1300 });
    notes.replies = await page.evaluate(() => [...document.querySelectorAll('[data-testid="conversation"] button')].map((b) => b.innerText.trim()).filter(Boolean));
    await rig.film(folder, FPS * 6, async (i) => {
      if (i === 75) {
        const reply = page.locator('[data-testid="conversation"] button:not([data-testid="conversation-goodbye"])').first();
        notes.chose = await reply.innerText().catch(() => null);
        await reply.click({ timeout: 8000 }).catch((error) => {
          notes.choseError = error.message.slice(0, 120);
        });
      }
      if (i % 45 === 0) console.log(i, JSON.stringify(await page.evaluate(() => ({ mode: window.__trailerEngine.getState().mode, text: document.querySelector('[data-testid="conversation"]')?.innerText.slice(0, 160) }))));
    });
  }

  if (shot === "heels") {
    // The companion coming along in town: the citizen crosses the square with the duck at their heels. The town's
    // rig's camera walks alongside.
    await rig.small(true);
    await rig.goto(`/town?${ON}`);
    await rig.until('[data-testid="three-town-mount"] canvas', { settle: 8000 });
    notes.engine = await rig.engine('[data-testid="three-town-mount"]', ["walkTo", "zoomCamera"]);
    if (!notes.engine) throw new Error("no town engine handle");
    // The gold arrow over the next place to go is a guide for a player, and would stand in the middle of the shot.
    await page.evaluate(() => window.__trailerEngine.setCue(null));
    await rig.small(false);
    await rig.hud(false);
    await rig.until(() => true, { settle: 600 });
    // The town's own camera looks down from the rooftops, where a duck is a white dot: the rig's camera walks
    // alongside instead, low, with the fountain and the square behind them.
    await rig.track({ east: Number(process.argv[3] || 5.5), up: Number(process.argv[4] || 1.9), south: Number(process.argv[5] || 2.5) });
    await rig.film(folder, FPS * 5, async (i) => {
      // Across the square, north past the fountain, as a tap there would send them.
      if (i === 4) notes.walk = await page.evaluate(() => window.__trailerEngine.walkTo({ x: -1.5, z: -6.5 }));
    });
  }

  if (shot === "car") {
    // The companion coming along on the map: the hatchback takes the road to the first open green with the duck at
    // the passenger window. The map's own camera follows, brought in close.
    await rig.small(true);
    await rig.goto(`/world?${ON}`);
    await rig.until('[data-testid="three-world-mount"] canvas', { settle: 9000 });
    notes.engine = await rig.engine('[data-testid="three-world-mount"]', ["driveTo", "setZoom"]);
    if (!notes.engine) throw new Error("no map engine handle");
    notes.before = await page.evaluate(() => JSON.stringify(window.__trailerEngine.getState()).slice(0, 700));
    await page.evaluate(() => window.__trailerEngine.setZoom(0.7));
    await rig.until(() => true, { settle: 2500 });
    await rig.small(false);
    await rig.hud(false);
    await rig.until(() => true, { settle: 600 });
    const signs = await page.evaluate(() => [...document.querySelectorAll("button")].map((b) => b.getAttribute("aria-label") || b.innerText).filter(Boolean).slice(0, 40));
    notes.signs = signs;
    // The first open green, by the game's own reckoning, so the car takes the road there as "Drive there" would.
    notes.green = await page.evaluate(async () => {
      const { worldState } = await import("/src/lib/world.js");
      const { getWorldProgress } = await import("/src/lib/world-store.js");
      const state = worldState(getWorldProgress(), { now: new Date() });
      const open = state.provinces.flatMap((province) => province.pois.filter((poi) => poi.state === "open").map((poi) => ({ id: poi.id, province: province.id })));
      return open[0] || null;
    });
    if (!notes.green) throw new Error("no open green to drive to");
    // The map's own camera looks down on the roof, where a duck at the window cannot be seen: so the rig's camera
    // rides ahead of the car on the passenger's side, looking back at it.
    notes.chase = await rig.chase({ part: "wheel-", side: Number(process.argv[3] || 0.9), up: Number(process.argv[4] || 0.5), ahead: Number(process.argv[5] || 1.25) });
    await rig.film(folder, FPS * 5, async (i) => {
      if (i === 4) notes.drive = await page.evaluate((green) => window.__trailerEngine.driveTo({ kind: "poi", id: green.id }), notes.green);
    });
  }

  if (shot === "map" || shot === "road") {
    // Two more of the map. `map`: the car takes the road while the map's own zoom draws out, as far as a player can
    // take it, until the neighbouring provinces are in view; the signs stay. `road`: the riding camera again, on a
    // longer road (the furthest open green), for a shot that runs eight seconds without arriving.
    await rig.small(true);
    await rig.goto(`/world?${ON}`);
    await rig.until('[data-testid="three-world-mount"] canvas', { settle: 9000 });
    notes.engine = await rig.engine('[data-testid="three-world-mount"]', ["driveTo", "setZoom"]);
    if (!notes.engine) throw new Error("no map engine handle");
    const near = shot === "map" ? Number(process.argv[3] || 1) : 0.7;
    await page.evaluate((zoom) => window.__trailerEngine.setZoom(zoom), near);
    await rig.until(() => true, { settle: 2500 });
    await rig.small(false);
    await rig.hud(false, shot === "map" ? "[data-sign]" : "");
    await rig.until(() => true, { settle: 600 });
    notes.green = await page.evaluate(async () => {
      const { worldState } = await import("/src/lib/world.js");
      const { getWorldProgress } = await import("/src/lib/world-store.js");
      const state = worldState(getWorldProgress(), { now: new Date() });
      const car = window.__trailerEngine.getState().car;
      const open = state.provinces.flatMap((province) => province.pois.filter((poi) => poi.state === "open").map((poi) => ({ id: poi.id, far: Math.hypot(poi.x - car.x, poi.z - car.z) })));
      return open.sort((one, other) => other.far - one.far)[0] || null;
    });
    if (!notes.green) throw new Error("no open green to drive to");
    if (shot === "road") notes.chase = await rig.chase({ part: "wheel-", side: -0.9, up: 0.5, ahead: 1.25 });
    const far = Number(process.argv[4] || 10.9);
    const frames = FPS * (shot === "map" ? Number(process.argv[5] || 6) : 8);
    await rig.film(folder, frames, async (i) => {
      if (i === 4) notes.drive = await page.evaluate((green) => window.__trailerEngine.driveTo({ kind: "poi", id: green.id }), notes.green);
      if (shot === "map" && i >= 24) {
        // Drawn out a little more each frame, slow at both ends, by the zoom a player's own wheel or pinch works.
        const t = Math.min(1, (i - 24) / (frames - 24 - 20));
        const eased = t * t * (3 - 2 * t);
        await page.evaluate((zoom) => window.__trailerEngine.setZoom(zoom), near * (far / near) ** eased);
      }
    });
    notes.after = await page.evaluate(() => JSON.stringify(window.__trailerEngine.getState()).slice(0, 300));
  }

  if (shot === "fishing") {
    // Fishing at the Duck Pond: the citizen sits on the bank, opens the tackle box, casts, waits for the pull and
    // strikes. A first cast at the pond always hooks the Pondmaster (src/rpg/pastimes/fishing.js), so the shot is
    // the same every run. The Angler's notes are handed over first, by the layer's own function.
    await page.evaluate(async () => {
      const { updateState } = await import("/src/rpg/store.js");
      const { meetFishing } = await import("/src/rpg/ui/Fishing.jsx");
      updateState(meetFishing);
    });
    await rig.small(true);
    await rig.goto(`/town?${ON}`);
    await rig.until('[data-testid="three-town-mount"] canvas', { settle: 8000 });
    // A tap on the board at the bank, as the town reports it.
    notes.board = await page.evaluate(async () => {
      const { tapPlaced, getPlaced } = await import("/src/lib/placed.js");
      const board = getPlaced().find((thing) => String(thing.id).startsWith("board:"));
      if (board) tapPlaced("rpg-fishing", board.id);
      return board ? board.id : null;
    });
    if (!notes.board) throw new Error("no fishing board on a bank");
    await rig.until('[data-testid="fish-box"]', { settle: 1500, limit: 400 });
    await rig.small(false);
    await rig.until(() => true, { settle: 600 });
    let struck = null;
    let pulledAt = null;
    await rig.film(folder, FPS * 14, async (i) => {
      if (i === 15) await page.click('[data-testid="fish-box"] button[data-autofocus]');
      if (i > 15 && struck === null) {
        const waiting = await page.evaluate(() => document.querySelector('[data-testid="fish-wait"]')?.innerText || "");
        if (pulledAt === null && /Strike!|Strike now/.test(waiting)) pulledAt = i;
        // A third of a second to notice, as a player would take.
        if (pulledAt !== null && i >= pulledAt + 10) {
          await page.keyboard.press("Enter");
          struck = i;
        }
      }
      if (i % 30 === 0) {
        const seen = await page.evaluate(() => ["fish-box", "fish-wait", "fish-fight", "fish-caught", "fish-missed", "fish-junk"].filter((id) => document.querySelector(`[data-testid="${id}"]`)));
        console.log(i, JSON.stringify(seen), "pulled", pulledAt, "struck", struck);
      }
    });
    notes.pulledAt = pulledAt;
    notes.struck = struck;
  }

  if (shot === "catch") {
    // The catch again, seen from the water. The fishing screen's own camera sits behind the citizen, so the fish they
    // hold up is hidden by their back (owner, 2026-11-17). The cast and the wait are played at a small size without
    // filming; from "Strike!" the film runs, and once the fish is landed the rig's camera stands out over the water
    // looking back at the bank, from three places in turn (75 frames each) for the edit to choose from.
    await page.evaluate(async () => {
      const { updateState } = await import("/src/rpg/store.js");
      const { meetFishing } = await import("/src/rpg/ui/Fishing.jsx");
      updateState(meetFishing);
    });
    await rig.small(true);
    await rig.goto(`/town?${ON}`);
    await rig.until('[data-testid="three-town-mount"] canvas', { settle: 8000 });
    notes.engine = await rig.engine('[data-testid="three-town-mount"]', ["whereIs", "sitAt"]);
    if (!notes.engine) throw new Error("no town engine handle");
    notes.board = await page.evaluate(async () => {
      const { tapPlaced, getPlaced } = await import("/src/lib/placed.js");
      const board = getPlaced().find((thing) => String(thing.id).startsWith("board:"));
      if (board) tapPlaced("rpg-fishing", board.id);
      return board ? board.id : null;
    });
    if (!notes.board) throw new Error("no fishing board on a bank");
    await rig.until('[data-testid="fish-box"]', { settle: 2000, limit: 400 });
    await page.click('[data-testid="fish-box"] button[data-autofocus]');
    await rig.until(() => /Strike!|Strike now/.test(document.querySelector('[data-testid="fish-wait"]')?.innerText || ""), { limit: 1500, slice: 34 });
    await rig.small(false);
    // Which way the water is from the citizen: the bank camera's own subject (`look`).
    notes.view = await page.evaluate((spot) => {
      const at = window.__trailerEngine.whereIs(spot);
      const me = window.__trailerEngine.getState().citizen;
      const look = at?.look || at;
      const far = Math.hypot(look.x - me.x, look.z - me.z) || 1;
      return { me, at, out: { x: (look.x - me.x) / far, z: (look.z - me.z) / far } };
    }, notes.board.replace(/^board:/, ""));
    const { out } = notes.view;
    // A place by the water as [out over it, to the citizen's side], in the map's own east and south. The fish that is
    // landed hangs over the water in front of the citizen, a couple of metres out: a look round with the furniture
    // hidden found it (the first tries looked for it on the bank).
    const on = ([ahead, side]) => [out.x * ahead - out.z * side, out.z * ahead + out.x * side];
    const camera = async ({ from, at, up, look }) => {
      const [east, south] = on(from);
      await rig.track({ east, south, up, look, aim: on(at) });
    };
    await rig.film(join(OUT, "beat9-catch-strike"), 12, async (i) => {
      if (i === 8) await page.keyboard.press("Enter");
    });
    await rig.until('[data-testid="fish-caught"]', { settle: 1500, limit: 200 });
    // From the citizen's side, the giant duck beyond: the citizen on the bank, the fish over the water. Two framings,
    // each with the catch card up and then with the furniture hidden (45 frames apiece), for the edit to choose from.
    // `catch far`: from the other side instead, 110 frames with the catch card up. A townsperson walks over to the
    // citizen after a catch and stops in front of them as seen from the first side.
    if (process.argv[3] === "far") {
      await camera({ from: [1.6, 4.8], at: [1.4, 0], up: 2.2, look: 0.1 });
      await rig.film(join(OUT, "beat9-catch-far"), 110);
    } else {
      const places = [
        { from: [1.0, -4.6], at: [1.4, 0], up: 1.5, look: 0.9 },
        { from: [1.0, -5.2], at: [1.4, 0], up: 2.2, look: 0.1 },
      ];
      await rig.film(folder, 45 * 4, async (i) => {
        if (i % 45 === 0) {
          await rig.hud(i < 90);
          await camera(places[(i / 45) % 2]);
        }
      });
    }
  }

  encode(folder, join(OUT, `beat9-${shot}.mp4`));
  note(join(OUT, `beat9-${shot}.json`), { ...notes, refused: [...rig.refused], errors: rig.errors.slice(0, 5) });
  console.log("done");
} catch (error) {
  console.log("FAILED:", error.message);
  await still("failed").catch(() => {});
} finally {
  if (rig.refused.size) console.log("refused:", JSON.stringify([...rig.refused]).slice(0, 400));
  await rig.close();
}
