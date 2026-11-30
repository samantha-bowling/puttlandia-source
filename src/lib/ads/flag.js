// The ads feature flag. Everything about ads is off unless this says otherwise: no sign meshes in the world,
// no panel in the Gazette, no provider script. That is what keeps the world free of blank signs.
//
// This file is the rule, and pure. Reading it once per page load, with the game's other flags, is src/lib/flags.js
// (`readAdsConfig`, `useAdsConfig`).
//
//   VITE_ADS=off | house | nitro   build-time switch. Unset means off.
//   VITE_NITRO_SITE_ID=...         the publisher's Nitro site id; "nitro" without it falls back to "house".
//   ?ads=house                     preview in any build: house art only. The URL can never turn on a real provider.

export const ADS_OFF = Object.freeze({ enabled: false, provider: "off", siteId: "" });

const PROVIDERS = new Set(["off", "house", "nitro"]);

// Pure: works out the config from the pieces, so tests need no browser.
export function resolveAdsConfig({ search = "", env = {} } = {}) {
  const wanted = String(env.VITE_ADS || "off").toLowerCase();
  let provider = PROVIDERS.has(wanted) ? wanted : "off";
  const siteId = String(env.VITE_NITRO_SITE_ID || "").trim();
  if (provider === "nitro" && !siteId) provider = "house";
  if (provider === "off") {
    const preview = new URLSearchParams(search).get("ads");
    if (preview === "house") provider = "house";
  }
  if (provider === "off") return ADS_OFF;
  return Object.freeze({ enabled: true, provider, siteId: provider === "nitro" ? siteId : "" });
}
