// Fishing: Hazard's field notes and the tackle box (docs/design/m5-pastimes.md section 2). PURE.
//
// Sit on the bank of any water you can reach, cast, and wait for the float to go right under. Each water has its own fish,
// six to a pond or lake and four to one of the new rivers (Barnaby Hazard's notes), some of which are about today; each bites in its own rhythm, and the strike is timed on
// the pull. Every fish goes back. The day's first three catches pay; the log fills forever.
//
// What is dealt is the same for everyone (`rpg|fish|<day>|<water>`); a cast is the player's own
// (`rpg|cast|<seed>|<day>|<water>|<n>`). Nothing here touches the scene: the screens (src/rpg/ui/Fishing.jsx) sit the
// citizen down, frame the bank and dip the float.

import { createSeededRng, hashString } from "@/game/rng";
import { canHold, holdsIn } from "@/lib/conditions";
import { PUTTINGTON } from "@/lib/story-places";
import { FISH_LOG, FISH_PAY } from "@/economy/sources";
import { PROVINCE_FISH } from "./province-fish";
import { dealtPackOf } from "@/lib/chapters/packs";
import { districtFor } from "@/game/district-layout";
import { spotsFor } from "@/lib/story-places";
import { fishFromPositions } from "@/lib/fish-gen";
import { BOAT_ONLY_LANDINGS } from "@/lib/waters";

export const CATCH_CLAIMS = Object.freeze(["fish_1", "fish_2", "fish_3"]);
export const LOG_CLAIM = "fishlog";
export const LOG_NEW_CLAIM = "fishlog_new";
export const PAY = FISH_PAY;

// The rhythm's beats, in seconds (2.3).
export const BEAT = Object.freeze({ nibble: 0.35, short: 0.6, long: 1.4 });
// The strike window (TUNING), widened by each Angling step; and a pull that "takes pity" holds this long.
export const WINDOW = 0.8;
export const WINDOW_STEP = 0.2;
export const PITY_HOLD = 3;
export const PITY_AFTER = 3;
// The wait before the first nibble, in seconds (the owner, 2026-11-28: shorter, with a shadow coming in to the float
// for most of it: planning doc fishing-fun-review-2026-11-28, item 4).
export const WAIT = Object.freeze([2, 6]);
// The shadow seen in the water before the nibbles: it comes in this long before the first one (never before the cast
// has landed), and its size is the catch's (`shadowOf`).
export const SHADOW_LEAD = 1.6;
export const SHADOW_FROM = 0.6;
// About one cast in twelve brings up something else.
export const JUNK_ONE_IN = 12;
export const JUNK = Object.freeze(["ball", "duckling", "boot"]);
// A rare fish's weight against the others' 6, doubled by each Angling step.
export const RARE_WEIGHT = 1;
export const COMMON_WEIGHT = 6;
// The coelacanth: one cast in 50 at the Mere in the fog, then 35, 25 and 20 with each Angling step. A water's legendary
// (the coelacanth; the Wanderer on the Far Sound, on a fair summer's day) is rolled for at these odds.
export const COELACANTH_ONE_IN = Object.freeze([50, 35, 25, 20]);
// Four of the six are about on most days, never fewer than two (when two can be).
export const ABOUT = 4;
export const ABOUT_LEAST = 2;

// --- The fish -----------------------------------------------------------------------------------------------------

// A fish: { id, water, body (a Polyfork body, or "own-freshwater-fish", the owner's fish kit: fish-looks.js), tint,
// size: [cm, cm], when (a condition, src/lib/conditions.js: weather and season only, never an hour), rhythm, rare?, legendary?, temper? (TEMPERS below) }. Its name is `fish_<id>` and
// Hazard's note `fishNote_<id>` in strings.js. Ids are append-only: they key the log and the `fishlog` claim.
const fish = (water, id, body, tint, size, when, rhythm, extra = {}) => Object.freeze({ id, water, body, tint, size, when: Object.freeze(when), rhythm, ...extra });
const RAIN = [["weather:showers", "weather:downpour"]];

const POND = "puttington:duck-pond";
const LAGOON = "pink-beak-atoll:lagoon";
const MILLSTREAM = "windmill-canton:millstream";
const MERE = "hazard:mere";
const DUCKWAY = "hazard:duckway";
const TIMBER_RUN = "hazard:timber-run";
const CINDER_SPRINGS = "hazard:cinder-springs";
const CINDER_RUN = "hazard:cinder-run";
const TUMBLEWEED_WASH = "hazard:tumbleweed-wash";
const BUTTERMILK_CREEK = "hazard:buttermilk-creek";
const COMMONS_CUT = "hazard:commons-cut";
const BLEACHERS_OVERFLOW = "hazard:bleachers-overflow";
const OVERFLOW_SPILLWAY = "hazard:overflow-spillway";
const FAR_SOUND = "hazard:far-sound";
const SOUND_CHANNEL = "hazard:sound-channel";
const MILLRACE = "hazard:millrace";
const KOI_STREAM = "hazard:koi-stream";
const HOLDING_PATTERN = "hazard:holding-pattern";
const TOASTING_POND = "hazard:toasting-pond";
const SOGGY_FEN = "hazard:soggy-fen";
const FEN_CREEK = "hazard:fen-creek";
const TUESDAY_BROOK = "hazard:tuesday-brook";
const UNCLAIMED_CREEK = "hazard:unclaimed-creek";
const MOONPOOL = "hazard:moonpool";
const THE_PURL = "hazard:the-purl";
const SLEIGH_RUN = "hazard:sleigh-run";

// No fish waits for a time of day (the owner, 2026-11-27): the town keeps one fair afternoon and has no day and night,
// so every fish bites by weather and season only. The founding and Hazard's fish that once waited for an hour were
// given a weather or a season instead, the frontier lakes' became any-time fish (province-fish.js), and a generated
// province's are read back without their hour (`noHours` below).
export const FOUNDING_FISH = Object.freeze([
  // Puttington: the Duck Pond, under the giant rubber duck.
  fish(POND, "pondmaster", "koi-base", "#E2A72E", [42, 70], ["weather:fair"], "N · N · P"),
  fish(POND, "drizzle-perch", "own-freshwater-fish", "#5B6E9C", [18, 32], RAIN, "N — N · N · P"),
  fish(POND, "bandstand-bream", "own-freshwater-fish", "#C9A04A", [22, 38], [], "N · P"),
  fish(POND, "spotted-scorecard", "koi-base", "#F4F1EA", [16, 30], [], "N · N · N · P"),
  fish(POND, "moonlit-minnow", "own-freshwater-fish", "#DCE3F0", [6, 12], ["weather:fog"], "N — — N · P"),
  fish(POND, "ducks-shadow", "own-freshwater-fish", "#26233A", [30, 55], ["weather:fog"], "— N P", { rare: true }),
  // Pink-Beak Atoll: the lagoon.
  fish(LAGOON, "flamingo-chromis", "chromis-base", "#F28AB0", [10, 18], [], "N · N · P"),
  fish(LAGOON, "tribunal-tang", "yellow-tang-base", "#8C8E96", [16, 28], ["weather:fair"], "N — N · P"),
  fish(LAGOON, "sunset-angelfish", "flame-angelfish-ce502b", "#F06A3A", [12, 22], ["season:summer"], "N · N — P"),
  fish(LAGOON, "lifeguard-cardinal", "banggai-cardinalfish-21f6fc", "#D8423A", [8, 14], [], "N · N · N · P"),
  fish(LAGOON, "foxface", "foxface-rabbitfish-6a7006", "#E8C23A", [18, 30], ["weather:breezy"], "N — — P"),
  fish(LAGOON, "arcade-firefish", "firefish-base", "#7C4DFF", [6, 10], ["weather:showers"], "N · P ·", { rare: true }),
  // Windmill Canton: the millstream.
  fish(MILLSTREAM, "millers-thumb", "own-freshwater-fish", "#7A5A3A", [8, 15], [], "N · N · P"),
  fish(MILLSTREAM, "turnstone-trout", "own-freshwater-fish", "#A79B7E", [20, 40], [], "N · N · N · N · P"),
  fish(MILLSTREAM, "sluice-gudgeon", "own-freshwater-fish", "#8D9199", [10, 18], ["weather:downpour"], "N — N · P"),
  fish(MILLSTREAM, "breezy-dace", "own-freshwater-fish", "#C9CED6", [14, 25], ["weather:breezy"], "N · — N P"),
  fish(MILLSTREAM, "lockkeepers-pike", "barracuda-base", "#6E7A3E", [45, 90], ["weather:overcast"], "— N — N P"),
  fish(MILLSTREAM, "flour-carp", "own-freshwater-fish", "#F2EAD8", [30, 60], ["season:harvest"], "N · N — — P", { rare: true }),
  // Hazard's Waters: the Mere (read only once the map has it, 9.1).
  fish(MERE, "far-rower-perch", "own-freshwater-fish", "#5E7F55", [18, 34], [], "N · N · P"),
  fish(MERE, "plaque-bream", "own-freshwater-fish", "#A9773F", [24, 42], [], "N — N · P"),
  fish(MERE, "mist-char", "own-freshwater-fish", "#C7B8E8", [20, 36], ["weather:fog"], "— — N P"),
  fish(MERE, "mere-monarch", "koi-base", "#E9C24A", [60, 110], ["season:summer"], "N · N · N — P"),
  fish(MERE, "snowmelt-whitefish", "own-freshwater-fish", "#E4E8EE", [22, 40], ["weather:snow"], "N — N — P"),
  fish(MERE, "coelacanth", "coelacanth-base", "#3E5A7A", [120, 190], ["weather:fog"], "N — — N — — P", { legendary: true }),
  // The Duckway (the river from the Canton to the Atoll; read only once the map has it).
  fish(DUCKWAY, "racing-roach", "own-freshwater-fish", "#B85C3C", [12, 24], [], "N · P"),
  fish(DUCKWAY, "current-chub", "own-freshwater-fish", "#7B8A6A", [20, 40], ["weather:breezy"], "N · N — P"),
  fish(DUCKWAY, "lane-dace", "own-freshwater-fish", "#C2C9D2", [12, 22], ["weather:breezy"], "N · N · N · P"),
  fish(DUCKWAY, "ferry-gudgeon", "own-freshwater-fish", "#8F8F7A", [10, 18], [], "N — N P"),
  fish(DUCKWAY, "starting-pistol-pike", "great-barracuda-8dd12b", "#5F6B3A", [40, 80], ["weather:overcast"], "— — P"),
  fish(DUCKWAY, "golden-duckling-carp", "own-freshwater-fish", "#FFD23F", [25, 45], ["season:blossom"], "N · N · — P", { rare: true }),
  // The new waters (the owner, 2026-11-27: planning doc new-waters-fish-approved-2026-11-27), each fished from its own
  // landing: a lake's seven, a river's five with a rare eel last. No fish waits for an hour (the town keeps one fair
  // afternoon): weather and season only. Timber Run, from Tall Timbers into the Mere (arrives 2026-12).
  fish(TIMBER_RUN, "sawdust-dace", "own-freshwater-fish", "#C9A46E", [12, 24], [], "N · N · P", { temper: "steady" }),
  fish(TIMBER_RUN, "lumberjack-perch", "own-freshwater-fish", "#A8463A", [18, 34], ["season:frost"], "N · N · N · P", { temper: "sprinter" }),
  fish(TIMBER_RUN, "knotty-gudgeon", "own-freshwater-fish", "#6B5038", [10, 18], RAIN, "N — N P", { temper: "sulker" }),
  fish(TIMBER_RUN, "pinecone-minnow", "own-freshwater-fish", "#7A5A3A", [4, 8], [], "N · P", { temper: "zigzag" }),
  fish(TIMBER_RUN, "log-flume-eel", "own-freshwater-fish", "#4E5A3A", [55, 100], ["season:blossom"], "— N · — N P", { rare: true, temper: "zigzag" }),
  // The rest of the new waters, in the order they arrive (launch waters first, then each with its province). Each
  // fish's `temper` is how it fights (steady, sprinter, sulker, zigzag: TEMPERS and fightFor below). The Far Sound
  // has a rare and a legendary, the Wanderer: like the coelacanth, never dealt, only from the landing (never the boat), one cast in COELACANTH_ONE_IN.
  // Each new water, Timber Run too, has one more any-time fish just before its rare (the owner, 2026-11-27, so no day has
  // only one about): a lake seven, a river five.
  // Cinder Springs (Launch, on the Ring).
  fish(CINDER_SPRINGS, "ember-perch", "own-freshwater-fish", "#B5532E", [16, 30], [], "N · N · P", { temper: "sprinter" }),
  fish(CINDER_SPRINGS, "kettle-koi", "koi-base", "#8C6B4A", [30, 55], ["weather:fair"], "N — N · P", { temper: "sulker" }),
  fish(CINDER_SPRINGS, "ash-dace", "own-freshwater-fish", "#9A9A96", [12, 22], ["weather:overcast"], "N · N · N · P", { temper: "steady" }),
  fish(CINDER_SPRINGS, "soot-minnow", "own-freshwater-fish", "#3A3634", [5, 10], ["weather:fog"], "N — — N P", { temper: "zigzag" }),
  fish(CINDER_SPRINGS, "spa-bream", "own-freshwater-fish", "#D9B48A", [22, 38], ["weather:heat"], "N · — N P", { temper: "sulker" }),
  fish(CINDER_SPRINGS, "bubble-minnow", "own-freshwater-fish", "#B89A86", [4, 8], [], "N · N · P", { temper: "zigzag" }),
  fish(CINDER_SPRINGS, "springs-char", "own-freshwater-fish", "#C44A2C", [28, 48], ["season:frost"], "— N · N — P", { temper: "sprinter", rare: true }),
  // Cinder Run (Launch, the Ring).
  fish(CINDER_RUN, "cinder-gudgeon", "own-freshwater-fish", "#5E4A3E", [10, 18], [], "N · N · P", { temper: "sulker" }),
  fish(CINDER_RUN, "run-roach", "own-freshwater-fish", "#A6543A", [12, 24], ["weather:fair"], "N — N P", { temper: "steady" }),
  fish(CINDER_RUN, "smoke-dace", "own-freshwater-fish", "#8E8A84", [12, 22], ["weather:fog"], "— N · P", { temper: "zigzag" }),
  fish(CINDER_RUN, "kiln-chub", "own-freshwater-fish", "#8A4A34", [18, 32], [], "N — N · P", { temper: "sulker" }),
  fish(CINDER_RUN, "lava-eel", "own-freshwater-fish", "#2E2624", [50, 95], ["weather:heat"], "N — — N · — P", { temper: "sprinter", rare: true }),
  // Tumbleweed Wash (Launch, the Ring).
  fish(TUMBLEWEED_WASH, "dust-minnow", "own-freshwater-fish", "#C9A877", [5, 10], [], "N · P", { temper: "zigzag" }),
  fish(TUMBLEWEED_WASH, "prospector-perch", "own-freshwater-fish", "#8A7A4A", [16, 30], ["weather:fair"], "N · N — P", { temper: "steady" }),
  fish(TUMBLEWEED_WASH, "dust-devil-chub", "own-freshwater-fish", "#B86A3A", [20, 36], ["weather:breezy"], "N — N · P", { temper: "zigzag" }),
  fish(TUMBLEWEED_WASH, "saddle-gudgeon", "own-freshwater-fish", "#A0805A", [10, 18], [], "N · — N P", { temper: "steady" }),
  fish(TUMBLEWEED_WASH, "rattlesnake-eel", "own-freshwater-fish", "#9C7A4E", [45, 85], ["weather:heat"], "N · N · — — P", { temper: "sprinter", rare: true }),
  // Buttermilk Creek (Launch, the Ring).
  fish(BUTTERMILK_CREEK, "curd-carp", "own-freshwater-fish", "#EDE3CC", [24, 44], [], "N · N · P", { temper: "sulker" }),
  fish(BUTTERMILK_CREEK, "churn-dace", "own-freshwater-fish", "#CFC6B0", [12, 22], ["weather:breezy"], "N · — N P", { temper: "zigzag" }),
  fish(BUTTERMILK_CREEK, "buttercup-minnow", "own-freshwater-fish", "#E8C547", [5, 10], ["season:summer"], "N · N · N · P", { temper: "steady" }),
  fish(BUTTERMILK_CREEK, "pail-perch", "own-freshwater-fish", "#D8CFB8", [14, 26], [], "N · N · P", { temper: "sprinter" }),
  fish(BUTTERMILK_CREEK, "moonmilk-eel", "own-freshwater-fish", "#D8DCE0", [40, 80], ["season:blossom"], "N — N — — P", { temper: "sulker", rare: true }),
  // The Commons Cut (Jan 2027, Chrome Commons).
  fish(COMMONS_CUT, "chrome-roach", "own-freshwater-fish", "#B9C1C9", [12, 24], [], "N · P", { temper: "steady" }),
  fish(COMMONS_CUT, "toll-pike", "great-barracuda-8dd12b", "#7A8690", [45, 85], ["weather:fair"], "— N — N P", { temper: "sprinter" }),
  fish(COMMONS_CUT, "neon-minnow", "own-freshwater-fish", "#2E4A5A", [5, 10], ["weather:downpour"], "N · N · N · P", { temper: "zigzag" }),
  fish(COMMONS_CUT, "rivet-gudgeon", "own-freshwater-fish", "#7E868E", [10, 18], [], "N — N · P", { temper: "sulker" }),
  fish(COMMONS_CUT, "dynamo-eel", "own-freshwater-fish", "#2E3A4A", [50, 95], ["weather:overcast"], "N — — N · P", { temper: "zigzag", rare: true }),
  // The Bleachers' Overflow (Feb 2027, Grand Bleachers).
  fish(BLEACHERS_OVERFLOW, "mascot-koi", "koi-base", "#E2832E", [30, 55], [], "N · N · P", { temper: "steady" }),
  fish(BLEACHERS_OVERFLOW, "pennant-perch", "own-freshwater-fish", "#2E5AA6", [16, 30], [], "N — N · P", { temper: "sprinter" }),
  fish(BLEACHERS_OVERFLOW, "halftime-bream", "own-freshwater-fish", "#9C8A5E", [22, 40], ["weather:fair"], "N · — N P", { temper: "sulker" }),
  fish(BLEACHERS_OVERFLOW, "floodlight-dace", "own-freshwater-fish", "#DDE4EA", [12, 22], ["weather:overcast"], "N · N · N · P", { temper: "zigzag" }),
  fish(BLEACHERS_OVERFLOW, "rain-delay-gudgeon", "own-freshwater-fish", "#5A6470", [12, 22], RAIN, "N — — N P", { temper: "sulker" }),
  fish(BLEACHERS_OVERFLOW, "season-ticket-roach", "own-freshwater-fish", "#3E6AA6", [12, 24], [], "N · N · P", { temper: "steady" }),
  fish(BLEACHERS_OVERFLOW, "trophy-bream", "own-freshwater-fish", "#E0B84A", [40, 70], ["season:summer"], "N · N — N — P", { temper: "sprinter", rare: true }),
  // The Spillway (Feb 2027, Grand Bleachers).
  fish(OVERFLOW_SPILLWAY, "overspill-roach", "own-freshwater-fish", "#8E9AA6", [12, 24], [], "N · N · P", { temper: "steady" }),
  fish(OVERFLOW_SPILLWAY, "foam-minnow", "own-freshwater-fish", "#EEF0F2", [5, 10], ["weather:breezy"], "N · P", { temper: "zigzag" }),
  fish(OVERFLOW_SPILLWAY, "concourse-chub", "own-freshwater-fish", "#7A6A52", [20, 36], ["season:summer"], "N — N · P", { temper: "sulker" }),
  fish(OVERFLOW_SPILLWAY, "turnstile-dace", "own-freshwater-fish", "#8A949E", [12, 22], [], "N · N · N · P", { temper: "zigzag" }),
  fish(OVERFLOW_SPILLWAY, "overflow-eel", "own-freshwater-fish", "#4A5A62", [45, 90], ["weather:downpour"], "— N — — P", { temper: "sprinter", rare: true }),
  // The Far Sound (Mar 2027, Far Shore).
  fish(FAR_SOUND, "foghorn-carp", "own-freshwater-fish", "#6E7A82", [30, 55], ["weather:fog"], "— — N P", { temper: "sulker" }),
  fish(FAR_SOUND, "buoy-perch", "own-freshwater-fish", "#E8E0D4", [16, 30], [], "N · N · P", { temper: "steady" }),
  fish(FAR_SOUND, "tidewatch-dace", "own-freshwater-fish", "#9CB0BC", [12, 24], ["weather:breezy"], "N · N · N · P", { temper: "zigzag" }),
  fish(FAR_SOUND, "netmender-crab", "hermit-crab-base", "#3E6A7A", [6, 12], ["weather:overcast"], "N · — N P", { temper: "zigzag" }),
  fish(FAR_SOUND, "pebble-roach", "own-freshwater-fish", "#9AA0A4", [12, 24], [], "N — N P", { temper: "sulker" }),
  fish(FAR_SOUND, "the-wanderer", "sea-turtle-base", "#566044", [70, 110], ["weather:fair", "season:summer"], "N — — — N — P", { temper: "sulker", legendary: true }),
  fish(FAR_SOUND, "sound-moray", "moray-eel-base", "#5A6A5E", [60, 120], ["season:frost"], "N · — — N · P", { temper: "sprinter", rare: true }),
  // The Sound Channel (Mar 2027, Far Shore).
  fish(SOUND_CHANNEL, "channel-roach", "own-freshwater-fish", "#8AA0A8", [12, 24], [], "N · P", { temper: "steady" }),
  fish(SOUND_CHANNEL, "deckhand-dace", "own-freshwater-fish", "#B0B8BC", [12, 22], ["weather:fair"], "N · N — P", { temper: "sprinter" }),
  fish(SOUND_CHANNEL, "pier-perch", "own-freshwater-fish", "#5A6E7A", [16, 28], ["weather:breezy"], "N — N · P", { temper: "zigzag" }),
  fish(SOUND_CHANNEL, "bollard-bream", "own-freshwater-fish", "#4E5A62", [22, 38], [], "N · — N P", { temper: "sulker" }),
  fish(SOUND_CHANNEL, "lock-gate-eel", "own-freshwater-fish", "#3E4A3E", [50, 95], ["weather:fog"], "N — N — N · P", { temper: "sulker", rare: true }),
  // The Millrace (Mar 2027, Far Shore).
  fish(MILLRACE, "millwheel-minnow", "own-freshwater-fish", "#C2B89E", [5, 10], [], "N · N · P", { temper: "zigzag" }),
  fish(MILLRACE, "grist-gudgeon", "own-freshwater-fish", "#9A8A6E", [10, 18], ["weather:overcast"], "N — N · P", { temper: "sulker" }),
  fish(MILLRACE, "wheelwright-pike", "barracuda-base", "#6E7A3E", [45, 90], ["weather:breezy"], "— N — N P", { temper: "sprinter" }),
  fish(MILLRACE, "cog-minnow", "own-freshwater-fish", "#9A8E74", [4, 8], [], "N · N · P", { temper: "zigzag" }),
  fish(MILLRACE, "harvest-eel", "own-freshwater-fish", "#5A4A3A", [45, 90], ["season:harvest"], "N — — N · · P", { temper: "steady", rare: true }),
  // The Koi Stream (Apr 2027, Blossom Prefecture).
  fish(KOI_STREAM, "petal-koi", "koi-base", "#F2C8D2", [30, 55], ["season:blossom"], "N · N · P", { temper: "sulker" }),
  fish(KOI_STREAM, "lantern-koi", "koi-base", "#E8892E", [30, 60], ["weather:fog"], "N — N · P", { temper: "steady" }),
  fish(KOI_STREAM, "bonsai-minnow", "own-freshwater-fish", "#6E8A5A", [4, 8], [], "N · N · N · P", { temper: "zigzag" }),
  fish(KOI_STREAM, "stepping-stone-gudgeon", "own-freshwater-fish", "#6A6E5A", [10, 18], [], "N — N · P", { temper: "steady" }),
  fish(KOI_STREAM, "ribbon-eel", "own-freshwater-fish", "#C8463A", [45, 85], ["weather:fair"], "N · — N — P", { temper: "zigzag", rare: true }),
  // The Holding Pattern (May 2027, the airport).
  fish(HOLDING_PATTERN, "circling-carp", "own-freshwater-fish", "#8A949E", [28, 50], [], "N · N · P", { temper: "sulker" }),
  fish(HOLDING_PATTERN, "jet-lag-roach", "own-freshwater-fish", "#6A6E8A", [12, 24], [], "N — — N P", { temper: "steady" }),
  fish(HOLDING_PATTERN, "runway-minnow", "own-freshwater-fish", "#E6E8EA", [5, 10], ["weather:fair"], "N · N · N · P", { temper: "sprinter" }),
  fish(HOLDING_PATTERN, "carry-on-carp", "own-freshwater-fish", "#8A7A6A", [20, 34], [], "N · N · P", { temper: "sulker" }),
  fish(HOLDING_PATTERN, "red-eye-eel", "own-freshwater-fish", "#2E3448", [50, 95], ["weather:fog"], "N — N — — P", { temper: "sulker", rare: true }),
  // The Toasting Pond (Jun 2027, Marshmallow Lakes).
  fish(TOASTING_POND, "toasted-koi", "koi-base", "#D9A66A", [28, 50], [], "N · N · P", { temper: "sulker" }),
  fish(TOASTING_POND, "campfire-perch", "own-freshwater-fish", "#C25A2E", [16, 30], ["weather:fair"], "N — N · P", { temper: "sprinter" }),
  fish(TOASTING_POND, "graham-gudgeon", "own-freshwater-fish", "#A07A4A", [10, 18], [], "N · N · N · P", { temper: "steady" }),
  fish(TOASTING_POND, "marshmallow-minnow", "own-freshwater-fish", "#F4EEE8", [4, 8], ["weather:breezy"], "N · P", { temper: "zigzag" }),
  fish(TOASTING_POND, "ghost-story-char", "own-freshwater-fish", "#C9CCD8", [20, 36], ["weather:fog"], "— — N · P", { temper: "zigzag" }),
  fish(TOASTING_POND, "kindling-dace", "own-freshwater-fish", "#B8864E", [12, 22], [], "N · N · N · P", { temper: "sprinter" }),
  fish(TOASTING_POND, "burnt-bream", "own-freshwater-fish", "#3A2E2A", [35, 60], ["season:summer"], "N · N — — P", { temper: "sulker", rare: true }),
  // The Soggy Fen (Jul 2027, Soggy Bottom).
  fish(SOGGY_FEN, "bog-bream", "own-freshwater-fish", "#6A6E3A", [22, 40], [], "N · N · P", { temper: "sulker" }),
  fish(SOGGY_FEN, "wader-gudgeon", "own-freshwater-fish", "#5E5A3E", [10, 20], RAIN, "N — N · P", { temper: "steady" }),
  fish(SOGGY_FEN, "reed-dace", "own-freshwater-fish", "#8A9A5A", [12, 22], ["weather:breezy"], "N · — N P", { temper: "zigzag" }),
  fish(SOGGY_FEN, "squelch-frog", "frog-base", "#7C9746", [6, 12], ["weather:downpour"], "N · N · N · P", { temper: "zigzag" }),
  fish(SOGGY_FEN, "murky-perch", "own-freshwater-fish", "#6E5A3A", [14, 28], ["weather:overcast"], "N — N P", { temper: "sprinter" }),
  fish(SOGGY_FEN, "puddle-minnow", "own-freshwater-fish", "#6E7A4E", [4, 8], [], "N · P", { temper: "zigzag" }),
  fish(SOGGY_FEN, "wisp-char", "own-freshwater-fish", "#B8E0A8", [24, 44], ["weather:fog"], "— N · — N P", { temper: "zigzag", rare: true }),
  // Fen Creek (Jul 2027, Soggy Bottom).
  fish(FEN_CREEK, "creek-roach", "own-freshwater-fish", "#7E8A5E", [12, 22], [], "N · P", { temper: "sulker" }),
  fish(FEN_CREEK, "lily-perch", "own-freshwater-fish", "#6A8A4A", [14, 26], ["season:blossom"], "N · N · P", { temper: "steady" }),
  fish(FEN_CREEK, "dank-gudgeon", "own-freshwater-fish", "#4E5A48", [10, 18], ["weather:overcast"], "N — N · P", { temper: "sulker" }),
  fish(FEN_CREEK, "silt-dace", "own-freshwater-fish", "#7A7E5A", [12, 22], [], "N — N · P", { temper: "steady" }),
  fish(FEN_CREEK, "bog-eel", "own-freshwater-fish", "#3E4A2E", [45, 90], ["weather:fog"], "— — N — N P", { temper: "zigzag", rare: true }),
  // Tuesday Brook (Aug 2027, Chronos Hearth).
  fish(TUESDAY_BROOK, "tuesday-trout", "own-freshwater-fish", "#8A7A9A", [20, 38], [], "N · N · P", { temper: "steady" }),
  fish(TUESDAY_BROOK, "tick-minnow", "own-freshwater-fish", "#C8B88A", [4, 8], [], "N · N · N · N · P", { temper: "zigzag" }),
  fish(TUESDAY_BROOK, "pendulum-perch", "own-freshwater-fish", "#9A6A3A", [16, 30], ["weather:breezy"], "N — N — P", { temper: "zigzag" }),
  fish(TUESDAY_BROOK, "calendar-carp", "own-freshwater-fish", "#A08A6A", [24, 40], [], "N · N · P", { temper: "sulker" }),
  fish(TUESDAY_BROOK, "last-tuesdays-eel", "own-freshwater-fish", "#4A3E5A", [45, 85], ["weather:overcast"], "N · — — N · P", { temper: "sulker", rare: true }),
  // The Unclaimed Creek (Sep 2027, the railway).
  fish(UNCLAIMED_CREEK, "lost-property-carp", "own-freshwater-fish", "#8A7A6A", [26, 46], [], "N · N · P", { temper: "sulker" }),
  fish(UNCLAIMED_CREEK, "platform-perch", "own-freshwater-fish", "#5A6E5A", [16, 28], RAIN, "N · N — P", { temper: "steady" }),
  fish(UNCLAIMED_CREEK, "odd-mitten-gudgeon", "own-freshwater-fish", "#9A5A4A", [10, 18], ["weather:snow"], "N — N · P", { temper: "zigzag" }),
  fish(UNCLAIMED_CREEK, "timekeeper-roach", "own-freshwater-fish", "#6E7E6E", [12, 24], [], "N · N · N · P", { temper: "steady" }),
  fish(UNCLAIMED_CREEK, "unclaimed-eel", "own-freshwater-fish", "#5A5248", [45, 90], ["weather:overcast"], "N — — N — P", { temper: "sprinter", rare: true }),
  // The Moonpool (Oct 2027, Midnight Shire).
  fish(MOONPOOL, "moon-koi", "koi-base", "#E4E6EE", [30, 55], [], "N · N · P", { temper: "sulker" }),
  fish(MOONPOOL, "starry-perch", "own-freshwater-fish", "#3A4A7A", [16, 30], ["weather:fair"], "N — N · P", { temper: "steady" }),
  fish(MOONPOOL, "owl-gudgeon", "own-freshwater-fish", "#6A5E4E", [10, 20], ["weather:fog"], "N · — N P", { temper: "sulker" }),
  fish(MOONPOOL, "crescent-dace", "own-freshwater-fish", "#5A6A8A", [12, 22], [], "N · N · N · P", { temper: "zigzag" }),
  fish(MOONPOOL, "dozy-roach", "own-freshwater-fish", "#8A7AA8", [12, 24], ["weather:overcast"], "— N · P", { temper: "sulker" }),
  fish(MOONPOOL, "yawning-gudgeon", "own-freshwater-fish", "#5A5A7A", [10, 18], [], "— N · P", { temper: "sulker" }),
  fish(MOONPOOL, "moonsilver-char", "own-freshwater-fish", "#E4E8F2", [30, 55], ["season:frost"], "N — — N · — P", { temper: "sprinter", rare: true }),
  // The Purl (Nov 2027, the medieval village).
  fish(THE_PURL, "knit-one-perch", "own-freshwater-fish", "#8A3A3A", [14, 28], ["weather:snow"], "N · N · P", { temper: "steady" }),
  fish(THE_PURL, "pikeman", "great-barracuda-8dd12b", "#5F6B3A", [45, 85], [], "— — N P", { temper: "sprinter" }),
  fish(THE_PURL, "jester-minnow", "own-freshwater-fish", "#D8A02E", [4, 8], ["weather:fair"], "N · — N · P", { temper: "zigzag" }),
  fish(THE_PURL, "stitch-dace", "own-freshwater-fish", "#9A6A5A", [12, 22], [], "N · N · P", { temper: "zigzag" }),
  fish(THE_PURL, "yarn-eel", "own-freshwater-fish", "#B85A4A", [45, 85], ["season:frost"], "N — N · — P", { temper: "zigzag", rare: true }),
  // The Sleigh Run (Dec 2027, the Christmas village).
  fish(SLEIGH_RUN, "tinsel-minnow", "own-freshwater-fish", "#C8CED6", [4, 8], [], "N · N · P", { temper: "zigzag" }),
  fish(SLEIGH_RUN, "cocoa-carp", "own-freshwater-fish", "#6A4A3A", [26, 46], ["weather:snow"], "N — N · P", { temper: "sulker" }),
  fish(SLEIGH_RUN, "sleighbell-dace", "own-freshwater-fish", "#E8E2D2", [12, 22], ["weather:breezy"], "N · N · N · P", { temper: "sprinter" }),
  fish(SLEIGH_RUN, "snowball-minnow", "own-freshwater-fish", "#E8EEF2", [4, 8], [], "N · — N · P", { temper: "steady" }),
  fish(SLEIGH_RUN, "garland-eel", "own-freshwater-fish", "#2E6A3E", [50, 95], ["season:frost"], "N · — N · — P", { temper: "steady", rare: true }),
]);

// The fish whose first entry pays the `fishlog` claim once each (src/economy/sources.js FISH_LOG).
// In the log's order (src/economy/sources.js, append only): a fish added in the middle of its water's table, such as
// the new waters' any-time fish (2026-11-27), is at the end of the log. One missing from the log sorts first, so the
// test holding the two equal still catches it.
const LOG_ORDER = new Map(Object.keys(FISH_LOG).map((id, k) => [id, k]));
export const FISH_LOG_IDS = Object.freeze(FOUNDING_FISH.map((f) => f.id).sort((a, b) => (LOG_ORDER.get(a) ?? -1) - (LOG_ORDER.get(b) ?? -1)));

// --- A generated province's six (2.10) ----------------------------------------------------------------------------
//
// Dealt once into a province's pack at approval, as positions (milestone 7 R10, src/lib/fish-gen.js, main's side so the
// dealer can deal them); fishing reads them back from the pack (`packFish` below).

export { GEN_ADJECTIVES, GEN_NOUNS, GEN_RHYTHMS, GEN_NOTES, GEN_TIMES, dealSix } from "@/lib/fish-gen";

// --- Waters -------------------------------------------------------------------------------------------------------

// The waters this player can sit at: every `water` spot of every place they can reach (placesOpenTo), and Hazard's
// Waters once the map has them (`hazard`: the map's stops, none yet). Each: { key ("<place>:<spot>"), place, spot }.
export function watersOpen(from = [], { hazard = [] } = {}) {
  const out = [];
  for (const { place, spots = [] } of from) {
    for (const spot of spots) if (spot.kind === "water") out.push({ key: `${place}:${spot.id}`, place, spot: spot.id });
  }
  for (const stop of hazard) out.push({ key: `hazard:${stop.water}`, place: "hazard", spot: stop.id });
  return out;
}

// A water's six: the founding or Hazard's table, a hand-made province's written six, or a generated province's from
// its pack (`pack.fish`: positions, src/lib/fish-gen.js). None for a water with no table.
export function fishOf(water, { pack = null } = {}) {
  const written = FOUNDING_FISH.filter((f) => f.water === water);
  if (written.length) return written;
  // A hand-made province's own lake: its six, dealt once and written down (province-fish.js).
  if (PROVINCE_FISH[water]) return PROVINCE_FISH[water];
  return packFish(water, pack);
}

// A fish with every time-of-day tag taken out of its condition (the owner, 2026-11-27: no fish waits for an hour). A
// generated province's fish may have been dealt an hour (GEN_TIMES, FISH_WHENS: append only, stored positions point
// into them); it is read back without it, so it bites whatever the hour and no stored position changes. An entry
// that was only hours goes, and a fish that was only hours bites any time.
const isHour = (tag) => typeof tag === "string" && tag.startsWith("time:");
export function noHours(f) {
  const when = [];
  for (const entry of f.when || []) {
    if (Array.isArray(entry)) {
      const left = entry.filter((tag) => !isHour(tag));
      if (left.length === entry.length) when.push(entry);
      // Any one of the tags holding was enough, and an hour always would; so the whole entry always holds.
    } else if (!isHour(entry)) when.push(entry);
  }
  return when.length === (f.when || []).length ? f : Object.freeze({ ...f, when: Object.freeze(when) });
}

// A generated province's six, read back from its pack's positions (src/lib/fish-gen.js, milestone 7 R10): the pack
// given, or the province's own (PACKS). Only for the district's own water spot; coloured by the district's palette
// (its accent, its green, its ground). The same objects every time (kept by water).
const packFishCache = new Map();
function packFish(water, given = null) {
  const at = String(water || "").lastIndexOf(":");
  if (at <= 0) return [];
  const province = water.slice(0, at);
  const pack = given || dealtPackOf(province);
  if (!pack?.fish?.length || pack.province !== province) return [];
  const key = `${water}|${pack.fish.join(",")}`;
  if (packFishCache.has(key)) return packFishCache.get(key);
  const district = districtFor(province) || {};
  const spot = spotsFor(district).find((s) => s.kind === "water" && `${province}:${s.id}` === water);
  // A pack handed in for a water its district does not have (a test, a preview) is read with the default colours.
  const palette = spot ? [district.landmark?.colour, district.features?.[0]?.colour, district.ground].filter(Boolean) : [];
  const six = spot || given ? fishFromPositions(province, pack.fish, { palette, water }).map(noHours) : [];
  // An empty answer is not kept: the province may not have arrived yet (its district is unknown until it does).
  if (six.length) packFishCache.set(key, six);
  return six;
}
const PROVINCE_LIST = Object.values(PROVINCE_FISH).flat();
// A fish by id; a generated province's ("<province>:<n>") from its pack, as fishOf reads it.
export const fishById = (id, options = {}) => FOUNDING_FISH.find((f) => f.id === id) || PROVINCE_LIST.find((f) => f.id === id) || generatedFish(id, options.pack) || null;
function generatedFish(id, pack) {
  const at = String(id || "").lastIndexOf(":");
  if (at <= 0) return null;
  const province = id.slice(0, at);
  if (pack && pack.province === province) return packFish(`${province}:${(spotsFor(districtFor(province)).find((s) => s.kind === "water") || { id: "lake" }).id}`, pack).find((f) => f.id === id) || null;
  const district = districtFor(province);
  for (const spot of spotsFor(district).filter((s) => s.kind === "water")) {
    const found = packFish(`${province}:${spot.id}`, pack).find((f) => f.id === id);
    if (found) return found;
  }
  return null;
}
export const hasFish = (water, options) => fishOf(water, options).length > 0;

// The fish about today at a water (the same for everyone): of the six whose conditions can hold today, four in the
// day's order (fewer when fewer can), never fewer than two when two can. The legendary is never dealt: it is found.
export function bitingToday(water, day, options = {}) {
  const six = fishOf(water, options).filter((f) => !f.legendary);
  const can = six.filter((f) => canHold(f.when, { day }));
  const order = can.map((f) => ({ f, at: hashString(`rpg|fish|${day}|${water}|${f.id}`) })).sort((a, b) => a.at - b.at || (a.f.id < b.f.id ? -1 : 1));
  const count = Math.min(order.length, Math.max(ABOUT_LEAST, ABOUT));
  return order.slice(0, count).map(({ f }) => f);
}

// --- The Angler's stop (Hazard's Waters) --------------------------------------------------------------------------
//
// Each day the Angler stands at one of the map's water stops, the same one for everyone that day (picked from
// every stop the map has, not the player's open ones: src/rpg/ui/Fishing.jsx), and is seen there by whoever that stop
// is open to. He has a word on what is about there: a fish the player has logged by name, or the rhythm of one they
// have not.
// He is there all day, whatever the hour (the owner, 2026-11-27: the town keeps one fair afternoon; until then he
// stood there only from 6 am to noon on the player's clock).
export const ANGLER_BODY = "lake-angler-1c4740";

// The stops he can stand at: every one but a landing that can be boat-only (src/lib/waters.js BOAT_ONLY_LANDINGS, the
// same list for everyone, so his pick is too). `stops`: the map's, [{ id, water, kind }].
export const anglerStops = (stops) => (stops || []).filter((stop) => !(stop.kind === "landing" && BOAT_ONLY_LANDINGS.includes(stop.water)));

// The stop's id today, or null (no stops). `stops`: [{ id }], every stop on the map.
export function anglerStop(stops, day) {
  const ids = (stops || []).map((stop) => stop.id).sort();
  if (!ids.length) return null;
  return ids[hashString(`rpg|angler|${day}`) % ids.length];
}

// Where a player sees him today: the day's stop (from every stop on the map, the same for everyone) if it is
// one of `open` (the stops open to this player), else nowhere. `stops`, `open`: [{ id }].
export function anglerSeenAt(stops, open, day) {
  const id = anglerStop(stops, day);
  return id && (open || []).some((stop) => stop.id === id) ? id : null;
}

// His word at a water today: { key, fish?, rhythm? } (strings fishAnglerTipKnown / fishAnglerTipNew), or null.
export function anglerTip(water, day, log = {}) {
  const about = bitingToday(water, day);
  if (!about.length) return null;
  const known = about.find((f) => log[f.id]);
  if (known) return { key: "fishAnglerTipKnown", fish: known };
  return { key: "fishAnglerTipNew", fish: about[0], rhythm: rhythmWords(about[0].rhythm) };
}

// --- A cast -------------------------------------------------------------------------------------------------------

// A rhythm as a timeline from the first nibble (seconds): [{ at, kind: "nibble" | "pull" }].
export function timeline(rhythm, wait = 0) {
  const out = [];
  let t = wait;
  for (const beat of String(rhythm).split(/\s+/).filter(Boolean)) {
    if (beat === "N") {
      out.push({ at: t, kind: "nibble" });
      t += BEAT.nibble;
    } else if (beat === "·") t += BEAT.short;
    else if (beat === "—") t += BEAT.long;
    else if (beat === "P") {
      out.push({ at: t, kind: "pull" });
      break;
    }
  }
  return out;
}
// A rhythm in words, for screen readers: "nibble, nibble, pull".
export const rhythmWords = (rhythm) =>
  String(rhythm)
    .split(/\s+/)
    .filter((b) => b === "N" || b === "P")
    .map((b) => (b === "N" ? "nibble" : "pull"));

export const strikeWindow = (angling = 0) => WINDOW + WINDOW_STEP * Math.max(0, Math.min(3, angling));

// Misses in a row today for a fish.
export function missesToday(state, fishId, day) {
  const pity = state?.fishing?.pity;
  return pity && pity.day === day ? pity[fishId] || 0 : 0;
}

// What bites on cast `n`: { kind: "fish", fish, wait, events, pull, window, mm, pity } or { kind: "junk", junk,
// wait }. `tags`: the hour's contextOn tags (a fish bites only while its condition holds). `angling`: the knack's
// step. `first`: the very first cast (the Pondmaster, guaranteed, and taking pity at once).
// `legend` false: no legendary fish on this cast (from the boat: the coelacanth bites only at Hazard's jetty, the owner,
// 2026-11-23). The roll for it is still made, so every other cast's fish is the same either way.
export function biteFor({ seed, day, water, n, tags, angling = 0, state = null, first = false, pack = null, legend: legendOk = true }) {
  const rng = createSeededRng(`rpg|cast|${seed}|${day}|${water}|${n}`);
  const wait = WAIT[0] + rng() * (WAIT[1] - WAIT[0]);
  const six = fishOf(water, { pack });
  let chosen = null;
  if (first) chosen = six.find((f) => f.id === "pondmaster") || null;
  if (!chosen) {
    if (rng() < 1 / JUNK_ONE_IN) return { kind: "junk", junk: JUNK[Math.floor(rng() * JUNK.length)], wait, shadow: "small" };
    const legend = six.find((f) => f.legendary);
    if (legend && holdsIn(tags, legend.when) && rng() < 1 / COELACANTH_ONE_IN[Math.max(0, Math.min(3, angling))] && legendOk) chosen = legend;
  }
  if (!chosen) {
    const about = bitingToday(water, day, { pack });
    let pool = about.filter((f) => holdsIn(tags, f.when));
    if (!pool.length) pool = six.filter((f) => !f.legendary && holdsIn(tags, f.when));
    if (!pool.length) pool = about;
    if (!pool.length) return { kind: "junk", junk: JUNK[Math.floor(rng() * JUNK.length)], wait, shadow: "small" };
    const weight = (f) => (f.rare ? RARE_WEIGHT * 2 ** Math.max(0, Math.min(3, angling)) : COMMON_WEIGHT);
    let roll = rng() * pool.reduce((sum, f) => sum + weight(f), 0);
    chosen = pool[pool.length - 1];
    for (const f of pool) {
      roll -= weight(f);
      if (roll < 0) {
        chosen = f;
        break;
      }
    }
  }
  const events = timeline(chosen.rhythm, wait);
  const pull = events.find((e) => e.kind === "pull").at;
  const pity = first || Boolean(chosen.legendary) || missesToday(state, chosen.id, day) >= PITY_AFTER;
  const [lo, hi] = chosen.size;
  const mm = Math.round((lo + rng() * (hi - lo)) * 10);
  return { kind: "fish", fish: chosen, wait, events, pull, window: pity ? PITY_HOLD : strikeWindow(angling), mm, pity, shadow: shadowOf(chosen, mm) };
}

// The shadow a bite casts in the water before its nibbles (the owner, 2026-11-28): "small", "medium" or "big" by the
// catch's own length, and "huge" for a legendary, so a big shadow is something to get excited about. Junk is a small
// one (it could be anything). Drawn by the map (src/game/placed-scene.js `shape: "shadow"`); nothing it draws is random.
export const SHADOW_SIZES = Object.freeze(["small", "medium", "big", "huge"]);
export function shadowOf(fish, mm) {
  if (!fish) return "small";
  if (fish.legendary) return "huge";
  const cm = mm / 10;
  return cm >= 45 ? "big" : cm >= 20 ? "medium" : "small";
}
// When the shadow comes in, in seconds from the cast: SHADOW_LEAD before the first nibble (or the junk's tug), never
// before SHADOW_FROM (the float has to land first).
export const shadowAt = (bite) => Math.max(SHADOW_FROM, (Number(bite?.wait) || 0) - SHADOW_LEAD);

// A strike `at` seconds into the cast: "caught", "keen" (before the pull) or "late" (after the window). No strike at
// all is `at` null, which is late once the window has passed.
export function strikeResult(bite, at) {
  if (at == null) return "late";
  if (at < bite.pull) return "keen";
  return at <= bite.pull + bite.window ? "caught" : "late";
}

// --- The log and pay ------------------------------------------------------------------------------------------------

const fishingOf = (state) => state?.fishing || { log: {}, junk: {}, pity: { day: "" } };
const withFishing = (state, fishing) => ({ ...state, fishing });

// A missed fish: one more in a row today (reset on a new day).
export function noteMiss(state, fishId, day) {
  const f = fishingOf(state);
  const pity = f.pity?.day === day ? { ...f.pity } : { day };
  pity[fishId] = (pity[fishId] || 0) + 1;
  return withFishing(state, { ...f, pity });
}

// The first of the day's catch claims not yet taken, or null once all three are.
export const freeCatch = (claimed) => CATCH_CLAIMS.find((source) => !claimed(source)) || null;

// A fish caught (and let go): the log, the pity reset, the claims and the facts. `claimed(source)`: today's daily
// claim taken; `loggedPaid(id)`: the one-off `fishlog:<id>` taken. Returns { state, entry, isNew, best, claims:
// { day: [[source, day, coins]], once: [[key, coins]] }, facts, proved }.
export function landCatch(state, { fish: caught, water, mm, day, claimed = () => false, loggedPaid = () => false }) {
  const f = fishingOf(state);
  const before = f.log[caught.id];
  const entry = before ? { ...before, n: before.n + 1, ...(mm > before.best ? { best: mm, at: water } : {}) } : { first: day, best: mm, at: water, n: 1 };
  const isNew = !before;
  const pity = f.pity?.day === day ? { ...f.pity } : { day };
  delete pity[caught.id];
  let next = { ...f, log: { ...f.log, [caught.id]: entry }, pity };
  // Only the coelacanth proves Hazard right (his plaque's brass line at the Mere): another water's legendary is logged
  // and paid as any fish, and has no story of its own yet.
  const proved = caught.legendary && caught.id === "coelacanth" && !f.proved;
  if (proved) next = { ...next, proved: day };
  const daily = [];
  const once = [];
  const slot = freeCatch(claimed);
  if (slot) daily.push([slot, day, PAY.catch]);
  if (isNew) {
    if (FISH_LOG_IDS.includes(caught.id)) {
      if (!loggedPaid(caught.id)) once.push([`${LOG_CLAIM}:${caught.id}`, PAY.log]);
    } else if (!claimed(LOG_NEW_CLAIM)) daily.push([LOG_NEW_CLAIM, day, PAY.log]);
  }
  // Every catch is found (a favour asking for this fish waits on it); a paid one also finishes the pastime.
  const facts = [{ kind: "item.found", data: { item: `fish:${caught.id}` } }, ...(slot ? [{ kind: "pastime.finished", data: { pastime: "fishing" } }] : [])];
  return { state: withFishing(state, next), entry, isNew, best: !isNew && mm > before.best, claims: { day: daily, once }, facts, proved };
}

// Something else came up: logged on the last page, never paid.
// After the catch (the owner, 2026-11-30: planning doc fishing-catch-review-2026-11-30 and the mockups on the canvas
// "Puttlandia: after the catch"). What kind of moment a catch is: a fish already in the log comes straight to the
// board ("repeat"); a new one, a rare one and a legendary one each get a beat first, the camera on the citizen holding
// it up, for CATCH_BEAT seconds (skippable). `isNew` is landCatch's.
export const CATCH_MOMENTS = Object.freeze(["repeat", "new", "rare", "legendary"]);
export const CATCH_BEAT = Object.freeze({ repeat: 0, new: 1.2, rare: 2, legendary: 3 });
export function catchMoment(fish, isNew) {
  if (fish?.legendary) return "legendary";
  if (!isNew) return "repeat";
  return fish?.rare ? "rare" : "new";
}
// The measuring board's ruler, in whole centimetres from 0: long enough for the biggest of the water's fish (its
// legendary aside, which would shrink every other catch to a sliver), or for this catch's own range if longer, rounded
// up to the next 10. Never under 30 (a minnow pond's ruler is still a ruler).
export const RULER_LEAST = 30;
export function rulerFor(waterFish, fish) {
  const top = Math.max(0, ...(Array.isArray(waterFish) ? waterFish : []).filter((f) => !f?.legendary).map((f) => Number(f?.size?.[1]) || 0), Number(fish?.size?.[1]) || 0);
  return Math.max(RULER_LEAST, Math.ceil(top / 10) * 10);
}

export function landJunk(state, what) {
  const f = fishingOf(state);
  return {
    state: withFishing(state, { ...f, junk: { ...f.junk, [what]: (f.junk[what] || 0) + 1 } }),
    facts: [{ kind: "item.found", data: { item: `junk:${what}` } }],
  };
}

// How many of the day's three are paid.
export const paidToday = (claimed) => CATCH_CLAIMS.filter((source) => claimed(source)).length;

// The log's count for a water: { n logged, total }.
export function logCount(state, water, options = {}) {
  const six = fishOf(water, options);
  const log = fishingOf(state).log;
  return { n: six.filter((f) => log[f.id]).length, total: six.length };
}

// Whether the player has met fishing: Hazard's notes handed over (the log exists, or the Angler's first offer taken).
export const metFishing = (state) => Boolean(state?.fishing);

// The day the Angler first offers (1.5): day 4 to 7 after the prologue, dealt from the player's seed.
export function anglerDay(seed) {
  return 4 + (hashString(`rpg|angler|${seed}`) % 4);
}
export const POND_WATER = POND;
export const PLACE_TOWN = PUTTINGTON;

// ---------------------------------------------------------------------------------------------------------------
// Playing the fish (the owner's option B, 2026-11-16): after the strike, big and rare fish fight before they land.
// The fish runs left or right and rests, in turns dealt from the cast; the player drags against the run and reels
// while it rests. Reeling into a run draws the line too tight: it slips, and eases as soon as the player lets up.
// Nothing ever snaps, so a hooked fish is always landed in the end.
// ---------------------------------------------------------------------------------------------------------------

// A common fish fights only in the top tenth of its size range, as every rare one does (the owner, 2026-11-28: a third
// of common catches fighting was too many; planning doc fishing-fun-review-2026-11-28, item 2).
export const FIGHT_TOP = 0.9;
export const FIGHT_PHASES = 12;
export const FIGHT_CENTRE = 0.3; // the middle of the pad, where holding reels
const LINE_SPARE = 4; // how much more line a fish can take than it started with

// How much line goes out at the strike, by tier, in metres (before size: SIZE_PULL), and when the fish tires: after
// `[after, ramp]` seconds it begins to tire, and is spent `ramp` seconds later (the owner, 2026-11-28: every fight ends,
// whoever is playing; planning doc fishing-fun-review-2026-11-28, items 1 and 3). A tiring fish takes less line on its
// runs, the line sings less, and a spent one can be reeled in even as it runs (at TIRED_REEL of a rest's speed); left
// alone it still never lands. Tuned to a player half a second behind the fish: about 6 s for a common fish, 15 for a
// rare one and 30 for a legendary (tests/fish-tempers.test.js).
export const FIGHT_LINE = Object.freeze({ common: 1.2, rare: 2.4, legendary: 3 });
export const FIGHT_TIRE = Object.freeze({ common: Object.freeze([4, 4]), rare: Object.freeze([6, 7]), legendary: Object.freeze([12, 10]) });
export const TIRED_REEL = 0.35;
export const tierOf = (fish) => (fish?.legendary ? "legendary" : fish?.rare ? "rare" : "common");
// How tired the fish is at `t` seconds: 0 fresh to 1 spent.
export function tiredAt(fight, t) {
  const [after, ramp] = fight?.tire || [Infinity, 1];
  return Math.max(0, Math.min(1, (t - after) / (ramp || 1)));
}

// How a fish fights (its temperament, the owner's ruling of 2026-11-27): a fish's `temper` multiplies the length of its
// runs and of its rests, and `reel` the speed of reeling while it rests: a sulker's rests are heavy (x0.6), a sprinter's
// short but quick to reel, and a zigzagger changes direction on every run. A fish with no temper is steady: the rhythm
// every fish always had, though size (below) now scales its runs and line too, so no fight is quite as before.
// Tuned to a typical player (the owner, 2026-11-27): one who answered each turn a quarter of a second late; since
// 2026-11-28 half a second, with shorter fights (FIGHT_LINE, FIGHT_TIRE; tests/fish-tempers.test.js). The sprinter's
// reel is x2.35, chosen so a sprinter took about as long to land as a steady fish of its tier in the 2026-11-27 tuning
// (rare: 25.8 s against 25.0 s, median); since 2026-11-28 a rare sprinter's median is 16.5 s against 13.9 s steady.
export const TEMPERS = Object.freeze({
  steady: Object.freeze({ run: 1, rest: 1, reel: 1, flip: false }),
  sprinter: Object.freeze({ run: 1.45, rest: 0.6, reel: 2.35, flip: false }),
  sulker: Object.freeze({ run: 0.7, rest: 1.6, reel: 0.6, flip: false }),
  zigzag: Object.freeze({ run: 0.6, rest: 0.7, reel: 1, flip: true }),
});
export const temperOf = (fish) => (fish && typeof fish.temper === "string" && Object.hasOwn(TEMPERS, fish.temper) ? fish.temper : "steady");
// How a fight's rests feel on the pad, decided once per fight from its reel: "heavy" (slow, a sulker), "quick" (fast,
// a sprinter) or "rest".
export const restTone = (fight) => ((fight?.reel ?? 1) < 1 ? "heavy" : (fight?.reel ?? 1) > 1 ? "quick" : "rest");

// Size sets how hard it pulls: where the catch sits in its size range (0 the smallest, 1 the biggest) scales the runs a
// little (0.95 to 1.10) and the line out fully (0.85 to 1.25), never the rests (the owner, 2026-11-27: size counts less
// on runs, fully on the line). Tier strength still applies on top. A common fish fights only from 0.9 of its range
// (FIGHT_TOP), so its runs are x1.085 to x1.10 and its line x1.21 to x1.25; a rare or legendary one fights at any size.
export const SIZE_PULL = Object.freeze({ run: Object.freeze([0.95, 1.1]), line: Object.freeze([0.85, 1.25]) });
export function sizeAt(fish, mm) {
  const [lo, hi] = fish.size;
  if (!(hi > lo)) return 0.5;
  return Math.max(0, Math.min(1, (mm / 10 - lo) / (hi - lo)));
}
// { run, line }: the size's factors on the runs and on the line out.
export function sizePull(fish, mm) {
  const at = sizeAt(fish, mm);
  const [r0, r1] = SIZE_PULL.run;
  const [l0, l1] = SIZE_PULL.line;
  return { run: r0 + (r1 - r0) * at, line: l0 + (l1 - l0) * at };
}

export function fights(fish, mm) {
  if (!fish) return false;
  if (fish.rare || fish.legendary) return true;
  const [lo, hi] = fish.size;
  return mm >= Math.round((lo + (hi - lo) * FIGHT_TOP) * 10);
}

// A fight dealt from the cast: { strength, temper, size ({ run, line }), reel, line (metres out), script: [{ kind: "run", dir: -1 | 1,
// dur } | { kind: "rest", dur, heavy? }] }. Legendary fish pull hardest, then rare ones, then a big common one; the
// temper sets the rhythm and the size how long each run lasts and how much line goes out. The numbers are drawn in the
// same order whatever the temper (a zigzagger's later directions are drawn and set aside), so a temper or a size
// changes the lengths and never which numbers a cast is dealt.
export function fightFor({ seed, fish, mm }) {
  const rng = createSeededRng(`rpg|fight|${seed}|${fish.id}|${mm}`);
  const strength = fish.legendary ? 1.5 : fish.rare ? 1.25 : 1;
  const temper = temperOf(fish);
  const how = TEMPERS[temper];
  const size = sizePull(fish, mm);
  const heavy = how.reel < 1; // a sulker's rests are heavy
  const script = [];
  let dir = 0;
  for (let i = 0; i < FIGHT_PHASES; i++) {
    if (i % 2 === 0) {
      const drawn = rng() < 0.5 ? -1 : 1;
      dir = how.flip && dir ? -dir : drawn;
      script.push({ kind: "run", dir, dur: Number(((1.6 + rng() * 1.2) * strength * how.run * size.run).toFixed(2)) });
    } else {
      const dur = Number((((1.4 + rng() * 1) / strength) * how.rest).toFixed(2));
      script.push(heavy ? { kind: "rest", dur, heavy: true } : { kind: "rest", dur });
    }
  }
  const pull = { run: Number(size.run.toFixed(3)), line: Number(size.line.toFixed(3)) };
  const tier = tierOf(fish);
  return { strength, temper, size: pull, reel: how.reel, line: Number((FIGHT_LINE[tier] * size.line).toFixed(2)), tire: FIGHT_TIRE[tier], script };
}

// Which turn of the script is playing at `t` seconds (the script loops).
export function fightPhase(fight, t) {
  const total = fight.script.reduce((n, p) => n + p.dur, 0);
  let at = t % total;
  for (const phase of fight.script) {
    if (at < phase.dur) return phase;
    at -= phase.dur;
  }
  return fight.script[0];
}

export const fightStart = (fight) => ({ t: 0, line: fight.line, tension: 0.2, tight: false, landed: false, tired: 0 });

const toward = (value, goal, rate, dt) => (value < goal ? Math.min(goal, value + rate * dt) : Math.max(goal, value - rate * dt));

// One step of `dt` seconds. `pull` is the player's thumb (or arrow keys) across the pad, -1 left to 1 right; `hold` is
// a press. Holding in the middle reels. Returns the next { t, line, tension, tight, landed, kind, tired } where kind is
// "left" or "right" (running that way), "rest", or "tight", and `tired` how spent the fish is (tiredAt).
export function fightStep(fight, st, { pull = 0, hold = false }, dt) {
  if (st.landed) return st;
  const s = fight.strength;
  const phase = fightPhase(fight, st.t);
  const reeling = hold && Math.abs(pull) < FIGHT_CENTRE;
  const tired = tiredAt(fight, st.t);
  const fresh = 1 - tired;
  let { line, tension } = st;
  if (phase.kind === "run") {
    const against = -phase.dir * pull; // pulling right against a run left is against it
    if (reeling) {
      tension += 0.9 * s * fresh * dt;
      line -= (1.4 / Math.sqrt(s)) * (fight.reel ?? 1) * TIRED_REEL * tired * dt; // a spent fish comes in even as it runs
    } else if (against > 0.4) {
      tension = toward(tension, 0.45, 1.5, dt);
      line += 0.1 * s * fresh * dt;
    } else {
      tension = toward(tension, against < -0.4 ? 0.15 : 0.25, 1.5, dt);
      line += 0.55 * s * fresh * dt;
    }
  } else if (reeling) {
    line -= (1.4 / Math.sqrt(s)) * (fight.reel ?? 1) * dt; // slower in a sulker's heavy rest, faster in a sprinter's
    tension = toward(tension, 0.35, 1.5, dt);
  } else tension = toward(tension, 0.1, 1, dt);
  let tight = st.tight;
  if (tension >= 1) tight = true;
  if (tight) {
    line += 0.8 * fresh * dt; // the line slips while it sings (less as the fish tires)
    if (!reeling) tension -= 0.8 * dt;
    if (tension < 0.7) tight = false;
  }
  tension = Math.max(0, Math.min(1, tension));
  line = Math.min(fight.line + LINE_SPARE, line);
  const landed = line <= 0;
  const kind = tight ? "tight" : phase.kind === "run" ? (phase.dir < 0 ? "left" : "right") : "rest";
  return { t: st.t + dt, line: Math.max(0, line), tension, tight, landed, kind, tired };
}
