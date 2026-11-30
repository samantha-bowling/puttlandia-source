// Part of the world map's engine (src/game/overworld.js), which wires the parts together. Plain data and
// arithmetic, no three.js: the map's scales, what may be scattered or dress a green from a kit, a kit's water,
// and the models of the Border Crossing and the roadside.
import { MAP_SCALE } from "@/lib/world";
import { GREEN_RADIUS } from "../overworld-ground";

export const TAU = Math.PI * 2;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const shortest = (angle) => {
  let a = angle % TAU;
  if (a > Math.PI) a -= TAU;
  if (a < -Math.PI) a += TAU;
  return a;
};

// The map's scenery is drawn MAP_SCALE (2) times larger than life, the car CAR_SCALE times: a market stall
// beside a green is about the hatchback's size, a village house is a house to it.
export const S = MAP_SCALE;
export const PROP_SCALE = 1.5 * S;
// Hazard's plaque at the Mere (the owner's plaque-post), its height in PROP_SCALE: the plaque's top. Its post runs to
// about 0.72 of that, under the sloped plaque (models/props/ministry-props.mjs).
export const PLAQUE_HEIGHT = 1.7;
// How far a province's scatter runs on into a next-door province's block.
export const SCATTER_SPILL = 14 * S;
// Which of Puttington's Big Loop attractions stand on the map's Puttington (only the compact ones fit).
export const MAP_ATTRACTIONS = ["windmill", "duck", "rocket", "donut", "pineapple", "gnome", "mushrooms", "hotdog", "snail"];
// The greens are drawn a little larger (GREEN_RADIUS): their pole, pennant and cup grow with them.
export const GREEN_K = GREEN_RADIUS / 4.4;
export const CAR_RADIUS = 2.4;
// How near Puttington's gate the car has to be for the town's card to come up.
export const NEAR_TOWN = 11;

// What may be scattered over a province from its kit: things that grow or lie about, by the name of the part.
export const SCATTER_TREE = /(^|-)(tree|palm|pine|cactus|oak|maple|birch|plum|apple|fir|spruce|willow|cedar)(-|$)/;
export const SCATTER_LOW = /(^|-)(bush|shrub|fern|rock|rocks|boulder|stump|log|hay|haystack|bale|coral|mushroom|tuft)(-|$)/;
export const SCATTER_NOT = /(^|-)(blob|terrain|viaduct|ring|swing|roots|planter|bed|crop|spire|cluster|campfire|reef|pile|stack|sapling|dead)(-|$)/;
// Buildings and furniture are never scattered over the country, whatever nature word their name has in it (a porch
// LOG cabin, a hearth LOG bench): a province's cabins stand in its place, not in a field.
export const NOT_LOOSE = /(^|-)(cabin|cottage|house|townhouse|farmhouse|teahouse|hut|shed|barn|bathhouse|kiosk|stand|shop|tower|hall|lodge|chalet|bench|bungalow|villa|tent|conservatory|greenhouse|flowerpot)(-|$)/;
// Nor is anyone's home set beside a green (a kiosk, a shelter or a bench may be: that is what dresses one).
export const HOMES = /(^|-)(cabin|cottage|house|townhouse|farmhouse|hut|shed|barn|bathhouse|lodge|chalet|bungalow|villa|flowerpot|conservatory|greenhouse)(-|$)/;
// What may dress a green from its province's kit: loose things a person might have put there. Not pieces of
// something longer (a run of fence, a tile of road), and nothing that is out of keeping with a game of golf:
// no graves, no weapons, nothing sacred, nothing from a bar.
export const DRESS_NOT = /(^|-)(run|tile|track|tracks|points|crossing|corridor|wall|kerb|stair|stairs|step|steps|deck|pier|dock|bridge|ramp|pad|decal|line|drape|string|wreath|cobweb|blob|terrain|water|path|trail|strip|section|railing|gangplank|plume|cloud|bed|vine|pads|pebbles|cap|tube|bay|module|footbridge|mouth|branch|raft|window|hanging|ladder|chimney|wheelie|cutout|inflatable|roof|gate|stable)(-|$)/;
export const DRESS_TONE = /(grave|headstone|mausoleum|coffin|hearse|skeleton|cemeter|angel|zombie|corpse|cannon|gun|weapon|sword|whiskey|poker|saloon|spittoon|bar-counter|back-bar|wanted|jail|undertaker|church|chapel|shrine|altar|moai|ahu|tomb|crypt|gallows|axe|trap|spider|witch|cauldron|ghost|wreck|net|reactor|outhouse|toilet|sea-stack|first-aid|stretcher|medical|hvac)/;

// A kit's own water (its sheet of sea, its lagoon), by the name of the part or the mesh. A province no longer
// stands in a lake: the kit's water is taken out, and only a pond that the kit's ground holds inside it is
// kept, as the map's own water. The rule lives in ../kit-water.js, shared with the hole's terrain slice.
export { WATER_KEY } from "../kit-water";
// Things that float or stand in water, and so would be left high and dry where a kit's sea is now land.
export const AFLOAT_KEY = /(^|-)(boat|ship|sloop|galleon|schooner|canoe|kayak|rowboat|dinghy|buoy|raft|pier|dock|jetty|wharf|pontoon|gangplank|lilypad|lily|seaweed|kelp)(-|$)/;

// Roadside Americana (https://polyfork.dev/kit/roadside-americana-50d40c): what stands along the roads
// between provinces. Where each thing stands is the ground's (`roadside` in ./overworld-ground.js); this says
// which model, how big, and, for a stop, how its pieces are laid out round its middle. Pieces are in metres
// at the map's scale, with +z towards the road; `solid` pieces stop the car. Nothing here is a weapon, a
// uniform or anything sacred: the kit's patrol car and officer, and its desert plants (they belong to one
// province's look), are left out on purpose.
// The Border Crossing's buildings: the same models the town and the key art already use, in the game's colours.
export const BORDER_MODELS = {
  booth: { asset: "ticket-booth-d127f8", height: 2.8, params: { colorway: "pale-lid", block: "#FFF8E7", coping: "#1F1B4D", plinth: "#FFF8E7", precast: "#FFF8E7", sign: "#FFC533", blind: "#1F1B4D" } },
  legation: { asset: "village-gatehouse-181a9e", width: 9, params: { colorway: "red-shingle", gateState: "wide", plaster: "#FFF8E7", shingle: "#1F1B4D", timber: "#1F1B4D" } },
  flag: { asset: "flagpole-7b7806", height: 6.4, params: { colorway: "painted-cream", flag: "flown" } },
  // The spare bicycle by the gatehouse, and its sign (docs/design/m4-volume-one.md 8.3): everyone's, on the Legation's
  // left. Its words are the Legation's card's (legationSpareSign). The second, mended bicycle and Peregrine stand on its
  // right only in a player's own view (src/lib/border-view.js). Places are in metres from the gatehouse's middle.
  spare: { asset: "city-bicycle-5b67d1", width: 1.8, params: { colorway: "post-red" }, at: { x: -4.4, z: 3.4, yaw: 0.35 } },
  spareSign: { asset: "signpost-0bf523", height: 1.3, params: { colorway: "weathered-oak", boards: 1 }, at: { x: -3.1, z: 4.1, yaw: -0.2 } },
  mended: { asset: "flower-bicycle-284d0e", width: 1.8, at: { x: 4.2, z: 3.6, yaw: -0.4 } },
  peregrine: { asset: "hiker-3d1a41", height: 1.75, at: { x: 3.2, z: 4.4, yaw: 0.2 } },
};

export const ROADSIDE = {
  signs: {
    mileage: { asset: "mileage-sign-post-823c56", height: 3.2, color: "#2F7D4F" },
    shield: { asset: "route-shield-sign-462947", height: 2.6, color: "#1F4FA8" },
    speed: { asset: "speed-limit-sign-1c55a2", height: 2.6, color: "#FFF8E7" },
    billboard: { asset: "roadside-billboard-c3c053", width: 8.5, color: "#FFC533" },
  },
  rests: {
    diner: [
      { asset: "streamline-diner-car-de9777", x: 0, z: -2, width: 13, solid: 4.2, color: "#C9D3DC" },
      { asset: "pay-phone-booth-b8a1db", x: 7.6, z: 3, height: 2.6, solid: 0.9, color: "#F0527A" },
      { asset: "soda-vending-machine-4a5347", x: -7.4, z: 2.4, height: 2.2, solid: 0.9, color: "#E2483D" },
      { asset: "ice-chest-83c9ed", x: -5.8, z: 3.6, width: 1.1, color: "#4C8BD6" },
    ],
    "filling-station": [
      { asset: "pump-island-canopy-c3aa62", x: 0, z: 1, width: 9, color: "#F7F5EF" },
      { asset: "globe-gas-pump-b8e80d", x: -1.6, z: 1, height: 2.3, solid: 0.7, color: "#E2483D" },
      { asset: "globe-gas-pump-b8e80d", x: 1.6, z: 1, height: 2.3, solid: 0.7, color: "#E2483D" },
      { asset: "service-bay-garage-aaf8e0", x: 0, z: -7, width: 8.5, solid: 4, color: "#F7F5EF" },
      { asset: "price-sign-pylon-0305a8", x: 7.6, z: 5, height: 6.5, solid: 0.8, color: "#FFC533" },
      { asset: "tyre-stack-ad4692", x: -6.6, z: -3.2, width: 1.3, solid: 0.8, color: "#2B2B2B" },
      { asset: "oil-can-rack-f68976", x: -4.9, z: -4.1, width: 1.6, color: "#3E7CB1" },
      { asset: "air-and-water-post-44487a", x: 5, z: 3.6, height: 1.6, color: "#E2483D" },
    ],
    motel: [
      { asset: "motel-office-104c3a", x: -3.4, z: -4.2, width: 8, solid: 4, color: "#FFE3A3" },
      { asset: "motel-neon-sign-bde547", x: 5.6, z: 5, height: 6, solid: 0.9, color: "#F0527A" },
      { asset: "kidney-pool-605197", x: 5.4, z: -4.6, width: 6, color: "#4CC3C7" },
      { asset: "pool-lounger-9c6e46", x: 9.2, z: -4.2, width: 2, yaw: -1.57, color: "#FFF8E7" },
      { asset: "motel-ice-machine-e691e8", x: 1.2, z: -6.4, height: 1.9, color: "#C9D3DC" },
      { asset: "motel-shell-chair-8a22f6", x: -6.6, z: 0.6, width: 0.8, color: "#7FC8A9" },
      { asset: "motel-shell-chair-8a22f6", x: -5.2, z: 0.8, width: 0.8, color: "#F0527A" },
    ],
    "water-tower": [
      { asset: "water-tower-7eb7ec", x: 0, z: -1.5, height: 14, solid: 2.6, color: "#C9D3DC" },
      { asset: "ice-chest-83c9ed", x: 3.6, z: 3, width: 1.1, color: "#4C8BD6" },
    ],
    "fruit-stand": [
      { asset: "fruit-stand-4cc7d7", x: 0, z: 0.5, width: 3.8, solid: 1.6, color: "#F2A541" },
      { asset: "ice-chest-83c9ed", x: 2.8, z: 1.8, width: 1.1, color: "#4C8BD6" },
      { asset: "pickup-truck-a34bf2", x: -4.2, z: -1.5, width: 5.2, yaw: 0.5, solid: 2, color: "#7FB7D9" },
    ],
    souvenirs: [
      { asset: "souvenir-stand-4ab3f6", x: 0, z: -0.8, width: 4.6, solid: 2, color: "#F0527A" },
      { asset: "soda-vending-machine-4a5347", x: 3.6, z: 0.6, height: 2.2, solid: 0.9, color: "#E2483D" },
      { asset: "camper-trailer-b2f706", x: -5.6, z: -2.4, width: 6, yaw: 0.3, solid: 2.4, color: "#FFF8E7" },
    ],
  },
};

// The map's greens as lawns of their own shape (greens.js, owner 2026-11-24): the circle their edge wanders round,
// how far it wanders (footpath.js greenOutline: up to 1.4 times this), and the soft fade past the edge into the grass
// (owner 2026-11-25). The lawn runs between about 5.3 and 6.4 from the middle (the old disc was 6), so with its fade
// it stays inside the verge.
export const LAWN = Object.freeze({ r: 5.85, lump: 0.067, fade: 0.45 });
