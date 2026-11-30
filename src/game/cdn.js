// Where the game engine gets three.js and the Polyfork asset modules. This is the single place that says so.
// Neither is bundled: both are fetched by the browser at runtime.
//
// WHY THREE.JS IS NOT AN NPM DEPENDENCY
// Polyfork asset modules (`<asset-id>.mjs`) import three with BARE specifiers ("three" and "three/addons/…").
// In the browser those resolve through the import map that `src/routes/__root.jsx` renders into <head>.
// The engine must use that SAME three.js instance (two copies of three in one page break the renderer's
// geometry/material caches), so the engine imports three from THREE_MODULE_URL — the exact URL the import map
// points "three" at. Browsers key modules by URL, so both resolve to one instance.

// Polyfork builds and tests its modules against this release.
export const THREE_VERSION = "0.180.0";

// three.js itself is served from the game's own site: an exact copy of the release's
// build/three.module.min.js and build/three.core.min.js, unchanged, with its MIT licence, in
// public/vendor/three-<version>/. Whenever the game's pages are up, so is three.js; no other host is involved.
// (An import map cannot fall back to a second host: the browser fixes it before the game starts, so a
// copy on our own site is the only failover that works.)
//
// To change version: download the release (`npm pack three@<version>`), copy those two files and LICENSE
// into public/vendor/three-<version>/, change THREE_VERSION, delete the old folder, and run `npm test`.
export const THREE_MODULE_URL = `/vendor/three-${THREE_VERSION}/three.module.min.js`;

// The add-ons (examples/jsm) are 14 MB, too much to copy for the few a Polyfork model may use, so they still
// come from unpkg. They import "three" by bare specifier, so they use the copy above (one instance). If
// unpkg is down, only a model that needs an add-on fails, and the engine keeps that model's stand-in.
export const THREE_ADDONS_URL = `https://unpkg.com/three@${THREE_VERSION}/examples/jsm/`;

// Rendered verbatim as <script type="importmap"> in the document head. The trailing slash on
// "three/addons/" is required by the import-map spec.
export const IMPORT_MAP = {
  imports: {
    three: THREE_MODULE_URL,
    "three/addons/": THREE_ADDONS_URL,
  },
};

// Per-account Polyfork CDN base. The token in the path is a read-only link password, NOT an API key:
// Polyfork documents it as safe to ship in client-side code, and it can be rotated at
// https://polyfork.dev/account#cdn (update it here if you do).
export const POLYFORK_CDN_BASE = "https://polyfork.dev/c/54bf164e1e64c612582fa7d59a477763289648ff/";

// Anonymous CDN path, used as a fallback if the account path stops answering (e.g. the token was rotated).
export const POLYFORK_PUBLIC_BASE = "https://polyfork.dev/cdn/";

// Polyfork's helper modules (clips.mjs plays the free Idle, Walk and Run clips on any of its humanoids).
// They are public and unversioned, and like the assets they are linked, never copied.
export const POLYFORK_HELPERS_BASE = "https://polyfork.dev/cdn/";

// How long to wait for one asset module before giving up and keeping the built-in stand-in.
export const ASSET_TIMEOUT_MS = 12000;
