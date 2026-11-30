// Part of the hole engine (src/game/engine.js). three.js is injected, never imported (cdn.js says why).
//
// THE GHOST BALL, DRAWN (docs/cinema.md, moment 3): the player's score to beat on this hole, played again beside them.
// Its strokes come from src/game/hole/replay.js `rebuildGhost`: positions worked out once, on a fresh world of its own,
// so drawing it touches nothing that plays (AGENTS.md, rule 4). It plays in step with the player (owner, 2026-11-27):
// its first stroke when they strike their first, its second when they strike their second. It is pale and see-through
// and meets nothing: the windmills the player sees may stand differently from the ones it met, so it can seem to pass
// a closed sail. A pale dotted trail follows it.
//
// Calm camera: it never rolls. Its strokes are drawn as faint dashed lines from the start, with a ring where each one
// stopped.
//
// Also here, `pathLine`: the dashed line of one stroke, which Calm camera's replay draws (the putt's line, ending in
// the cup).
//
// Everything lives in one group that is in the scene only while a ghost or a line is shown, and is disposed when it
// goes, so a hole without either draws exactly what it drew before (tests/fixtures/engine-scene.json). Inside it the
// ghost and the replay's line each have a group of their own: the pause menu's Ghost switch hides only the ghost's, so
// Calm camera's replay line shows whatever the switch says.

const GHOST_OPACITY = 0.55;
// A pale lilac (the design system's tint-lilac), so it reads apart from the real ball on any turf.
const GHOST_COLOR = 0xe5dcff;
const TRAIL_DOTS = 22;
const TRAIL_EVERY = 3;
const LINE_COLOR = 0xffffff;
const LIFT = 0.02;

export function createGhostDrawing({ THREE, scene, surfaceAt, reducedMotion, ballRadius, disposeTree }) {
  let group = null;
  let ghostGroup = null; // the ghost's own (the Ghost switch hides only this)
  let lineGroup = null; // the replay's lines
  let ghost = null; // { strokes, sunk, mesh, trail: [], cursor, playing: index | -1, frame, rest, fade }
  let shown = true;

  function ensureGroup() {
    if (group) return group;
    group = new THREE.Group();
    group.name = "ghost";
    scene.add(group);
    return group;
  }
  function ensureGhostGroup() {
    if (ghostGroup) return ghostGroup;
    ghostGroup = new THREE.Group();
    ghostGroup.name = "ghost-ball";
    ghostGroup.visible = shown;
    ensureGroup().add(ghostGroup);
    return ghostGroup;
  }
  function ensureLineGroup() {
    if (lineGroup) return lineGroup;
    lineGroup = new THREE.Group();
    lineGroup.name = "replay-line";
    ensureGroup().add(lineGroup);
    return lineGroup;
  }
  function dropGroup() {
    if (!group) return;
    scene.remove(group);
    disposeTree(group);
    group = null;
    ghostGroup = null;
    lineGroup = null;
  }
  // The ghost's group goes; the whole drawing too when no line is left.
  function dropGhostGroup() {
    if (ghostGroup) {
      group?.remove(ghostGroup);
      disposeTree(ghostGroup);
      ghostGroup = null;
    }
    if (group && !lineGroup?.children.length) dropGroup();
  }

  const heightAt = (frame) => surfaceAt(frame.x, frame.z) + (frame.y || 0) + LIFT;

  // A dashed line through `frames` (skipping where the ball is out of sight in a pipe), optionally ending at `end`.
  function pathLine(frames, { end = null, opacity = 0.55, rings = [] } = {}) {
    const root = new THREE.Group();
    const material = new THREE.LineDashedMaterial({ color: LINE_COLOR, dashSize: 0.32, gapSize: 0.22, transparent: true, opacity, depthWrite: false });
    let run = [];
    const flush = () => {
      if (run.length > 1) {
        const geometry = new THREE.BufferGeometry().setFromPoints(run);
        const line = new THREE.Line(geometry, material);
        line.computeLineDistances();
        line.renderOrder = 2;
        root.add(line);
      }
      run = [];
    };
    frames.forEach((frame, i) => {
      if (frame.hidden) return flush();
      // Every other tick is plenty for a line.
      if (i % 2 === 0 || i === frames.length - 1) run.push(new THREE.Vector3(frame.x, heightAt(frame) + 0.04, frame.z));
    });
    if (end) run.push(new THREE.Vector3(end.x, surfaceAt(end.x, end.z) + LIFT + 0.04, end.z));
    flush();
    const ringMaterial = new THREE.MeshBasicMaterial({ color: LINE_COLOR, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
    for (const at of rings) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(ballRadius * 0.8, ballRadius * 1.1, 24), ringMaterial);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(at.x, surfaceAt(at.x, at.z) + LIFT, at.z);
      ring.renderOrder = 2;
      root.add(ring);
    }
    if (!rings.length) ringMaterial.dispose();
    if (!root.children.some((child) => child.material === material)) material.dispose();
    return root;
  }

  function makeBall() {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(ballRadius, 18, 12),
      new THREE.MeshBasicMaterial({ color: GHOST_COLOR, transparent: true, opacity: GHOST_OPACITY, depthWrite: false })
    );
    // Behind the real ball where the two overlap.
    mesh.renderOrder = -1;
    return mesh;
  }

  function placeBall(at) {
    ghost.mesh.position.set(at.x, heightAt(at) + ballRadius - LIFT, at.z);
  }

  // Shows a rebuilt round (`rebuildGhost`), or takes the ghost away (null).
  function set(rebuilt) {
    clear();
    if (!rebuilt?.strokes?.length) return false;
    const root = ensureGhostGroup();
    if (reducedMotion) {
      // Calm camera: the strokes as lines, a ring where each stopped (the last one in the cup has none).
      for (const stroke of rebuilt.strokes) {
        root.add(pathLine([{ ...stroke.from, y: 0, hidden: false }, ...stroke.frames], { opacity: 0.4, rings: stroke.rest.sunk ? [] : [stroke.rest] }));
      }
      ghost = { strokes: rebuilt.strokes, calm: true };
      return true;
    }
    const mesh = makeBall();
    root.add(mesh);
    const trail = [];
    const dotGeometry = new THREE.CircleGeometry(ballRadius * 0.28, 10);
    for (let i = 0; i < TRAIL_DOTS; i++) {
      const dot = new THREE.Mesh(dotGeometry, new THREE.MeshBasicMaterial({ color: GHOST_COLOR, transparent: true, opacity: 0, depthWrite: false }));
      dot.rotation.x = -Math.PI / 2;
      dot.visible = false;
      dot.life = 0;
      root.add(dot);
      trail.push(dot);
    }
    ghost = { strokes: rebuilt.strokes, mesh, trail, cursor: 0, playing: -1, frame: 0, fade: 1, done: false };
    placeBall({ ...rebuilt.strokes[0].from, y: 0 });
    return true;
  }

  function clear() {
    ghost = null;
    dropGhostGroup();
  }

  // The player struck their `swing`th stroke of the round (1 for the first): the ghost strikes its own.
  function struck(swing) {
    if (!ghost || ghost.calm) return;
    const index = swing - 1;
    if (index >= ghost.strokes.length || index <= ghost.playing) return;
    ghost.playing = index;
    ghost.frame = 0;
  }

  // One physics tick (engine.js tick): the ghost moves on one frame of the stroke it is playing.
  function tick() {
    if (!ghost || ghost.calm || ghost.playing < 0) return;
    const stroke = ghost.strokes[ghost.playing];
    if (ghost.frame >= stroke.frames.length) {
      if (stroke.rest.sunk) ghost.done = true;
      return;
    }
    const frame = stroke.frames[ghost.frame];
    ghost.frame += 1;
    placeBall(frame);
    ghost.mesh.visible = !frame.hidden && !ghost.done;
    if (!frame.hidden && ghost.frame % TRAIL_EVERY === 0) {
      const dot = ghost.trail[ghost.cursor];
      ghost.cursor = (ghost.cursor + 1) % ghost.trail.length;
      dot.life = 1;
      dot.position.set(frame.x, heightAt(frame), frame.z);
      dot.visible = true;
    }
  }

  // Each drawn frame: the trail fades, and a ghost that has dropped in fades away.
  function update(dt) {
    if (!ghost || ghost.calm) return;
    for (const dot of ghost.trail) {
      if (dot.life <= 0) continue;
      dot.life -= dt * 0.9;
      if (dot.life <= 0) dot.visible = false;
      else dot.material.opacity = dot.life * 0.55;
    }
    if (ghost.done && ghost.fade > 0) {
      ghost.fade = Math.max(0, ghost.fade - dt * 2);
      ghost.mesh.material.opacity = GHOST_OPACITY * ghost.fade;
      ghost.mesh.visible = ghost.fade > 0;
    }
  }

  // The round starts again (a restart): the ghost goes back to the tee.
  function reset() {
    if (!ghost || ghost.calm) return;
    ghost.playing = -1;
    ghost.frame = 0;
    ghost.done = false;
    ghost.fade = 1;
    ghost.mesh.material.opacity = GHOST_OPACITY;
    ghost.mesh.visible = true;
    for (const dot of ghost.trail) {
      dot.life = 0;
      dot.visible = false;
    }
    placeBall({ ...ghost.strokes[0].from, y: 0 });
  }

  // The pause menu's Ghost switch.
  function setShown(on) {
    shown = Boolean(on);
    if (ghostGroup) ghostGroup.visible = shown;
  }

  return {
    set,
    struck,
    tick,
    update,
    reset,
    setShown,
    active: () => Boolean(ghost),
    pathLine,
    // A line of the drawing's own (the calm replay's), added to its group; null takes it away.
    showLine(line) {
      if (!line) return;
      ensureLineGroup().add(line);
    },
    removeLine(line) {
      if (!line || !lineGroup) return;
      lineGroup.remove(line);
      disposeTree(line);
      if (!lineGroup.children.length) {
        group?.remove(lineGroup);
        lineGroup = null;
        if (!ghostGroup) dropGroup();
      }
    },
    dispose() {
      ghost = null;
      dropGroup();
    },
  };
}
