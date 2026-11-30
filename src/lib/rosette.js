// The rosette, everywhere it is shown (2026-11-22): the owner's model (models/props/prize-rosette.mjs, pinned) in British
// show colours from the game's palette. The garden's Rosette Board pins it (src/game/keepsake-dress.js); the screens show pictures of
// it (public/rosettes, rendered by scripts/model-pictures.mjs) with the place written on its plain middle
// (src/rpg/ui/Rosette.jsx). Imports nothing, so the script, the garden and the screens all take it from here.

// British show colours (the owner, 2026-11-22, option b), each from the game's palette (src/design/tokens.js), not the
// model's own hex: First airmail blue (`pen`), Second red (`popDeep`), Third gold, Highly Commended turf green, Best in
// Show gold ringed in ink with a gilt middle (so it is never a Third: a Third is ringed in deeper gold, its middle
// paper). The place is always written on the middle as well, so colour never carries it alone.
export const PLACE_COLOURS = Object.freeze({ first: "#2A3F8F", second: "#CC2A5C", third: "#FFC533", commended: "#12B886", best: "#FFC533" });
export const ROSETTE_PLACES = Object.freeze(["first", "second", "third", "commended", "best"]);
const INK = "#1F1B4D";
const GOLD = "#FFC533";
const LOOKS = Object.freeze({
  first: { ring: "#2A3F8F", outer: INK, button: GOLD },
  second: { ring: "#CC2A5C", outer: "#7A2430", button: GOLD },
  third: { ring: GOLD, outer: "#D99700", button: "#FFF8E7" },
  commended: { ring: "#12B886", outer: "#087A56", button: GOLD },
  best: { ring: GOLD, outer: INK, button: "#F2D785" },
});

export const ROSETTE_ASSET = "own-prize-rosette";
// The model's knobs for a place: its ribbon, the pleats behind it, the ring round its plain middle, and tails in the
// ribbon's colour.
export function rosetteLook(place) {
  const look = LOOKS[place] || LOOKS.commended;
  return { form: "pinned", ...look, tails: look.ring };
}

// Its measures, in metres: the disc's middle 0.22 up, the plain middle (`centre-face`) 0.07 across.
export const ROSETTE_MIDDLE = 0.22;
export const ROSETTE_FACE = 0.07;
// How its pictures are framed: straight on, in the model's metres. Where the middle falls in a picture, as shares of
// its width and height from the top left, and the picture's height for its width.
export const ROSETTE_FRAME = Object.freeze({ x0: -0.105, x1: 0.105, y0: -0.005, y1: 0.325 });
const FW = ROSETTE_FRAME.x1 - ROSETTE_FRAME.x0;
const FH = ROSETTE_FRAME.y1 - ROSETTE_FRAME.y0;
export const ROSETTE_PICTURE = Object.freeze({ ratio: FH / FW, middleX: -ROSETTE_FRAME.x0 / FW, middleY: (ROSETTE_FRAME.y1 - ROSETTE_MIDDLE) / FH, face: ROSETTE_FACE / FW });
