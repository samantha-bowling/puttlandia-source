// Part of the hole engine (src/game/engine.js), which wires the parts together. three.js is injected, never
// imported (cdn.js says why).
//
// THE CELEBRATION: the equipped Cheer (src/game/party.js) and a crown when the ball drops; and a hole in
// one, when the town turns out (src/game/ace-parade.js, timing in src/lib/ace.js) and the equipped Ace Party
// plays: looking ahead on the first putt (`ticksToSink`, the same physics on a copy of the world) to slow the
// last moments, the parade's beats, the champion's moment, the camera's shot of it, and the postcard's
// picture. Reduced motion: one cut, no movement. `view` is the camera's side: cutTo(frame), shake(amount), width(), height().
import { soundFX } from "@/lib/sound";
import { BUZZ, buzz } from "@/lib/haptics";
import { ACE_TIMING, SLOW_MO_SCALE, SLOW_MO_SECONDS, acePhase, playerSpot } from "@/lib/ace";
import { surfaceOf } from "./shaped";
import { CROWN_MODEL } from "../asset-manifest";
import { PHYS, createWorld, stepWorld } from "../physics";
import { loadAssetModule, spawnAsset } from "../polyfork";
import { createAceParade } from "../ace-parade";
import { createParty } from "../party";
import { partyOf } from "@/economy/party";
import { COSMETICS_CATALOG } from "@/lib/game-data/cosmetics";
import { PARADE_TILT, clamp, easeOutBack, lerp } from "./util";

// A Cheer with no blocks of its own (the engine's stand-in, or a piece from before the engine) is drawn as the
// free Cheer with its id, or as Royal Brass and Confetti.
function cheerParty(celebration) {
  const own = partyOf(celebration);
  if (own) return own;
  const free = COSMETICS_CATALOG.find((c) => c.category === "celebration" && c.id === celebration?.id);
  return partyOf(free) || partyOf(COSMETICS_CATALOG.find((c) => c.id === "cel-fanfare"));
}

export function createCelebration({ THREE, scene, camera, renderer, hole, world, celebration, aceParty: acePartyPiece = null, ace, interactive, reducedMotion, lowEnd, tier, cameraMode, emit, fitModel, disposeTree, sceneryTaken, groundAt, view, elapsed, disposed, companion = () => null }) {
  // The Cheer, as the ball drops (every hole), and the Ace Party, on a hole in one (src/game/party.js). Under
  // reduced motion a Cheer is not thrown at all (as before the engine); an Ace Party is shown still.
  // ---------------------------------------------------------------------------------------------
  const at = { x: hole.cup.x, z: hole.cup.z };
  const turfAt = surfaceOf(hole);
  const cheer = createParty({ THREE, scene, party: cheerParty(celebration), at, reducedMotion, lowEnd });
  const aceParty = interactive && acePartyPiece ? createParty({ THREE, scene, party: partyOf(acePartyPiece), at, reducedMotion, lowEnd }) : null;

  const crownAnchor = new THREE.Group();
  crownAnchor.position.set(hole.cup.x, 0, hole.cup.z);
  crownAnchor.visible = false;
  scene.add(crownAnchor);
  let crownT = 0;

  // ---------------------------------------------------------------------------------------------
  // A hole in one: the parade (src/game/ace-parade.js, timing in src/lib/ace.js). The town turns out:
  // citizens spring up from behind the walls and cheer, the player's own citizen beside the cup, then the
  // Ministry's stamp (drawn by the screen, which hears each beat as an "ace" event). Only on a playable hole.
  // ---------------------------------------------------------------------------------------------
  const readAce = () => {
    try {
      return (typeof ace === "function" ? ace() : ace) || {};
    } catch {
      return {};
    }
  };
  const parade = interactive
    ? createAceParade({
        THREE,
        scene,
        fitModel,
        disposeTree,
        hole,
        reducedMotion,
        lowEnd,
        wide: () => view.width() / Math.max(1, view.height()) > 1.2,
        isFree: (x, z, r) => sceneryTaken.every((p) => Math.hypot(p.x - x, p.z - z) > p.r * 0.8 + r),
        groundAt: (x, z) => groundAt(x, z),
        citizen: readAce().citizen || null,
        // What they wear over the body (src/game/wear.js), read as the parade starts.
        wear: () => readAce().wear || [],
        // The player's companion beside them, with its Bond 5 pose (milestone 6); null with the layer off.
        companion,
      })
    : null;
  let aceKind = null; // "full" | "short" once an ace has dropped, "champion" for a championship won
  let championOn = false; // the champion's celebration: the trophy and the rising ball
  let trophy = null;
  // The champion's prize: Polyfork's crown (the one a hole in one wears), raised over the player's citizen.
  // A gold stand-in until the model arrives, kept if the CDN cannot be reached.
  function makeTrophy() {
    const group = new THREE.Group();
    const standIn = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.32, 0.42, 5), new THREE.MeshStandardMaterial({ color: "#FFC533", metalness: 0.6, roughness: 0.28 }));
    standIn.position.y = 0.21;
    group.add(standIn);
    loadAssetModule(CROWN_MODEL.asset).then((mod) => {
      if (disposed() || !mod) return;
      const model = spawnAsset(mod, CROWN_MODEL.params);
      if (!model) return;
      group.remove(standIn);
      standIn.geometry.dispose();
      standIn.material.dispose();
      group.add(fitModel(model, { ...CROWN_MODEL, height: 0.95 }));
    });
    group.visible = false;
    scene.add(group);
    return group;
  }
  let acePhaseNow = null;
  let acePhotoTaken = false;
  let wantPhoto = false;
  let aceFrame = null; // { look, distance } for the camera while the parade is on
  // Slow motion for the last moments of a putt that is about to drop for an ace.
  let timeScale = 1;
  let aceForeseen = false;
  let lookahead = 0;

  // Whether the ball, as it is rolling now, drops within `ticks` physics ticks: the same physics, on a copy.
  function ticksToSink(ticks) {
    const copy = createWorld(hole);
    copy.time = world.time;
    copy.strokes = world.strokes;
    copy.penalties = world.penalties;
    copy.moving = world.moving;
    copy.ball = { ...world.ball };
    copy.lastRest = { ...world.lastRest };
    world.obstacles.forEach((obs, i) => {
      copy.obstacles[i].x = obs.x;
      copy.obstacles[i].bladeAngle = obs.bladeAngle;
      copy.obstacles[i].inside = obs.inside;
    });
    for (let i = 1; i <= ticks; i++) {
      stepWorld(copy);
      if (copy.sunk) return i;
      if (!copy.moving) return -1;
    }
    return -1;
  }

  // On the first putt, near the cup, look ahead: line the crowd up a second early, and slow the very end.
  function foreseeAce() {
    if (!parade || aceForeseen || world.strokes !== 1 || !world.moving || world.sunk) return;
    lookahead = (lookahead + 1) % 4;
    if (lookahead !== 0) return;
    const { ball } = world;
    if (Math.hypot(ball.x - hole.cup.x, ball.z - hole.cup.z) > 6) return;
    const ticks = ticksToSink(70);
    if (ticks < 0) return;
    parade.prepare();
    if (ticks <= Math.round(SLOW_MO_SECONDS / PHYS.tick) && !reducedMotion) {
      aceForeseen = true;
      timeScale = SLOW_MO_SCALE;
    }
  }

  // The camera's shot of the parade: far enough back to see everyone in it, head to toe, and the cup.
  const fitPoint = new THREE.Vector3();
  function frameParade(yaw = 0, cam = camera) {
    const points = parade ? parade.framePoints() : [];
    const look = new THREE.Vector3(hole.cup.x * 0.55, 0.9, hole.cup.z - 0.4);
    // High enough that whatever stands between the camera and the cup does not hide it.
    const dir = new THREE.Vector3(Math.sin(yaw) * 0.3, PARADE_TILT, 1).normalize();
    let distance = 9;
    for (; distance < 40; distance += 0.5) {
      cam.position.copy(look).addScaledVector(dir, distance);
      cam.lookAt(look);
      cam.updateMatrixWorld();
      let fits = true;
      for (const point of [...points, { x: hole.cup.x, y: 0, z: hole.cup.z, h: 3 }]) {
        for (const y of [point.y, point.y + point.h + 0.2]) {
          fitPoint.set(point.x, y, point.z).project(cam);
          if (Math.abs(fitPoint.x) > 0.9 || fitPoint.y > 0.78 || fitPoint.y < -0.9) fits = false;
        }
        if (!fits) break;
      }
      if (fits) break;
    }
    return { look, dir, distance };
  }

  function startAce(kindOverride) {
    if (!parade) return;
    const options = readAce();
    aceKind = kindOverride || (options.kind === "full" ? "full" : "short");
    championOn = kindOverride === "champion" || (kindOverride === "short" && Boolean(options.champion));
    // The chip fanfare, timed to the parade's beats (src/lib/fanfare.js); with reduced motion, nothing moves, so the
    // plain one. The background music ducks under it.
    soundFX.playHoleMusic(reducedMotion ? "holed" : aceKind);
    timeScale = 1;
    acePhotoTaken = false;
    parade.start(aceKind);
    // The Ace Party starts with the parade's first beat; never on a championship's celebration, whose moment is
    // the trophy's. An ace on a championship hole that wins nothing new is an ordinary ace, and has its party.
    if (aceParty && !championOn && aceKind !== "champion") aceParty.play();
    aceFrame = frameParade(0);
    if (cameraMode === "overview") {
      // Reduced motion: one cut to a shot that holds everyone, and no movement after it.
      view.cutTo(aceFrame);
    }
    acePhaseNow = reducedMotion ? "stamp" : "drop";
    emit("ace", { phase: acePhaseNow, kind: aceKind });
    if (reducedMotion) soundFX.playCrowd(1.6);
  }

  function updateAce(dt) {
    if (!parade || !parade.active) return;
    parade.update(dt);
    if (championOn) updateChampion();
    if (reducedMotion) {
      // Nothing moves, but give the crowd a moment to arrive before the picture is taken.
      if (!acePhotoTaken && parade.clock >= 1) wantPhoto = true;
      return;
    }
    const t = parade.clock;
    const phase = acePhase(aceKind, t);
    if (phase !== acePhaseNow) {
      acePhaseNow = phase;
      if (phase === "cheer") soundFX.playCrowd(ACE_TIMING[aceKind].stamp - ACE_TIMING[aceKind].cheer + 0.5);
      if (phase === "stamp") {
        view.shake(0.14);
        buzz(BUZZ.cup);
      }
      emit("ace", { phase, kind: aceKind });
    }
    if (!acePhotoTaken && t >= ACE_TIMING[aceKind].photo) wantPhoto = true;
  }

  // The champion's moment: the trophy goes up over the player's citizen, and the ball rises out of the cup,
  // turning, wearing its new finish. Reduced motion: both simply there.
  function updateChampion() {
    const timing = ACE_TIMING[aceKind] || ACE_TIMING.champion;
    const raiseAt = timing.trophy ?? timing.cheer;
    const t = reducedMotion ? raiseAt + 1 : parade.clock;
    if (t < raiseAt) return;
    if (!trophy) trophy = makeTrophy();
    const spot = playerSpot({ width: hole.width, cup: hole.cup });
    const k = Math.min(1, (t - raiseAt) / 0.6);
    const lift = 1 - (1 - k) * (1 - k);
    trophy.visible = true;
    // Over the citizen, who stands on the green's own height (a shaped hole's raised green).
    trophy.position.set(spot.x, turfAt(spot.x, spot.z) + 1.2 + lift * 1.9 + (reducedMotion ? 0 : Math.sin(t * 3) * 0.06), spot.z);
    trophy.rotation.y = reducedMotion ? 0.4 : t * 0.8;
    championBall = { lift: lift * 1.6, spin: reducedMotion ? 0 : t * 4 };
  }
  let championBall = null;

  // Skip to the stamp: everyone up, the cheer over.
  function skipAce() {
    if (!parade || !parade.active || reducedMotion) return;
    const timing = ACE_TIMING[aceKind];
    if (parade.clock >= timing.stamp) return;
    parade.skip();
    if (aceParty) aceParty.stop();
    // The fanfare jumps to the stamp with the parade.
    soundFX.playHoleMusic("stamp");
    if (!acePhotoTaken) wantPhoto = true;
    // Move the parade's clock on to the stamp.
    parade.update(timing.stamp - parade.clock);
    updateAce(0);
  }

  // A picture of the moment for the postcard: the scene drawn once more into an image of its own (the
  // canvas itself cannot be read back once it is on screen), handed to the screen as a JPEG. Always a 4:3
  // landscape shot of the whole parade, whatever shape the screen is, so it frames the same on a postcard
  // and the Gazette's front page.
  function takeSnapshot() {
    wantPhoto = false;
    acePhotoTaken = true;
    try {
      const w = 960;
      const h = 720;
      const shot = camera.clone();
      shot.clearViewOffset();
      shot.aspect = w / h;
      shot.fov = 48;
      shot.updateProjectionMatrix();
      const fit = frameParade(Math.sin(elapsed() * 0.3) * 0.12, shot);
      shot.position.copy(fit.look).addScaledVector(fit.dir, fit.distance);
      shot.lookAt(fit.look);
      shot.updateMatrixWorld();
      const target = new THREE.WebGLRenderTarget(w, h, { samples: tier.antialias ? 4 : 0 });
      target.texture.colorSpace = THREE.SRGBColorSpace;
      renderer.setRenderTarget(target);
      // The postcard is the town's picture: the Ace Party stays out of it.
      if (aceParty) aceParty.setHidden(true);
      try {
        renderer.render(scene, shot);
      } finally {
        renderer.setRenderTarget(null);
        if (aceParty) aceParty.setHidden(false);
      }
      const pixels = new Uint8Array(w * h * 4);
      renderer.readRenderTargetPixels(target, 0, 0, w, h, pixels);
      target.dispose();
      const sheet = document.createElement("canvas");
      sheet.width = w;
      sheet.height = h;
      const ctx = sheet.getContext("2d");
      const image = ctx.createImageData(w, h);
      // WebGL's rows run bottom to top.
      for (let y = 0; y < h; y++) image.data.set(pixels.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
      ctx.putImageData(image, 0, 0);
      sheet.toBlob((blob) => {
        if (blob && !disposed()) emit("snapshot", blob);
      }, "image/jpeg", 0.86);
    } catch (err) {
      console.warn("[puttlandia] No snapshot of the ace.", err);
    }
  }

  function celebrate(isAce) {
    if (reducedMotion) return;
    if (cheer) cheer.play();
    if (isAce) {
      crownT = 0.0001;
      crownAnchor.visible = true;
      if (!crownAnchor.children.length) {
        loadAssetModule(CROWN_MODEL.asset).then((mod) => {
          if (disposed() || !mod) return;
          const model = spawnAsset(mod, CROWN_MODEL.params);
          if (model) crownAnchor.add(fitModel(model, CROWN_MODEL));
        });
      }
    }
  }

  function updateCelebration(dt) {
    if (cheer) cheer.update(dt, elapsed());
    if (aceParty) aceParty.update(dt, elapsed());
    if (crownT > 0) {
      crownT += dt;
      const drop = easeOutBack(clamp(crownT / 0.7, 0, 1));
      crownAnchor.position.y = lerp(5, 1.15, drop) + Math.sin(crownT * 2.2) * 0.08;
      crownAnchor.rotation.y = crownT * 1.6;
    }
  }

  function reset() {
    championOn = false;
    championBall = null;
    if (trophy) trophy.visible = false;
    crownT = 0;
    crownAnchor.visible = false;
    if (parade) parade.reset();
    aceKind = null;
    acePhaseNow = null;
    aceFrame = null;
    wantPhoto = false;
    timeScale = 1;
    aceForeseen = false;
    if (cheer) cheer.stop();
    if (aceParty) aceParty.stop();
    // A new hole or a restart: the last one's music stops, and the background music comes back.
    soundFX.stopHoleMusic();
  }

  // The parade, made ready ahead of time on every hole, whatever the putts will be (owner, 2026-11-16): made at the
  // putt that was going in, its building froze the screen for a moment, and the freeze gave the ace away. One figure per
  // idle moment, then the GPU readies its materials, so the first frame of a real parade has nothing to wait for.
  function warmParade() {
    if (!parade) return Promise.resolve();
    return parade.prepare({ stagger: true }).then(() => (disposed() ? undefined : parade.compileWith(renderer, camera)));
  }

  return {
    celebrate,
    warmParade,
    update: updateCelebration,
    updateAce,
    foreseeAce,
    startAce,
    skipAce,
    reset,
    hasParade: () => Boolean(parade),
    // The crowd ducks back down behind the walls and the crown goes, the parade over (the entry hole's applicants come on after it).
    standDown() {
      if (parade) parade.reset();
      aceFrame = null;
      // The ace's crown over the cup too: it would hang over the middle applicant.
      crownT = 0;
      crownAnchor.visible = false;
    },
    readAce,
    // The postcard's picture, at the height of the cheer, once.
    snapshot() {
      if (wantPhoto) takeSnapshot();
    },
    // Back to full speed (the ball is down).
    fullSpeed() {
      timeScale = 1;
    },
    // The parade's shot again, for a new size of view (or null when no parade is on).
    reframe() {
      if (aceFrame) aceFrame = frameParade(0);
      return aceFrame;
    },
    timeScale: () => timeScale,
    frame: () => aceFrame,
    phase: () => acePhaseNow,
    championBall: () => championBall,
    state: () => ({ ace: parade && aceKind ? { kind: aceKind, phase: acePhaseNow, clock: parade.clock } : null, slowMotion: timeScale < 1 }),
    // For tests: whether each party is in the air.
    parties: () => ({ cheer: Boolean(cheer?.active), aceParty: Boolean(aceParty?.active) }),
    dispose() {
      if (parade) parade.dispose();
      if (cheer) cheer.dispose();
      if (aceParty) aceParty.dispose();
    },
  };
}
