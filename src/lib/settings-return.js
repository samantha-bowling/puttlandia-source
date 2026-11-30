// Back to Settings (owner, 2026-11-16): a page opened from the Settings sheet (the Account, the handbook, the terms,
// the privacy notice, the credits) goes back to the screen Settings was open over, with Settings open again.
//
// Settings is a sheet over a screen, not a page, so going back to it is going back to that screen and opening it.
// When a Settings link is followed, a note says which page it opened and over which screen (`leaveSettingsFor`).
// The note follows the player (`noteSettingsRoute`, on every move): on the page it is marked seen; back on the screen
// after that, Settings opens again and the note is spent (`takeSettingsReturn`); anywhere else it is dropped, so
// Settings never springs open later out of the blue. Either Back works, the game's or the browser's. Kept for the
// tab (`puttlandia_settings_return_v1` in sessionStorage).

import { useEffect } from "react";
import { useRouterState } from "@tanstack/react-router";

const KEY = "puttlandia_settings_return_v1";

export const SETTINGS_PAGES = ["/account", "/handbook", "/terms", "/privacy", "/credits"];

const pathOf = (href) => String(href || "").split(/[?#]/)[0] || "/";

// The note after moving to `path`. Pure: null drops it.
export function afterMove(note, path) {
  if (!note) return null;
  if (path === note.page) return { ...note, seen: true };
  if (path === note.host) return note;
  return null;
}

// Whether Settings opens on arriving at `path` with `note`. Pure.
export function opensSettings(note, path) {
  return Boolean(note && note.seen && note.host === path);
}

function read() {
  try {
    const note = JSON.parse(window.sessionStorage.getItem(KEY) || "null");
    return note && SETTINGS_PAGES.includes(note.page) && typeof note.host === "string" && note.host.startsWith("/") ? note : null;
  } catch {
    return null;
  }
}

function write(note) {
  try {
    if (note) window.sessionStorage.setItem(KEY, JSON.stringify(note));
    else window.sessionStorage.removeItem(KEY);
  } catch {
    // Not kept: Back goes to the screen, without Settings.
  }
}

// A Settings link to `page` was followed from the screen at `here` (an address or a path).
export function leaveSettingsFor(page, here) {
  if (typeof window === "undefined" || !SETTINGS_PAGES.includes(page)) return;
  write({ page, host: pathOf(here ?? window.location.pathname), seen: false });
}

export function noteSettingsRoute(href) {
  if (typeof window === "undefined") return;
  const note = read();
  if (note) write(afterMove(note, pathOf(href)));
}

// For a screen Settings opens over: true once, when the player has come back from a Settings page.
export function takeSettingsReturn(path) {
  if (typeof window === "undefined") return false;
  const note = read();
  if (!opensSettings(note, path)) return false;
  write(null);
  return true;
}

// On a screen Settings opens over: opens it again (`open(true)`) when the player comes back from a Settings page.
export function useSettingsReturn(open) {
  const path = useRouterState({ select: (state) => state.location.pathname });
  useEffect(() => {
    if (takeSettingsReturn(path)) open(true);
  }, [path, open]);
}
