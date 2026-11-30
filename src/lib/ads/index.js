import { createHouseAdapter } from "./adapters/house";
import { createNitroAdapter } from "./adapters/nitro";

// Builds the adapter for a resolved config. Provider choice stops here.
export function adapterFor(config, text) {
  if (!config.enabled) return null;
  if (config.provider === "nitro") return createNitroAdapter({ siteId: config.siteId });
  return createHouseAdapter(text);
}

export { AD_SLOTS, SIGN_SLOT_IDS, sizeFor } from "./slots";
export { pinAd, containScale, PIN_LIMITS } from "./pin";
export { placeBillboards } from "./placement";
export { createAdGovernor } from "./governor";
export { resolveAdsConfig, ADS_OFF } from "./flag";
export { readAdsConfig, useAdsConfig } from "@/lib/flags";
