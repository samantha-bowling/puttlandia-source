// The golf beats filmed on province holes, opened by their address on the map (/play?mode=world).
//
//   node scripts/trailer/beats-holes.js open        beat 1, the cold open: one putt, pulled back and let go, no HUD
//   node scripts/trailer/beats-holes.js provinces   beat 3: a putt on a hole in each founding province
//   node scripts/trailer/beats-holes.js boss        beat 7: a championship's entrance, The Flamingo Tribunal
//
// The founding provinces and their holes are read from the game's own world (src/lib/world.js), so the shots follow
// the map as it is.
import { join } from "node:path";
import { FILM_DAY, seedDevice } from "./cast.js";
import { FPS, OUT, clean, encode, note, openRig } from "./rig.js";

const shot = process.argv[2] || "open";
const rig = await openRig({ now: FILM_DAY });
const { page } = rig;

// The founding provinces' holes: [{ province, name, pois: [id], boss }].
const provinces = () =>
  page.evaluate(async () => {
    const { worldState } = await import("/src/lib/world.js");
    const { getWorldProgress } = await import("/src/lib/world-store.js");
    return worldState(getWorldProgress(), { now: new Date() })
      .provinces.slice(0, 4)
      .map((entry) => ({ province: entry.id, name: entry.name || entry.id, pois: entry.pois.map((poi) => poi.id), boss: entry.boss?.id }));
  });

// A putt straight at the cup, at `power` of the hardest the game allows.
const puttAtCup = (power) =>
  page.evaluate(async (strength) => {
    const { PHYS } = await import("/src/game/physics.js");
    const { ballPos, cupPos } = window.game.getState();
    const dx = cupPos.x - ballPos.x;
    const dz = cupPos.z - ballPos.z;
    const far = Math.hypot(dx, dz) || 1;
    const speed = PHYS.maxPuttSpeed * strength;
    return window.game.putt((dx / far) * speed, (dz / far) * speed);
  }, power);

async function openHole(poi, { settle = 9000, tier = 1 } = {}) {
  await rig.small(true);
  await rig.goto(`/play?mode=world&poi=${encodeURIComponent(poi)}&tier=${tier}`);
  await rig.until(() => Boolean(window.game && document.querySelector("canvas")), { settle });
  await rig.small(false);
  await rig.until(() => true, { settle: 800 });
  return page.evaluate(() => window.game.getState().holeName);
}

try {
  await rig.goto("/terms");
  const cast = await seedDevice(page);
  const world = await provinces();
  console.log("provinces:", JSON.stringify(world));
  const notes = { day: FILM_DAY, cast, world };

  if (shot === "open") {
    // Beat 1: the first hole of the first province. The pull is a player's own: the pointer goes down, draws back
    // over most of a second, and lets go.
    const folder = join(OUT, "beat1");
    notes.hole = await openHole(world[0].pois[0]);
    await rig.hud(false);
    clean(folder);
    const from = { x: 960, y: 620 };
    const pull = 250;
    await rig.film(folder, FPS * 5, async (i) => {
      if (i === 10) {
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
      }
      if (i > 10 && i <= 36) await page.mouse.move(from.x + (i - 10) * 0.6, from.y + (pull * (i - 10)) / 26);
      if (i === 42) await page.mouse.up();
    });
    notes.after = await page.evaluate(() => window.game.getState());
    encode(folder, join(OUT, "beat1.mp4"));
  }

  if (shot === "provinces") {
    // Beat 3: one hole in each founding province, a putt at the cup in each.
    notes.holes = [];
    for (const [n, entry] of world.entries()) {
      const folder = join(OUT, `beat3-${n + 1}`);
      const hole = await openHole(entry.pois[Number(process.argv[3] || 1) % entry.pois.length]);
      await rig.hud(false);
      clean(folder);
      await rig.film(folder, FPS * 4, async (i) => {
        if (i === 15) await puttAtCup(0.72);
      });
      encode(folder, join(OUT, `beat3-${n + 1}.mp4`));
      notes.holes.push({ province: entry.province, hole });
      console.log("filmed", entry.province, hole);
    }
  }

  if (shot === "shot") {
    // The show-off putt: one line found by find-shot.js, on a hole whose province already has an ace on this
    // device, so the game plays its short celebration and the full parade is kept for its own beat.
    //   node scripts/trailer/beats-holes.js shot windmill-canton:0 <vx> <vz>
    const [poi, vx, vz] = [process.argv[3], Number(process.argv[4]), Number(process.argv[5])];
    const folder = join(OUT, "shot");
    await page.evaluate((province) => {
      const save = JSON.parse(window.localStorage.getItem("puttlandia_save_v1"));
      save.ace_provinces = [province];
      window.localStorage.setItem("puttlandia_save_v1", JSON.stringify(save));
    }, poi.split(":")[0]);
    notes.hole = await openHole(poi);
    notes.putt = { vx, vz };
    clean(folder);
    await rig.film(folder, FPS * 8, async (i) => {
      if (i === 12) await page.evaluate((go) => window.game.putt(go.vx, go.vz), { vx, vz });
    });
    notes.after = await page.evaluate(() => window.game.getState());
    encode(folder, join(OUT, "shot.mp4"));
  }

  if (shot === "boss") {
    // Beat 7: Pink-Beak Atoll's championship. Its entrance plays on a first visit, the moment the hole is up, so the
    // hole is opened once to bring its models in, forgotten, and opened again with the film running.
    const entry = world.find((p) => p.province.includes("atoll")) || world[2];
    const folder = join(OUT, "beat7");
    notes.hole = await openHole(entry.boss, { settle: 9000 });
    await page.evaluate(() => {
      window.localStorage.removeItem("puttlandia_entrance_seen");
      window.localStorage.removeItem("puttlandia_flyover_seen");
    });
    await rig.goto(`/play?mode=world&poi=${encodeURIComponent(entry.boss)}&tier=1`);
    await rig.until(() => Boolean(window.game && document.querySelector("canvas")), { slice: 34 });
    clean(folder);
    await rig.film(folder, FPS * 9);
    encode(folder, join(OUT, "beat7.mp4"));
  }

  note(join(OUT, `${shot === "open" ? "beat1" : shot === "boss" ? "beat7" : shot === "shot" ? "shot" : "beat3"}.json`), { ...notes, refused: [...rig.refused], errors: rig.errors.slice(0, 5) });
  console.log("done");
} catch (error) {
  console.log("FAILED:", error.message);
  await page.screenshot({ path: join(OUT, `holes-${shot}-failed.jpg`), type: "jpeg", quality: 90 }).catch(() => {});
} finally {
  await rig.close();
}
