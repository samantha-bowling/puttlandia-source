import { useSyncExternalStore } from "react";
import { soundFX } from "@/lib/sound";
import { LANGUAGES } from "@/lib/strings";

// Player settings: one small store, saved on this device, shared by every screen.
// The server render and the first client render both use DEFAULTS; saved values arrive right after hydration.

const STORAGE_KEY = "puttlandia_settings_v1";
// Older builds kept language and accessibility under their own keys; they are read once and carried over.
const LEGACY_LANG_KEY = "puttlandia_lang_v1";
const LEGACY_A11Y_KEY = "puttlandia_a11y_v1";

export const DEFAULT_SETTINGS = Object.freeze({
  sound: true,
  // On from the first visit (owner, 2026-11-16). Browsers still wait for a first tap before any sound (armMusic).
  music: true,
  // Nature sounds by place and hour (src/lib/ambience.js), off until the player turns them on (owner, 2026-11-16).
  nature: false,
  // How loud each plays, 0 to 1, under the game's own mix and apart from the device's volume (owner, 2026-11-16).
  effectsLevel: 1,
  musicLevel: 1,
  natureLevel: 1,
  // People's voices as they talk (src/lib/voices.js, docs/voices.md): on from the first visit at a gentle level, with
  // their own switch and slider, and silent whenever sound effects are off (owner, 2026-11-18).
  voices: true,
  voicesLevel: 0.6,
  calmCamera: false,
  shapeLabels: false,
  highContrast: false,
  oneTap: false,
  // The ghost ball: the player's best round on a hole, played beside them (docs/cinema.md, moment 3). On until they
  // turn it off in the pause menu (owner, 2026-11-27).
  ghost: true,
  // One-tap putting: the first one-tap putt shows aim and power open; after it they tuck behind a key (owner,
  // 2026-11-14). And the power last chosen (0 soft, 1 medium, 2 firm), kept for the next putt.
  oneTapIntroSeen: false,
  oneTapPower: 1,
  // The first-time intro film has been shown on this device, or someone has already played here (src/lib/intro.js,
  // docs/intro.md). The device's own: kept through sign-out, never carried. Set by `markIntroSeen` only.
  introSeen: false,
  // A short buzz for putts, balls and arrivals, on phones that can (src/lib/haptics.js).
  vibration: true,
  // How much the 3D scenes draw: "auto" (measured), "smooth" (lighter) or "detailed" (src/lib/graphics-tier.js).
  graphics: "auto",
  lang: "en",
  // The Polyfork id of the citizen the player chose in Puttington ("" until they have).
  citizen: "",
  // How Puttington is seen: "overhead" (the three-quarter view), "street" (over the citizen's shoulder) or "eye"
  // (through their eyes); src/game/town/camera.js TOWN_VIEWS (owner, 2026-11-23).
  townView: "overhead",
});

const TOWN_VIEW_CHOICES = ["overhead", "street", "eye"];
// The ghost's switch is a yes or a no; anything else reads as the default.
function knownGhost(settings) {
  return typeof settings.ghost === "boolean" ? settings : { ...settings, ghost: DEFAULT_SETTINGS.ghost };
}

// The intro's mark is a yes or a no; anything else reads as not shown.
function knownIntroSeen(settings) {
  return typeof settings.introSeen === "boolean" ? settings : { ...settings, introSeen: DEFAULT_SETTINGS.introSeen };
}

// Only a view the town has; anything else (a typo, a view from a later build) reads as overhead.
function knownTownView(settings) {
  return TOWN_VIEW_CHOICES.includes(settings.townView) ? settings : { ...settings, townView: DEFAULT_SETTINGS.townView };
}

let state = DEFAULT_SETTINGS;
let loaded = false;
const listeners = new Set();

function readSaved() {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) return knownIntroSeen(knownGhost(knownTownView(sanitizeVoices(shippedLanguage({ ...DEFAULT_SETTINGS, ...JSON.parse(saved) })))));
    const legacy = {};
    const lang = window.localStorage.getItem(LEGACY_LANG_KEY);
    if (lang) legacy.lang = lang;
    const a11y = JSON.parse(window.localStorage.getItem(LEGACY_A11Y_KEY) || "null");
    if (a11y) {
      legacy.calmCamera = Boolean(a11y.reducedMotion);
      legacy.shapeLabels = Boolean(a11y.colorblind);
      legacy.highContrast = Boolean(a11y.highContrast);
    }
    return shippedLanguage({ ...DEFAULT_SETTINGS, ...legacy });
  } catch {
    // Private browsing or corrupt data: play on with the defaults.
    return DEFAULT_SETTINGS;
  }
}

// Only a language the game ships is kept; anything else (a retired one on an old device) reads as English.
function shippedLanguage(settings) {
  return LANGUAGES.some((language) => language.code === settings.lang) ? settings : { ...settings, lang: "en" };
}

// The voices' two fields as kept (rule 6): a switch that is a switch, and a level in 5% steps. A device from before
// voices has neither and gets the defaults (the merge above); anything else broken gets them too.
export function sanitizeVoices(settings) {
  const raw = Number(settings.voicesLevel);
  const fine = settings.voicesLevel !== null && settings.voicesLevel !== "" && Number.isFinite(raw);
  return {
    ...settings,
    voices: typeof settings.voices === "boolean" ? settings.voices : DEFAULT_SETTINGS.voices,
    voicesLevel: fine ? level(raw) : DEFAULT_SETTINGS.voicesLevel,
  };
}

// A slider's value as kept: 0 to 1 in steps of 0.05, the default for anything else.
export function level(value) {
  const n = Number(value);
  return Number.isFinite(n) ? Math.round(Math.max(0, Math.min(1, n)) * 20) / 20 : 1;
}

function applySideEffects(next) {
  document.documentElement.classList.toggle("high-contrast", next.highContrast);
  document.documentElement.classList.toggle("reduced-motion", next.calmCamera);
  // Puttlandian Decree is English too.
  document.documentElement.lang = "en";
  // Sound effects and music are separate switches (owner, 2026-11-16): either can be on without the other.
  soundFX.setLevel("effects", level(next.effectsLevel));
  soundFX.setLevel("music", level(next.musicLevel));
  soundFX.setLevel("nature", level(next.natureLevel));
  soundFX.setLevel("voices", sanitizeVoices(next).voicesLevel);
  soundFX.setVoices(sanitizeVoices(next).voices);
  soundFX.setMuted(!next.sound);
  if (!next.music) soundFX.stopMusic();
  soundFX.setAmbience({ on: next.nature });
}

// Browsers only allow audio after a tap, so saved music starts on the first one. Armed once by the app itself
// (src/routes/__root.jsx), never by whatever reads the settings first: a 3D engine reading them must leave nothing
// listening on the window when it is disposed (tests/engines.test.js). Returns the way to disarm it.
// While a screen holds the music (the owner's desk, where a tap is for listening to a voice, not for the game's
// music), a tap leaves it armed for the first tap after.
let musicHeld = false;
export function holdMusic(held) {
  musicHeld = Boolean(held);
}

export function armMusic() {
  if (typeof window === "undefined") return () => {};
  // Reading the saved settings here, as `subscribe` does, tells anyone already showing the defaults.
  if (!loaded) {
    ensureLoaded();
    if (state !== DEFAULT_SETTINGS) queueMicrotask(() => listeners.forEach((fn) => fn()));
  }
  const disarm = () => {
    window.removeEventListener("pointerdown", start);
    window.removeEventListener("keydown", start);
  };
  const start = () => {
    if (musicHeld) {
      soundFX.init();
      return;
    }
    disarm();
    if (state.music && !soundFX.musicPlaying) soundFX.startMusic();
    // The audio may run now: the nature sounds too, if they are on.
    soundFX.init();
    soundFX.syncAmbience();
  };
  window.addEventListener("pointerdown", start);
  window.addEventListener("keydown", start);
  return disarm;
}

function ensureLoaded() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  state = readSaved();
  applySideEffects(state);
}

function subscribe(listener) {
  listeners.add(listener);
  // Reading storage here, after hydration, keeps the first client render identical to the server's.
  if (!loaded) {
    ensureLoaded();
    if (state !== DEFAULT_SETTINGS) queueMicrotask(() => listeners.forEach((fn) => fn()));
  }
  return () => listeners.delete(listener);
}

const getSnapshot = () => state;
const getServerSnapshot = () => DEFAULT_SETTINGS;

export function updateSetting(key, value) {
  ensureLoaded();
  if (state[key] === value) return;
  state = { ...state, [key]: value };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Not saved; still applies for this visit.
  }
  applySideEffects(state);
  if (key === "nature") {
    // Inside a tap: the audio may start.
    soundFX.init();
    soundFX.syncAmbience();
  }
  if (key === "music") {
    // This runs inside a tap, so audio is allowed to start.
    if (state.music) {
      if (!soundFX.musicPlaying) soundFX.startMusic();
    } else {
      soundFX.stopMusic();
    }
  }
  listeners.forEach((fn) => fn());
}

// The save's chosen citizen, copied here for the screens and engines that read it from the settings (src/lib/player-store.js
// keeps it in step; the save decides). Only that one field is written over what is stored now, so a change another tab
// made to its other settings is never put back by this tab's older copy.
export function setCitizenSetting(id) {
  ensureLoaded();
  const citizen = typeof id === "string" ? id : "";
  let stored = null;
  try {
    stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null");
  } catch {
    stored = null;
  }
  if (stored && typeof stored === "object") state = sanitizeVoices(shippedLanguage({ ...DEFAULT_SETTINGS, ...stored }));
  if (state.citizen === citizen && stored?.citizen === citizen) return;
  state = { ...state, citizen };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Not saved; still applies for this visit.
  }
  applySideEffects(state);
  listeners.forEach((fn) => fn());
}

// Notes that this device has shown the first-time intro (src/lib/intro.js). Like the citizen above, only that one field
// is written over what is stored now, so another tab's settings are never put back by this tab's older copy, and a
// device whose storage is blocked simply keeps the note for this visit.
export function markIntroSeen() {
  if (typeof window === "undefined") return;
  ensureLoaded();
  let stored = null;
  try {
    stored = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null");
  } catch {
    stored = null;
  }
  if (stored && typeof stored === "object" && !Array.isArray(stored)) state = knownIntroSeen(knownGhost(knownTownView(sanitizeVoices(shippedLanguage({ ...DEFAULT_SETTINGS, ...stored })))));
  if (state.introSeen && stored?.introSeen === true) return;
  state = { ...state, introSeen: true };
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Not saved; still holds for this visit.
  }
  applySideEffects(state);
  listeners.forEach((fn) => fn());
}

// Whether the intro has been shown on this device, as stored at this moment: another tab may have shown it since this
// one read its settings. Asked in the tap, before a film starts uninvited.
export function introSeenNow() {
  if (typeof window === "undefined") return false;
  ensureLoaded();
  if (state.introSeen) return true;
  try {
    return JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null")?.introSeen === true;
  } catch {
    return false;
  }
}

// The music's switch (the pause menu and Settings). It is its own: sound effects stay as they are (owner, 2026-11-16).
export function setMusic(on) {
  ensureLoaded();
  updateSetting("music", Boolean(on));
}

// Back to the defaults, after "Delete my data" has cleared what was saved (src/lib/player-session.js).
export function resetSettings() {
  if (typeof window === "undefined") return;
  loaded = true;
  state = DEFAULT_SETTINGS;
  applySideEffects(state);
  listeners.forEach((fn) => fn());
}

// The settings as they stand, for code outside React (the 3D engines, via src/lib/haptics.js).
export function getSettings() {
  if (typeof window !== "undefined") ensureLoaded();
  return state;
}

export function useSettings() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

// Code outside React that must hear a change (Ministry Permits' cue on the Records Office follows the passport's
// stamp, 2026-11-23). Returns the function that stops listening.
export const subscribeSettings = (listener) => subscribe(listener);
