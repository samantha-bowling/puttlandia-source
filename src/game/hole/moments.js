// Part of the hole engine (src/game/engine.js), which wires the parts together. three.js is injected, never imported.
//
// THE HOLE'S CINEMATIC MOMENTS (docs/cinema.md): the lip-out, the birdie, the pipe's exit and the championship's
// stakes. Each claims the play screen's stage (src/lib/cinema.js stageFor), plays a camera shot (camera.js `play`,
// src/game/shot.js), makes its sound (soundFX.playMoment) and tells the screen with a "moment" event
// ({ id, phase: "start" | "end" }), which draws the bars and the skip. The rules for which putt earns which are pure, in
// moment-rules.js. Drawing only: the lookahead steps a COPY of the world a little ahead of the ball, one step per real
// tick, as the ace's look-ahead does; nothing here touches the world the ball rolls in (AGENTS.md, rule 4).
//
// Calm camera, and the Overview camera option (which never follows): the lip-out and the stakes do not move the camera
// (sound only; the stakes' bars are the screen's, and Calm leaves them out); the birdie cuts to its shot and holds; the
// pipe's exit is left out (the overview already shows the exit).
import { soundFX } from "@/lib/sound";
import { playStyle, stageFor } from "@/lib/cinema";
import { createShot, poseOf } from "../shot";
import { PHYS } from "../physics";
import { LIP_LEAD_TICKS, birdiePose, createLookahead, isBirdie, lipOutPose, mayEarn, onScreen, pipeExitPose, stakesPoses } from "./moment-rules";

// How far ahead the copy runs: a lip-out needs LIP_LEAD_TICKS of warning plus the ticks that confirm it rolled on; a
// championship's stakes start as soon as the copy sees the drop, so it looks further.
const LEAD = 45;
const STAKES_LEAD = 90;

export function createHoleMoments({ THREE, camera, hole, world, view, emit, interactive, reducedMotion, surfaceAt, copyWorld, cardOf }) {
  const cup = { x: hole.cup.x, z: hole.cup.z };
  const floor = (x, z) => surfaceAt(x, z);
  const stage = interactive ? stageFor("play") : null;
  const boss = Boolean(hole.world?.boss);
  let current = null; // { id, release }
  let ahead = null; // the lookahead of the putt rolling now (moment-rules.js createLookahead)
  let from = null; // where it was struck from
  let ticks = 0; // ticks since it was struck
  let mayStake = false; // this putt would win the championship's ball if it drops
  let lip = null; // the lip-out playing: { groanAt } in ticks since the strike
  const ndc = new THREE.Vector3();

  function begin(id) {
    if (!stage) return false;
    const release = stage.claim(id);
    if (!release) return false;
    current = { id, release };
    emit("moment", { id, phase: "start" });
    return true;
  }
  function end(id) {
    if (!current || current.id !== id) return;
    const { release } = current;
    current = null;
    release();
    emit("moment", { id, phase: "end" });
  }
  // A shot that ends the moment when it is done (or stopped).
  function shoot(id, shot) {
    if (!view.play(shot, () => end(id))) end(id);
  }

  // Just struck: only a putt from far enough out can earn a lip-out or the stakes, and only then is anything looked
  // ahead (review of 2026-11-27: a few dozen steps now, then one a tick).
  function struck() {
    if (!stage) return;
    stop();
    ahead = null;
    from = { x: world.ball.x, z: world.ball.z };
    ticks = 0;
    if (!mayEarn(from, cup)) return;
    const card = Math.max(1, Math.floor(Number(cardOf(world.strokes)) || world.strokes));
    mayStake = boss && card <= hole.par;
    ahead = createLookahead(copyWorld(world), cup, { lead: mayStake ? STAKES_LEAD : LEAD });
  }

  function startStakes() {
    if (!begin("stakes")) return;
    soundFX.playMoment("stakes");
    if (playStyle("stakes", { reducedMotion }) !== "full") return; // Calm: the note only, no move, until it ends
    const { via, to } = stakesPoses(from, cup, floor);
    const left = Math.max(0, (ahead.sinkTick >= 0 ? ahead.sinkTick : ahead.ahead) - ticks) * PHYS.tick;
    // Ends with the ball (holed or stopped), not with the shot: the shot holds its last pose until then.
    view.play(createShot({ from: poseOf(camera), via, to, seconds: Math.min(2.2, Math.max(0.8, left)), ease: "inOut", hold: 4 }), null);
  }

  function startLipOut(near) {
    if (!begin("lipout")) return;
    lip = { groanAt: near.tick };
    // Calm camera: no move, only the groan; the moment ends as the ball stops.
    if (playStyle("lipout", { reducedMotion }) !== "full") return;
    const lead = Math.max(0, near.tick - ticks) * PHYS.tick;
    shoot("lipout", createShot({ from: poseOf(camera), to: lipOutPose(from, near, cup, floor), seconds: 0.5, ease: "out", hold: 0.4 + Math.max(0, lead - 0.5) }));
  }

  // Each physics tick (engine.js tick): the lookahead takes one more step, and what it has seen starts on time.
  function tick() {
    if (!ahead) return;
    ticks += 1;
    if (world.moving) ahead.advance();
    if (lip && ticks === lip.groanAt) soundFX.playMoment("groan");
    if (current) return;
    if (mayStake && (ahead.sinkTick >= 0 || ahead.lip)) {
      startStakes();
      return;
    }
    const near = ahead.lip;
    // A lip-out, unless the copy has since seen the ball drop after all.
    if (near && ahead.sinkTick < 0 && ticks >= near.tick - LIP_LEAD_TICKS) startLipOut(near);
  }

  // The ball went into a pipe (the physics' "pipe-in" event): cut to the exit, when it is off screen.
  function pipeIn(pipe) {
    if (!stage || current || !pipe?.out || !pipe?.dir) return;
    if (playStyle("pipe-exit", { reducedMotion }) === "skip") return;
    ndc.set(pipe.out.x, floor(pipe.out.x, pipe.out.z), pipe.out.z).project(camera);
    if (onScreen(ndc)) return;
    if (!begin("pipe-exit")) return;
    const pose = pipeExitPose(pipe, floor);
    shoot("pipe-exit", createShot({ from: pose, to: pose, seconds: 0, hold: (pipe.delay || 40) * PHYS.tick + 0.5 }));
  }

  // The ball stopped short (the physics' "stopped" event, or a water penalty): whatever plays ends with it, so the next
  // tap is the player's aim (review of 2026-11-27).
  function stopped() {
    stop();
    ahead = null;
  }

  // Holed (engine.js finishHole), before the ace's parade or the champion's starts. Whatever plays ends first, so the
  // ace's claim, or the birdie's, always gets the stage. Returns true when the birdie plays, so the screen holds the
  // sheet back for it.
  function holed({ strokes, card, given, parade }) {
    stop();
    ahead = null;
    if (!stage || !isBirdie({ strokes, card, par: hole.par, given, parade })) return false;
    if (!begin("birdie")) return false;
    soundFX.playMoment("claps");
    const pose = birdiePose(cup, { x: camera.position.x, z: camera.position.z }, floor);
    // Calm camera: a cut to the settle shot, and the hold (createShot's calm).
    shoot("birdie", createShot({ from: poseOf(camera), to: pose, seconds: 0.6, ease: "out", hold: 0.8, calm: playStyle("birdie", { reducedMotion }) !== "full" }));
    return true;
  }

  // A tap or a key (the screen's skip), a reset, or leaving: whatever is playing ends now.
  function stop() {
    lip = null;
    mayStake = false;
    if (!current) return;
    const { id } = current;
    view.stopShot();
    end(id);
  }

  return {
    struck,
    tick,
    pipeIn,
    stopped,
    holed,
    // A skip ends this putt's moments for good: the lookahead is dropped, so nothing it saw starts again.
    skip() {
      stop();
      ahead = null;
    },
    reset() {
      stop();
      ahead = null;
    },
    playing: () => current?.id || null,
    dispose: stop,
  };
}
