// The ad slots Puttlandia has. A slot is a place an ad can appear, never a provider: adapters (./adapters) fill
// slots, and nothing outside this folder knows which provider that is.
//
// `sizes` are IAB sizes by viewport class. `face` is the sign face in world units (width, height) for a "sign"
// slot; the ad is scaled to fit inside it without ever being stretched.

export const AD_SLOTS = Object.freeze({
  "road-sign-1": { id: "road-sign-1", kind: "sign", sizes: { desktop: [[970, 250]], phone: [[320, 100]] }, face: [14, 3.6] },
  "road-sign-2": { id: "road-sign-2", kind: "sign", sizes: { any: [[300, 250]] }, face: [6, 5] },
  "gazette-classifieds": { id: "gazette-classifieds", kind: "panel", sizes: { any: [[300, 250]] } },
});

export const SIGN_SLOT_IDS = Object.freeze(Object.values(AD_SLOTS).filter((slot) => slot.kind === "sign").map((slot) => slot.id));

export const PHONE_MAX_WIDTH = 640;

// The creative size to request for a slot at this viewport width.
export function sizeFor(slot, viewportWidth) {
  const phone = viewportWidth <= PHONE_MAX_WIDTH;
  const list = slot.sizes.any || (phone ? slot.sizes.phone : slot.sizes.desktop) || slot.sizes.desktop || slot.sizes.phone;
  return list[0];
}
