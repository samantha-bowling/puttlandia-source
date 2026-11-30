// Looking up words: t() and tf() find a key in strings.js, in the player's language. The game's data lives in
// src/lib/game-data/ (the economy, the calendar, obstacles, cosmetics, stamps).
//
// No emoji in this file. Anything that needs a picture names an icon (see src/components/game/icons.jsx).

import { LANGUAGES, TRANSLATIONS } from "@/lib/strings";

export { LANGUAGES, TRANSLATIONS };

// tests/golden-holes.test.js is never edited, and it reads these two from here: kept for it alone. Everything
// else imports them from src/lib/game-data/calendar.js.
export { REMIX_MODES, getDeterministicCalendar } from "@/lib/game-data/calendar";

export function t(key, lang = "en") {
  return TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key] || key;
}

// t() with {placeholder} substitution, e.g. tf("parN", lang, { n: 3 }).
export function tf(key, lang = "en", vars = {}) {
  return t(key, lang).replace(/\{(\w+)\}/g, (match, name) => (name in vars ? String(vars[name]) : match));
}

// "1 stroke" / "4 strokes", "1 day" / "3 days".
export function strokesText(n, lang = "en") {
  return n === 1 ? t("strokesOne", lang) : tf("strokesMany", lang, { n });
}

export function daysText(n, lang = "en") {
  return n === 1 ? t("daysOne", lang) : tf("daysMany", lang, { n });
}

// The locale for written dates. Every language the game has writes its dates in British English: "putt" (Decree) is
// not a locale tag, and toLocaleDateString("putt") throws (milestone 5 final review, M5F-01).
export const dateLocale = () => "en-GB";
