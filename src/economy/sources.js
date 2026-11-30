// Every way to earn, as rows (docs/economy.md, section 4). Golf's per-hole coins are the first row; the daily bonus the
// second. Ministry Permits adds its rows later.

import { isProduceSaturday, isShowSaturday } from "@/lib/clock";
import { ECONOMY_CONFIG } from "@/economy/config";
import { PACKS } from "@/lib/chapters/packs";
import { VOLUME_OPENS, liveDay } from "@/lib/live-days";

// Built holes (`custom`) and the tester pack always pay a flat completion (docs/economy.md, decisions 15 and 21, and
// from the first day since the owner's ruling of 2026-11-10 recorded there): a builder chooses their own par and can put the
// cup beside the tee, and the tester pack can be replayed, so neither may farm the bonuses or an event's multiplier.
export const FLAT_MODES = Object.freeze(["custom", "testpack"]);

// Coins for finishing a hole. The save counts exactly this (src/lib/save.js, `recordRound`); the result screen shows
// the same number. `repeat`: the hole was finished already today on this device, so it pays a token whatever the
// score, the mode or the day's event (decision 42: the save says which holes those are).
// `ace`: whether the card is an ace (src/lib/round.js); an Ace on Appeal pays as its card otherwise would, under par.
export function coinsForResult(strokes, par, multiplier = 1, mode = "", repeat = false, ace = strokes === 1) {
  if (repeat) return ECONOMY_CONFIG.coinsReplay;
  if (FLAT_MODES.includes(mode)) return ECONOMY_CONFIG.coinsPerHoleCompletion;
  const bonus = ace ? ECONOMY_CONFIG.coinsBonusAce : strokes <= par ? ECONOMY_CONFIG.coinsBonusUnderPar : 0;
  return Math.round((ECONOMY_CONFIG.coinsPerHoleCompletion + bonus) * (multiplier || 1));
}

// The most one hole can ever pay, for the wallet's ceiling on a device's golf coins (docs/economy.md, section 6.2).
export function mostOneHolePays(largestMultiplier) {
  return Math.ceil((ECONOMY_CONFIG.coinsPerHoleCompletion + ECONOMY_CONFIG.coinsBonusAce) * Math.max(1, largestMultiplier || 1));
}

// The one-off sources (a quest, a first-time reward), each with the most one claim can pay. A claim is keyed
// "<source>:<id>", and a claim whose source is not here pays nothing, so a crafted save cannot mint coins from made-up
// claims. A source with `ids` pays only the ids it lists, each at most its own amount: a made-up id pays nothing.
//   quest   Ministry Permits' quests and chapters, once each, keyed "quest:<quest id>" (docs/economy.md, decision 10:
//           quests and favours 40 to 150, chapters 300 to 500). The amounts are QUEST_REWARDS, the one place they live.
//   yearly  a standing quest's year (milestone 8: the yearly race), once a year, keyed "yearly:<quest id>:<year>"

// What each of Ministry Permits' rewarded quests pays, by quest id (src/rpg/quests/data.js; Volume One's chapters as
// docs/volumes/volume-one.md 4b). APPEND ONLY: an id here is a claim in players' saves.
export const DEALT_CHAPTER_COINS = 300;
// The yearly race's pay and the years it is paid for (milestone 8; its first year is VOLUME_TWO.yearly.from, which
// tests/live-day.test.js holds to this).
export const YEARLY_COINS = 150;
export const YEARLY_FROM = 2028;
export const YEARLY_YEARS = 50;
export const QUEST_REWARDS = Object.freeze({
  prologue: 300,
  atoll: 400,
  // Milestone 4 (docs/design/m4-volume-one.md 2.3): the founding chapters and the finale. Fold's interludes pay nothing.
  fondant: 400,
  canton: 400,
  dairy: 400,
  finale: 500,
  // Milestone 7 (docs/design/m7-compendium.md 4.6): each dealt chapter, "chapter-<province>", 300 (the bottom of the
  // chapters' band), one id per pack in PACKS, so the list grows with the packs and a made-up id pays nothing.
  ...Object.fromEntries(PACKS.map((pack) => [`chapter-${pack.province}`, DEALT_CHAPTER_COINS])),
  // Milestone 8 (docs/design/m8-volume-two.md 6.1): Volume Two's chapters and its finale, 3,100 in all. By quest id,
  // as Volume One's, so each is the claim "quest:<id>" (src/rpg/rewards.js).
  "v2-opening": 300,
  "v2-canton": 400,
  "v2-atoll": 400,
  "v2-fondant": 300,
  "v2-dairy": 300,
  "v2-course": 400,
  "v2-race": 500,
  "v2-table": 500,
  // The yearly race (m8 5.2): what one year pays ("a yearly event"). It is a standing quest, played under each year's
  // id, so each year is its own claim under STANDING_REWARDS ("yearly:v2-yearly:<year>"), at this amount.
  "v2-yearly": YEARLY_COINS,
});

// Standing quests' years (milestone 8, the yearly race): each year's id ("v2-yearly:2028") and what it pays, from the
// quest's first year (YEARLY_FROM, held to VOLUME_TWO.yearly.from by tests/live-day.test.js) for YEARLY_YEARS years, so
// a made-up year pays nothing. Claimed "yearly:<year's id>" (src/rpg/rewards.js), once a year. APPEND ONLY.
export const STANDING_REWARDS = Object.freeze(Object.fromEntries(Array.from({ length: YEARLY_YEARS }, (_, i) => [`v2-yearly:${YEARLY_FROM + i}`, QUEST_REWARDS["v2-yearly"]])));

// Each standing quest's live rule (the yearly race's race day; its `requires.live` in src/rpg/quests/volume-two.js,
// which tests/volume-two-hardening.test.js holds to this). A year's claim counts from that year's live day.
export const STANDING_LIVE = Object.freeze({ "v2-yearly": "summer:second-saturday" });

// The first day a one-off claim can count, by the reading device's clock (m8 14b), or "" for a claim that is due
// whenever it was filed. Day slots are treated the same way (`day > today` in the wallet):
//   quest:v2-<id>               Volume Two's chapters: from the volume's opening day (VOLUME_OPENS, src/lib/live-days.js,
//                               the volume record's own `opens.on`)
//   yearly:<standing>:<year>    a standing quest's year: from that year's live day, and never before the volume opens
// A claim not yet due pays nothing now; the wallet's forgiveness still counts it, as it counts every claimed slot.
const VOLUME_OF_QUEST = Object.freeze([["v2-", "volume-two"]]);
const opensOfQuest = (id) => {
  const row = VOLUME_OF_QUEST.find(([prefix]) => String(id).startsWith(prefix));
  return row ? VOLUME_OPENS[row[1]] || "" : "";
};
export function claimDueOn(source, id) {
  if (source === "quest") return opensOfQuest(id);
  if (source === "yearly") {
    const [base, year] = String(id).split(":");
    const day = Object.hasOwn(STANDING_LIVE, base) ? liveDay(STANDING_LIVE[base], Number(year)) : null;
    // A year with no live day is no year: it is never due.
    if (!day) return "9999-12-31";
    const opens = opensOfQuest(base);
    return opens > day ? opens : day;
  }
  return "";
}

// Postcards (docs/design/m5-pastimes.md 1.4, 3): the day's view, franked, pays 30 for the day it was taken; a view
// never franked before pays 20, the first three taken in a day.
export const VIEW_PAY = Object.freeze({ day: 30, new: 20 });
// Favours and chains (milestone 5, section 5): a favour by how far it sends you (Puttington, a province, two places),
// filed under the day it was dealt; a chain's last link, under its week's Monday (final review M5F-02).
export const FAVOUR_PAY = Object.freeze({ town: 40, province: 50, two: 60, chain: 150 });
// Fishing (milestone 5, section 2): the day's first three catches, and a fish's first entry in the log (once a species,
// by id; a generated province's fish through one daily slot).
export const FISH_PAY = Object.freeze({ catch: 15, log: 30 });
export const FISH_LOG = Object.freeze(
  Object.fromEntries(
    [
      "pondmaster", "drizzle-perch", "bandstand-bream", "spotted-scorecard", "moonlit-minnow", "ducks-shadow",
      "flamingo-chromis", "tribunal-tang", "sunset-angelfish", "lifeguard-cardinal", "foxface", "arcade-firefish",
      "millers-thumb", "turnstone-trout", "sluice-gudgeon", "breezy-dace", "lockkeepers-pike", "flour-carp",
      "far-rower-perch", "plaque-bream", "mist-char", "mere-monarch", "snowmelt-whitefish", "coelacanth",
      "racing-roach", "current-chub", "lane-dace", "ferry-gudgeon", "starting-pistol-pike", "golden-duckling-carp",
      // The new waters (the owner, 2026-11-27), in the order they arrive. Timber Run:
      "sawdust-dace", "lumberjack-perch", "knotty-gudgeon", "log-flume-eel",
      // The launch waters, then each with its province:
      "ember-perch", "kettle-koi", "ash-dace", "soot-minnow", "spa-bream", "springs-char", "cinder-gudgeon",
      "run-roach", "smoke-dace", "lava-eel", "dust-minnow", "prospector-perch", "dust-devil-chub", "rattlesnake-eel",
      "curd-carp", "churn-dace", "buttercup-minnow", "moonmilk-eel", "chrome-roach", "toll-pike", "neon-minnow",
      "dynamo-eel", "mascot-koi", "pennant-perch", "halftime-bream", "floodlight-dace", "rain-delay-gudgeon",
      "trophy-bream", "overspill-roach", "foam-minnow", "concourse-chub", "overflow-eel", "foghorn-carp",
      "buoy-perch", "tidewatch-dace", "netmender-crab", "the-wanderer", "sound-moray", "channel-roach",
      "deckhand-dace", "pier-perch", "lock-gate-eel", "millwheel-minnow", "grist-gudgeon", "wheelwright-pike",
      "harvest-eel", "petal-koi", "lantern-koi", "bonsai-minnow", "ribbon-eel", "circling-carp", "jet-lag-roach",
      "runway-minnow", "red-eye-eel", "toasted-koi", "campfire-perch", "graham-gudgeon", "marshmallow-minnow",
      "ghost-story-char", "burnt-bream", "bog-bream", "wader-gudgeon", "reed-dace", "squelch-frog", "murky-perch",
      "wisp-char", "creek-roach", "lily-perch", "dank-gudgeon", "bog-eel", "tuesday-trout", "tick-minnow",
      "pendulum-perch", "last-tuesdays-eel", "lost-property-carp", "platform-perch", "odd-mitten-gudgeon",
      "unclaimed-eel", "moon-koi", "starry-perch", "owl-gudgeon", "crescent-dace", "dozy-roach", "moonsilver-char",
      "knit-one-perch", "pikeman", "jester-minnow", "yarn-eel", "tinsel-minnow", "cocoa-carp", "sleighbell-dace",
      "garland-eel",
      // One more any-time fish for each new water (the owner, 2026-11-27), in arrival order:
      "bubble-minnow", "kiln-chub", "saddle-gudgeon", "pail-perch", "pinecone-minnow", "rivet-gudgeon",
      "season-ticket-roach", "turnstile-dace", "pebble-roach", "bollard-bream", "cog-minnow",
      "stepping-stone-gudgeon", "carry-on-carp", "kindling-dace", "puddle-minnow", "silt-dace", "calendar-carp",
      "timekeeper-roach", "yawning-gudgeon", "stitch-dace", "snowball-minnow",
    ].map((id) => [id, FISH_PAY.log])
  )
);

// The gnome census (docs/design/m5-pastimes.md 1.4, 4): 10 coins a gnome counted, at most six a day, and 25 the first
// time each gnome of the cast is registered. The ids are the cast's (src/rpg/pastimes/gnomes.js, CAST, held to this by
// tests/gnomes.test.js). APPEND ONLY: an id here is a claim in players' saves.
export const GNOME_PAY = Object.freeze({ counted: 10, registered: 25 });
export const GNOME_REGISTER = Object.freeze(
  Object.fromEntries(
    ["humphrey", "dimity", "old-tuppence", "barrow", "ottoline", "fennimore", "mabel", "cuthbert", "agnes", "percival", "bramble", "dot", "ignatius", "winifred", "gussie", "pip", "wendell", "thistle", "morris", "nell", "lumpkin", "barnacle", "clod", "marigold"].map((id) => [id, GNOME_PAY.registered])
  )
);

// A promotion's bonus by grade (rpg-design 5.3; the same rule as promotionBonus in src/rpg/unlocks.js, which the tests
// hold to it): 100, plus 100 for each ten grades. Grades 2 to 100: Grade 1 is where everyone starts.
export const PROMOTION_PAY = Object.freeze(Object.fromEntries(Array.from({ length: 99 }, (_, i) => [String(i + 2), 100 + 100 * Math.floor((i + 2) / 10)])));

export const CLAIM_SOURCES = Object.freeze({
  // `unpaid`: ids in QUEST_REWARDS that are never a claim (m8 14b). "v2-yearly" is the yearly race's amount, kept because
  // QUEST_REWARDS is append only, but the race pays only by its years ("yearly:v2-yearly:<year>", below): the game never
  // files "quest:v2-yearly", so one in a save was crafted, and pays nothing.
  quest: Object.freeze({ id: "quest", most: 500, ids: QUEST_REWARDS, unpaid: Object.freeze(["v2-yearly"]) }),
  // A standing quest's year (milestone 8: the yearly race), keyed "yearly:<quest id>:<year>".
  yearly: Object.freeze({ id: "yearly", most: YEARLY_COINS, ids: STANDING_REWARDS }),
  gnomereg: Object.freeze({ id: "gnomereg", most: GNOME_PAY.registered, ids: GNOME_REGISTER }),
  // A founding or Hazard's fish's first entry in Hazard's notes (m5 2.8).
  fishlog: Object.freeze({ id: "fishlog", most: FISH_PAY.log, ids: FISH_LOG }),
  // A promotion's postal order (docs/design/m4-volume-one.md 9.3): once per grade, keyed "promotion:<grade>".
  promotion: Object.freeze({ id: "promotion", most: 1000, ids: PROMOTION_PAY }),
});

// What a day's delivery round pays, by its class (docs/economy.md, decision 10: 150 to 250 a day by outcome; the owner's
// classes, 2026-11-12). A day pays its best class once: three day slots, the base and two top-ups, each written at most
// once a day, so a later round that earns a better class adds only the difference, and two devices' saves join without
// losing an upgrade (a day slot joins at the smaller of two amounts, never their sum).
export const DELIVERY_PAY = Object.freeze({ delivered: 150, second: 200, first: 250 });
// The founding customs' fee by how the round went (owner, 2026-11-14): 30 charmingly, 50 beautifully, once a day.
export const CUSTOM_PAY = Object.freeze({ charmingly: 30, beautifully: 50 });
// A passenger's fare (m5 6.2): the Ministry rate, 80 a fare, whatever the distance.
export const RIDE_PAY = 80;
// The car show (milestone 5, section 7.3): by rosette, Highly Commended to Best in Show, once a month. Paid through four
// day claims on the show's Saturday, one per rosette, each the step up, so a better rosette pays only the difference.
export const SHOW_PAY = Object.freeze([100, 175, 250, 300]);
// The Produce Show (docs/design/produce-show.md, phase 3): each class by rosette, Highly Commended to First Prize, once
// a month, through three day claims a class on the show's Saturday (each the step up); Best in Show a claim of its own.
export const PRODUCE_PAY = Object.freeze([40, 70, 100]);
export const PRODUCE_BEST_PAY = 100;
export const PRODUCE_CLASSES = Object.freeze(["heaviest", "peculiar", "dressed"]);

// The once-a-day sources, each with the most it can pay in a day.
//   delivery          a delivery round, any class (DELIVERY_PAY.delivered)
//   delivery_second   the top-up to Second class
//   delivery_first    the top-up from Second to First class
//   delivery_part     a round left unfinished, settled at the Post Office on a later day (fifty a parcel). It shares
//                     the day's base with `delivery`: the two count together at most DELIVERY_PAY.delivered, so a
//                     second device's settlement can neither shrink a finished round's pay in a join nor add to it
//                     (review, 2026-11-13)
// `only`: a source paid on certain days alone (the car show's, on its Saturday): the wallet counts no other day's slot.
export const DAILY_SOURCES = Object.freeze({
  daily: Object.freeze({ id: "daily", most: ECONOMY_CONFIG.coinsDailyFirstPlay }),
  delivery: Object.freeze({ id: "delivery", most: DELIVERY_PAY.delivered }),
  delivery_second: Object.freeze({ id: "delivery_second", most: DELIVERY_PAY.second - DELIVERY_PAY.delivered }),
  delivery_first: Object.freeze({ id: "delivery_first", most: DELIVERY_PAY.first - DELIVERY_PAY.second }),
  delivery_part: Object.freeze({ id: "delivery_part", most: DELIVERY_PAY.delivered, shares: "delivery" }),
  // The gnome census: one slot a gnome counted today (six only on Gnome Monday; the wallet allows six any day, so a
  // crafted save could find ten coins more on another day: accepted, as delivery_part's review did with its edge).
  gnome_1: Object.freeze({ id: "gnome_1", most: GNOME_PAY.counted }),
  gnome_2: Object.freeze({ id: "gnome_2", most: GNOME_PAY.counted }),
  gnome_3: Object.freeze({ id: "gnome_3", most: GNOME_PAY.counted }),
  gnome_4: Object.freeze({ id: "gnome_4", most: GNOME_PAY.counted }),
  gnome_5: Object.freeze({ id: "gnome_5", most: GNOME_PAY.counted }),
  gnome_6: Object.freeze({ id: "gnome_6", most: GNOME_PAY.counted }),
  // Postcards: filed under the day the card was taken, whenever it is franked.
  view: Object.freeze({ id: "view", most: VIEW_PAY.day }),
  view_new_1: Object.freeze({ id: "view_new_1", most: VIEW_PAY.new }),
  view_new_2: Object.freeze({ id: "view_new_2", most: VIEW_PAY.new }),
  view_new_3: Object.freeze({ id: "view_new_3", most: VIEW_PAY.new }),
  // Favours dealt on a day, filed under that day (three a dealt day at most), and a chain's last link.
  favour_a: Object.freeze({ id: "favour_a", most: FAVOUR_PAY.two }),
  favour_b: Object.freeze({ id: "favour_b", most: FAVOUR_PAY.two }),
  favour_c: Object.freeze({ id: "favour_c", most: FAVOUR_PAY.two }),
  chain: Object.freeze({ id: "chain", most: FAVOUR_PAY.chain }),
  // Fishing: the day's first three catches, and a generated province's fish entering the log (once a day at most).
  fish_1: Object.freeze({ id: "fish_1", most: FISH_PAY.catch }),
  fish_2: Object.freeze({ id: "fish_2", most: FISH_PAY.catch }),
  fish_3: Object.freeze({ id: "fish_3", most: FISH_PAY.catch }),
  fishlog_new: Object.freeze({ id: "fishlog_new", most: FISH_PAY.log }),
  // The founding customs (milestone 3, step 3.8; docs/design/m3b-customs.md 5): a custom that went charmingly pays the
  // base, one that went beautifully the top-up as well, once a day each; a better round later the same day pays only
  // the difference.
  custom_fondant: Object.freeze({ id: "custom_fondant", most: CUSTOM_PAY.charmingly }),
  custom_fondant_fine: Object.freeze({ id: "custom_fondant_fine", most: CUSTOM_PAY.beautifully - CUSTOM_PAY.charmingly }),
  custom_canton: Object.freeze({ id: "custom_canton", most: CUSTOM_PAY.charmingly }),
  custom_canton_fine: Object.freeze({ id: "custom_canton_fine", most: CUSTOM_PAY.beautifully - CUSTOM_PAY.charmingly }),
  custom_dairy: Object.freeze({ id: "custom_dairy", most: CUSTOM_PAY.charmingly }),
  custom_dairy_fine: Object.freeze({ id: "custom_dairy_fine", most: CUSTOM_PAY.beautifully - CUSTOM_PAY.charmingly }),
  // Passenger rides (milestone 5, step 6; m5 6.3): the day's two fares at the Ministry rate, whatever the distance.
  ride_1: Object.freeze({ id: "ride_1", most: RIDE_PAY }),
  ride_2: Object.freeze({ id: "ride_2", most: RIDE_PAY }),
  // The car show: one slot per rosette under the show's Saturday, each the step up to it (milestone 5, section 7.3).
  show_0: Object.freeze({ id: "show_0", most: SHOW_PAY[0], only: isShowSaturday }),
  show_1: Object.freeze({ id: "show_1", most: SHOW_PAY[1] - SHOW_PAY[0], only: isShowSaturday }),
  show_2: Object.freeze({ id: "show_2", most: SHOW_PAY[2] - SHOW_PAY[1], only: isShowSaturday }),
  show_3: Object.freeze({ id: "show_3", most: SHOW_PAY[3] - SHOW_PAY[2], only: isShowSaturday }),
  // The Produce Show: per class, one slot per rosette under its Saturday, each the step up; and Best in Show.
  ...Object.fromEntries(
    PRODUCE_CLASSES.flatMap((cls) => PRODUCE_PAY.map((coins, r) => [`produce_${cls}_${r}`, Object.freeze({ id: `produce_${cls}_${r}`, most: coins - (r ? PRODUCE_PAY[r - 1] : 0), only: isProduceSaturday })]))
  ),
  produce_best: Object.freeze({ id: "produce_best", most: PRODUCE_BEST_PAY, only: isProduceSaturday }),
});
