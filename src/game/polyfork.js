// Loader for three.js and Polyfork asset modules, straight from their CDNs at runtime.
//
// Polyfork contract (https://polyfork.dev/llms.txt):
//   import createAsset from 'https://polyfork.dev/c/<token>/<asset-id>.mjs'
//   const model = createAsset(params?)   // synchronous, returns a THREE.Group at real-world scale,
//                                        // resting on y=0, centred on x/z, front facing +Z
// Modules also export `rig` (animatable part names), `params` (knob schema) and `presets`, when they have them.
//
// LICENCE: link to the modules, never copy them into this repo or onto our own hosting. Polyfork's licence
// treats self-hosted copies of the .mjs files as redistribution.
//
// THE OWNER'S OWN MODELS are the exception: made by the game's owner in the same house style and to the same contract,
// they are ours to host. Their ids start with "own-" and they are served from this site (public/models/<name>.mjs, see
// OWN_MODELS_BASE). Nothing from Polyfork goes in that folder.
import { applyShape, splitShape } from "./companion-shape";
import {
  ASSET_TIMEOUT_MS,
  IMPORT_MAP,
  POLYFORK_CDN_BASE,
  POLYFORK_HELPERS_BASE,
  POLYFORK_PUBLIC_BASE,
  THREE_MODULE_URL,
} from "./cdn";

let threePromise = null;
const moduleCache = new Map();
// Asset modules that have arrived on this page, so a caller can ask, without waiting, whether one is in hand
// (the hole-in-one crowd is drawn only from citizens already loaded; see src/game/ace-parade.js).
const readyModules = new Set();
const readyHelpers = new Set();

// A URL held in a variable keeps Vite from trying to resolve or bundle it: the browser fetches it natively.
function importFromUrl(url) {
  return import(/* @vite-ignore */ url);
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timed out loading ${label}`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

// The import map is normally written into the HTML by src/lib/import-map-middleware.js. If this page was
// served some other way (a static export, a different host), add it now: current browsers accept an import
// map added before the first Polyfork module is requested.
function ensureImportMap() {
  if (typeof document === "undefined" || document.querySelector('script[type="importmap"]')) return;
  const script = document.createElement("script");
  script.type = "importmap";
  script.textContent = JSON.stringify(IMPORT_MAP);
  document.head.prepend(script);
}

// The one three.js instance shared by the engine and every Polyfork module (see cdn.js).
export function loadThree() {
  if (!threePromise) {
    ensureImportMap();
    // THREE_MODULE_URL is a path on this site. Made absolute here (the same URL the import map resolves it to,
    // so still one instance) because Vite's dev server rewrites root-relative module paths it sees imported.
    const url = typeof document === "undefined" ? THREE_MODULE_URL : new URL(THREE_MODULE_URL, document.baseURI).href;
    threePromise = withTimeout(importFromUrl(url), 20000, "three.js").catch((err) => {
      threePromise = null;
      throw err;
    });
  }
  return threePromise;
}

// Resolves to the asset's ES module, or null when it cannot be loaded. Never rejects: a missing prop must
// not take the game down, the engine keeps its built-in stand-in instead.
// An asset id is lower-case letters, digits and hyphens, and nothing else: it becomes part of a script's URL, so
// anything else (a slash, a dot, a query) is turned away rather than fetched.
export const ASSET_ID = /^[a-z0-9][a-z0-9-]{1,99}$/;
// The owner's own models ("own-curio-cabinet" is public/models/curio-cabinet.mjs), on this site.
export const OWN_PREFIX = "own-";
export const OWN_MODELS_BASE = "/models/";
export function ownModelUrl(assetId) {
  if (typeof assetId !== "string" || !ASSET_ID.test(assetId) || !assetId.startsWith(OWN_PREFIX) || assetId.length <= OWN_PREFIX.length) return null;
  const path = `${OWN_MODELS_BASE}${assetId.slice(OWN_PREFIX.length)}.mjs`;
  // Made absolute for the same reason as three.js (Vite's dev server rewrites root-relative module paths).
  return typeof document === "undefined" ? path : new URL(path, document.baseURI).href;
}
// Whether an id is one of the owner's own models (served from this site, never asked of Polyfork).
export const isOwnModel = (assetId) => ownModelUrl(assetId) !== null;
export function loadAssetModule(assetId) {
  if (typeof assetId !== "string" || !ASSET_ID.test(assetId)) return Promise.resolve(null);
  if (!moduleCache.has(assetId)) {
    const file = `${assetId}.mjs`;
    const own = ownModelUrl(assetId);
    const fetched = own
      ? withTimeout(importFromUrl(own), ASSET_TIMEOUT_MS, assetId)
      : withTimeout(importFromUrl(POLYFORK_CDN_BASE + file), ASSET_TIMEOUT_MS, assetId).catch(() => withTimeout(importFromUrl(POLYFORK_PUBLIC_BASE + file), ASSET_TIMEOUT_MS, assetId));
    const attempt = fetched
      .then((mod) => {
        if (typeof (mod?.default || mod?.createAsset) !== "function") return null;
        readyModules.add(assetId);
        return mod;
      })
      .catch((err) => {
        console.warn(`[puttlandia] Polyfork asset "${assetId}" unavailable, using stand-in.`, err);
        moduleCache.delete(assetId);
        return null;
      });
    moduleCache.set(assetId, attempt);
  }
  return moduleCache.get(assetId);
}

// Whether an asset's module has already arrived on this page (no request is made).
export function assetModuleReady(assetId) {
  return readyModules.has(assetId);
}

// Whether one of Polyfork's helper modules has already arrived on this page.
export function helperModuleReady(file) {
  return readyHelpers.has(file);
}

// One of Polyfork's helper modules, by file name ("clips.mjs"). Resolves to the module, or null when it
// cannot be loaded. Never rejects: whatever wanted the helper carries on without it.
const helperCache = new Map();
export function loadHelperModule(file) {
  if (typeof file !== "string" || !/^[a-z0-9][a-z0-9-]{0,60}\.mjs$/.test(file)) return Promise.resolve(null);
  if (!helperCache.has(file)) {
    const attempt = withTimeout(importFromUrl(POLYFORK_HELPERS_BASE + file), ASSET_TIMEOUT_MS, file)
      .then((mod) => {
        if (mod) readyHelpers.add(file);
        return mod;
      })
      .catch((err) => {
        console.warn(`[puttlandia] Polyfork helper "${file}" unavailable.`, err);
        helperCache.delete(file);
        return null;
      });
    helperCache.set(file, attempt);
  }
  return helperCache.get(file);
}

// Builds one instance of a loaded asset. Returns null if the module throws for these params.
// A part a model keeps out of the shadows with a shadow material that throws every fragment away (Polyfork's ticket
// booth's glass, 2026-11-24): the same done plainly, by not casting a shadow at all. Such a shader writes no colour,
// which WebGL reports as an error on every shadow pass ("Active draw buffers with missing fragment shader outputs").
export function noShadowParts(model) {
  if (!model || typeof model.traverse !== "function") return model;
  model.traverse((node) => {
    for (const key of ["customDepthMaterial", "customDistanceMaterial"]) {
      const material = node[key];
      if (!material || typeof material.onBeforeCompile !== "function") continue;
      if (!/discard/.test(String(material.onBeforeCompile))) continue;
      node.castShadow = false;
      node[key] = undefined;
      material.dispose?.();
    }
  });
  return model;
}

export function spawnAsset(mod, given) {
  if (!mod) return null;
  const createAsset = mod.default || mod.createAsset;
  // A companion's own shape (src/game/companion-shape.js) is the game's, not the model's: taken out of the params and
  // done to the model once it is built.
  const { params, shape } = splitShape(given);
  try {
    const model = params && Object.keys(params).length ? createAsset(params) : createAsset();
    noShadowParts(model);
    return shape ? applyShape(model, shape) : model;
  } catch (err) {
    console.warn("[puttlandia] Polyfork createAsset failed, retrying with defaults.", err);
    try {
      return createAsset();
    } catch {
      return null;
    }
  }
}
