// Offers from an optional layer: lines a layer asks someone to say next (speak's `offers`, src/dialogue/engine.js).
// A shared service, like src/lib/activities.js: the layer hands over a source that gives its offers when asked, and
// every screen where people talk adds them to its own when it calls speak. With no layer, there are none.
//
//   setOfferSource("rpg", () => [{ id, to, text, source }])   a layer's offers, worked out when someone is tapped
//   layerOffers()                                              every layer's offers now, in the order they were set
//
// A source is asked at the moment of the tap, so its offers are always for the day, the language and the progress as
// they are then. A source that throws is skipped. The screen reports what was said (town.talked, with the offer's id),
// and the layer moves its own progress on from that fact.

const sources = new Map();

export function setOfferSource(source, give) {
  if (typeof give === "function") sources.set(source, give);
  else sources.delete(source);
  return () => {
    if (sources.get(source) === give) sources.delete(source);
  };
}

// An offer marked `low` is said only when nobody has anything else for that person: it goes after every other offer
// (a cool person's curt hello never stands in for a quest's line).
export function layerOffers() {
  const out = [];
  const low = [];
  for (const [source, give] of sources) {
    try {
      for (const offer of give() || []) if (offer && offer.id && offer.to && (offer.text || offer.key)) (offer.low ? low : out).push({ source, ...offer });
    } catch (error) {
      if (typeof console !== "undefined") console.error(`Offers from "${source}" could not be read`, error);
    }
  }
  return [...out, ...low];
}
