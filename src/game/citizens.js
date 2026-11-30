// Citizens: the player's character in Puttington. PURE DATA plus a seeded deal; no three.js here.
//
// Every citizen is a Polyfork humanoid (all of them share one skeleton, so the free Idle, Walk and Run clips
// play on any of them). The pool below is the APPROVED list: Polyfork's humanoids come from every kit, and
// plenty of them (soldiers, monsters, casino staff, characters in a real culture's ceremonial dress) do not
// belong in a whimsical golf nation, or are not ours to hand out as costumes. Add to the pool only after
// the same fit-and-tone check a new terrain gets.
//
// Ids are Polyfork asset ids. `title` is what the applicant is called on screen. `params` are knobs every copy
// of that body is built with, wherever it appears (every place that builds a citizen passes citizenParams):
// a body whose default age is a teen is always built as an adult, since Puttlandia's citizens are grown-ups.
import { createSeededRng, hashString } from "@/game/rng";

export const CITIZEN_POOL = [
  { id: "villager-40255c", title: "Villager" },
  { id: "merchant-6f606b", title: "Merchant" },
  { id: "tradesman-1707b9", title: "Tradesman" },
  { id: "townswoman-5aa87f", title: "Townswoman" },
  { id: "prospector-69a481", title: "Prospector" },
  { id: "station-master-1d6a0a", title: "Station Master" },
  { id: "porter-e4e566", title: "Porter", params: { age: "adult" } },
  { id: "passenger-ac425a", title: "Passenger" },
  { id: "engine-driver-1ba1e2", title: "Engine Driver" },
  { id: "signalman-c561d7", title: "Signalman" },
  { id: "holidaymaker-in-a-sun-2ba5e5", title: "Tourist" },
  { id: "lifeguard-321302", title: "Lifeguard", params: { age: "adult" } },
  { id: "fisherman-in-waders-6dc25e", title: "Fisherman" },
  { id: "farmer-304a43", title: "Farmer" },
  { id: "suburban-resident-a9db9c", title: "Suburbanite" },
  { id: "professor-14dc4d", title: "Professor" },
  { id: "student-in-a-hoodie-7c8223", title: "Student" },
  { id: "student-with-backpack-65d2b4", title: "Fresher" },
  { id: "tour-guide-1b0428", title: "Tour Guide" },
  { id: "groundskeeper-3e5578", title: "Groundskeeper" },
  { id: "graduate-in-gown-c72050", title: "Graduate" },
  { id: "backpacker-f56207", title: "Backpacker" },
  { id: "park-ranger-c1697e", title: "Park Ranger" },
  { id: "lake-angler-1c4740", title: "Angler" },
  { id: "hiker-3d1a41", title: "Hiker" },
  { id: "forest-ranger-6906b0", title: "Forest Ranger" },
  { id: "barista-505240", title: "Barista" },
  { id: "waiter-73dab1", title: "Waiter" },
  { id: "cafe-customer-ca7e8e", title: "Cafe Regular" },
  { id: "astronaut-explorer-323482", title: "Astronaut" },
  { id: "pirate-captain-91f545", title: "Pirate Captain" },
  { id: "pirate-deckhand-98a6e7", title: "Deckhand" },
  { id: "cove-trader-0f94a6", title: "Cove Trader" },
  { id: "skier-e7ad44", title: "Skier" },
  { id: "mountaineer-13df29", title: "Mountaineer" },
  { id: "team-mascot-abf426", title: "Team Mascot" },
  { id: "referee-9e9e73", title: "Referee" },
  { id: "spectator-d086fe", title: "Spectator", params: { age: "adult" } },
  { id: "longboarder-0ea806", title: "Longboarder" },
  { id: "roller-skater-841ec1", title: "Roller Skater" },
  { id: "diner-waitress-60f6a1", title: "Diner Waitress" },
  { id: "trucker-9266a8", title: "Trucker" },
  { id: "delivery-courier-327e30", title: "Courier" },
  { id: "street-vendor-139de3", title: "Street Vendor" },
  { id: "doorman-3f2e09", title: "Doorman" },
  { id: "stage-magician-2ecd48", title: "Stage Magician" },
  { id: "bellhop-053c4d", title: "Bellhop" },
  { id: "village-gardener-9f7af6", title: "Gardener" },
  { id: "village-mechanic-508a0a", title: "Mechanic" },
  { id: "scuba-diver-bdd1c8", title: "Scuba Diver" },
  // Joined 2026-11-08 for Pink-Beak Atoll. Its age knob offers kid, teen, adult and old, so it is always adult.
  { id: "swimmer-in-a-wetsuit-9fca8f", title: "Swimmer", params: { age: "adult" } },
  // Joined 2026-11-23 from the owner's desk (the November Outbox). Left out by the owner the same day, as not ours to
  // hand out as costumes: buddhist-monk-39f498, cueca-musician-d71a2e and parrilla-cook-255918.
  { id: "touchline-manager-13a94b", title: "Touchline Manager", figure: "masculine" },
  { id: "village-guard-5f0f6f", title: "Village Guard", figure: "masculine" },
  { id: "shopkeeper-be5547", title: "Shopkeeper", figure: "masculine" },
  { id: "sheriff-986181", title: "Sheriff", figure: "masculine" },
  { id: "fireman-96bf23", title: "Worker", figure: "masculine" },
  { id: "graduate-student-945ef0", title: "Graduate Student", figure: "feminine" },
  { id: "guard-bfa819", title: "Guard", figure: "masculine" },
  { id: "motel-clerk-950c39", title: "Motel Clerk", figure: "feminine" },
  { id: "family-road-tripper-247570", title: "Female Tourist", figure: "feminine" },
  { id: "shunter-f25d24", title: "Shunter", figure: "masculine" },
  { id: "platelayer-47dbe6", title: "Platelayer", figure: "masculine" },
  { id: "railway-carter-971897", title: "Railway Carter", figure: "feminine" },
  { id: "highway-patrol-officer-e81282", title: "Highway Patrol Officer", figure: "masculine" },
  { id: "hiker-visitor-d10aa5", title: "Hiker Visitor", figure: "feminine" },
  { id: "gas-station-attendant-38bd86", title: "Gas Station Attendant", figure: "masculine" },
  { id: "flight-attendant-befaf4", title: "Flight Attendant", figure: "feminine", params: { age: "adult" } },
  { id: "fuel-technician-df4ce0", title: "Fuel Technician", figure: "masculine" },
  { id: "airport-security-officer-8fd38a", title: "Airport Security Officer", figure: "masculine" },
  { id: "aircraft-maintenance-engineer-8bd28d", title: "Maintenance Engineer", figure: "masculine" },
  // The airport kit's five (and the Christmas kit's four below) have no age knob: they are built grown-up, so
  // `age: "adult"` changes nothing in the model; it is there for the pool's rule (2026-11-23, Gate Seven's district).
  { id: "ground-marshaller-8e8631", title: "Ground Marshaller", figure: "masculine", params: { age: "adult" } },
  { id: "airline-pilot-63226a", title: "Airline Pilot", figure: "masculine", params: { age: "adult" } },
  { id: "baggage-handler-0823f5", title: "Baggage Handler", figure: "masculine", params: { age: "adult" } },
  { id: "traveller-92f20c", title: "Traveller", figure: "feminine", params: { age: "adult" } },
  // Joined 2026-11-23 for Mistletoe Flats' own district (owner, 2026-11-23: its cast in the Christmas Village kit's
  // own bodies). Every one a grown-up; the kit's elves and its kid are left out. None of these bodies has an age
  // knob (they are built grown-up), so `age: "adult"` changes nothing in the model; it says so for the pool's rule.
  { id: "caroler-e0234a", title: "Caroler", figure: "feminine", params: { age: "adult" } },
  { id: "mrs-claus-e8be40", title: "Mrs Claus", figure: "feminine", params: { age: "adult" } },
  { id: "santa-0e0332", title: "Man in a Red Coat", figure: "masculine", params: { age: "adult" } },
  { id: "parent-carrying-a-cut-b77909", title: "Tree Seller", figure: "masculine", params: { age: "adult" } },
];

// Bodies taken out of the pool. Nobody new is dealt one, but a player who already chose one keeps it: their
// saved choice still resolves, and it is still built with its `params`. The trainspotter offers only a kid or
// a teen (Polyfork's age knob), against the pool's rule (2026-11-06).
export const RETIRED_CITIZENS = [{ id: "trainspotter-ffd141", title: "Trainspotter" }];

export const APPLICANTS_PER_ROUND = 3;

export function citizenById(id) {
  return CITIZEN_POOL.find((entry) => entry.id === id) || RETIRED_CITIZENS.find((entry) => entry.id === id) || null;
}

// The knobs a citizen's body is always built with (an empty object for most). Callers spread their own
// params after these, never under them.
export function citizenParams(id) {
  return { ...(citizenById(id)?.params || {}) };
}

// Three applicants for this player and this round of the shuffle. The same player sees the same three for
// the same round, so going back and forth is not a slot machine; a new round never repeats the round before
// it, and the whole pool comes up before anyone comes up twice.
export function dealApplicants(seed, round = 0) {
  const rng = createSeededRng(`${seed || "citizen"}|applicants`);
  const order = CITIZEN_POOL.map((entry) => entry);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const rounds = Math.floor(order.length / APPLICANTS_PER_ROUND);
  const start = (((Math.floor(round) % rounds) + rounds) % rounds) * APPLICANTS_PER_ROUND;
  return order.slice(start, start + APPLICANTS_PER_ROUND);
}

// What a citizen looks like until its Polyfork model arrives (and for good, if the CDN cannot be reached):
// a little figure built from primitives. The colours come from the id, so each applicant keeps its own look.
const SKIN = ["#F2C9A0", "#E0A97C", "#C68E5E", "#A8703F", "#8D5A3B", "#6B4127"];
const SHIRT = ["#F0527A", "#12B886", "#FFC533", "#5B8DEF", "#B9A6FF", "#F07B1F", "#FFFFFF", "#2CC5B4"];
const TROUSERS = ["#1F1B4D", "#5A5680", "#7C6B85", "#3F6B4A", "#8A5A3C", "#2E4C7A"];
const HAT = ["#FFC533", "#F0527A", "#1F1B4D", "#12B886", "#B9A6FF", "#FFFFFF"];
const HEADWEAR = ["cap", "bob", "beanie", "none", "brim"];

export function standInLook(id) {
  const h = hashString(`${id}|look`);
  return {
    skin: SKIN[h % SKIN.length],
    shirt: SHIRT[(h >>> 4) % SHIRT.length],
    trousers: TROUSERS[(h >>> 9) % TROUSERS.length],
    hat: HAT[(h >>> 13) % HAT.length],
    headwear: HEADWEAR[(h >>> 17) % HEADWEAR.length],
    // A little taller or shorter, so three applicants in a row are not three copies.
    height: 1.62 + ((h >>> 21) % 5) * 0.05,
  };
}