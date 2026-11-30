// Scouting stills for the first-time intro (2026-11-27): one or more frames per beat, for the owner's contact sheet.
// Writes out/intro/<name>.jpg. Nothing here is a filmed shot yet.
//
//   node scripts/trailer/intro-scout.js town       Puttington: the game's view, then the rig's front-on framings
//   node scripts/trailer/intro-scout.js talk       the Garage keeper: bubble, two-shot, after a reply
//   node scripts/trailer/intro-scout.js molasses   finds a putt that dies by the cup through molasses, and frames it
//   node scripts/trailer/intro-scout.js places     the map with the car, the prize counter, the Garage
//   node scripts/trailer/intro-scout.js show 2026-11-28   Puttington on a show day (car show, Produce Show)
import { join } from "node:path";
import { mkdirSync } from "node:fs";
import { FILM_DAY, seedDevice, seedMinistry } from "./cast.js";
import { OUT, openRig } from "./rig.js";

const ON = "ministry=preview&conversations=preview";
const mode = process.argv[2] || "town";
const day = mode === "show" && process.argv[3] ? `${process.argv[3]}T12:00:00.000Z` : FILM_DAY;
const rig = await openRig({ now: day });
const { page } = rig;
const folder = join(OUT, "intro");
mkdirSync(folder, { recursive: true });

async function still(name) {
  await rig.syncAnimations(true);
  await page.screenshot({ path: join(folder, `${name}.jpg`), type: "jpeg", quality: 90 });
  console.log("still:", name);
}

async function openTown(extra = "") {
  await rig.small(true);
  await rig.goto(`/town?${ON}${extra}`);
  await rig.until('[data-testid="three-town-mount"] canvas', { settle: 12000 });
  const found = await rig.engine('[data-testid="three-town-mount"]', ["walkTo", "talkTo"]);
  if (!found) throw new Error("no town engine handle");
  await page.evaluate(() => window.__trailerEngine.setCue?.(null));
  await rig.small(false);
  await rig.until(() => true, { settle: 800 });
}

try {
  await rig.goto(`/terms?${ON}`);
  console.log("cast:", JSON.stringify(await seedDevice(page)));
  await rig.goto(`/terms?${ON}`);
  await rig.until(() => true, { settle: 1500 });
  console.log("ministry:", JSON.stringify(await seedMinistry(page)));

  if (mode === "town" || mode === "show") {
    const tag = mode === "show" ? `show-${process.argv[3]}` : "town";
    await openTown();
    console.log("state:", await page.evaluate(() => JSON.stringify(window.__trailerEngine.getState()).slice(0, 500)));
    console.log("methods:", await page.evaluate(() => Object.keys(window.__trailerEngine).join(" ")));
    await still(`${tag}-game`);
    await rig.hud(false);
    await rig.until(() => true, { settle: 300 });
    await still(`${tag}-clean`);
    // Front-on, symmetric: the rig's camera stands due south of the citizen, level, looking north.
    const frames = mode === "show" ? [["wide", 0, 7, 20]] : [["front-low", 0, 2.2, 10], ["front-mid", 0, 4.5, 15], ["front-wide", 0, 8, 24]];
    for (const [name, east, up, south] of frames) {
      await rig.track({ east, up, south });
      await rig.until(() => true, { settle: 400 });
      await still(`${tag}-${name}`);
    }
  }

  if (mode === "talk") {
    await openTown();
    const who = "keeper:garage";
    console.log("talkTo:", await page.evaluate((key) => JSON.stringify(window.__trailerEngine.talkTo(key) ?? null), who));
    await rig.until(() => true, { settle: 900 });
    await still("talk-bubble");
    if (!(await page.$('[data-testid="chat-key"]'))) throw new Error("no Chat key at the Garage keeper's bubble");
    await page.click('[data-testid="chat-key"]');
    await rig.until(() => window.__trailerEngine.getState().moving, { limit: 60 }).catch(() => {});
    await rig.until(() => !window.__trailerEngine.getState().moving, { limit: 300 });
    await rig.until(() => true, { settle: 1600 });
    console.log("conversation:", await page.evaluate(() => document.querySelector('[data-testid="conversation"]')?.innerText.replace(/\n+/g, " | ").slice(0, 500)));
    await still("talk-two-shot");
    await rig.hud(false);
    await still("talk-two-shot-clean");
    await rig.hud(true);
    const reply = page.locator('[data-testid="conversation"] button:not([data-testid="conversation-goodbye"])').first();
    console.log("chose:", await reply.innerText().catch(() => null));
    await reply.click({ timeout: 8000 }).catch((error) => console.log("reply error:", error.message.slice(0, 120)));
    await rig.until(() => true, { settle: 2200 });
    console.log("after:", await page.evaluate(() => document.querySelector('[data-testid="conversation"]')?.innerText.replace(/\n+/g, " | ").slice(0, 500)));
    await still("talk-after-reply");
  }

  if (mode === "molasses") {
    // Every founding hole with molasses on it, and on each the putt that goes through molasses and stops nearest the
    // cup without dropping. The game's own physics, on the hole the game builds.
    const found = await page.evaluate(async () => {
      const { worldState } = await import("/src/lib/world.js");
      const { getWorldProgress } = await import("/src/lib/world-store.js");
      const { runHoleJob } = await import("/src/lib/hole-jobs.js");
      const { PHYS, createWorld, stepWorld, puttWorld } = await import("/src/game/physics.js");
      // Only greens a new citizen can play: a closed one sends the page back to the map.
      const pois = worldState(getWorldProgress(), { now: new Date() }).provinces.slice(0, 4).flatMap((entry) => entry.pois.filter((poi) => poi.state === "open").map((poi) => poi.id));
      const out = [];
      for (const poi of pois) {
        const hole = runHoleJob({ kind: "world", poi, tier: 1, now: Date.now() });
        if (!hole || !(hole.obstacles || []).some((obs) => obs.type === "molasses")) continue;
        let best = null;
        for (let a = 0; a < 360; a += 0.5) {
          for (let p = 0.2; p <= 1.0001; p += 0.01) {
            const world = createWorld(hole);
            const angle = (a * Math.PI) / 180;
            puttWorld(world, Math.sin(angle) * p * PHYS.maxPuttSpeed, Math.cos(angle) * p * PHYS.maxPuttSpeed);
            let sticky = false;
            let ticks = 0;
            let other = 0;
            for (; ticks < 1500 && world.moving; ticks++) {
              for (const event of stepWorld(world)) {
                if (event.type === "zone" && event.obstacle?.type === "molasses") sticky = true;
                else if (event.type === "water" || event.type === "hit") other++;
              }
            }
            if (!sticky || world.sunk || other) continue;
            const gap = Math.hypot(world.ball.x - hole.cup.x, world.ball.z - hole.cup.z);
            if (!best || gap < best.gap) best = { gap: Number(gap.toFixed(3)), vx: Math.sin(angle) * p * PHYS.maxPuttSpeed, vz: Math.cos(angle) * p * PHYS.maxPuttSpeed, ticks };
          }
        }
        out.push({ poi, title: hole.title || hole.name, par: hole.par, cupRadius: PHYS.cupRadius, best });
      }
      return out;
    });
    for (const row of found) console.log("molasses:", JSON.stringify(row));
    const pick = found.filter((row) => row.best).sort((a, b) => a.best.gap - b.best.gap)[0];
    if (!pick) throw new Error("no founding hole has a molasses putt that stops by the cup");
    console.log("pick:", JSON.stringify(pick));
    await rig.small(true);
    await rig.goto(`/play?mode=world&poi=${encodeURIComponent(pick.poi)}&tier=1&${ON}`);
    await rig.until(() => Boolean(window.game && document.querySelector("canvas")), { settle: 9000 });
    await rig.small(false);
    await rig.until(() => true, { settle: 800 });
    await still("molasses-tee");
    await rig.hud(false);
    await page.evaluate((go) => window.game.putt(go.vx, go.vz), pick.best);
    const frames = Math.ceil(pick.best.ticks / 2);
    for (const at of [0.35, 0.7]) {
      await rig.until(() => true, { settle: Math.round((frames * (at === 0.35 ? 0.35 : 0.35) * 1000) / 30) });
      await still(`molasses-roll-${at === 0.35 ? "a" : "b"}`);
    }
    await rig.until(() => !window.game.getState().moving, { limit: 400 }).catch(() => {});
    await rig.until(() => true, { settle: 500 });
    await still("molasses-rest");
    console.log("rest:", await page.evaluate(() => JSON.stringify({ ball: window.game.getState().ballPos, cup: window.game.getState().cupPos })));
  }

  if (mode === "places") {
    const screens = [
      ["world", `/world?${ON}`, '[data-testid="three-world-mount"] canvas, canvas', 12000],
      ["shop", `/shop?${ON}`, "main, h1", 5000],
      ["garage", `/garage?${ON}`, "main, h1", 7000],
    ];
    for (const [name, path, ready, settle] of screens) {
      await rig.small(true);
      await rig.goto(path);
      await rig.until(ready, { settle });
      await rig.small(false);
      await rig.until(() => true, { settle: 1200 });
      await still(`place-${name}`);
      console.log(name, "::", await page.evaluate(() => document.body.innerText.slice(0, 200).replace(/\n+/g, " | ")));
    }
  }

  if (rig.refused.size) console.log("refused:", JSON.stringify([...rig.refused]).slice(0, 400));
  if (rig.errors.length) console.log("page errors:", rig.errors.length, rig.errors[0].slice(0, 200));
} finally {
  await rig.close();
}
