import { MapRide, RideDocketLine, TownRank } from "@/rpg/ui/Rides";
import { PullOver } from "@/rpg/ui/PullOver";
import { setActivities } from "@/lib/activities";
import { dayKey } from "@/lib/clock";
import { coolOffers } from "@/rpg/cool";
import { endingOffers } from "@/rpg/sides";
import { setOfferSource } from "@/dialogue/offers";
import { arrivalOffers } from "@/rpg/arrival-news";
import { setTopicSource } from "@/dialogue/topics";
import { setVoiceRegard } from "@/lib/voices";
import { regardOf } from "@/rpg/regard";
import { readFlags } from "@/lib/flags";
import { conversationTopics } from "@/rpg/conversation";
import { ChatDocketLine, ChatKey, Notebook } from "@/rpg/ui/Chat";
import { onFact } from "@/lib/facts";
import { tf } from "@/lib/i18n";
import { getSave, subscribeSave, updateSave } from "@/lib/player-store";
import { getSettings, subscribeSettings } from "@/lib/settings";
import { fillSlot } from "@/lib/slots";
import { getState, subscribeState, takeInDeviceStore, updateState } from "@/rpg/store";
import { isPlaying, startRuntime } from "@/rpg/runtime";
import { letterWaiting, papersStamped, startInvitation } from "@/rpg/invitation";
import { align, docketOf, fill, isOpen } from "@/rpg/quests/engine";
import { defsFor, questLine } from "@/rpg/quests/index";
import { questFact, questOffers, questTick, storyCompanionsOwed } from "@/rpg/quests/runtime";
import { lettersFor, setLetterSource, unreadLetters } from "@/rpg/letters";
import { ClerkMatterLine, InvitationHost, MinistryOfficeLine, PostOfficeLetter, RecordsClerk, SettingsMinistry } from "@/rpg/ui/Invitation";
import { DocketHost, PostOfficeMinistry, TownDocketLine } from "@/rpg/ui/Docket";
import { announce } from "@/rpg/ui/announce";
import { payOwed } from "@/rpg/rewards";
import { SceneCard } from "@/rpg/ui/Scene";
import { HomeDoor, HomeScreen, TourScreen, TryInGarden } from "@/rpg/ui/Home";
import { PassportPostcards } from "@/rpg/ui/Postcards";
import { hasHome } from "@/rpg/home";
import { PLANTS, growthOf } from "@/game/home-layout";
import { caredToday, isKnown, newTiers } from "@/rpg/companions/care";
import { MapRound, PostOfficeRound } from "@/rpg/ui/Deliveries";
import { MapDrive, StoryDriveHost, slipForEvents } from "@/rpg/ui/StoryDrive";
import { DistrictKiosk, MapCourse, TownBigLoop } from "@/rpg/ui/VolumeTwoLens";
import { afterwardsOffers } from "@/rpg/lens/volume-two";
import { raceNotices } from "@/rpg/lens/race-day";
import { DistrictFold, MapRaceDay, RaceDayThere, TownRaceDay } from "@/rpg/ui/RaceDay";
import { forceVolumeOpen } from "@/rpg/dev-volumes";
import { KnackLine, SpeechMark, StampMoment, WhileYouWereOut, pushMoves } from "@/rpg/ui/Moments";
import { CensusHost } from "@/rpg/ui/Census";
import ChapterClose from "@/rpg/ui/ChapterClose";
import { GnomeHost } from "@/rpg/ui/Gnomes";
import { DistrictThings, TownThings } from "@/rpg/ui/ThingsHere";
import { DistrictCamera, MapViews, PostOfficeViews, TownCamera } from "@/rpg/ui/Views";
import { MapBoating } from "@/rpg/ui/Boating";
import { FavourMark, FavoursHost, PostOfficeFavours, favourActivities } from "@/rpg/ui/Favours";
import { DistrictFishing, MapFishing, TownFishing } from "@/rpg/ui/Fishing";
import { pouchCards } from "@/rpg/pastimes/views";
import { MinistrySpread, PassportData, PassportSeal, ministryInPassport } from "@/rpg/ui/Passport";
import { BallotSlip } from "@/rpg/ui/Ballot";
import { setTagSource } from "@/dialogue/layer-tags";
import { refreshWorldView, setWorldView } from "@/lib/world-view";
import { floatMissing, viewFor, volumeOneOpen } from "@/rpg/view";
import { refreshCitizenWear, setCitizenWear } from "@/lib/citizen-wear";
import { promotionWaiting } from "@/rpg/promotion";
import { appointmentWaiting, gateViewOf, peregrineLetters } from "@/rpg/afterwards";
import { forgiveGifts, forgiveParts, giftsOverspent, partsOverspent } from "@/rpg/forgive";
import { refreshBorderView, setBorderView } from "@/lib/border-view";
import { PostOfficeFold } from "@/rpg/ui/PostFold";
import { PostOfficeAppointment } from "@/rpg/ui/Appointment";
import { PeregrineHome } from "@/rpg/ui/PeregrineHome";
import { circularNotices, greetingOffers } from "@/rpg/promotion-news";
import { companionOffers } from "@/rpg/companions/town-notice";
import { setGazetteNotices } from "@/lib/gazette-notices";
import { renderName } from "@/lib/names";
import { PostOfficePromotion } from "@/rpg/ui/Promotion";
import { wearOf } from "@/rpg/keepsakes";
import { PermitsHost, appointed } from "@/rpg/ui/Permits";
import { HoleTee } from "@/rpg/ui/Tee";
import { HoleAppeal, HoleCard } from "@/rpg/ui/Card";
import { GateCard, RibbonWatch } from "@/rpg/ui/Papers";
import { AtHeels, CarKeys, CarPlate, CarTicketKey, CarTune } from "@/rpg/ui/Car";
import { BenchTab } from "@/rpg/ui/Bench";
import { BandstandJudge, JudgingHost, judgingOffers } from "@/rpg/ui/customs/Judging";
import { TurnsHost, TurnsKey, turnsOffers } from "@/rpg/ui/customs/Turns";
import { SongHost, SongKey, songOffers } from "@/rpg/ui/customs/Song";
import { FlavourDress, LegationDelegates } from "@/rpg/ui/Flavour";
import { LegationRowDelegate, PreludeScene, onTalking, stopTalking, talkingTo } from "@/rpg/ui/Prelude";
import { GiftHost, GiveKey } from "@/rpg/ui/Gifts";
import { NoticeBoardHost, PetitionKey } from "@/rpg/ui/Sides";
import { AlmanacHost, MapProvince } from "@/rpg/ui/Almanac";
import { StandingMoment } from "@/rpg/ui/Standing";
import { HoleCompanion } from "@/rpg/ui/HoleCompanion";
import { HoleRival, HoleRivalCard, RivalBoard, rivalOffers } from "@/rpg/ui/Rivals";
import { pedigreeLetters, worldProvinces } from "@/rpg/companions/pedigree";
import { progressOf } from "@/rpg/progress";
import { warrantKinds, warrantLetters } from "@/rpg/companions/warrant";
import { patentKinds } from "@/rpg/companions/patent";
import { PostOfficePatent } from "@/rpg/ui/Patent";
import { RecordsDesk } from "@/rpg/ui/Warrant";
import { HoleDispensations } from "@/rpg/ui/Dispensation";
import ChampionFiler from "@/rpg/ui/ChampionFiler";
import VolumeReport from "@/rpg/ui/VolumeReport";
import ChampionsOut, { ChampionTalk } from "@/rpg/ui/Champions";
import PostOfficeParts, { PartsCounter } from "@/rpg/ui/Parts";
import SpotScenes from "@/rpg/ui/SpotScenes";
import HonoursBoard, { HonoursFrames, HonoursWall } from "@/rpg/ui/HonoursBoard";
import { RecordsShelf } from "@/rpg/ui/Shelf";
import { ChampionTee } from "@/rpg/ui/ChampionTee";
import { WelcomeMark } from "@/rpg/ui/WelcomeMark";
import DelegatePostcard, { PostcardCounter } from "@/rpg/ui/DelegatePostcard";
import { postcardsOn } from "@/rpg/delegate-postcards";
import { questLetters, setProvinceOpen } from "@/rpg/quests/runtime";
import { setVolumeOneFiled } from "@/rpg/quests/index";
import { reachOf, worldState } from "@/lib/world";
import { getWorldProgress } from "@/lib/world-store";
import { papersOf } from "@/lib/papers";
import { hasStory } from "@/rpg/ledger";
import { subscribeVisits, visitSlots } from "@/lib/scene-visit";
import { ShowTab, TownShow, judgeOffers, showNotices } from "@/rpg/ui/Show";
import { TownProduce, produceNotices } from "@/rpg/ui/Produce";
import { bestOf, noticeOn } from "@/rpg/pastimes/show";

// Where the layer starts, loaded only through the door (src/lib/ministry-door.js), in the browser, with the flag on.
// It starts the runtime, the invitation and the quests, gives the town its people's lines
// (src/dialogue/offers.js), and fills the screens' slots (src/lib/slots.jsx). A slot is filled only while it has
// something to show, so a screen can tell from the slot whether to make room.
//
//   app.overlay        the invitation's letter, and the Docket's sheet, drawn once over every screen
//   post.letters       the Ministry's envelope until it is answered; after a yes, the Ministry's fold (src/rpg/ui/
//                      PostFold.jsx), which draws the slot post.ministry inside it: the Crown's letters, the
//                      pigeonholes, the patent, the Docket and letters, the round, the views and the favours, in order
//   records.clerk      the clerk raising the matter, until the player answers; the permits window after the
//                      appointment (step 3.3)
//   records.shelf      the shelf of bound volumes, once the prologue is done (milestone 7)
//   settings.ministry  "Take it up" after a no, the switch after a yes
//   town.docket        one quiet line in Puttington and the districts: what to do next
//   town.skip          first in the town's DOM: "Things here", the keyboard's way to what stands in the scene; and
//   district.skip      the same in a province (final review M5F-04)
//   hole.tee           the carried permits on the tee and their labels on the hole (step 3.3); a champion's card on
//                      their championship's tee (milestone 7)
//   hole.overlay       the dispensations' key, the tape, the chalk circle and the armband (step 3.4)
//   hole.card          the card's line on the result sheet, with a mark per dispensation (step 3.4)
//   hole.finish        the hole just finished, before the sheet: Ace on Appeal's stamp (step 3.4)
//   world.gate         a locked toll gate's card: the stars and the survey papers (step 3.6)
//   world.province     the province's crest and Almanack key on the map's hole card (step 3.6)
//   app.overlay        (also) the Provincial Almanack's page (step 3.6)
//   world.overlay      the ribbon cut at a gate survey papers opened, as the map's moment card (step 3.6); the
//                      postcard camera at the Mere's jetty (m5 3.9)
//   world.legation     the founding provinces' delegates at the Legation (step 3.6)
//   world.legation.row each arrived province's delegate inside its row there, and the latecomer's prelude (m7 B23)
//   app.overlay        (also) the flavour permits, handed to the hole as its dress (src/lib/hole-aids.js; step 3.6)
//   town.bubbleKeys    (also) the Give key, and app.overlay the gift tray (step 3.7)
//   town.bubbleKeys    (also) the petitions key, and app.overlay the parish notice board (step 3.7)
//   clubhouse.board    the Clubhouse's challenge ladder: a rival's slip pinned, and the ladder (milestone 6, step 6.8)
//   speech.mark        a heart over a townsperson's speech bubble, when their friendship moves (step 2.9); (also) the
//                      pinned-note mark, when they have a favour to ask or a note to take down (milestone 5); (also)
//                      "New in town" over a newcomer, the week they arrive, once Volume One is filed (milestone 7)
//   place.line.<id>    a building's line in the town's key and under its name (the Records Office's, 2026-11-23)
//   town.home          the player's cottage door, at the plot behind the golf ball, once the cottage is theirs
//   home.screen        the cottage and garden (the route /home), once the cottage is theirs
//   shop.tryHome       "Try it in my garden" on a furnishing at the Pro Shop's Home & Garden counter, once the cottage
//                      is theirs (docs/home.md 10, decision 1)
//   app.overlay        (also) the gnome census: the day's gnomes placed in the world (src/lib/placed.js), the clipboard
//   business.scene.<town | district id | world>.<building id>   (world.legation: the Welcome Gate's gatehouse, on the map)
//                      a quest's scene, playing at that business (it is then the business's whole content)

let stop = null;

// The pieces each slot holds for a state.
export function slotsFor(state, held = visitSlots()) {
  const unasked = state.optIn === "unasked";
  const playing = isPlaying(state);
  const home = hasHome(state);
  return {
    "post.letters": playing ? PostOfficeFold : letterWaiting(state) ? PostOfficeLetter : null,
    // Before the answer, the clerk raises the matter; after the appointment, the permits window (step 3.3), and a
    // Royal Warrant read aloud while one waits (milestone 6, step 6.10).
    "records.clerk": unasked ? RecordsClerk : playing && (appointed(state) || warrantKinds(state, fullProgress(state)).length) ? RecordsDesk : null,
    // The office's line in the town's key and under its name: the Clerk's matter before the answer, the Ministry's after.
    "place.line.records": unasked ? ClerkMatterLine : playing ? MinistryOfficeLine : null,
    "settings.ministry": unasked ? null : SettingsMinistry,
    "town.docket": playing ? TownDocketLine : null,
    // Milestone 7: the Records Office's shelf, once there is a volume being counted.
    "records.shelf": playing && state.quests?.prologue?.done ? RecordsShelf : null,
    "town.home": home ? HomeDoor : null,
    "home.screen": home ? HomeScreen : null,
    "shop.tryHome": home ? TryInGarden : null,
    ...Object.fromEntries(scenesOf(state).map((name) => [name, SceneCard])),
    // A scene under way keeps its business while a reply plays after the step has moved on (src/lib/scene-visit.js).
    ...Object.fromEntries(held.filter((name) => name.startsWith("business.scene.")).map((name) => [name, SceneCard])),
  };
}

// The businesses where a quest's scene is playing, as slot names.
export function scenesOf(state, { today = dayKey() } = {}) {
  if (!isPlaying(state)) return [];
  const defs = defsFor(state.quests, today);
  const names = new Set();
  for (const [id, stored] of Object.entries(state.quests || {})) {
    const quest = defs(id);
    const entry = align(stored, quest);
    const step = isOpen(entry) ? quest?.steps[entry.s] : null;
    if (step?.scene && step.at?.building) names.add(`business.scene.${step.at.district || "town"}.${fill(step.at.building, entry.cast)}`);
  }
  return [...names].sort();
}

// Where something waits for the player, for the pink dots on the town's signs (src/lib/activities.js): before a yes,
// the letter, and the Clerk at the Records Office once the papers are stamped (`papers`; the owner, 2026-11-23: the
// town's arrow points new players at the Ministry's front door); after it, unread letters, and the building each open
// quest's next step is at.
export function activitiesFor(state, { today = dayKey(), papers = false } = {}) {
  if (state.optIn === "unasked") {
    const out = [];
    if (letterWaiting(state)) out.push({ id: "invitation", place: "post", kind: "letter" });
    if (papers) out.push({ id: "clerk", place: "records", kind: "letter" });
    return out;
  }
  if (!isPlaying(state)) return [];
  const out = [];
  if (unreadLetters(lettersFor(state, { today }))) out.push({ id: "letters", place: "post", kind: "letter" });
  // A monthly part or a champion's letter in the pigeonholes (milestone 7).
  if (questLetters(state).some((item) => item.open)) out.push({ id: "parts", place: "post", kind: "letter" });
  if (postcardsOn(today).length) out.push({ id: "postcards", place: "post", kind: "letter" });
  const defs = defsFor(state.quests, today);
  for (const entry of docketOf(state.quests, defs)) {
    const step = defs(entry.id)?.steps[entry.step];
    const conds = Array.isArray(step?.when?.any) ? step.when.any : step?.when ? [step.when] : [];
    const visit = conds.find((cond) => cond.fact === "town.visited" && cond.building && !cond.district);
    const scene = entry.at && !entry.at.district ? entry.at.building : null;
    const place = scene || (entry.to?.startsWith("keeper:") ? entry.to.slice("keeper:".length) : visit ? fill(visit.building, entry.cast) : null);
    if (place) out.push({ id: `quest|${entry.id}`, place, kind: "quest" });
  }
  // The cottage, after any quest's place (so the Docket's step keeps the arrow when both wait): something ripe in
  // the garden, or a companion not yet cared for today (step 2.9; the pink dot on its sign, docs R2).
  if (hasHome(state) && homeWaits(state, today)) out.push({ id: "home", place: "plot", kind: "home" });
  // Postcards: cards in the pouch on this device wait to be franked at the Post Office (m5 3.3).
  if (pouchCards(state, getSave()?.device || "").here.length) out.push({ id: "postcards", place: "post", kind: "letter" });
  // A Royal Warrant waiting to be read at the Records Office (milestone 6, step 6.10).
  // The cues count progress as the papers do, provinces included, so Freedom of a Province opens fantasy here too
  // (review A5).
  const progress = fullProgress(state);
  if (warrantKinds(state, progress).length) out.push({ id: "warrant", place: "records", kind: "letter" });
  // The Letters of Appointment, after the finale (milestone 4, 8.2).
  if (appointmentWaiting(state)) out.push({ id: "appointment", place: "post", kind: "letter" });
  // A promotion letter waiting at the Post Office (milestone 4, 9.3): never on a hole.
  if (promotionWaiting(state, { claimed: (key) => Object.hasOwn(getSave()?.claimed || {}, key) })) out.push({ id: "promotion", place: "post", kind: "letter" });
  // Letters Patent rolled up at the Post Office (milestone 6, step 6.10).
  if (patentKinds(state, progress).length) out.push({ id: "patent", place: "post", kind: "letter" });
  // Favours (m5 5): a keeper whose pinned favour is done waits at their building to take the note down.
  out.push(...favourActivities(state, today));
  // The car show (m5 7.5): the Garage's pink dot in show week ("Dress your car for the show"), until the car has been
  // shown that month.
  const show = noticeOn(today);
  if (show && !bestOf(state, show.month)) out.push({ id: `show|${show.month}`, place: "garage", kind: "show" });
  return out;
}

// Whether something waits at the cottage today.
export function homeWaits(state, today = dayKey()) {
  for (const entry of Object.values(state.garden?.spots || {})) if (entry && !entry.picked && PLANTS[entry.plant] && growthOf(entry, today).ripe) return true;
  // Only a companion this copy knows: one of a newer copy's kinds can never be cared for here (review A4).
  if ((state.companions?.list || []).some((c) => c?.id && isKnown(c) && !Object.keys(caredToday(state, c.id, today)).length)) return true;
  // A tier newly open on Form C's register, not yet looked at (milestone 6, step 6.10).
  return newTiers(state, fullProgress(state)).length > 0;
}

// The player's progress with the map's provinces, as the papers read it.
function fullProgress(state) {
  return progressOf(state, { provinces: worldProvinces() });
}

const JUDGE_SLOT = "business.scene.fondant-hills.bandstand";
const PRELUDE_SLOT = "business.scene.world.legation";

export function mount() {
  if (stop) return stop;
  const filled = new Map(); // slot name -> [Component, take it out]
  let judgeOut = null; // takes the Judging's start out of the bandstand's scene slot
  let garageOut = null; // takes the Garage's Parts and Show tabs out
  // A word with a delegate at the Legation (the prelude, m7 B23): the gatehouse's scene while it is had.
  let preludeOut = null;
  const stopTalkingWatch = onTalking(() => {
    if (talkingTo() && !preludeOut) preludeOut = fillSlot(PRELUDE_SLOT, { id: "ministry-prelude", order: 8, Component: PreludeScene });
    if (!talkingTo() && preludeOut) {
      preludeOut();
      preludeOut = null;
    }
  });
  const takeOut = [
    fillSlot("app.overlay", { id: "ministry-invitation", Component: InvitationHost }),
    fillSlot("app.overlay", { id: "ministry-docket", order: 1, Component: DocketHost }),
    // House tours open for anyone with the layer, Ministry or not; the garden's postcards show whenever there are any.
    fillSlot("home.tour", { id: "ministry", Component: TourScreen }),
    fillSlot("passport.postcards", { id: "ministry", Component: PassportPostcards }),
    // Deliveries (step 2.8): the round at the Post Office, and on the map (each draws nothing until it is wanted).
    fillSlot("post.ministry", { id: "ministry-deliveries", order: 5, Component: PostOfficeRound }),
    // The Docket and the letters on the pile, inside the Ministry's fold (mobile review R6).
    fillSlot("post.ministry", { id: "ministry-docket", order: 0, Component: PostOfficeMinistry }),
    // Letters Patent for a fantasy companion, on top of the pile (step 6.10; draws nothing until one waits).
    fillSlot("post.ministry", { id: "ministry-patent", order: -1, Component: PostOfficePatent }),
    // A promotion letter from the Office of Grades and Titles (milestone 4, docs/design/m4-volume-one.md 9): the Crown's
    // envelope on top of the pile, above the patent.
    fillSlot("post.ministry", { id: "ministry-promotion", order: -2, Component: PostOfficePromotion }),
    // After Volume One (milestone 4, 8): the Letters of Appointment on top of the pile until filed; Peregrine at home by
    // the rocket.
    fillSlot("post.ministry", { id: "ministry-appointment", order: -3, Component: PostOfficeAppointment }),
    fillSlot("town.overlay", { id: "ministry-peregrine", Component: PeregrineHome }),
    fillSlot("world.overlay", { id: "ministry-deliveries", Component: MapRound }),
    // Progress made felt (step 2.9): each draws nothing until something has moved.
    fillSlot("speech.mark", { id: "ministry-heart", Component: SpeechMark }),
    fillSlot("app.overlay", { id: "ministry-knack", order: 2, Component: KnackLine }),
    fillSlot("app.overlay", { id: "ministry-stamp", order: 3, Component: StampMoment }),
    fillSlot("app.overlay", { id: "ministry-slip", order: 4, Component: WhileYouWereOut }),
    // Milestone 7 (the Compendium): a champion beaten is filed once its epilogue is done and its card matched.
    fillSlot("app.overlay", { id: "ministry-champions", order: 20, Component: ChampionFiler }),
    // The desk's Volume tab: each volume's checks (drawn by the desk only after its admin check).
    fillSlot("surveyor.story", { id: "ministry-volumes", Component: VolumeReport }),
    // The founding champions, out in their provinces and on the Big Loop (owner, 2026-11-17: the layer's own people).
    fillSlot("app.overlay", { id: "ministry-champions-out", order: 21, Component: ChampionsOut }),
    fillSlot("town.overlay", { id: "ministry-champion-talk", Component: ChampionTalk }),
    fillSlot("district.overlay", { id: "ministry-champion-talk", Component: ChampionTalk }),
    // Dealt chapters' monthly parts and champions' letters in the Post Office's pigeonholes, and scenes at a story place.
    fillSlot("post.ministry", { id: "ministry-parts", order: -2, Component: PostOfficeParts }),
    fillSlot("post.ministry", { id: "ministry-postcards", order: -1.5, Component: DelegatePostcard }),
    // On a computer, the parts and the postcard lie on the counter under the pigeonholes.
    fillSlot("post.counter", { id: "ministry-postcards", order: 1, Component: PostcardCounter }),
    fillSlot("post.counter", { id: "ministry-parts", order: 2, Component: PartsCounter }),
    fillSlot("district.overlay", { id: "ministry-spot-scenes", Component: SpotScenes }),
    // A chapter closed (docs/cinema.md, moment 8): the draw-back, the card and the page turn into the Census Book.
    fillSlot("town.overlay", { id: "ministry-chapter-close", Component: ChapterClose }),
    fillSlot("district.overlay", { id: "ministry-chapter-close", Component: ChapterClose }),
    // The Clubhouse's honours board: the champions met, and the cards matched (after the rivals' ladder).
    fillSlot("clubhouse.board", { id: "ministry-honours", order: 5, Component: HonoursBoard }),
    fillSlot("clubhouse.wall", { id: "ministry-honours", Component: HonoursWall }),
    fillSlot("clubhouse.frames", { id: "ministry-honours", Component: HonoursFrames }),
    // The champion's card on the championship's tee, once their epilogue is done (6.4).
    fillSlot("hole.tee", { id: "ministry-champion", Component: ChampionTee }),
    fillSlot("app.overlay", { id: "ministry-census", order: 5, Component: CensusHost }),
    // Milestone 3, step 3.3: the permits window, the ceremony, the permit and the wallet.
    fillSlot("app.overlay", { id: "ministry-permits", order: 6, Component: PermitsHost }),
    fillSlot("hole.tee", { id: "ministry-permits", Component: HoleTee }),
    // Step 3.4: the dispensations' key and paperwork on the hole, and the card's line on the result sheet.
    fillSlot("hole.overlay", { id: "ministry-dispensations", Component: HoleDispensations }),
    // The companion by the tee and in the ace parade (milestone 6, step 6.17): asks the hole engine, draws nothing.
    fillSlot("hole.overlay", { id: "ministry-companion", Component: HoleCompanion }),
    fillSlot("hole.card", { id: "ministry-card", Component: HoleCard }),
    fillSlot("hole.finish", { id: "ministry-appeal", Component: HoleAppeal }),
    // Step 3.6: a locked toll gate's card with both keys, the stars and the survey papers.
    fillSlot("world.gate", { id: "ministry-papers", Component: GateCard }),
    // The province's crest and Almanack key on the map's hole card, and the almanac page over everything.
    fillSlot("world.province", { id: "ministry-province", Component: MapProvince }),
    fillSlot("app.overlay", { id: "ministry-almanac", order: 7, Component: AlmanacHost }),
    // Standing's moment: a province counts the player a step higher (the stamp, the crest's quarter painted in).
    fillSlot("app.overlay", { id: "ministry-standing", order: 8, Component: StandingMoment }),
    // The ribbon cut at a gate survey papers opened: the map's moment card, once.
    fillSlot("world.overlay", { id: "ministry-ribbon", order: 1, Component: RibbonWatch }),
    // The founding provinces' delegates at the Legation, each with the province's almanack.
    fillSlot("world.legation", { id: "ministry-delegates", Component: LegationDelegates }),
    // Each arrived province's delegate inside its row at the Legation (a latecomer's prelude, m7 B23).
    fillSlot("world.legation.row", { id: "ministry-delegate", Component: LegationRowDelegate }),
    // The Freeholders' flavour permits, drawn on the hole (drawing only).
    fillSlot("app.overlay", { id: "ministry-flavour", order: 9, Component: FlavourDress }),
    // Gifts (step 3.7): the Give key at a bubble, beside the Chat key, and the gift tray.
    fillSlot("town.bubbleKeys", { id: "ministry-give", order: 2, Component: GiveKey }),
    fillSlot("app.overlay", { id: "ministry-gifts", order: 10, Component: GiftHost }),
    // Taking sides (step 3.7): the petitions key at a bubble in a feud, and the parish notice board.
    fillSlot("town.bubbleKeys", { id: "ministry-petitions", order: 3, Component: PetitionKey }),
    fillSlot("app.overlay", { id: "ministry-sides", order: 11, Component: NoticeBoardHost }),
    // The passport (owner, 2026-11-16: one booklet, golf's): the title and residence on its data page, the grade seal by the
    // signature, and the Ministry's own spread behind its tab while the bearer has taken the Ministry up.
    fillSlot("passport.data", { id: "ministry-data", Component: PassportData }),
    fillSlot("passport.seal", { id: "ministry-seal", Component: PassportSeal }),
    fillSlot("passport.spreads", { id: "ministry", tab: "bookletMinistryTab", tint: "bg-tint-sky", shown: ministryInPassport, Component: MinistrySpread }),
    // The gnome census (milestone 5): the day's gnomes out in the world, and the clipboard when one is tapped.
    fillSlot("app.overlay", { id: "ministry-gnomes", order: 6, Component: GnomeHost }),
    // Postcards (milestone 5): the camera key in town and the provinces, and the pouch franked at the Post Office.
    // "Things here" (final review M5F-04, B-01): the keyboard's and screen readers' way to what stands in a scene.
    fillSlot("town.skip", { id: "ministry-things", Component: TownThings }),
    fillSlot("district.skip", { id: "ministry-things", Component: DistrictThings }),
    fillSlot("town.overlay", { id: "ministry-camera", Component: TownCamera }),
    fillSlot("district.overlay", { id: "ministry-camera", Component: DistrictCamera }),
    // The Mere's view (m5 3.9): the Far Rower's boat from Hazard's jetty, offered on the jetty's card.
    fillSlot("world.overlay", { id: "ministry-camera", order: 9, Component: MapViews }),
    fillSlot("post.ministry", { id: "ministry-views", order: 6, Component: PostOfficeViews }),
    // The town's ballot (milestone 6, step 6.11): draws nothing unless the player took up the Ministry and it is open.
    fillSlot("gazette.ballot", { id: "ministry-ballot", Component: BallotSlip }),
    // Rivals (milestone 6, step 6.8): the hole's one match line on the tee, the match card in the result sheet, and the
    // Clubhouse's challenge ladder.
    fillSlot("hole.tee", { id: "ministry-rival", Component: HoleRival }),
    fillSlot("hole.card", { id: "ministry-rival-card", Component: HoleRivalCard }),
    fillSlot("clubhouse.board", { id: "ministry-rivals", Component: RivalBoard }),
    // Favours and chains (milestone 5): the day's notes offered and taken down, the pinned-note mark, the line at the
    // Post Office (the corkboard itself is the Docket's second tab).
    fillSlot("app.overlay", { id: "ministry-favours", order: 7, Component: FavoursHost }),
    fillSlot("speech.mark", { id: "ministry-favour", Component: FavourMark }),
    // Milestone 7 (R5): "New in town" over a newcomer's bubble, once Volume One is filed.
    fillSlot("speech.mark", { id: "ministry-welcome", Component: WelcomeMark }),
    fillSlot("post.ministry", { id: "ministry-favours", order: 7, Component: PostOfficeFavours }),
    // Fishing (milestone 5): the boards on the banks, the box, the float and Hazard's notes, and the Angler's offer.
    fillSlot("town.overlay", { id: "ministry-fishing", Component: TownFishing }),
    fillSlot("district.overlay", { id: "ministry-fishing", Component: DistrictFishing }),
    // Hazard's Waters (milestone 5, section 9.1): the boards at the map's water stops, the seat and the same tin.
    fillSlot("world.overlay", { id: "ministry-fishing", Component: MapFishing }),
    // Boating (the Far Rower's boat): "Take the boat" at a dock, the rowing bar and "Where to?" afloat.
    fillSlot("world.overlay", { id: "ministry-boating", order: 10, Component: MapBoating }),
    // The car (step 3.5): the player's upgrades, handed to the map engine as its tune.
    fillSlot("world.overlay", { id: "ministry-car", order: 2, Component: CarTune }),
    // The cars' second keys (step 3.5): cars the Ministry issues, written to the record as they open.
    fillSlot("app.overlay", { id: "ministry-car-keys", order: 12, Component: CarKeys }),
    // The motor pool (step 3.5): the Ministry's key under each car's ticket, and the looked-at car's trait.
    fillSlot("garage.ticket", { id: "ministry-car-key", Component: CarTicketKey }),
    fillSlot("garage.car", { id: "ministry-car-plate", Component: CarPlate }),
    // A companion coming along (step 3.5): at the citizen's heels in town and the districts.
    fillSlot("town.overlay", { id: "ministry-heels", Component: AtHeels }),
    fillSlot("district.overlay", { id: "ministry-heels", Component: AtHeels }),
    // The founding customs (step 3.8): Fondant Hills' Judging, started at the bandstand (filled while the player is in
    // the layer, in `show` below), played over the district.
    fillSlot("district.overlay", { id: "ministry-judging", Component: JudgingHost }),
    // Windmill Canton's Counting the Turns (step 3.8b): the key in the Turn Counter's bubble, the book over the district.
    fillSlot("town.bubbleKeys", { id: "ministry-turns", order: 4, Component: TurnsKey }),
    fillSlot("district.overlay", { id: "ministry-turns", Component: TurnsHost }),
    // Lunar Dairy's Song for the Cows (step 3.8c): the key in the Herd Singer's bubble, the tune book over the district.
    fillSlot("town.bubbleKeys", { id: "ministry-song", order: 5, Component: SongKey }),
    fillSlot("district.overlay", { id: "ministry-song", Component: SongHost }),
    // Passenger rides (milestone 5, step 6): the cab rank by the road arch, and the meter on the map.
    fillSlot("town.overlay", { id: "ministry-rides", Component: TownRank }),
    fillSlot("world.overlay", { id: "ministry-rides", order: 3, Component: MapRide }),
    // The Docket's quiet line while today's first fare waits at the rank (m5-pastimes 6.6, rideDocket).
    fillSlot("town.docket", { id: "ministry-rides", order: 2, Component: RideDocketLine }),
    // Story drives and the marshal's drive (milestone 8, docs/design/m8-volume-two.md 3 and 4): the start slip, and the
    // drive on the map. Each draws nothing until a chapter's step opens a slip (no chapter does yet).
    fillSlot("app.overlay", { id: "ministry-drives", order: 13, Component: StoryDriveHost }),
    fillSlot("world.overlay", { id: "ministry-drives", order: 3.5, Component: MapDrive }),
    // Volume Two through the lens (milestone 8, PR 5; src/rpg/lens/volume-two.js): the course on the Duckway and the
    // Long Table's scenes, the Big Loop's ribbon and mallard, the East Miller at the Atoll's kiosk. Each draws nothing
    // until the player's own progress reaches it (and nothing opens before the volume does).
    fillSlot("world.overlay", { id: "ministry-v2-course", order: 3.6, Component: MapCourse }),
    fillSlot("town.overlay", { id: "ministry-v2-bigloop", Component: TownBigLoop }),
    fillSlot("district.overlay", { id: "ministry-v2-kiosk", Component: DistrictKiosk }),
    // Race day (milestone 8, PR 6; src/rpg/lens/race-day.js): the "there" mark filed on coming in on the live day, the
    // Big Loop's bunting, the Duckway's banks and the roadside speakers, and Inspector Fold at the lock. Each draws
    // nothing on any other day, and nothing before the volume opens (the speakers only while the marshal drives).
    fillSlot("town.overlay", { id: "ministry-v2-there", Component: RaceDayThere }),
    fillSlot("district.overlay", { id: "ministry-v2-there", Component: RaceDayThere }),
    fillSlot("world.overlay", { id: "ministry-v2-there", order: 3.65, Component: RaceDayThere }),
    fillSlot("town.overlay", { id: "ministry-v2-raceday", Component: TownRaceDay }),
    fillSlot("world.overlay", { id: "ministry-v2-raceday", order: 3.7, Component: MapRaceDay }),
    fillSlot("district.overlay", { id: "ministry-v2-fold", Component: DistrictFold }),
    // Pulling over (reconciliation O2, beside rides): the key on the open road, and the quiet moment.
    fillSlot("world.overlay", { id: "ministry-pull-over", order: 4, Component: PullOver }),
    // The car show (milestone 5, section 7): Puttington Green on the last weekend of the month.
    fillSlot("town.overlay", { id: "ministry-show", Component: TownShow }),
    // The Produce Show (docs/design/produce-show.md, phase 3): the schoolhouse on the middle weekend of the month.
    fillSlot("town.overlay", { id: "ministry-produce", Component: TownProduce }),
  ];

  // The player's own view of the world (src/rpg/view.js): the float off the lagoon while it is missing, and the
  // hints of the first enumerator in the residents' rotation once Volume One is open.
  takeOut.push(setTagSource("ministry", () => (volumeOneOpen(getState()) ? ["story:volume-one"] : [])));
  takeOut.push(setWorldView("ministry", (district) => viewFor(getState())(district)));
  // milestone 6: what the layer brings to a conversation, only with conversations on (src/rpg/conversation/).
  if (readFlags().ministry.conversations) {
    takeOut.push(setTopicSource("ministry", (personKey, context) => conversationTopics(getState(), personKey, context)));
    // The Chat key beside the bubble, the notebook over the scene, and the Docket's line from day 3 (step 6.3). Each
    // draws nothing for a player who has not taken up the Ministry.
    takeOut.push(fillSlot("town.bubbleKeys", { id: "ministry-chat", Component: ChatKey }));
    takeOut.push(fillSlot("town.overlay", { id: "ministry-chat", Component: Notebook }));
    takeOut.push(fillSlot("district.overlay", { id: "ministry-chat", Component: Notebook }));
    takeOut.push(fillSlot("town.docket", { id: "ministry-chat", order: 1, Component: ChatDocketLine }));
  }
  let floatGone = floatMissing(getState());
  // What the citizen wears from the story (the satchel, once Volume One is filed): in town, the districts, the ace.
  takeOut.push(setCitizenWear("ministry", () => wearOf(getState())));
  let wearing = wearOf(getState()).join(",");
  // The Welcome Gate as this player sees it (milestone 4, 8.3).
  takeOut.push(setBorderView("ministry", () => gateViewOf(getState())));
  let gate = JSON.stringify(gateViewOf(getState()));
  let giftsTried = "";
  let partsTried = 0;
  const tryParts = () => {
    const over = partsOverspent(getSave());
    // Cleared once forgiven, so a later overspend of the same size is tried too (milestone 4's review, M4-05).
    if (!over) partsTried = 0;
    if (!over || over === partsTried) return;
    partsTried = over;
    updateSave((save) => forgiveParts(save));
  };
  takeOut.push(subscribeSave(tryParts));

  // Milestone 7: which provinces are open to this player (a quest's `requires.open`), from the map's own reach.
  // Worked out once per change of the world's progress, the papers held or the day (a province arrives on the 1st),
  // not once per question.
  let reachFor = null;
  setProvinceOpen((id) => {
    try {
      const progress = getWorldProgress();
      const papers = papersOf(getSave());
      const day = dayKey();
      if (!reachFor || reachFor.progress !== progress || reachFor.papers !== papers || reachFor.day !== day) reachFor = { progress, papers, day, reach: reachOf(worldState(progress, { papers })) };
      return reachFor.reach.has(id);
    } catch {
      return false;
    }
  });
  const show = () => {
    const state = getState();
    setVolumeOneFiled(hasStory(state.ledger, "volume-one:filed"));
    if (floatMissing(state) !== floatGone) {
      floatGone = !floatGone;
      refreshWorldView();
    }
    // Parts and gifts spent twice across devices, forgiven once (src/rpg/forgive.js). Each overspend is tried once, so
    // a credit the save cannot hold (a full basket) never loops.
    const giftsOver = JSON.stringify(giftsOverspent(state));
    if (giftsOver === "{}") giftsTried = "";
    if (giftsOver !== "{}" && giftsOver !== giftsTried) {
      giftsTried = giftsOver;
      updateState((s) => forgiveGifts(s));
    }
    tryParts();
    const gateNow = JSON.stringify(gateViewOf(state));
    if (gateNow !== gate) {
      gate = gateNow;
      refreshBorderView();
    }
    const wearNow = wearOf(state).join(",");
    if (wearNow !== wearing) {
      wearing = wearNow;
      refreshCitizenWear();
    }
    const wanted = slotsFor(state);
    // A scene's slot that is no longer wanted is emptied.
    for (const [name, [, out]] of [...filled]) {
      if (!(name in wanted)) {
        out();
        filled.delete(name);
      }
    }
    for (const [name, Component] of Object.entries(wanted)) {
      const was = filled.get(name);
      if (was?.[0] === Component) continue;
      was?.[1]();
      filled.delete(name);
      if (Component) filled.set(name, [Component, fillSlot(name, { id: "ministry", Component })]);
    }
    // The Judging's start at the bandstand, only for a player in the layer: a filled scene slot is how a district's
    // business knows a scene is playing there and steps its heading back (SceneCounter), so it stays empty for
    // everyone else (building-scenes review, finding 1).
    const judging = isPlaying(state);
    if (judging && !judgeOut) judgeOut = fillSlot(JUDGE_SLOT, { id: "ministry-judging", order: 9, Component: BandstandJudge });
    if (!judging && judgeOut) {
      judgeOut();
      judgeOut = null;
    }
    // The Garage's Parts tab (the parts bench, step 3.5) and Show tab (the dash plaques and the next show, owner
    // 2026-11-18), only for a player in the layer: each draws nothing outside it, so a tab there would open on an empty
    // page ("Flag off: no Parts tab", m3a-ground 3.7; the same for a player who has not said yes).
    if (judging && !garageOut) {
      const outs = [
        fillSlot("garage.tab", { id: "ministry-bench", label: "benchTab", eyebrow: "benchEyebrow", Component: BenchTab }),
        fillSlot("garage.tab", { id: "ministry-show", label: "showPlaquesTab", eyebrow: "showPlaquesEyebrow", Component: ShowTab }),
      ];
      garageOut = () => outs.forEach((out) => out());
    }
    if (!judging && garageOut) {
      garageOut();
      garageOut = null;
    }
    setActivities("rpg", activitiesFor(state, { papers: papersStamped(getSettings()) }));
  };

  const stopFacts = startRuntime({ device: () => getSave()?.device, update: updateState, onMoves: (moves) => pushMoves(moves) });
  const stopInvitation = startInvitation({
    read: () => ({ state: getState(), days: getSave()?.days || [], papers: papersStamped(getSettings()) }),
    update: updateState,
  });
  // Quests move on with each fact; a finished one says so, quietly.
  const stopQuests = onFact((fact) => {
    let events = [];
    updateState((state) => {
      const out = questFact(state, fact, { device: getSave()?.device });
      events = out.events;
      return out.state;
    });
    const lang = getSettings().lang;
    announce(events, lang);
    // A chapter moved on to a drive by a talk or a visit (milestone 8): its start slip, there and then.
    slipForEvents(events);
  });
  // A quest the layer begins itself, once its time comes (the prologue, as soon as the player has said yes).
  const tick = () => {
    if (!isPlaying(getState())) return;
    // A story companion a finale brought on another device comes home here too (milestone 8: the duckling).
    updateState((state) => storyCompanionsOwed(questTick(state).state));
    payOwed();
  };
  // Development only (src/rpg/dev-volumes.js): force a volume open to check it by hand; never in a production build.
  if (import.meta.env?.DEV && typeof window !== "undefined") {
    window.ministryVolumes = {
      open: (id = "volume-two") => {
        forceVolumeOpen(id);
        tick();
      },
      tick,
    };
  }
  // What townsfolk have to say for the layer, worked out at the moment they are tapped.
  const stopOffers = setOfferSource("rpg", () => [...questOffers(getState(), { lang: getSettings().lang }), ...rivalOffers(getState())]);
  // How each person gets on with the player colours their voice (owner, 2026-11-18; src/lib/voices.js): a friend's
  // is warmer, a cool one's clipped. Only while the player has taken up the Ministry.
  const stopVoiceRegard = setVoiceRegard((personKey) => (isPlaying(getState()) ? regardOf(getState().ledger, personKey, { day: dayKey() }).band : null));
  // A cool person's curt hello (step 3.7), only when nobody has anything else for them to say.
  const stopCool = setOfferSource("rpg-cool", () => coolOffers(getState(), dayKey(), getSettings().lang));
  // When a feud the player took a side in ends: thanks from the side signed, a let-go line if they made up (step 3.7).
  const stopEnding = setOfferSource("rpg-sides", () => endingOffers(getState(), dayKey(), getSettings().lang));
  // The custodians' word elsewhere: where their custom is (step 3.8).
  const stopCustoms = setOfferSource("rpg-customs", () => [...judgingOffers(getState(), getSettings().lang), ...turnsOffers(getState(), getSettings().lang), ...songOffers(getState(), getSettings().lang)]);
  // A Commission's fanfare in town (milestone 4; the owner, 2026-11-17): townsfolk greet the new title in their first
  // line of the day, and the Gazette prints the Court Circular, the two days after it is filed.
  const stopGreetings = setOfferSource("rpg-promotion", () => greetingOffers(getState(), dayKey(), getSettings().lang));
  // Townsfolk notice the companion coming along, now and then (owner, 2026-11-30; src/rpg/companions/town-notice.js).
  const stopCompanionNotice = setOfferSource("rpg-companion", () => companionOffers(getState(), dayKey(), getSettings().lang));
  // Milestone 7: the town's word about a dealt province's postcard and part (B20).
  const stopArrivals = setOfferSource("rpg-arrivals", () => arrivalOffers(getState(), dayKey(), getSettings().lang));
  // Milestone 8: Volume Two's afterwards lines, once it is done (the Angler, the West Miller, the Sandcastle Architect).
  const stopAfterTwo = setOfferSource("rpg-v2-after", () => afterwardsOffers(getState(), dayKey(), getSettings().lang));
  // The car show's week (m5 7.2): a notice in the Gazette, and the judges' lines in town.
  const stopShowNotice = setGazetteNotices("rpg-show", ({ day }) => showNotices(getState(), { day, lang: getSettings().lang }));
  const stopProduceNotice = setGazetteNotices("rpg-produce", ({ day }) => produceNotices(getState(), { day, lang: getSettings().lang }));
  const stopShowLines = setOfferSource("rpg-show", () => judgeOffers(getState(), dayKey()));
  // Race day in the Gazette (m8 5.1, 5.3): the note on the day, the result the day after, the anniversary on 28 June.
  const stopRaceNotices = setGazetteNotices("rpg-v2-race", ({ day }) => raceNotices(getState(), day).map((notice) => ({ id: notice.id, kind: "line", text: tf(notice.key, getSettings().lang, {}) })));
  const stopCircular = setGazetteNotices("rpg-promotion", ({ day }) => circularNotices(getState(), { day, name: renderName(getSave()?.name) || null, lang: getSettings().lang }));
  // A Provincial companion's certificate in the post (milestone 6, step 6.10).
  const stopPedigree = setLetterSource("pedigree", pedigreeLetters);
  // Peregrine's one letter, a week after the finale (milestone 4, 8.4).
  const stopPeregrine = setLetterSource("peregrine", peregrineLetters);
  const stopWarrant = setLetterSource("warrant", warrantLetters);
  // A scene let go of (its visit over) may empty its business's slot.
  takeOut.push(
    subscribeVisits(() => {
      try {
        show();
      } catch (error) {
        console.warn("[ministry] could not catch up", error);
      }
    })
  );
  // The passport's stamp is a setting: the Clerk's cue follows it.
  takeOut.push(
    subscribeSettings(() => {
      try {
        show();
      } catch (error) {
        console.warn("[ministry] could not catch up", error);
      }
    })
  );
  const stopState = subscribeState(() => {
    try {
      tick();
      show();
    } catch (error) {
      console.warn("[ministry] could not catch up", error);
    }
  });

  stop = () => {
    stopFacts();
    stopInvitation();
    stopQuests();
    stopOffers();
    stopCool();
    stopVoiceRegard();
    stopEnding();
    stopCustoms();
    stopGreetings();
    stopCompanionNotice();
    stopArrivals();
    stopAfterTwo();
    stopPeregrine();
    stopCircular();
    stopShowNotice();
    stopProduceNotice();
    stopShowLines();
    stopRaceNotices();
    stopPedigree();
    stopWarrant();
    stopState();
    for (const [, [, out]] of filled) out();
    filled.clear();
    judgeOut?.();
    judgeOut = null;
    garageOut?.();
    garageOut = null;
    stopTalkingWatch();
    stopTalking();
    preludeOut?.();
    preludeOut = null;
    takeOut.forEach((out) => out());
    setActivities("rpg", []);
    stop = null;
  };
  // A tester's record from before it moved into the save; then the first look. If that fails, nothing of the layer
  // is left behind (the door says it could not start).
  try {
    takeInDeviceStore();
    tick();
    show();
  } catch (error) {
    stop();
    throw error;
  }
  return stop;
}

