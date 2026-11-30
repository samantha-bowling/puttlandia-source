// The Nitro (Overwolf) adapter. UNVERIFIED against a live account: the script URL shape, createAd options and
// removeAd are taken from the public docs (https://nitropay.com/docs) and must be checked once the site is approved.
// Nitro's script has to load from Nitro's own host (no bundling, self-hosting or proxying), so this injects a
// <script> tag at runtime, only when the flag says "nitro". If anything fails, the caller falls back to house art.

const SCRIPT_BASE = "https://s.nitropay.com/ads-";

let scriptPromise = null;

function loadScript(siteId) {
  if (scriptPromise) return scriptPromise;
  scriptPromise = new Promise((resolve) => {
    if (typeof document === "undefined" || !siteId) return resolve(false);
    const script = document.createElement("script");
    script.async = true;
    script.dataset.cfasync = "false";
    script.src = `${SCRIPT_BASE}${encodeURIComponent(siteId)}.js`;
    script.onload = () => resolve(typeof window.nitroAds?.createAd === "function");
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });
  return scriptPromise;
}

export function createNitroAdapter({ siteId }) {
  let counter = 0;
  return {
    id: "nitro",
    ready: () => loadScript(siteId),
    mount(el, slot, size) {
      const api = window.nitroAds;
      if (typeof api?.createAd !== "function") return null;
      counter += 1;
      const adId = `ad-${slot.id}-${counter}`;
      el.textContent = "";
      el.style.width = `${size[0]}px`;
      el.style.height = `${size[1]}px`;
      el.id = adId;
      try {
        api.createAd(adId, { sizes: [size], report: { enabled: true, wording: "Report Ad", position: "top-right" } });
      } catch {
        return null;
      }
      return { slotId: slot.id, adId };
    },
    unmount(el, handle) {
      try {
        if (handle?.adId && typeof window.nitroAds?.removeAd === "function") window.nitroAds.removeAd(handle.adId);
      } catch {
        // A failed removal leaves nothing the player can see.
      }
      el.textContent = "";
    },
  };
}
