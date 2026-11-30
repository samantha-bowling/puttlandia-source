// New visitor or returning: decided in the page head, before anything is drawn (docs/onboarding-review.md, finding 1).
//
// Until the game's code has started in the browser it cannot read this device's save, so the server sends the main
// menu twice: the Visitor Centre for a new visitor and today's hole for a returning one. This script, written into <head>
// by src/lib/import-map-middleware.js, marks <html> with data-visitor="new" or "returning", and src/index.css hides
// the other menu (.only-new, .only-returning). Without it a newcomer saw a returning player's menu for several seconds
// on a slow phone, and a tap on its Play skipped the entry hole and their papers for good.
//
// A device is "returning" once its save holds a day played (recordRound in src/lib/save.js adds the day). Anything
// unreadable counts as returning, which is how the menu behaved before this existed. Only a guess for the first
// frames: once the save is read, the menu goes by the save itself.

export const VISITOR_SAVE_KEY = "puttlandia_save_v1";

// What the script decides, for a stored save's text (or null). Kept here so the tests can check it.
export function visitorFor(text) {
  if (text === null || text === undefined) return "new";
  try {
    const save = JSON.parse(text);
    if (!save || typeof save !== "object") return "new";
    return Array.isArray(save.days) && save.days.length > 0 ? "returning" : "new";
  } catch {
    return "returning";
  }
}

// The script itself: visitorFor, inlined. Any failure (storage blocked, say) leaves the mark off, and with no mark the
// returning menu shows, as before.
export const VISITOR_SCRIPT = `<script>(function(){try{var t=window.localStorage.getItem(${JSON.stringify(VISITOR_SAVE_KEY)});var v=(${visitorFor.toString()})(t);document.documentElement.setAttribute("data-visitor",v)}catch(e){}})()</script>`;
