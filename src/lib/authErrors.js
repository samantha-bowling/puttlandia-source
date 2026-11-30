import { t } from "@/lib/i18n";

// What a sign-in screen says when something goes wrong. The server's own words never reach the player: they are written
// for developers, and could say more than a sign-in screen should. `fallback` is the string key for this screen.
export function authErrorText(err, fallback, lang) {
  if (err?.status === 429) return t("authErrBusy", lang);
  if (err?.status === undefined || err?.status === 0 || err?.status >= 500) return t("authErrNetwork", lang);
  return t(fallback, lang);
}
