// Where the player has been in this visit, so Back goes to where they were rather than to the menu (owner, 2026-11-16).
//
// A short list of the places visited (addresses, with their search), newest last, kept for the tab
// (`puttlandia_trail_v1` in sessionStorage). A hole (/play) and the sign-in pages are never places to come back to:
// going back into a finished round would start it again. Moving about one place (the town's `?at=` as the citizen
// walks from door to door) changes its address without adding a step. Going to the place before is a step back,
// however it happened (a Back key, or the browser's own), so the list shrinks again.

import { useEffect, useState } from "react";

const KEY = "puttlandia_trail_v1";
const MAX = 20;
const SKIP = /^\/(play|login|register|forgot-password|reset-password|mfa)(\/|$)/;

const pathOf = (href) => String(href || "").split(/[?#]/)[0] || "/";
// An address in the game: a path from the root, never "//host" or "/\\host", which a browser reads as another site.
export const isPlace = (href) => typeof href === "string" && /^\/(?![\\/])/.test(href) && !SKIP.test(pathOf(href));

export function cleanTrail(raw) {
  return (Array.isArray(raw) ? raw : []).filter((href) => isPlace(href) && href.length <= 300).slice(-MAX);
}

// The list after visiting `href`. Pure.
export function visit(trail, href) {
  if (!isPlace(href)) return trail;
  const list = cleanTrail(trail);
  const last = list[list.length - 1];
  if (last === href) return list;
  if (list.length >= 2 && list[list.length - 2] === href) return list.slice(0, -1);
  if (last && pathOf(last) === pathOf(href)) return [...list.slice(0, -1), href];
  // Back at a place visited earlier, by any door (the shop's own "Back to town" link, a building's button, the map):
  // the trail is cut back to it, so it never loops. Without this, Puttington -> Pro Shop -> (a link to) Puttington
  // made Back from Puttington go into the Pro Shop, and never reach the menu (owner, 2026-11-22).
  const earlier = list.findIndex((place) => pathOf(place) === pathOf(href));
  if (earlier >= 0) return [...list.slice(0, earlier), href];
  return [...list, href].slice(-MAX);
}

// Where Back goes from `here`: the place before it, or null when there is none (the first screen of the visit).
export function placeBefore(trail, here) {
  const list = cleanTrail(trail);
  const path = pathOf(here);
  let end = list.length;
  // The place itself (and any earlier address of it at the top) is not where Back goes; on a hole, the last place is.
  if (isPlace(here)) while (end > 0 && pathOf(list[end - 1]) === path) end -= 1;
  return end > 0 ? list[end - 1] : null;
}

function read() {
  try {
    return cleanTrail(JSON.parse(window.sessionStorage.getItem(KEY) || "[]"));
  } catch {
    return [];
  }
}

function write(list) {
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Not kept: Back falls back to each screen's usual place.
  }
}

export function noteVisit(href) {
  if (typeof window === "undefined") return;
  write(visit(read(), href));
}

export function backHref(here) {
  if (typeof window === "undefined") return null;
  return placeBefore(read(), here);
}

// An address as a router destination: { to, search }.
export function splitHref(href) {
  const [path, query = ""] = String(href).split("#")[0].split("?");
  const search = Object.fromEntries(new URLSearchParams(query));
  return { to: path || "/", search: Object.keys(search).length ? search : undefined };
}

// Where the player came from before this screen, as { to, search }, or null: read in the browser after the page is
// up (the server knows nothing of the visit). For a hole whose mode has no place of its own to go back to.
export function useCameFrom() {
  const [from, setFrom] = useState(null);
  useEffect(() => {
    const href = backHref(window.location.pathname + window.location.search);
    if (href) setFrom(splitHref(href));
  }, []);
  return from;
}
