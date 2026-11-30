// A layer's framing in a walkable scene (Puttington and the districts), shared by both cameras
// (src/game/town/camera.js, src/game/district/camera.js), and the picture taken of it. three.js is injected.
//
// A frame is null (the usual view, following the citizen) or one of:
//   { kind: "bank", from: { x, z }, look: { x, z } }  low over the water from where the citizen sits, for fishing
//   { kind: "catch", from: { x, z }, look: { x, z }, lift? }
//                                                      the other way round: from over the water, at the citizen stood
//                                                      on the bank holding up a catch (fishing, the owner, 2026-11-30);
//                                                      `lift` sets them high in the picture, over the board's panel;
//                                                      `close` comes nearer, for a narrow (phone) view
//   { kind: "photo", around: { x, z }, r? }           a free framing round a place of size r (metres): the player's drag turns it
//                                                      and their pinch zooms it, as the garden's Photo does
//   { kind: "talk", person: { x, z, h? }, citizen: { x, z }, shot: "two" | "reverse", far? }
//                                                      a conversation (Ministry Permits milestone 6, step 6.1): the
//                                                      two-shot over the citizen's shoulder, or the reverse over the
//                                                      person's; `far` keeps a stand-in at a medium distance
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export const FRAME_KINDS = Object.freeze(["bank", "photo", "talk", "stage", "catch"]);

// A frame as the cameras keep it, or null for anything they cannot use. PURE.
export function cleanFrame(frame) {
  if (!frame || !FRAME_KINDS.includes(frame.kind)) return null;
  const point = (p) => (p && Number.isFinite(p.x) && Number.isFinite(p.z) ? { x: p.x, z: p.z } : null);
  if (frame.kind === "bank") {
    const from = point(frame.from);
    const look = point(frame.look);
    return from && look ? { kind: "bank", from, look } : null;
  }
  if (frame.kind === "catch") {
    const from = point(frame.from);
    const look = point(frame.look);
    return from && look ? { kind: "catch", from, look, lift: Boolean(frame.lift), close: Boolean(frame.close) } : null;
  }
  if (frame.kind === "talk") {
    const person = point(frame.person);
    const citizen = point(frame.citizen);
    if (!person || !citizen) return null;
    const h = Number.isFinite(frame.person.h) ? clamp(frame.person.h, 0, 6) : 0;
    return { kind: "talk", person: { ...person, h }, citizen, shot: frame.shot === "reverse" ? "reverse" : "two", far: Boolean(frame.far) };
  }
  if (frame.kind === "stage") {
    // A layer's stage (Ministry Permits 3.10): the camera set exactly, from `pos` to `look`, both with heights.
    const at = (p) => (point(p) && Number.isFinite(p.y) ? { x: p.x, y: clamp(p.y, -5, 80), z: p.z } : null);
    const pos = at(frame.pos);
    const look = at(frame.look);
    return pos && look ? { kind: "stage", pos, look } : null;
  }
  const around = point(frame.around);
  const r = Number.isFinite(frame.r) && frame.r > 0 ? Math.min(frame.r, 20) : 1;
  return around ? { kind: "photo", around, r } : null;
}

// Where the camera goes for a frame: sets `goalPos` and `goalLook` (Vector3s). `view` is the camera's own
// { yaw, zoom, tilt }, which the photo frame follows. PURE apart from the two vectors.
export function frameGoal(frame, view, goalPos, goalLook) {
  if (frame.kind === "stage") {
    goalPos.set(frame.pos.x, frame.pos.y, frame.pos.z);
    goalLook.set(frame.look.x, frame.look.y, frame.look.z);
    return;
  }
  if (frame.kind === "bank" && frame.clear) {
    goalPos.set(frame.clear.pos.x, frame.clear.pos.y, frame.clear.pos.z);
    goalLook.set(frame.clear.look.x, frame.clear.look.y, frame.clear.look.z);
    return;
  }
  if (frame.kind === "bank") {
    // Low over the citizen's shoulder, a couple of steps back and a little to one side (their back in the picture), looking down at the water a few metres out.
    // Kept close: further back, whatever stands behind the bank (a tree, a lamp) fills the picture.
    const dx = frame.from.x - frame.look.x;
    const dz = frame.from.z - frame.look.z;
    const d = Math.hypot(dx, dz) || 1;
    const bx = dx / d;
    const bz = dz / d;
    // The float sits a metre or two out, so the shot looks down past it (it stands above the middle), with the citizen to one side rather than in front
    // of it (Ministry Permits milestone 5, fishing).
    goalLook.set(frame.from.x - bx * 2.2, -0.35, frame.from.z - bz * 2.2);
    goalPos.set(frame.from.x + bx * 1.9 - bz * 1.0, 1.9, frame.from.z + bz * 1.9 + bx * 1.0);
    return;
  }
  if (frame.kind === "catch") {
    catchGoal(frame, goalPos, goalLook);
    return;
  }
  if (frame.kind === "talk") {
    talkGoal(frame, goalPos, goalLook);
    return;
  }
  // Photo: round the place, back far enough to have all of it in the picture (by its size `r`), turned and zoomed by
  // the player; looking at its middle height.
  const r = frame.r || 1;
  const distance = clamp(r * 3.4, 4.5, 40) * clamp(view.zoom, 0.55, 2.6);
  const mid = Math.max(1.1, Math.min(r * 0.7, 6));
  const up = distance * 0.22 * clamp(view.tilt, 0.55, 1.6);
  goalLook.set(frame.around.x, mid, frame.around.z);
  goalPos.set(frame.around.x + Math.sin(view.yaw) * distance, mid + up, frame.around.z + Math.cos(view.yaw) * distance);
}

// The catch: the citizen stood on the bank, holding up what they caught, seen from a few metres out over the water
// and a little to one side, a little above eye height. For the beat (nothing over the picture but its words at the
// top) the camera looks at their middle (CATCH.lookY), so they stand in the middle of it; with `lift` (the board up,
// over the lower half) it looks lower (CATCH.liftY), so they and the fish sit in the upper half. PURE apart from the
// two vectors.
// `close` (a phone held upright, a narrow view) comes in to CATCH.closeOut, so the citizen is as big in it.
export const CATCH = Object.freeze({ out: 4.2, closeOut: 3.0, side: 0.8, up: 1.7, lookY: 1.05, liftY: 0.45, lookOut: 0.35 });
export function catchGoal(frame, goalPos, goalLook) {
  const dx = frame.look.x - frame.from.x;
  const dz = frame.look.z - frame.from.z;
  const d = Math.hypot(dx, dz) || 1;
  const fx = dx / d; // the way the citizen faces: out over the water
  const fz = dz / d;
  const out = frame.close ? CATCH.closeOut : CATCH.out;
  goalPos.set(frame.from.x + fx * out - fz * CATCH.side, CATCH.up, frame.from.z + fz * out + fx * CATCH.side);
  goalLook.set(frame.from.x + fx * CATCH.lookOut, frame.lift ? CATCH.liftY : CATCH.lookY, frame.from.z + fz * CATCH.lookOut);
}

// The bank's camera with a clear view: a few places over the citizen's shoulder, nearest the usual one first, each
// checked once (when the frame is set) for anything between it and the water (a tree, a lamp post). Returns the
// frame with `clear: { pos, look }`, or the frame as it was if every place is blocked. Things within a metre of
// the citizen do not count: the citizen (and their rod) is meant to be in the picture.
const BANK_TRIES = [
  [1.9, 1.0, 1.9],
  [1.9, -1.0, 1.9],
  [1.5, 1.4, 1.8],
  [1.5, -1.4, 1.8],
  [1.2, 0, 2.1],
  [0.8, -1.6, 1.5],
  [0.8, 1.6, 1.5],
];
export function clearBank(THREE, scene, frame) {
  if (!frame || frame.kind !== "bank" || !scene) return frame;
  const dx = frame.from.x - frame.look.x;
  const dz = frame.from.z - frame.look.z;
  const d = Math.hypot(dx, dz) || 1;
  const bx = dx / d;
  const bz = dz / d;
  // Aimed below the water, so the float sits above the middle of the picture, clear of a layer's panel along the bottom.
  const look = new THREE.Vector3(frame.from.x - bx * 2.2, 0.05, frame.from.z - bz * 2.2);
  const ray = new THREE.Raycaster();
  const toward = new THREE.Vector3();
  for (const [back, side, up] of BANK_TRIES) {
    const pos = new THREE.Vector3(frame.from.x + bx * back - bz * side, up, frame.from.z + bz * back + bx * side);
    toward.subVectors(pos, look);
    const far = toward.length();
    ray.set(look, toward.normalize());
    ray.far = far;
    const blocked = ray.intersectObjects(scene.children, true).some((hit) => {
      if (hit.distance < 0.25 || !hit.object.visible) return false;
      // The citizen and anything at their feet.
      return Math.hypot(hit.point.x - frame.from.x, hit.point.z - frame.from.z) > 1;
    });
    if (!blocked) return { ...frame, clear: { pos: { x: pos.x, y: pos.y, z: pos.z }, look: { x: look.x, y: -0.35, z: look.z } } };
  }
  return frame;
}

// The picture as it is now, cropped to `aspect` (width over height) from the middle of the view (or, with `centerY`,
// a share of the view's height from its top, centred there, as far as the view allows: a catch held up in the upper
// part of the picture, the owner 2026-11-30), and with `tall` no taller than that share of the view: a JPEG Blob, or
// null. Drawn straight after a render, so the drawing buffer is still there to read. As the garden's
// (src/game/home.js capture), for src/lib/postcard.js.
// Where a crop `h` tall starts in a view `full` tall: centred, or centred on `centerY` (a share of `full`) and kept
// inside the view. PURE.
export function cropTop(full, h, centerY = null) {
  if (!Number.isFinite(centerY)) return (full - h) / 2;
  return Math.max(0, Math.min(full - h, centerY * full - h / 2));
}
export function capturePicture({ renderer, scene, camera, canvas }, aspect = 4 / 5, { centerY = null, tall = 1 } = {}) {
  try {
    renderer.render(scene, camera);
    let w = canvas.width;
    let h = w / aspect;
    // `tall`: at most this share of the view's height, so a subject in a wide view fills the picture.
    const most = canvas.height * (Number.isFinite(tall) ? Math.max(0.2, Math.min(1, tall)) : 1);
    if (h > most) {
      h = most;
      w = h * aspect;
    }
    const out = document.createElement("canvas");
    out.width = Math.round(Math.min(1600, w));
    out.height = Math.round(out.width / aspect);
    out.getContext("2d").drawImage(canvas, (canvas.width - w) / 2, cropTop(canvas.height, h, centerY), w, h, 0, 0, out.width, out.height);
    return new Promise((resolve) => out.toBlob((blob) => resolve(blob || null), "image/jpeg", 0.9));
  } catch {
    return Promise.resolve(null);
  }
}

// --- A conversation's shots (Ministry Permits milestone 6, step 6.1; docs/design/m6-companions-conversations-desk.md
// 2.1): one set of lens numbers for Puttington and every district, kept here so the custom's shot (step 3.8) can
// share them. The two-shot looks over the citizen's shoulder at the person, their face in the top third of the view
// (the notebook covers the lower part); the reverse looks over the person's shoulder at the citizen.
export const TALK_LENS = Object.freeze({
  behind: 1.4, // metres behind the near one
  shoulder: 0.95, // metres to the side: the near one's shoulder at the frame's edge, never in front of the far one
  eye: 1.75, // the camera's height
  face: 1.38, // where it looks on the far one: a little under the face, so the face sits high
  far: 1.5, // how much further back for a stand-in, so one is never seen close
  higher: 0.4, // the third try for a clear view: over the shoulder, higher
  speaking: 1.35, // how far apart the two stand
  fog: 0.75, // the fog draws in by a quarter for the shot
});
// The shoulders to try, in order: left, right, then left and higher (19.2's shot rule).
export const TALK_SIDES = Object.freeze([
  [1, 0],
  [-1, 0],
  [1, 1],
]);

// The camera for a shot: sets `goalPos` and `goalLook`. With `clear` (from clearTalk), the side found clear.
function talkGoal(frame, goalPos, goalLook) {
  if (frame.clear) {
    goalPos.set(frame.clear.pos.x, frame.clear.pos.y, frame.clear.pos.z);
    goalLook.set(frame.clear.look.x, frame.clear.look.y, frame.clear.look.z);
    return;
  }
  const shot = talkShot(frame, TALK_SIDES[0]);
  goalPos.set(shot.pos.x, shot.pos.y, shot.pos.z);
  goalLook.set(shot.look.x, shot.look.y, shot.look.z);
}

// One try at a shot: { pos, look }. PURE.
export function talkShot(frame, [side, up] = TALK_SIDES[0]) {
  const near = frame.shot === "reverse" ? frame.person : frame.citizen;
  const far = frame.shot === "reverse" ? frame.citizen : frame.person;
  const lift = frame.shot === "reverse" ? 0 : frame.person.h || 0;
  let ux = near.x - far.x;
  let uz = near.z - far.z;
  const d = Math.hypot(ux, uz) || 1;
  ux /= d;
  uz /= d;
  const back = TALK_LENS.behind * (frame.far ? TALK_LENS.far : 1);
  return {
    pos: { x: near.x + ux * back - uz * TALK_LENS.shoulder * side, y: TALK_LENS.eye + up * TALK_LENS.higher + (frame.far ? 0.5 : 0), z: near.z + uz * back + ux * TALK_LENS.shoulder * side },
    look: { x: far.x, y: TALK_LENS.face + lift, z: far.z },
  };
}

// The shot with a clear line of sight to the far one: the first of TALK_SIDES with nothing between, checked once when
// the frame is set. The two of them (anything within 0.8 m of either) do not count. Returns the frame with
// `clear: { pos, look }`; a reverse with every try blocked becomes the two-shot; a two-shot with every try blocked is
// returned as it was.
export function clearTalk(THREE, scene, frame) {
  if (!frame || frame.kind !== "talk" || !scene) return frame;
  const ray = new THREE.Raycaster();
  const from = new THREE.Vector3();
  const toward = new THREE.Vector3();
  for (const side of TALK_SIDES) {
    const shot = talkShot(frame, side);
    from.set(shot.look.x, shot.look.y, shot.look.z);
    toward.set(shot.pos.x - from.x, shot.pos.y - from.y, shot.pos.z - from.z);
    const length = toward.length();
    ray.set(from, toward.normalize());
    ray.far = length;
    const blocked = ray.intersectObjects(scene.children, true).some((hit) => {
      if (hit.distance < 0.25 || !hit.object.visible) return false;
      const nearOne = (p) => Math.hypot(hit.point.x - p.x, hit.point.z - p.z) < 0.8;
      return !nearOne(frame.person) && !nearOne(frame.citizen);
    });
    if (!blocked) return { ...frame, clear: shot };
  }
  // No clear line for the reverse (a keeper with their back to a wall): the two-shot holds instead.
  if (frame.shot === "reverse") return clearTalk(THREE, scene, { ...frame, shot: "two" });
  return frame;
}

// How fast a camera eases into a frame: a conversation's shots quicker than the usual follow (about half a second).
export const frameRate = (frame) => (frame?.kind === "talk" ? 6.5 : frame?.kind === "catch" ? 5 : 3.2);

// Where the citizen stands to talk: speaking distance from the person, on the side they come from. PURE.
export function speakingPoint(person, citizen, distance = TALK_LENS.speaking) {
  let dx = citizen.x - person.x;
  let dz = citizen.z - person.z;
  const d = Math.hypot(dx, dz);
  if (d < 1e-3) {
    dx = 0;
    dz = 1;
  } else {
    dx /= d;
    dz /= d;
  }
  return { x: person.x + dx * distance, z: person.z + dz * distance };
}
