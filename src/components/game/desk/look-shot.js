import { useEffect, useRef, useState } from "react";
import { loadThree } from "@/game/polyfork";

// Pictures of a place for the Looks tab (docs/owners-desk.md, section 9), taken by the real district engine so they
// show exactly what a player walks round: one from above, one at eye height, the same cameras for every place.
//
// One place at a time (a page of WebGL contexts would be refused), only when its card scrolls into view, and kept on
// this device by the place's fingerprint: a picture is never stale, and an edited place is drawn again by itself.
// Like Walk round, this runs the place's Polyfork models in the owner's session (section 5, "Open").

export const LOOK_VIEWS = {
  air: { at: [0, 30, 38], to: [0, 0, 0], fov: 50 },
  street: { at: [0, 4.5, 20], to: [0, 1.5, 0], fov: 58 },
};
const WIDTH = 640;
const HEIGHT = 400;
const KEEP = { width: 480, height: 300, quality: 0.72 };
const STORE = "puttlandia_desk_looks_v1";
const MAX_KEPT = 30;
const ASSETS_TIMEOUT_MS = 25000;
const SETTLE_MS = 700;

const shots = new Map(); // print -> { air, street } this session, beside the device's copy
let queue = Promise.resolve();

function readStore() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORE) || "{}");
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function keep(print, pictures) {
  shots.set(print, pictures);
  try {
    const store = readStore();
    store[print] = { ...pictures, at: Date.now() };
    const prints = Object.keys(store).sort((a, b) => (store[b].at || 0) - (store[a].at || 0));
    for (const old of prints.slice(MAX_KEPT)) delete store[old];
    window.localStorage.setItem(STORE, JSON.stringify(store));
  } catch {
    // A full or blocked store only means drawing it again next visit.
  }
}

const PICTURE = /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/;

export function keptShots(print) {
  if (shots.has(print)) return shots.get(print);
  const kept = readStore()[print];
  if (kept && PICTURE.test(kept.air || "") && PICTURE.test(kept.street || "")) {
    shots.set(print, { air: kept.air, street: kept.street });
    return shots.get(print);
  }
  return null;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function picture({ scene, camera, renderer }, view) {
  camera.fov = view.fov;
  camera.aspect = WIDTH / HEIGHT;
  camera.updateProjectionMatrix();
  camera.position.set(...view.at);
  camera.lookAt(...view.to);
  // Drawn and read in the same turn, before the engine's own next frame moves the camera back.
  renderer.render(scene, camera);
  const small = document.createElement("canvas");
  small.width = KEEP.width;
  small.height = KEEP.height;
  small.getContext("2d").drawImage(renderer.domElement, 0, 0, KEEP.width, KEEP.height);
  return small.toDataURL("image/jpeg", KEEP.quality);
}

async function draw(district) {
  const THREE = await loadThree();
  const { createDistrictEngine } = await import("@/game/district");
  const container = document.createElement("div");
  container.setAttribute("aria-hidden", "true");
  Object.assign(container.style, { position: "fixed", left: "-20000px", top: "0", width: `${WIDTH}px`, height: `${HEIGHT}px`, pointerEvents: "none" });
  document.body.appendChild(container);
  let engine = null;
  try {
    engine = createDistrictEngine({ THREE, container, district, accessibility: { reducedMotion: true }, quality: "detailed" });
    const started = Date.now();
    let complete = false;
    for (;;) {
      const { total, loaded, failed } = engine.getState().assets;
      complete = total > 0 && loaded + failed >= total;
      if (complete || Date.now() - started > ASSETS_TIMEOUT_MS) break;
      await wait(250);
    }
    await wait(SETTLE_MS);
    return { air: picture(engine.three, LOOK_VIEWS.air), street: picture(engine.three, LOOK_VIEWS.street), complete };
  } finally {
    engine?.dispose();
    container.remove();
  }
}

// The pictures of one place, drawn after any already asked for.
export function requestShots(district, print) {
  const kept = keptShots(print);
  if (kept) return Promise.resolve(kept);
  // Kept only when every model had arrived: a picture taken short is shown this once and drawn again next visit.
  const job = queue.then(
    () =>
      keptShots(print) ||
      draw(district).then(({ complete, ...pictures }) => {
        if (complete) keep(print, pictures);
        return pictures;
      })
  );
  queue = job.catch(() => null);
  return job;
}

// A card's pictures: nothing until it scrolls into view (or straight away with `now`), then drawn once.
export function useLookShots(place, { now = false } = {}) {
  const ref = useRef(null);
  const [state, setState] = useState(() => {
    const kept = keptShots(place.print);
    return kept ? { status: "ready", ...kept } : { status: "waiting" };
  });
  const [seen, setSeen] = useState(now);
  useEffect(() => {
    if (seen || !ref.current || typeof IntersectionObserver !== "function") {
      if (!seen && typeof IntersectionObserver !== "function") setSeen(true);
      return undefined;
    }
    const watch = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
    });
    watch.observe(ref.current);
    return () => watch.disconnect();
  }, [seen]);
  useEffect(() => {
    if (!seen) return undefined;
    const kept = keptShots(place.print);
    if (kept) {
      setState({ status: "ready", ...kept });
      return undefined;
    }
    let live = true;
    setState({ status: "drawing" });
    requestShots(place.district, place.print).then(
      (pictures) => live && setState({ status: "ready", ...pictures }),
      () => live && setState({ status: "failed" })
    );
    return () => {
      live = false;
    };
  }, [seen, place.district, place.print]);
  return { ref, ...state };
}
