// What the Home & Garden counter shows for a piece it sells (owner, 2026-11-23: the store shows 3D renders): the
// Polyfork model and the knobs to draw it with, live on a ModelStage (src/components/game/ModelStage.jsx), in the very
// colourway or tint it sells in. PURE: a shop piece in, a preview out.
//
//   { kind: "model", asset, params, odd?, surface?, crop? }
//                                                   a furnishing (its colourway, and its tinted part's colour), a seed
//                                                   (the plant grown, ripe, in the packet's colourway), an Odd Seed
//                                                   (the same, `odd` its festival's season, for the packet's ribbon);
//                                                   `crop`: a plant's vegetables (src/game/crop-dress.js)
//   { kind: "accessory", colors, asset?, params? }  a companion's accessory: the owner's wear model in its colours
//                                                   (src/game/wear-kinds.js, owner 2026-11-30); `colors` the drawn
//                                                   stand-in until it arrives, and for one with no model
//   { kind: "surprise", outcomes: [{ asset, params, odd, only }] }
//                                                   a Ministry Surprise: a sealed packet. Its outcomes are listed, the
//                                                   plants plainly and the Odd Seeds as silhouettes, so the whimsy stays
//                                                   a surprise until it comes up
//                                                   `surface`: the month's one finished piece's finish, drawn on
//                                                   the ModelStage (src/game/surface.js)
//   null                                            anything else

import { TONICS } from "@/game/tonic-list";
import { HOME_PIECES, PLANTS, plantParams } from "@/game/home-layout";
import { ODD_SEASONS, TINTS } from "@/economy/home-garden";
import { cropOf } from "@/game/crop-dress";
import { wearPreview } from "@/game/wear-kinds";

const RIPE_FROM = "2026-01-01";
const later = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

// A plant grown and ripe in a colourway: what its packet shows.
// `treat`: tonics it was tended with (src/game/tonic-list.js), shown as they come up once it is ripe.
export function grownPreview(plant, colorway, treat = null, past = 0) {
  const spec = PLANTS[plant];
  if (!spec) return null;
  const spot = { plant, day: RIPE_FROM, ...(colorway ? { colorway } : {}), ...(Array.isArray(treat) && treat.length ? { treat } : {}) };
  // `past`: days since ripe, for a vegetable shown grown on (the Almanac's, a tonic's picture).
  const day = later(RIPE_FROM, spec.days + Math.max(0, Math.round(past) || 0));
  const params = plantParams(spot, day);
  // A plant that carries its vegetables shows them, as on its first ripe day (src/game/crop-dress.js).
  const crop = cropOf(spot, day, "preview");
  return { kind: "model", asset: spec.asset, params, ...(crop ? { crop } : {}), ...(Object.hasOwn(ODD_SEASONS, plant) ? { odd: ODD_SEASONS[plant] } : {}) };
}

// A garden tonic's picture (the counter, phase 4c): what it does, on a vegetable it suits a week on.
const TONIC_PLANT = Object.freeze({
  tiny: "chilli", squash: "carrot", stretch: "marrow", wobble: "eggplant", spin: "broccoli", shy: "chilli", hop: "carrot", music: "eggplant",
  paint: "eggplant", midnight: "carrot", sunset: "chilli", inside: "carrot", stripes: "carrot", prism: "eggplant", polka: "marrow", marble: "broccoli",
  choc: "carrot", pearl: "eggplant", face: "marrow", moustache: "marrow", sleepy: "marrow", sing: "broccoli", float: "broccoli", glitter: "eggplant",
  glazed: "eggplant", velvet: "chilli", glow: "chilli", frosted: "broccoli",
});
export const tonicPlant = (id) => TONICS[id]?.only || TONIC_PLANT[id] || "eggplant";
export function tonicPreview(id) {
  return TONICS[id] ? grownPreview(tonicPlant(id), null, [id], 7) : null;
}

export function homePreview(piece) {
  if (!piece || typeof piece !== "object") return null;
  if (piece.kind === "tonic") return tonicPreview(piece.base);
  if (piece.kind === "seed" && piece.surprise) {
    const outcomes = [...(piece.pool || []).map((p) => ({ ...p, only: false })), ...(piece.only || []).map((p) => ({ ...p, only: true }))]
      .map((p) => {
        const grown = grownPreview(p.plant, p.colorway);
        return grown ? { asset: grown.asset, params: grown.params, ...(grown.crop ? { crop: grown.crop } : {}), odd: Object.hasOwn(ODD_SEASONS, p.plant), only: p.only, plant: p.plant } : null;
      })
      .filter(Boolean);
    return { kind: "surprise", outcomes };
  }
  const surface = piece.surface ? { surface: piece.surface } : {};
  if (piece.kind === "seed") {
    const grown = grownPreview(piece.base, piece.colorway);
    return grown ? { ...grown, ...surface } : null;
  }
  if (piece.kind === "accessory") {
    if (!Array.isArray(piece.colors)) return null;
    const model = wearPreview(piece.base, piece.colors);
    return { kind: "accessory", colors: [...piece.colors], ...(model || {}) };
  }
  if (piece.kind === "furnishing") {
    const spec = HOME_PIECES[piece.base];
    const asset = spec?.asset || spec?.parts?.[0]?.asset;
    if (!asset) return null;
    const tint = piece.tint && TINTS[piece.base]?.zone === piece.tint ? { [piece.tint]: piece.color } : {};
    return { kind: "model", asset, params: { ...(spec.params || {}), ...(piece.colorway ? { colorway: piece.colorway } : {}), ...tint }, ...surface };
  }
  return null;
}

// A champion's seed (src/economy/odd-seeds.js): the Odd Seed grown, in the band its festival was won with.
export function championPreview(plant, band) {
  const grown = grownPreview(plant);
  return grown ? { ...grown, surface: band } : null;
}

// The seed packet a seed sells in (the owner's model, docs/models/brief-home-garden.md, 2026-11-23): one model in four
// looks, `style` and `colorway`, with the plant and its name drawn on `front-face` (and the festival on `ribbon-face`, the
// question mark on `seal-face`). Until public/models/seed-packet.mjs lands, the ModelStage keeps its drawn stand-in.
export const SEED_PACKET = "own-seed-packet";
export function packetPreview(piece, { band = null } = {}) {
  if (piece?.kind !== "seed") return null;
  if (piece.surprise) return { asset: SEED_PACKET, params: { style: "surprise", colorway: "night" } };
  if (band) return { asset: SEED_PACKET, params: { style: "champion", colorway: "ministry" }, surface: band };
  if (Object.hasOwn(ODD_SEASONS, piece.base)) return { asset: SEED_PACKET, params: { style: "odd", colorway: "festival" }, ...(piece.surface ? { surface: piece.surface } : {}) };
  return { asset: SEED_PACKET, params: { style: "plain", colorway: "kraft" }, ...(piece.surface ? { surface: piece.surface } : {}) };
}

// A Surprise's outcomes as the counter lists them: each plant once (with how many looks of it there are, so two
// colourways of broccoli are not two "Broccoli"), the Surprise-only ones apart, and each Odd Seed on its own, kept secret.
export function surpriseChoices(piece) {
  const view = homePreview(piece);
  if (view?.kind !== "surprise") return [];
  const out = [];
  for (const o of view.outcomes) {
    if (o.odd) {
      out.push({ ...o, looks: 1 });
      continue;
    }
    const same = out.find((x) => !x.odd && x.plant === o.plant && x.only === o.only);
    if (same) same.looks += 1;
    else out.push({ ...o, looks: 1 });
  }
  return out;
}
