// The real date, asked once a page of Puttlandia's own site (review of 2026-11-25, E1). Everything else in the game reads
// the device's clock (src/lib/clock.js), and a player may set that clock to any day. For the shop that matters: a clock
// moved a year ahead bought next year's collections and opened the Stock Room early, and the piece stayed held once the
// clock went back. So the shop's day is the device's day unless the site's own answer (the `Date` every response
// carries) says the device is more than a day ahead, and then it is the real day.
//
// Nothing is stored and no server code is run (rule 1): one HEAD request to the page's own address, the first time the
// shop's day is asked for. Offline, or with no answer, the device's day stands, as before. A clock behind the real day
// is left alone (a day slot cannot be claimed twice, src/economy/wallet.js).

import { dayKey } from "@/lib/clock";
import { useSyncExternalStore } from "react";

const DAY_MS = 86400000;

// How far ahead of the real time the device may be before the shop goes by the real time: a day, for time zones and a
// clock a little out.
export const AHEAD_ALLOWED_MS = DAY_MS;

// The real time once known, kept against the page's own steady clock (performance.now), never against Date.now: a
// device clock moved after the answer came (to settings and back, no reload) is still found out (fix review of
// 2026-11-25).
let known = null; // { real, steady }: the real time, and performance.now() when it was right
let asked = false;
const listeners = new Set();
const steady = () => (typeof performance !== "undefined" && typeof performance.now === "function" ? performance.now() : 0);

// Ask once, in a browser. `request` is for tests.
export function checkTrueTime(request = globalThis.fetch) {
  if (asked || typeof window === "undefined" || typeof request !== "function" || !globalThis.location?.origin) return;
  asked = true;
  const sentAt = steady();
  Promise.resolve()
    .then(() => request(`${globalThis.location.origin}/?clock=${Date.now()}`, { method: "HEAD", cache: "no-store", credentials: "omit" }))
    .then((response) => {
      const real = Date.parse(response?.headers?.get?.("date") || "");
      if (!Number.isFinite(real)) return;
      // Half the round trip is how late the answer's time is by the time it arrives.
      const arrived = steady();
      known = { real: real + (arrived - sentAt) / 2, steady: arrived };
      for (const listener of listeners) listener();
    })
    .catch(() => {});
}

// The real time now, or null while it is not known.
export function realNow() {
  return known ? known.real + (steady() - known.steady) : null;
}

// Whether the device's clock is known to be more than a day ahead of the real time.
export function deviceAhead(now = Date.now()) {
  const real = realNow();
  return real !== null && now - real > AHEAD_ALLOWED_MS;
}

// The moment the shop goes by: the device's, or the real one when the device is known to be ahead (so a purchase is
// never dated in the future either, where it would always be the one forgiven in an overspend).
export function shopNow(now = Date.now()) {
  checkTrueTime();
  return deviceAhead(now) ? realNow() : now;
}

// The day the shop goes by.
export function shopDayKey(now = Date.now()) {
  return dayKey(shopNow(now));
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// The shop's day for a screen, drawn again once the real time is known.
export function useShopDay() {
  return useSyncExternalStore(subscribe, () => shopDayKey(), () => dayKey());
}

// For tests: forget what was learned, or know the real time as `offset` ms from the device's now.
export function resetTrueTime(offset = null) {
  known = offset === null ? null : { real: Date.now() + offset, steady: steady() };
  asked = offset !== null;
}
