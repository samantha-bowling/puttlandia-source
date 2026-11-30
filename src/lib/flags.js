import { useSyncExternalStore } from "react";
import { ADS_OFF, resolveAdsConfig } from "@/lib/ads/flag";

// The game's feature flags, in one place (docs/technical-design.md 7.2). Each flag is worked out once per page load
// from the build's settings and the address bar, by a pure function that tests can call without a browser. Through
// the hooks (useAdsConfig, useMinistryConfig), the server render and the first client render see every flag off, so
// hydration matches, and the real values arrive straight after. The read* functions and isMinistryOn() give the real
// value at once: for effects and event handlers, never for deciding what a render shows.
//
// Ads (docs/ads.md):
//   VITE_ADS=off | house | nitro   build-time switch. Unset means off.
//   VITE_NITRO_SITE_ID=...         the publisher's Nitro site id; "nitro" without it falls back to "house".
//   ?ads=house                     preview in any build: house art only. The URL can never turn on a real provider.
//
// Ministry Permits, the RPG layer (docs/rpg-design.md 3.3):
//   VITE_MINISTRY=off | on         build-time switch. Unset means off.
//   ?ministry=preview              turns the layer on for this browser, for testing: in a development server only
//                                  (Base44's preview, a local `npm run dev`). A published build ignores it.
//   VITE_MINISTRY_PREVIEW_KEY=...  for testers on a published build: with it set (eight to sixty-four letters, digits
//                                  and hyphens), ?ministry=<that key> turns the layer on for this browser. Unset, no
//                                  address can. The browser keeps the key it was given (puttlandia_tester_key_v1), so a
//                                  reload, a sign-in's return trip or the home-screen icon keep the test going; it
//                                  counts only while it is still this build's key, and ?ministry=off forgets it.
//   VITE_CONVERSATIONS=off | on    full conversations; only ever on when the Ministry flag is.
//   MINISTRY_OPENS_ON (below)      the release, by date: from 00:00 UTC that day the layer and its conversations are on
//                                  for everyone, with no deploy (the owner chose 23 November 2026, on 2026-11-22). The day
//                                  is read from the device's clock, as daily holes and monthly arrivals are: someone
//                                  who sets their clock forward sees it early, which the owner accepted.
//   VITE_MINISTRY=hold             keeps it shut past that day (a deploy), should the release need to wait.
//   ?conversations=preview         the same, for this browser, wherever the Ministry preview itself is allowed.
// Off means no RPG surface anywhere and none of its code loaded. The player's own opt-in is a second gate, in the
// save, decided by the layer itself.
//
// Why the address alone cannot open it in a published build (planning doc engines-adversarial-review, E1; owner,
// 2026-11-10): the layer writes its record into the player's real save and pays coins, and its first public release
// is the whole of it, never a part. A switch anyone could type would be a release. The key is not a secret from
// someone who reads the game's files; it only means nobody arrives by guessing, and the owner can change it.

// --- Ads ---

// The rule is src/lib/ads/flag.js; read here with the rest.
export { ADS_OFF, resolveAdsConfig };

// --- Ministry Permits ---

export const MINISTRY_OFF = Object.freeze({ enabled: false, preview: false, conversations: false });

// The release day (UTC, "YYYY-MM-DD"): 23 November 2026 (the owner, 2026-11-22). R4's four weeks (docs/rpg-milestones.md)
// would have run to 17 December; the owner waived them, and SAVE_FORMAT 9 (src/lib/save.js) stands in: a build from
// before the release stops writing a released player's save instead of dropping the layer's fields. tests/flags.test.js
// holds the day to that ruling. Also the day the built-in frontier parts become final (FRONTIER_PARTS_FINAL_ON in
// src/lib/chapters/packs.js; a test holds them equal).
export const MINISTRY_OPENS_ON = "2026-11-23";
const OPENS_AT = Date.parse(`${MINISTRY_OPENS_ON}T00:00:00Z`);
// Whether `now` (ms) is on or after the release day, unless the build holds it.
export const ministryHeld = (env = {}) => String(env.VITE_MINISTRY || "").trim().toLowerCase() === "hold";
export const ministryReleased = (now, env = {}) => !ministryHeld(env) && Number.isFinite(now) && now >= OPENS_AT;

const isOn = (value) => String(value || "off").toLowerCase() === "on";

// What a build's key may be: eight to sixty-four letters, digits and hyphens (nothing an address would need encoding
// for). Anything else is ignored, so an empty or careless value opens nothing; and so is what an unset variable turns
// into when a build script writes it out as words ("undefined", "null"), or what anyone would try first.
export const PREVIEW_KEY_MIN = 8;
const PREVIEW_KEY = /^[A-Za-z0-9-]{8,64}$/;
const NOT_A_KEY = /^(?:undefined|null|true|false|preview|ministry|password|-)+$/i;

export const MINISTRY_RELEASED = Object.freeze({ enabled: true, preview: false, conversations: true });

// The build's tester key, for the owner's desk to build a tester link from (docs/owners-desk.md, section 8): "" unless
// it is one the game would accept.
export function ministryPreviewKey(env = {}) {
  const key = typeof env.VITE_MINISTRY_PREVIEW_KEY === "string" ? env.VITE_MINISTRY_PREVIEW_KEY.trim() : "";
  return PREVIEW_KEY.test(key) && !NOT_A_KEY.test(key) ? key : "";
}

// Whether this visit may preview what is not released: a development server with ?ministry=preview, or a published
// build whose own key is in the address or was kept by this browser from an earlier visit (`remembered`). A kept key
// is held to the same test as one typed: it must be this build's key, so changing the key shuts every tester out.
function previewAllowed(params, env, remembered) {
  const asked = params.get("ministry");
  if (asked === "off") return false;
  if (env.DEV === true && asked === "preview") return true;
  const key = ministryPreviewKey(env);
  if (!key) return false;
  return asked === key || (!asked && remembered === key);
}

// What this browser should do with its kept tester key after this visit: "keep" the key from the address, "forget"
// on ?ministry=off or once the build's key has changed, or null to leave it be.
export const TESTER_KEY = "puttlandia_tester_key_v1";
export function testerKeyChange({ search = "", env = {}, remembered = "" } = {}) {
  const asked = new URLSearchParams(search).get("ministry");
  const key = ministryPreviewKey(env);
  if (asked === "off") return remembered ? "forget" : null;
  if (key && asked === key) return remembered === key ? null : "keep";
  return remembered && remembered !== key ? "forget" : null;
}

// `now`: the time to judge the release day by (ms); left out, never released (tests pass it when they mean it).
export function resolveMinistryConfig({ search = "", env = {}, remembered = "", now = NaN } = {}) {
  const params = new URLSearchParams(search);
  // Released: the layer and conversations together, for everyone, the address and keys no longer matter.
  if (ministryReleased(now, env)) return MINISTRY_RELEASED;
  const built = isOn(env.VITE_MINISTRY);
  const previewing = previewAllowed(params, env, typeof remembered === "string" ? remembered : "");
  const preview = !built && previewing;
  const enabled = built || preview;
  if (!enabled) return MINISTRY_OFF;
  // Conversations by address only where a preview is allowed: once the layer is released, a player cannot switch on
  // what is not.
  const conversations = isOn(env.VITE_CONVERSATIONS) || ((previewing || env.DEV === true) && params.get("conversations") === "preview");
  return Object.freeze({ enabled: true, preview, conversations });
}

// --- Reading them ---

export const FLAGS_OFF = Object.freeze({ ads: ADS_OFF, ministry: MINISTRY_OFF });

export function resolveFlags({ search = "", env = {}, remembered = "", now = NaN } = {}) {
  return Object.freeze({ ads: resolveAdsConfig({ search, env }), ministry: resolveMinistryConfig({ search, env, remembered, now }) });
}

// The tester key this browser kept, and keeping or forgetting it: storage can be missing or refuse, and then the
// address alone decides, as before.
function readRemembered() {
  try {
    return window.localStorage.getItem(TESTER_KEY) || "";
  } catch {
    return "";
  }
}
function applyTesterKey(change, env) {
  try {
    if (change === "keep") window.localStorage.setItem(TESTER_KEY, ministryPreviewKey(env));
    if (change === "forget") window.localStorage.removeItem(TESTER_KEY);
  } catch {
    // Not kept: the next visit needs the link again.
  }
}

let cached = null;

export function readFlags() {
  if (cached) return cached;
  let search = "";
  try {
    search = window.location.search;
  } catch {
    search = "";
  }
  const env = import.meta.env || {};
  const remembered = readRemembered();
  // Worked out once per page load: a page open across the release day's midnight opens it at its next load.
  cached = resolveFlags({ search, env, remembered, now: Date.now() });
  applyTesterKey(testerKeyChange({ search, env, remembered }), env);
  return cached;
}

// Tests only: forget the flags worked out so far, so the next read works them out again.
export function resetFlagsForTests() {
  cached = null;
}

export const readAdsConfig = () => readFlags().ads;
export const readMinistryConfig = () => readFlags().ministry;

// Whether the RPG layer exists in this build or browser at all. Never true during the server render, but true at once
// in the browser, so call it in effects and event handlers only: during a render, use useMinistryConfig(), which sees
// the flag off until hydration is done and so keeps the server and client renders the same.
export function isMinistryOn() {
  if (typeof window === "undefined") return false;
  return readFlags().ministry.enabled;
}

const subscribe = () => () => {};

export function useAdsConfig() {
  return useSyncExternalStore(subscribe, readAdsConfig, () => ADS_OFF);
}

export function useMinistryConfig() {
  return useSyncExternalStore(subscribe, readMinistryConfig, () => MINISTRY_OFF);
}
