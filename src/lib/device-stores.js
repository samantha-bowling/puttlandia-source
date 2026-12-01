// Every key the game keeps in the browser, in one register: which store, which module owns it, and what
// happens to it on sign-out, on "Delete my data" and in the passport file and the account copy
// (docs/player-data.md, section 13, is the same table in words). A test fails on any "puttlandia_" string in
// src/ that is not here, so a new key is added here first.
//
//   key       the key (or `prefix` for a family of keys); `store` is "local", "session" or "indexedDB"
//   signOut   "fresh" (a fresh guest copy), "cleared", or "kept". Another account signing in clears the same
//             (the save is handed to that account instead).
//             "Delete my data" clears every entry, whatever this says.
//   carried   what of it the passport file and the account carry: "all", "total" (the lost-ball total) or "none"
//   forget    for a store that keeps a copy in memory: starts it again from empty. Keys without one are only
//             ever read straight from storage, so removing the key is enough.
import { resetChatter } from "@/dialogue/engine";
import { forgetAcePhoto } from "@/lib/ace-photo";
import { forgetCinema } from "@/lib/cinema";
import { forgetChosenCar } from "@/lib/garage";
import { forgetGardenPostcards } from "@/lib/garden-postcards";
import { forgetViewPictures } from "@/lib/view-pictures";
import { forgetFishPictures } from "@/lib/fish-pictures";
import { forgetDrawer } from "@/lib/hole-drawer";
import { resetLostBalls } from "@/lib/lost-balls";
import { passportCleared, resetSave } from "@/lib/player-store";
import { markIntroSeen, resetSettings } from "@/lib/settings";
import { resetWorldProgress } from "@/lib/world-store";

export const PREFIX = "puttlandia_";
// The analytics session id the Base44 SDK keeps (ANALYTICS_SESSION_ID_LOCAL_STORAGE_KEY in @base44/sdk).
export const BASE44_VISIT_CODE = "base44_analytics_session_id";

export const DEVICE_STORES = [
  { key: "puttlandia_save_v1", store: "local", owner: "src/lib/player-store.js", signOut: "fresh", carried: "all", forget: resetSave },
  { key: "puttlandia_guest_v1", store: "local", owner: "src/lib/player-session.js", signOut: "kept", carried: "none" },
  { key: "puttlandia_unsent_v1", store: "local", owner: "src/lib/player-session.js", signOut: "kept", carried: "none" },
  { key: "puttlandia_synced_v1", store: "local", owner: "src/lib/player-session.js", signOut: "cleared", carried: "none" },
  { key: "puttlandia_held_v1", store: "local", owner: "src/lib/player-session.js", signOut: "kept", carried: "none" },
  // The guest passport on this device came from a file or a link (it stays with that passport through sign-in and out).
  { key: "puttlandia_restored_v1", store: "local", owner: "src/lib/player-session.js", signOut: "kept", carried: "none" },
  { key: "puttlandia_world_v1", store: "local", owner: "src/lib/world-store.js", signOut: "cleared", carried: "all", forget: resetWorldProgress },
  { key: "puttlandia_balls_v1", store: "local", owner: "src/lib/lost-balls.js", signOut: "cleared", carried: "total", forget: resetLostBalls },
  { key: "puttlandia_chatter_v1", store: "local", owner: "src/dialogue/engine.js", signOut: "cleared", carried: "none", forget: resetChatter },
  // The newest ace's and championship's pictures, and the championship's news: one forget for both.
  { key: "puttlandia_champion_news", store: "local", owner: "src/lib/ace-photo.js", signOut: "cleared", carried: "none", forget: forgetAcePhoto },
  { key: "puttlandia_ace", store: "indexedDB", owner: "src/lib/ace-photo.js", signOut: "cleared", carried: "none" },
  // The garden's postcards (Ministry Permits' Photo at the cottage): only ever written with the layer's flag on.
  { key: "puttlandia_garden_postcards", store: "indexedDB", owner: "src/lib/garden-postcards.js", signOut: "cleared", carried: "none", forget: forgetGardenPostcards },
  // The postcards' pictures (Ministry Permits milestone 5, postcards): only ever written with the layer's flag on.
  { key: "puttlandia_views", store: "indexedDB", owner: "src/lib/view-pictures.js", signOut: "cleared", carried: "none", forget: forgetViewPictures },
  { key: "puttlandia_settings_v1", store: "local", owner: "src/lib/settings.js", signOut: "kept", carried: "none", forget: resetSettings },
  { key: "puttlandia_lang_v1", store: "local", owner: "src/lib/settings.js", signOut: "kept", carried: "none" },
  { key: "puttlandia_a11y_v1", store: "local", owner: "src/lib/settings.js", signOut: "kept", carried: "none" },
  { key: "puttlandia_first_ace_offered_v1", store: "local", owner: "src/lib/first-ace.js", signOut: "cleared", carried: "none" },
  // The once-only cinematic moments this device has shown (a district's establishing shot, a chapter's close, the statue's
  // unveiling): docs/cinema.md.
  { key: "puttlandia_cinema_seen_v1", store: "local", owner: "src/lib/cinema.js", signOut: "cleared", carried: "none", forget: forgetCinema },
  { key: "puttlandia_car_v1", store: "local", owner: "src/lib/garage.js", signOut: "cleared", carried: "none", forget: forgetChosenCar },
  // Ministry Permits (docs/rpg-milestones.md, milestone 2): only ever written with the layer's flag on. No forget: the
  // layer reads it straight from storage, so removing the key is enough (and shared code never imports src/rpg/).
  // Retired 2026-11-10: Ministry Permits' record moved into the save (`ministry`). Taken in and removed on start.
  { key: "puttlandia_ministry_v1", store: "local", owner: "src/rpg/store.js", signOut: "cleared", carried: "none" },
  // What this device has already shown of Ministry Permits' moments: the stamps landed, the last day the slip was due.
  { key: "puttlandia_ministry_seen_v1", store: "local", owner: "src/rpg/ui/Moments.jsx", signOut: "cleared", carried: "none" },
  // A tester's key for Ministry Permits on a published build, kept from the tester link (src/lib/flags.js). Kept through
  // sign-out (it is the browser's, not the player's); only ever this build's key, and useless once the key changes.
  { key: "puttlandia_tester_key_v1", store: "local", owner: "src/lib/flags.js", signOut: "kept", carried: "none" },
  // A guest's letters to the Ministry during the beta (src/lib/guest-letters.js): this browser's random sender code and the
  // days it posted, for the daily allowance. The letters themselves are not here: they went to the Ministry.
  { key: "puttlandia_guest_letters_v1", store: "local", owner: "src/lib/guest-letters.js", signOut: "kept", carried: "none" },
  { key: "puttlandia_quick_v1", store: "local", owner: "src/lib/quick-play.js", signOut: "kept", carried: "none" },
  { key: "puttlandia_holes_v1", store: "local", owner: "src/lib/hole-drawer.js", signOut: "cleared", carried: "none", forget: forgetDrawer },
  { prefix: "puttlandia_hole:", store: "local", owner: "src/lib/hole-service.js", signOut: "kept", carried: "none" },
  { key: "puttlandia_hole_index", store: "local", owner: "src/lib/hole-service.js", signOut: "kept", carried: "none" },
  { key: "puttlandia_gazette_read_v1", store: "local", owner: "src/routes/town.jsx", signOut: "cleared", carried: "none" },
  { key: "puttlandia_ace_heard_v1", store: "local", owner: "src/routes/town.jsx", signOut: "kept", carried: "none" },
  { key: "puttlandia_town_visited_v1", store: "local", owner: "src/routes/town.jsx", signOut: "kept", carried: "none" },
  { key: "puttlandia_entrance_seen", store: "local", owner: "src/components/game/play/Entrance.jsx", signOut: "kept", carried: "none" },
  { key: "puttlandia_flyover_seen", store: "local", owner: "src/components/game/play/FlyOver.jsx", signOut: "kept", carried: "none" },
  { key: "puttlandia_nudge_v1", store: "local", owner: "src/routes/play.jsx", signOut: "kept", carried: "none" },
  { key: "puttlandia_admitted_told", store: "local", owner: "src/routes/world.jsx", signOut: "kept", carried: "none" },
  { key: "puttlandia_boss_raised", store: "local", owner: "src/routes/world.jsx", signOut: "kept", carried: "none" },
  { key: "puttlandia_coach_served", store: "local", owner: "src/routes/world.jsx", signOut: "kept", carried: "none" },
  { key: "puttlandia_install_dismissed", store: "local", owner: "src/lib/install.js", signOut: "kept", carried: "none" },
  // The owner's shop deals waiting on the desk: only ever written on the owner's own device, at /surveyor.
  { key: "puttlandia_desk_shop_v1", store: "local", owner: "src/lib/desk-shop-store.js", signOut: "kept", carried: "none" },
  // The owner's Home & Garden seasons waiting on the desk: only ever written on the owner's own device, at /surveyor.
  { key: "puttlandia_desk_seasons_v1", store: "local", owner: "src/lib/desk-seasons-store.js", signOut: "kept", carried: "none" },
  // The desk's pictures of each place's look, by fingerprint: only ever written on the owner's own device, at /surveyor.
  { key: "puttlandia_desk_looks_v1", store: "local", owner: "src/components/game/desk/look-shot.js", signOut: "kept", carried: "none" },
  { key: "puttlandia_draft_hole_v1", store: "session", owner: "src/lib/holes.js", signOut: "kept", carried: "none" },
  // Where the player has been this visit, so Back goes where they were (src/lib/nav-trail.js).
  { key: "puttlandia_trail_v1", store: "session", owner: "src/lib/nav-trail.js", signOut: "kept", carried: "none" },
  // Which Settings page was opened over which screen, so Back reopens Settings there (src/lib/settings-return.js).
  { key: "puttlandia_settings_return_v1", store: "session", owner: "src/lib/settings-return.js", signOut: "kept", carried: "none" },
  { key: "puttlandia_asked_v1", store: "session", owner: "src/routes/play.jsx", signOut: "kept", carried: "none" },
  { key: "puttlandia_car_at_v2", store: "session", owner: "src/routes/world.jsx", signOut: "kept", carried: "none" },
  { key: "puttlandia_graphics_tier", store: "session", owner: "src/lib/graphics-tier.js", signOut: "kept", carried: "none" },
  { key: "puttlandia_perf", store: "session", owner: "src/design/hooks.js", signOut: "kept", carried: "none" },
  // Fishing's photographs (Ministry Permits milestone 5, fishing): only ever written with the layer's flag on.
  { key: "puttlandia_fish", store: "indexedDB", owner: "src/lib/fish-pictures.js", signOut: "cleared", carried: "none", forget: forgetFishPictures },
  // What the gnome Ranger has said today on this device (Ministry Permits milestone 5, gnomes): his hint, once a day.
  { key: "puttlandia_ministry_gnome_ranger_v1", store: "local", owner: "src/rpg/ui/Gnomes.jsx", signOut: "cleared", carried: "none" },
];

// Whether a key belongs to the register.
export function isRegistered(key) {
  return DEVICE_STORES.some((entry) => (entry.prefix ? key.startsWith(entry.prefix) : entry.key === key));
}

// What the player has done or chosen on this device besides the save (every "cleared" store: its key is
// removed and its copy in memory forgotten). Forgotten when another
// account signs in, after the save has been handed to that account.
export function forgetProgress() {
  for (const entry of DEVICE_STORES) {
    if (entry.signOut !== "cleared") continue;
    if (entry.key && entry.store !== "indexedDB") {
      try {
        window[entry.store === "session" ? "sessionStorage" : "localStorage"].removeItem(entry.key);
      } catch {
        // Storage turned off: there is nothing kept in it.
      }
    }
    if (entry.forget) entry.forget();
  }
  // A device that forgets a player has had one: whoever is here next is not shown the first-time intro as if new
  // (src/lib/intro.js). "Delete my data" clears the settings after this, and with them the note.
  markIntroSeen();
}

// Sign-out and delete: the save starts again as a fresh guest's, and the progress is forgotten.
export function forgetDevice() {
  for (const entry of DEVICE_STORES) if (entry.signOut === "fresh" && entry.forget) entry.forget();
  forgetProgress();
}

// "Delete my data": after forgetDevice, every puttlandia_* key in both browser stores goes, and the stores
// that keep a copy in memory and survive sign-out start again from empty too.
export function clearDevice() {
  for (const kind of ["localStorage", "sessionStorage"]) {
    try {
      const storage = window[kind];
      const keys = [];
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key && key.startsWith(PREFIX)) keys.push(key);
      }
      for (const key of keys) storage.removeItem(key);
    } catch {
      // Storage turned off: there is nothing kept in it.
    }
  }
  // Base44's visit code (its analytics session id: docs/terms-and-privacy.md, "Visit counts"). Not the game's, so not in
  // the register; the privacy page promises Delete my data removes it. A visitor's decline (base44_analytics_denied)
  // is theirs and stays.
  try {
    window.localStorage.removeItem(BASE44_VISIT_CODE);
  } catch {
    // Storage turned off: there is nothing kept in it.
  }
  // The save store finding nothing stored is this tab's own doing, not news from another tab.
  passportCleared();
  for (const entry of DEVICE_STORES) if (entry.signOut === "kept" && entry.forget) entry.forget();
}