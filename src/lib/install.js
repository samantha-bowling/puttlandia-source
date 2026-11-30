// Putting Puttlandia on the home screen, so it opens full screen with its own icon (the manifest is
// public/manifest.webmanifest). A daily game is played most when it is one tap away.
//
// Browsers differ:
//   - Chrome and Edge on Android offer their own install prompt; the page may hold on to it
//     (`beforeinstallprompt`) and show it from a button.
//   - iPhone and iPad have no prompt at all: the player taps Share, then Add to Home Screen.
//   - Anywhere else, the browser's own menu has it, if it has it at all.
// The card that offers it (`HomeScreenCard` on the Account screen) shows once the player has come back on a second
// day, never once the game is already installed, and never again after "Not now".
import { useEffect, useState } from "react";

const DISMISSED_KEY = "puttlandia_install_dismissed";

let deferred = null; // the browser's install prompt, kept for the button
const listeners = new Set();

// Listening from the first page load: the prompt can arrive before the passport is ever opened.
export function listenForInstallPrompt() {
  if (typeof window === "undefined") return () => {};
  const onPrompt = (event) => {
    event.preventDefault();
    deferred = event;
    listeners.forEach((fn) => fn());
  };
  const onInstalled = () => {
    deferred = null;
    listeners.forEach((fn) => fn());
  };
  window.addEventListener("beforeinstallprompt", onPrompt);
  window.addEventListener("appinstalled", onInstalled);
  return () => {
    window.removeEventListener("beforeinstallprompt", onPrompt);
    window.removeEventListener("appinstalled", onInstalled);
  };
}

export function isInstalled() {
  if (typeof window === "undefined") return false;
  return Boolean(window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone);
}

// iPhone, iPod, or an iPad (which says it is a Mac, but has a touch screen).
export function isApple(navigatorLike = typeof navigator === "undefined" ? null : navigator) {
  if (!navigatorLike) return false;
  const ua = navigatorLike.userAgent || "";
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && (navigatorLike.maxTouchPoints || 0) > 1);
}

// How to offer it here: "prompt" (a button that opens the browser's prompt), "apple" (the two steps),
// "menu" (point at the browser's menu), or null (installed, dismissed, not yet a regular, not a phone).
export function installOffer({ installed, dismissed, daysPlayed, apple, hasPrompt, touch }) {
  if (installed || dismissed || daysPlayed < 2) return null;
  if (hasPrompt) return "prompt";
  if (apple) return "apple";
  return touch ? "menu" : null;
}

export function useInstallOffer(daysPlayed) {
  const [, setTick] = useState(0);
  const [dismissed, setDismissed] = useState(true);
  const [client, setClient] = useState(null);
  useEffect(() => {
    try {
      setDismissed(window.localStorage.getItem(DISMISSED_KEY) === "1");
    } catch {
      setDismissed(false);
    }
    setClient({ installed: isInstalled(), apple: isApple(), touch: Boolean(window.matchMedia?.("(pointer: coarse)").matches) });
    const fn = () => setTick((n) => n + 1);
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);
  const offer = client ? installOffer({ ...client, dismissed, daysPlayed, hasPrompt: Boolean(deferred) }) : null;
  return {
    offer,
    async install() {
      if (!deferred) return;
      const prompt = deferred;
      deferred = null;
      try {
        await prompt.prompt();
        await prompt.userChoice;
      } catch {
        // The browser said no; the card stays for another day.
      }
      listeners.forEach((fn) => fn());
    },
    dismiss() {
      try {
        window.localStorage.setItem(DISMISSED_KEY, "1");
      } catch {
        // Not saved: it is hidden for this visit only.
      }
      setDismissed(true);
    },
  };
}
