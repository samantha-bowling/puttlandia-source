// Gate Seven on foot: a regional airport where every flight has been delayed since the day it opened, and the
// passengers stayed. PURE DATA, read as Pink-Beak Atoll's is (src/game/districts/pink-beak-atoll.js explains every
// field; src/game/district-layout.js does the arithmetic).
//
// Its own district (owner, 2026-11-23: "a hand made district for all of the future districts"), in place of the
// generated plan, and drawn on the map as itself: Polyfork ships the Airport kit with no composed place, so the kit
// builder has nothing to draw. The province's board (the 2027 calendar canvas): the concourse is the high street,
// the terminal along its north side with gate lounges for houses and check-in desks for shops; the baggage carousel
// turns in the square, where another town would have a fountain; the Departures Board, three storeys tall, reads
// DELAYED at the head of it all. The control tower looks over it with nothing to control, and the airport hotel is
// fully booked, permanently. South of the concourse, the apron: two planes parked for good, a baggage tug and its
// carts, and the runway with its edge lights down the striped lawn.
//
// Left out on purpose, whatever the kit holds (owner, 2026-11-23): security checks, passport control and customs
// (the gatehouse, the walk-through arch, the body scanner, the x-ray conveyor, the passport booth, queue barriers,
// the lifting barrier arm and the security officer), and crashes and emergencies (the crash tender, the fire
// station, the extinguisher). Nobody is searched, stopped or asked for papers here.
//
//                     north gate
//               terminal  ||  Departures   terminal        hotel
//               (lounges) ||    Board     (lounge)
//   west gate ====== the concourse ====== check-in == ======= east gate
//     tower  seating ( Carousel Square )     coffee kiosk
//     tug, carts      airliner        turboprop         windsock
//   ---- edge lights ----- the runway ----- edge lights ----
//                      south gate
//
// The apron layout (owner, 2026-11-10: each province's layout its own): one straight concourse across the town, the
// terminal on one side and the open apron and runway on the other.
//
// Stable ids. The generated plan's are kept, as the story places name them: the landmark ("landmark"), the business
// ("kiosk", still the coffee kiosk, on the concourse) and the gathering place ("green", now Carousel Square).
// Everything else is appended after them; never rename one. The people are Gate Seven's own, dealt as they always
// were (src/game/district-cast.js), at stands of their own, each in the airport kit's own working clothes.
import { TOWN_TINTS } from "@/game/town-layout";
import { landmarkFrom } from "@/game/districts/landmarks";
import { coastPoint } from "@/game/coast";
import { dealCast } from "@/game/district-cast";
import { ahead, greenery, streetFurniture } from "@/game/district-dressing";

const { PAPER } = TOWN_TINTS;
const round = (v) => Math.round(v * 100) / 100;
// The board's palette: tarmac, runway lawn, sign yellow, terminal glass, windsock orange.
const TARMAC = "#4B5563";
const LAWN = "#8CBF4F";
const SIGN_YELLOW = "#F2C230";
const GLASS = "#3E8F9A";

// A long town (owner, 2026-11-23: no more round districts): an oval twice as long as it is wide, lying along the
// runway, the terminal down one long side.
const COAST = {
  radius: 22,
  bumps: [
    { at: 90, amp: 15, width: 38 },
    { at: 270, amp: 15, width: 38 },
    { at: 0, amp: 1, width: 30 },
  ],
  fenceInset: 1.5,
  spawnInset: 5.5,
  walkInset: 3,
};

const GATES = [
  { side: "north", offset: -3.5, at: 350, spawnInset: 6 },
  { side: "east", offset: 0, at: 90 },
  { side: "south", offset: 0, at: 232 },
  { side: "west", offset: 0, at: 270, sign: -1 },
];

// The concourse, west gate to east gate; the north lane through the terminal; the south lane round the runway's end.
const CONCOURSE_Z = -4;
const CONCOURSE = { id: "concourse", width: 4, points: [[-33, CONCOURSE_Z], [33, CONCOURSE_Z]] };
const NORTH_LANE = { id: "north-lane", width: 3, points: [[-3.5, CONCOURSE_Z - 2], [-3.5, -22]] };
const SOUTH_LANE = { id: "south-lane", width: 3, points: [[-28, CONCOURSE_Z + 2], [-24, 6], [-20.5, 12.5]] };
// Carousel Square, on the apron side of the concourse: the carousel turning in the middle.
const GREEN = { x: -8, z: 4, r: 4.5 };
// The runway, one long strip down the south: its tiles, and edge lights down the lawn either side.
const RUNWAY_Z = 13;
const RUNWAY_XS = [-18, -14, -10, -6, -2, 2, 6, 10, 14, 18, 22];
const LIGHT_XS = [-16, -12, -8, -4, 0, 4, 8, 12, 16, 20];

// The terminal: four modules along the north side of the concourse, facing it, a gap for the north lane.
const facade = (id, x, piece) => ({
  id,
  asset: "terminal-facade-module-5574b6",
  x,
  z: -12,
  ry: 180,
  params: { colorway: "sky-glass", piece, floors: 2, doors: 2 },
  standIn: { w: 8, h: 9.7, d: 4, wall: PAPER, roof: GLASS, shape: "shop" },
});

const PLACE = {
  id: "x-airport-terrain-0871f3",
  setting: "inland",
  half: 40,
  walkHalf: 36,
  ground: LAWN,
  coast: COAST,
  lagoon: { colour: "#6FC3E8", lobes: [] },
  shoreMargin: 0.9,
  citizenRadius: 0.42,
  shorePath: [],
  gates: GATES,
  spawnInset: 31.5,
  fence: { asset: "lineside-fence-run-3a64f5", inset: 38, length: 4, gap: 6, params: { colorway: "precast", piece: "straight" } },
  streets: [CONCOURSE, NORTH_LANE, SOUTH_LANE],

  // The landmark: the Departures Board, three storeys tall, at the head of the concourse. Every line reads DELAYED.
  landmark: landmarkFrom("departures-board-7b85c8", { x: 2.5, z: -9.5, ry: 180, params: { colorway: "terminal-white", columns: "pair", legend: "full", doubleSided: false }, colour: SIGN_YELLOW }),

  buildings: [
    // The generated plan's business, kept by id: Gate Seven's coffee kiosk, on the apron side of the concourse.
    {
      id: "kiosk",
      asset: "coffee-kiosk-406d3e",
      x: 6,
      z: 1,
      ry: 0,
      label: "districtKiosk",
      keeper: "keeper-kiosk",
      params: { colorway: "sage", hatch: "open" },
      standIn: { w: 4, h: 3.2, d: 4, wall: PAPER, roof: SIGN_YELLOW, shape: "kiosk" },
    },
    // Appended, never inserted (tests/district-landmarks.test.js pins the order).
    // The terminal, its gate lounges where another town has houses.
    facade("lounge-1", -20.5, "end-left"),
    facade("lounge-2", -10.5, "entrance"),
    facade("lounge-3", 10.5, "entrance"),
    facade("lounge-4", 20.5, "end-right"),
  ],

  features: [
    // The generated plan's gathering place, kept by id: Carousel Square, where the carousel turns.
    { id: "green", ...GREEN, colour: "#D8D3C4" },
  ],
  patches: [
    // The apron's tarmac, under the turboprop and the tug.
    { x: 15, z: 4.5, r: 5, colour: TARMAC },
    { x: -19, z: 6, r: 3.5, colour: TARMAC },
  ],

  props: [
    // Carousel Square: the carousel, bags going round; gate seating round it.
    ...[
      [GREEN.x - 2, GREEN.z - 0.7, 90],
      [GREEN.x + 2, GREEN.z - 0.7, 90],
      [GREEN.x - 2, GREEN.z + 0.7, 270],
      [GREEN.x + 2, GREEN.z + 0.7, 270],
    ].map(([x, z, ry]) => ({ kind: "crate", asset: "baggage-reclaim-carousel-7ceef0", x, z, ry, width: 4, solid: 0.7, params: { colorway: "warm-steel", piece: "straight", load: "full", running: true } })),
    ...[
      [GREEN.x - 4.2, GREEN.z + 2.6, 40],
      [GREEN.x + 4.2, GREEN.z + 2.6, 320],
      [GREEN.x, GREEN.z + 4.2, 0],
    ].map(([x, z, ry]) => ({ kind: "bench", asset: "gate-seating-row-cc0ff3", x, z, ry, width: 2.5, solid: 0.6, params: { colorway: "gate-blue", seats: 4, armrests: "ends" } })),
    // The check-in desks along the concourse, the town's shops, and the self check-in kiosks beside them.
    ...[
      [-18, 0, "end"],
      [-15.8, 0, "desk"],
      [-13.6, 0, "bag-drop"],
    ].map(([x, z, piece]) => ({ kind: "crate", asset: "check-in-desk-run-b96c12", x, z, ry: 0, width: 2, solid: 0.9, params: { colorway: "navy-desk", piece, side: "right", printer: true } })),
    ...[-22, -21].map((x) => ({ kind: "post", asset: "self-check-in-kiosk-3fe1c1", x, z: 0.3, ry: 0, height: 1.6, solid: 0.35, params: { colorway: "harbour-navy", airlineList: true } })),
    // Wayfinding on its stands over the kerb: the gates this way, the carousel that way.
    { kind: "post", asset: "overhead-wayfinding-sign-64d4e8", x: -15, z: -7.2, ry: 180, height: 2.2, solid: 0.3, params: { colorway: "navy", arrow: "left", letters: "C", icons: "departures" } },
    { kind: "post", asset: "overhead-wayfinding-sign-64d4e8", x: 15, z: -7.2, ry: 180, height: 2.2, solid: 0.3, params: { colorway: "navy", arrow: "right", icons: "baggage" } },
    // The kerb in front of the terminal: bollards, and the taxi rank (no taxi has come either).
    ...[-25, 25].map((x) => ({ kind: "decor", asset: "drop-off-bollard-run-228eeb", x, z: -7.3, ry: 90, width: 4, r: 0.3, params: { colorway: "landside-grey" } })),
    { kind: "post", asset: "taxi-rank-sign-f5f39d", x: 6.5, z: -7.5, ry: 180, height: 3, solid: 0.3, params: { colorway: "terminal-grey", legend: "taxi" } },
    // Trolleys left about, as they are.
    ...[
      [-3, 0.5, 20, "stacked"],
      [12, -7.5, 200, "one-case"],
      [-24, 0.8, 80, "empty"],
      [1, 7, 140, "one-case"],
    ].map(([x, z, ry, load]) => ({ kind: "crate", asset: "passenger-luggage-trolley-2e11d7", x, z, ry, width: 0.9, solid: 0.5, detail: true, params: { colorway: "galvanised", load } })),
    // The runway: the airliner lined up at its west end, about to depart (it has been about to depart for years).
    { kind: "crate", asset: "narrow-body-airliner-619183", x: -12, z: RUNWAY_Z, ry: 90, width: 12, solid: 3.4, params: { colorway: "teal", doors: "closed", gear: 1, flaps: "takeoff" } },
    // The apron: the turboprop at its stand with its airstairs down, the tug and its carts, the follow-me car, the containers.
    { kind: "crate", asset: "regional-turboprop-097f26", x: 15, z: 4.5, ry: 270, width: 9, solid: 2.6, params: { colorway: "white", doors: "airstair", gear: 1 } },
    { kind: "crate", asset: "airstairs-truck-de0f4b", x: 20.5, z: 1, ry: 200, width: 2.8, solid: 1.2, params: { colorway: "apron-white", stabilizers: "deployed" } },
    { kind: "crate", asset: "baggage-tug-fb69f7", x: -19, z: 5, ry: 100, width: 1.6, solid: 1, params: { colorway: "service-yellow", cab: "canopy" } },
    ...[
      [-20.4, 7.8, 10],
      [-17.6, 8.6, 350],
    ].map(([x, z, ry]) => ({ kind: "crate", asset: "baggage-cart-b1bb82", x, z, ry, width: 1.7, solid: 0.9, params: { colorway: "service-yellow", load: "full", curtains: "rolled" } })),
    { kind: "crate", asset: "follow-me-car-b3c6a5", x: 26, z: 6.5, ry: 270, width: 2.2, solid: 1.2, params: { colorway: "service-yellow", roofSign: "sign", message: "follow-me" } },
    ...[
      [22, 8.6, 10],
      [24.3, 8.8, 350],
    ].map(([x, z, ry]) => ({ kind: "crate", asset: "uld-container-a055c6", x, z, ry, width: 2, solid: 1, detail: true, params: { colorway: "bare-aluminium", door: "closed" } })),
    // The runway, one strip, its centreline down the middle.
    ...RUNWAY_XS.map((x) => ({ kind: "decor", asset: "runway-tile-9a2808", x, z: RUNWAY_Z, ry: 90, width: 4, r: 0.1, params: { colorway: "asphalt", marking: x === -18 ? "threshold" : "centreline" } })),
    // Its edge lights, down the lawn either side.
    ...LIGHT_XS.flatMap((x) =>
      [RUNWAY_Z - 2.6, RUNWAY_Z + 2.6].map((z) => ({ kind: "decor", asset: "runway-edge-light-run-ebe7e1", x, z, ry: 0, height: 0.4, r: 0.15, detail: true, params: { colorway: "aviation-yellow", lens: "white" } }))
    ),
    // The windsock at the runway's east end, the beacon on its mast beside it.
    { kind: "post", asset: "windsock-d5df79", x: 24.5, z: 12, ry: 250, height: 5, solid: 0.4, params: { colorway: "international-orange", wind: 0.7 } },
    { kind: "post", asset: "rotating-airport-beacon-e1ea5a", x: 30, z: 4, ry: 0, height: 6, solid: 0.9, params: { colorway: "airfield-red", lenses: "back-to-back", platform: true } },
    // The giants: the tower with nothing to control, the hotel, fully booked (squared to the terminal row, at its east
    // end, so it reads as part of the airport, not a block in its way), both drawn small enough to stand here;
    // a suitcase nobody has claimed, a coffee to wait with, a trunk somebody packed for a very long delay.
    { kind: "post", giant: true, asset: "control-tower-c95a65", x: -28, z: -9.5, ry: 150, height: 14, solid: 2.2, params: { colorway: "white-clad", tiers: "double" } },
    { kind: "crate", giant: true, asset: "airport-hotel-1a1e0a", x: 28, z: -9.5, ry: 180, height: 9, solid: 2.6, params: { colorway: "white-render", floors: 6, plant: true } },
    { kind: "crate", giant: true, asset: "spinner-suitcase-1a55f1", x: -1.5, z: 5.5, ry: 200, height: 3.2, solid: 1.2, params: { colorway: "burgundy", size: "check-in", handle: "extended" } },
    { kind: "post", giant: true, asset: "takeaway-coffee-cup-1fd6dd", x: 10.5, z: 0.5, ry: 0, height: 3, solid: 1, params: { colorway: "kraft-cream", size: "large", lidStyle: "domed", sleeveArt: "stripes" } },
    { kind: "crate", giant: true, asset: "travelling-trunk-2616ab", x: -30.2, z: 5.6, ry: 80, width: 3.2, solid: 1.3, params: { colorway: "maroon", lid: "shut", straps: true } },
    // A signpost beside every gate's path, facing in.
    ...GATES.map((gate) => {
      const at = coastPoint(COAST, gate.at, 7.5);
      // `sign: -1`: on the other side of the path, off the concourse (paths review, owner 2026-11-25).
      const side = ahead(gate.at + 90 * (gate.sign ?? 1), 2.6);
      return { kind: "sign", asset: "alpine-fingerpost-d47349", x: round(at.x + side.x), z: round(at.z + side.z), ry: (gate.at + 180) % 360, solid: 0.5, params: { colorway: "storm-pine" } };
    }),
  ],
  creatures: [],
  look: { surround: "#9DC66A", path: "#B8BEC6", wet: "#7FA84A", paths: "paved" },
  // On the map Gate Seven is drawn as itself, from these same models (src/game/overworld/district-place.js).
  onMap: true,
};

// Gate Seven's people, dealt as they always were, each in the airport kit's working clothes (roles:
// src/lib/story-roles.js). The greeter marshals you in by the north lane; the custodian keeps the carousel turning.
const STANDS = [
  { id: "keeper-kiosk", role: "keeper", building: "kiosk", x: 8.8, z: -1.3, ry: 300 },
  { id: "greeter", role: "greeter", x: -6.5, z: -9, ry: 160 },
  { id: "custodian", role: "custodian", x: -13, z: 4, ry: 90 },
  { id: "local-1", role: "local", x: 2, z: 0.2, ry: 160 },
  { id: "local-2", role: "local", x: -4.5, z: 9, ry: 220 },
  { id: "local-3", role: "local", x: -5, z: 13.5, ry: 270 },
];
// The kit's people, for the dealt ones: the Ground Marshaller, the Baggage Handler, the Flight Attendant, the
// Traveller, the Airline Pilot (the champion). The keeper keeps the body they were dealt.
const WORKWEAR = {
  greeter: { asset: "ground-marshaller-8e8631", knobs: [] },
  custodian: { asset: "baggage-handler-0823f5", knobs: ["figure"] },
  "local-1": { asset: "flight-attendant-befaf4", knobs: ["figure"] },
  "local-2": { asset: "traveller-92f20c", knobs: ["figure"] },
  "local-3": { asset: "airline-pilot-63226a", knobs: ["figure"] },
};
function inWorkwear(resident) {
  const wear = WORKWEAR[resident.id];
  if (!wear) return resident;
  // Only knobs the body has: its build, the skin and hair they were dealt, and its figure where it has one.
  const params = { build: resident.params.build ?? 1 };
  for (const knob of ["skin", "hair"]) if (resident.params[knob]) params[knob] = resident.params[knob];
  if (wear.knobs.includes("figure") && resident.params.figure) params.figure = resident.params.figure;
  return { ...resident, asset: wear.asset, params };
}
const RESIDENTS = dealCast({ id: PLACE.id }, STANDS).map(inWorkwear);

// --- Generated from the layout above, the same on every device ----------------------------------------------

const GREEN_OPEN = [{ x: GREEN.x, z: GREEN.z, r: GREEN.r + 1 }];
const APRON_OPEN = [
  { x: 15, z: 4.5, r: 6 },
  { x: -19, z: 6, r: 4 },
];
// The concourse: apron floodlights for lamp posts, both sides, clear of the square.
const CONCOURSE_LAMPS = streetFurniture({ ...PLACE, residents: RESIDENTS }, CONCOURSE, {
  lamp: { asset: "apron-floodlight-mast-e0d04a", height: 4.5, params: {} },
  spacing: 9,
  keep: [...GREEN_OPEN, { x: 2.5, z: -9.5, r: 3 }],
});
const FIXED = { ...PLACE, props: [...PLACE.props, ...CONCOURSE_LAMPS], residents: RESIDENTS };

// Shade trees and clipped shrubs at the edges, kept off the apron, the runway and the square.
const GREENS = greenery(FIXED, {
  seed: "gate-seven",
  keep: [...GREEN_OPEN, ...APRON_OPEN, ...[-30, -24, -18, -12, -6, 0, 6, 12, 18, 24, 30].map((x) => ({ x, z: RUNWAY_Z, r: 4.5 }))],
  trees: {
    count: 12,
    make: (spot, rng) => ({ kind: "bush", asset: "broad-canopy-shade-tree-e7c4a2", height: round(4 + rng() * 1.2), solid: 0.45, params: {} }),
  },
  low: {
    count: 30,
    make: (spot, rng) => ({ kind: "bush", asset: "round-bush-cd2ac0", height: round(0.7 + rng() * 0.4), solid: 0.5, params: {} }),
  },
});

export const GATE_SEVEN = { ...FIXED, props: [...FIXED.props, ...GREENS] };
