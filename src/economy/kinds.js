// Every kind of thing the economy knows: what each varies, whether it is sold, and from which stage
// (docs/economy.md, section 11.2). A feature adds kinds; ids are append-only.

export const KINDS = Object.freeze({
  ball_skin: Object.freeze({ id: "ball_skin", slot: "ball_skin", sold: true, stage: 1 }),
  trail: Object.freeze({ id: "trail", slot: "trail", sold: true, stage: 1 }),
  // Cheers (the slot keeps its old name, `celebration`, so stored ids and equips stay; docs/economy.md, decision 38).
  celebration: Object.freeze({ id: "celebration", slot: "celebration", sold: true, stage: 2 }),
  ace_party: Object.freeze({ id: "ace_party", slot: "ace_party", sold: true, stage: 2 }),
  paint: Object.freeze({ id: "paint", slot: "car_paint", sold: true, stage: 2 }),
  decal: Object.freeze({ id: "decal", slot: "car_decal", sold: true, stage: 3 }),
  trim: Object.freeze({ id: "trim", slot: "car_trim", sold: true, stage: 3 }),
  builder_piece: Object.freeze({ id: "builder_piece", slot: null, sold: true, stage: 3 }),
  // Ministry Permits' home (docs/home.md 5): pieces for the garden, keepsakes (earned, never sold) and seeds. `layer`:
  // only with the layer on; on sale at the Pro Shop's Home & Garden counter once the layer is priced.
  furnishing: Object.freeze({ id: "furnishing", slot: null, sold: true, stage: 3, layer: "ministry" }),
  keepsake: Object.freeze({ id: "keepsake", slot: null, sold: false, stage: 3, layer: "ministry" }),
  seed: Object.freeze({ id: "seed", slot: null, sold: true, stage: 3, layer: "ministry" }),
  // Ministry Permits' permits (rpg-design 7): sold at the Records Office's window, never on the Pro Shop's shelves.
  permit: Object.freeze({ id: "permit", slot: null, sold: true, stage: 3, layer: "ministry" }),
  // Ministry Permits' companion accessories (milestone 6, step 6.15): the everyday ones for the Home & Garden counter,
  // at the penny end. Worn, never used up; the earned ones are never sold and are not Catalogue rows.
  accessory: Object.freeze({ id: "accessory", slot: null, sold: true, stage: 3, layer: "ministry" }),
  // Ministry Permits' car (milestone 3, step 3.5): spare parts, earned by Deliveries and never sold (held as gained
  // less used, per device), and the parts bench's levels, each bought once at the Garage with coins and parts.
  part: Object.freeze({ id: "part", slot: null, sold: false, stage: 3, layer: "ministry" }),
  carstat: Object.freeze({ id: "carstat", slot: null, sold: true, stage: 3, layer: "ministry" }),
});

export function kindOf(id) {
  return KINDS[id] || null;
}
