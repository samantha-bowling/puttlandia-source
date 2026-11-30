// The fixed cast: everyone in Puttington who is not the player and not one of the Chronicle's residents, and
// what each of them says. WORDS ONLY: where people stand and how they walk is src/game/town-layout.js
// (`keeper: { id, side }` on a building, `TOWN.walkers`), and the registry (src/people/registry.js) joins
// the two. Text lives in src/lib/strings.js, by key.
//
// Per person:
//   quips    their everyday lines, said in a no-repeat rotation (src/dialogue/engine.js).
//   topical  [tag, key] pairs said once a day before the quips while the tag holds (tags in the engine).
//            Always clean, and must stay true whenever the tag holds.
//   cheeky   the one line among their quips that carries a double meaning, or null. Never more than one
//            (AGENTS.md, Voice). Topical lines are never cheeky.
//   clean    true for anyone who could read as a child: never a cheeky line, now or later; never a rival or a feud.
//   needles  keys of the lines that rib the player's golf and choices (a rival's, a prickly person's), or absent.
//            Only prickly or mischief people, never anyone clean, never their cheeky line (AGENTS.md, Voice, Needling).
//   temperament  sunny, prickly, shy, proper or mischief, written by hand to match how they already speak. Never
//            shown as a label. Everyone else's is dealt (src/people/web.js).
//   chat     a hand-written conversation set (Ministry Permits milestone 6, step 6.4): the stem of their own words,
//            `chat<Stem>_<part>` in strings.js for each of CHAT_PARTS (src/dialogue/conversation-lines.js). The
//            eight keepers and the six rival candidates have one; everyone else talks from the shared templates.
//
// The voice rules every line is checked against are src/dialogue/voice.js (tests/voice.test.js).
export const CAST = {
  // The keepers, one at each business's door, by building id.
  keepers: {
    // The Records Office keeper is the Clerk in Ministry Permits (src/rpg/ui/Scene.jsx), and the Ministry is never
    // cheeky, so the keeper has no cheeky line in town either (owner, 2026-11-18). Named the Clerk in town too (owner,
    // 2026-11-20): without a name the body's title, "Professor", showed on the counter slip, and that title is also a
    // passport photo the player can pick. `name` is a string key; the Ministry's scenes use the same one.
    "records": { name: "inviteClerk", chat: "Records", temperament: "proper", quips: ["quipRecords1", "quipRecords2", "quipRecords3", "quipRecords4", "quipRecords5"], topical: [["ace", "quipRecordsAce"], ["time:night", "quipRecordsNight"]], cheeky: null },
    "proshop": { chat: "ProShop", needles: ["rivalNeedleProShop1", "rivalNeedleProShop2", "rivalNeedleProShop3"], temperament: "mischief", quips: ["quipProShop1", "quipProShop2", "quipProShop3", "quipProShop4", "quipProShop5"], cheeky: "quipProShop2" },
    "post": { chat: "Post", temperament: "proper", quips: ["quipPost1", "quipPost2", "quipPost3", "quipPost4", "quipPost5"], topical: [["back", "quipPostBack"]], cheeky: null },
    // The Clubhouse's and the Gazette's keepers by their titles, as Volume One's lines name them (the owner, 2026-11-28:
    // the slips had shown their bodies', "Diner Waitress" and "Street Vendor").
    "clubhouse": { name: "keeperClubhouseName", chat: "Clubhouse", temperament: "sunny", quips: ["quipClubhouse1", "quipClubhouse2", "quipClubhouse3", "quipClubhouse4", "quipClubhouse5"], topical: [["streak", "quipClubhouseStreak"], ["time:morning", "quipClubhouseMorning"], ["time:evening", "quipClubhouseEvening"]], cheeky: "quipClubhouse2" },
    "workshop": { chat: "Workshop", temperament: "sunny", quips: ["quipWorkshop1", "quipWorkshop2", "quipWorkshop3", "quipWorkshop4", "quipWorkshop5"], topical: [["event:windmill_friday", "quipWorkshopFriday"]], cheeky: "quipWorkshop2" },
    "gazette": { name: "keeperGazetteName", chat: "Gazette", needles: ["rivalNeedleGazette1", "rivalNeedleGazette2", "rivalNeedleGazette3"], temperament: "mischief", quips: ["quipGazette1", "quipGazette2", "quipGazette3", "quipGazette4", "quipGazette5"], topical: [["ace", "quipGazetteAce"], ["arrival", "quipGazetteArrival"], ["season:harvest", "quipGazetteHarvest"], ["season:frost", "quipGazetteFrost"], ["season:blossom", "quipGazetteBlossom"], ["season:summer", "quipGazetteSummer"]], cheeky: "quipGazette2" },
    "garage": { chat: "Garage", needles: ["rivalNeedleGarage1", "rivalNeedleGarage2", "rivalNeedleGarage3"], temperament: "prickly", quips: ["quipGarage1", "quipGarage2", "quipGarage4", "quipGarage5", "quipGarage6"], cheeky: null },
    "booth": { chat: "Booth", temperament: "shy", quips: ["quipBooth1", "quipBooth2", "quipBooth3", "quipBooth4", "quipBooth5", "quipBooth6"], topical: [["event:forgiving_par", "quipBoothSunday"], ["event:extra_gnomes", "quipBoothMonday"], ["event:turbo_pads", "quipBoothTuesday"], ["event:bouncy_flamingos", "quipBoothWednesday"], ["event:extra_molasses", "quipBoothThursday"], ["event:windmill_friday", "quipBoothFriday"], ["event:carnival_bumpers", "quipBoothSaturday"], ["notPlayed", "quipBoothWaiting"], ["played", "quipBoothPlayed"]], cheeky: null },
  },
  // The walkers, by who they are (`who` in TOWN.walkers; their body can change, they cannot).
  walkers: {
    "holidaymaker": { temperament: "sunny", quips: ["quipHolidaymaker", "quipHolidaymaker2", "quipHolidaymaker3"], topical: [["whimsy:rainbow", "quipHolidaymakerRainbow"], ["season:summer", "quipHolidaymakerSummer"], ["time:afternoon", "quipHolidaymakerAfternoon"]], cheeky: "quipHolidaymaker2" },
    "pirate-captain": { chat: "Pirate", needles: ["rivalNeedlePirate1", "rivalNeedlePirate2", "rivalNeedlePirate3"], temperament: "mischief", quips: ["quipPirate", "quipPirate2", "quipPirate3"], topical: [["back", "quipPirateBack"]], cheeky: "quipPirate2" },
    "astronaut": { temperament: "proper", quips: ["quipAstronaut", "quipAstronaut2", "quipAstronaut3"], topical: [["weather:fog", "quipAstronautFog"], ["time:night", "quipAstronautNight"]], cheeky: "quipAstronaut2" },
    "roller-skater": { temperament: "sunny", quips: ["quipSkater", "quipSkater2", "quipSkater3"], topical: [["weather:downpour", "quipSkaterDownpour"], ["event:turbo_pads", "quipSkaterTuesday"]], cheeky: null },
    "mascot": { temperament: "shy", quips: ["quipMascot", "quipMascot2", "quipMascot3"], topical: [["weather:overcast", "quipMascotOvercast"], ["event:carnival_bumpers", "quipMascotSaturday"]], cheeky: "quipMascot2" },
    "magician": { chat: "Magician", needles: ["rivalNeedleMagician1", "rivalNeedleMagician2", "rivalNeedleMagician3"], temperament: "mischief", quips: ["quipMagician", "quipMagician2", "quipMagician3"], cheeky: "quipMagician3" },
    "backpacker": { temperament: "sunny", quips: ["quipBackpacker", "quipBackpacker2", "quipBackpacker3"], topical: [["whimsy:bubbleBreeze", "quipBackpackerBubbles"]], cheeky: "quipBackpacker2" },
    "tour-guide": { temperament: "proper", quips: ["quipTourGuide", "quipTourGuide2", "quipTourGuide3"], topical: [["event:bouncy_flamingos", "quipTourGuideWednesday"], ["newcomer", "quipTourGuideNew"]], cheeky: "quipTourGuide2" },
    "hiker": { temperament: "sunny", quips: ["quipHiker", "quipHiker2", "quipHiker3"], topical: [["season:harvest", "quipHikerHarvest"], ["arrival", "quipHikerArrival"]], cheeky: "quipHiker2" },
    "ranger": { temperament: "proper", quips: ["quipRanger", "quipRanger2", "quipRanger3"], topical: [["event:extra_gnomes", "quipRangerMonday"]], cheeky: "quipRanger2" },
    "angler": { chat: "Angler", needles: ["rivalNeedleAngler1", "rivalNeedleAngler2", "rivalNeedleAngler3"], temperament: "prickly", quips: ["quipAngler", "quipAngler2", "quipAngler3"], topical: [["season:frost", "quipAnglerFrost"]], cheeky: "quipAngler2" },
    "student": { temperament: "prickly", quips: ["quipStudent", "quipStudent2", "quipStudent3"], topical: [["weather:snow", "quipStudentSnow"]], cheeky: null, clean: true },
    "cafe-regular": { temperament: "shy", quips: ["quipCafeRegular", "quipCafeRegular2", "quipCafeRegular3"], topical: [["event:extra_molasses", "quipCafeRegularThursday"]], cheeky: "quipCafeRegular2" },
    "longboarder": { temperament: "sunny", quips: ["quipLongboarder", "quipLongboarder2", "quipLongboarder3"], topical: [["whimsy:leafParade", "quipLongboarderLeaves"]], cheeky: null },
    "townswoman": { temperament: "mischief", quips: ["quipTownswoman", "quipTownswoman2", "quipTownswoman3"], topical: [["event:forgiving_par", "quipTownswomanSunday"], ["season:blossom", "quipTownswomanBlossom"]], cheeky: "quipTownswoman2" },
    "trainspotter": { temperament: "shy", quips: ["quipTrainspotter", "quipTrainspotter2", "quipTrainspotter3"], topical: [["whimsy:lostWindmill", "quipTrainspotterFog"], ["time:morning", "quipTrainspotterMorning"]], cheeky: null },
  },
  // The founding families in the homes round the Big Loop, by home id. They speak from indoors and never move.
  households: {
    "home-north": { temperament: "proper", name: "homeFairways", quips: ["homeFairways1", "homeFairways2", "homeFairways3"], topical: [["weather:snow", "homeFairwaysSnow"], ["weather:heat", "homeFairwaysHeat"]], cheeky: null },
    "home-north-west": { temperament: "sunny", name: "homeHedgerows", quips: ["homeHedgerows1", "homeHedgerows2", "homeHedgerows3"], topical: [["whimsy:bubbleBreeze", "homeHedgerowsBubbles"], ["weather:downpour", "homeHedgerowsDownpour"]], cheeky: null },
    "home-west": { temperament: "prickly", name: "homeSlowcombes", quips: ["homeSlowcombes1", "homeSlowcombes2", "homeSlowcombes3"], topical: [["weather:showers", "homeSlowcombesShowers"], ["weather:fog", "homeSlowcombesFog"]], cheeky: null },
    "home-east": { temperament: "sunny", name: "homeBreezes", quips: ["homeBreezes1", "homeBreezes2", "homeBreezes3"], topical: [["weather:breezy", "homeBreezesBreezy"], ["whimsy:lostWindmill", "homeBreezesNoWindmill"]], cheeky: null },
    "home-far-east": { temperament: "prickly", name: "homePembertons", quips: ["homePembertons1", "homePembertons2", "homePembertons3"], topical: [["weather:breezy", "homePembertonsBreezy"], ["weather:fog", "homePembertonsFog"]], cheeky: null },
    "home-south-east": { temperament: "mischief", name: "homeSprinkles", quips: ["homeSprinkles1", "homeSprinkles2", "homeSprinkles3"], topical: [["weather:heat", "homeSprinklesHeat"], ["whimsy:leafParade", "homeSprinklesLeaves"]], cheeky: null },
    "home-south": { temperament: "shy", name: "homeGutteridges", quips: ["homeGutteridges1", "homeGutteridges2", "homeGutteridges3"], topical: [["weather:downpour", "homeGutteridgesDownpour"], ["weather:showers", "homeGutteridgesShowers"]], cheeky: null },
    "home-mushroom": { temperament: "shy", name: "homeSpores", quips: ["homeSpores1", "homeSpores2", "homeSpores3"], topical: [["weather:showers", "homeSporesShowers"], ["weather:snow", "homeSporesSnow"]], cheeky: null },
  },
  // The locals of each walkable district, by district id, then by resident id (`residents` in
  // src/game/districts/<district>.js, which says where they stand and what they wear).
  locals: {
    "pink-beak-atoll": {
      "swimmer": { name: "localSwimmer", quips: ["quipSwimmer", "quipSwimmer2", "quipSwimmer3"], topical: [["season:frost", "quipSwimmerFrost"]], cheeky: null },
      "lifeguard": { name: "localLifeguard", quips: ["quipLifeguard", "quipLifeguard2", "quipLifeguard3"], topical: [["time:morning", "quipLifeguardMorning"]], cheeky: null },
      // The founding cast (docs/founding-casts.md). `name` is their title over the bubble. `temperament` is
      // data for the social web; nothing reads it yet.
      "tribunal-clerk": { name: "localTribunalClerk", temperament: "proper", quips: ["quipTribunalClerk", "quipTribunalClerk2", "quipTribunalClerk3", "quipTribunalClerk4"], topical: [["weather:showers", "quipTribunalClerkShowers"], ["season:summer", "quipTribunalClerkSummer"]], cheeky: null },
      "arcade-attendant": { name: "localArcadeAttendant", temperament: "mischief", quips: ["quipArcadeAttendant", "quipArcadeAttendant2", "quipArcadeAttendant3"], topical: [["story:volume-one", "quipArcadeAttendantHint"], ["event:carnival_bumpers", "quipArcadeAttendantBumpers"], ["time:evening", "quipArcadeAttendantEvening"]], cheeky: null },
      "kiosk-keeper": { name: "localKioskKeeper", temperament: "sunny", quips: ["quipKioskKeeper", "quipKioskKeeper2", "quipKioskKeeper3"], topical: [["weather:heat", "quipKioskKeeperHeat"], ["season:frost", "quipKioskKeeperFrost"]], cheeky: null },
      "beach-warden": { name: "localBeachWarden", temperament: "sunny", quips: ["quipBeachWarden", "quipBeachWarden2", "quipBeachWarden3"], topical: [["newcomer", "quipBeachWardenNewcomer"], ["weather:breezy", "quipBeachWardenBreezy"]], cheeky: null },
      "flamingo-registrar": { name: "localFlamingoRegistrar", temperament: "proper", quips: ["quipFlamingoRegistrar", "quipFlamingoRegistrar2", "quipFlamingoRegistrar3"], topical: [["season:blossom", "quipFlamingoRegistrarBlossom"], ["weather:fog", "quipFlamingoRegistrarFog"]], cheeky: null },
      "sandcastle-architect": { name: "localSandcastleArchitect", temperament: "prickly", quips: ["quipSandcastleArchitect", "quipSandcastleArchitect2", "quipSandcastleArchitect3"], topical: [["weather:downpour", "quipSandcastleArchitectDownpour"], ["season:summer", "quipSandcastleArchitectSummer"]], cheeky: null },
    },
    "fondant-hills": {
      "bandmaster": { name: "localBandmaster", temperament: "proper", quips: ["quipBandmaster", "quipBandmaster2", "quipBandmaster3"], topical: [["season:summer", "quipBandmasterSummer"], ["time:evening", "quipBandmasterEvening"]], cheeky: null },
      "tearoom-proprietor": { name: "localTearoomProprietor", temperament: "sunny", quips: ["quipTearoomProprietor", "quipTearoomProprietor2", "quipTearoomProprietor3"], topical: [["weather:showers", "quipTearoomProprietorShowers"], ["event:extra_molasses", "quipTearoomProprietorMolasses"]], cheeky: null },
      "village-crier": { name: "localVillageCrier", temperament: "mischief", quips: ["quipVillageCrier", "quipVillageCrier2", "quipVillageCrier3"], topical: [["newcomer", "quipVillageCrierNewcomer"], ["season:harvest", "quipVillageCrierHarvest"]], cheeky: null },
      "head-judge": { name: "localHeadJudge", temperament: "proper", quips: ["quipHeadJudge", "quipHeadJudge2", "quipHeadJudge3"], topical: [["season:blossom", "quipHeadJudgeBlossom"], ["weather:heat", "quipHeadJudgeHeat"]], cheeky: null },
      "sponge-champion": { name: "localSpongeChampion", temperament: "prickly", quips: ["quipSpongeChampion", "quipSpongeChampion2", "quipSpongeChampion3"], topical: [["season:summer", "quipSpongeChampionSummer"], ["event:forgiving_par", "quipSpongeChampionPar"]], cheeky: null },
      "gingerbread-builder": { name: "localGingerbreadBuilder", temperament: "mischief", quips: ["quipGingerbreadBuilder", "quipGingerbreadBuilder2", "quipGingerbreadBuilder3"], topical: [["weather:showers", "quipGingerbreadBuilderShowers"], ["season:frost", "quipGingerbreadBuilderFrost"]], cheeky: null },
    },
    "windmill-canton": {
      "stallholder": { name: "localStallholder", temperament: "sunny", quips: ["quipStallholder", "quipStallholder2", "quipStallholder3"], topical: [["weather:breezy", "quipStallholderBreezy"], ["event:windmill_friday", "quipStallholderFriday"]], cheeky: null },
      "lock-keeper": { name: "localLockKeeper", temperament: "sunny", quips: ["quipLockKeeper", "quipLockKeeper2", "quipLockKeeper3"], topical: [["newcomer", "quipLockKeeperNewcomer"], ["weather:fog", "quipLockKeeperFog"]], cheeky: null },
      "turn-counter": { name: "localTurnCounter", temperament: "proper", quips: ["quipTurnCounter", "quipTurnCounter2", "quipTurnCounter3"], topical: [["weather:breezy", "quipTurnCounterBreezy"], ["time:night", "quipTurnCounterNight"]], cheeky: null },
      "west-miller": { name: "localWestMiller", temperament: "prickly", quips: ["quipWestMiller", "quipWestMiller2", "quipWestMiller3"], topical: [["weather:showers", "quipWestMillerShowers"], ["season:harvest", "quipWestMillerHarvest"]], cheeky: null },
      "east-miller": { name: "localEastMiller", temperament: "shy", quips: ["quipEastMiller", "quipEastMiller2", "quipEastMiller3"], topical: [["story:volume-one", "quipEastMillerHint"], ["weather:snow", "quipEastMillerSnow"], ["time:morning", "quipEastMillerMorning"]], cheeky: null },
    },
    "lunar-dairy": {
      "milkbar-keeper": { name: "localMilkbarKeeper", temperament: "sunny", quips: ["quipMilkbarKeeper", "quipMilkbarKeeper2", "quipMilkbarKeeper3"], topical: [["story:volume-one", "quipMilkbarKeeperHint"], ["time:night", "quipMilkbarKeeperNight"], ["season:frost", "quipMilkbarKeeperFrost"]], cheeky: null },
      "moonwalk-guide": { name: "localMoonwalkGuide", temperament: "sunny", quips: ["quipMoonwalkGuide", "quipMoonwalkGuide2", "quipMoonwalkGuide3"], topical: [["newcomer", "quipMoonwalkGuideNewcomer"], ["time:night", "quipMoonwalkGuideNight"]], cheeky: null },
      "herd-singer": { name: "localHerdSinger", temperament: "shy", quips: ["quipHerdSinger", "quipHerdSinger2", "quipHerdSinger3"], topical: [["time:evening", "quipHerdSingerEvening"], ["weather:fog", "quipHerdSingerFog"]], cheeky: null },
      "moon-farmer": { name: "localMoonFarmer", temperament: "prickly", quips: ["quipMoonFarmer", "quipMoonFarmer2", "quipMoonFarmer3"], topical: [["season:blossom", "quipMoonFarmerBlossom"], ["weather:showers", "quipMoonFarmerShowers"]], cheeky: null },
      "stargazer": { name: "localStargazer", temperament: "shy", clean: true, quips: ["quipStargazer", "quipStargazer2", "quipStargazer3"], topical: [["story:volume-one", "quipStargazerHint"], ["time:night", "quipStargazerNight"], ["weather:overcast", "quipStargazerOvercast"]], cheeky: null },
    },
  },
  // The owner's desk: temperaments set by hand for a generated province's people, by province id then resident id
  // (docs/owners-desk.md). Set before the province is released, then frozen. Hand-made districts write theirs in
  // `locals` above.
  temperamentOverrides: {},
  // Who among the fixed cast knows whom: [a, b, kind], as src/people/web.js takes them, with an optional fourth
  // [..., "YYYY-MM-DD"] for a tie added after launch, so the past is unchanged. Written by hand, never
  // dealt. `slot:<id>` is whoever lives in that Chronicle slot that day, if anyone (the tie comes and goes with
  // them). Everyone here needs two ties without counting a slot, which can stand empty, and no more than five
  // with them (tests/web.test.js). The student is `clean`: never a rival.
  ties: [
    // The founding homes, each with the next one round the Big Loop.
    ["home:home-north", "home:home-east", "neighbour"],
    ["home:home-east", "home:home-far-east", "neighbour"],
    ["home:home-far-east", "home:home-south-east", "neighbour"],
    ["home:home-south-east", "home:home-south", "neighbour"],
    ["home:home-south", "home:home-mushroom", "neighbour"],
    ["home:home-mushroom", "home:home-west", "neighbour"],
    ["home:home-west", "home:home-north-west", "neighbour"],
    ["home:home-north-west", "home:home-north", "neighbour"],
    // The regulation lawn and the bowls champions have been measuring each other for forty years.
    ["home:home-north", "home:home-west", "rival"],
    // No. 1 Loop Lane stands between the mushroom and the Slowcombes.
    ["home:home-mushroom", "slot:loop-lane-1", "neighbour"],
    ["home:home-west", "slot:loop-lane-1", "neighbour"],
    // Each flat and the business below it.
    ["keeper:records", "slot:flat-records", "neighbour"],
    ["keeper:proshop", "slot:flat-proshop", "neighbour"],
    ["keeper:post", "slot:flat-post", "neighbour"],
    ["keeper:clubhouse", "slot:flat-clubhouse", "neighbour"],
    ["keeper:workshop", "slot:flat-workshop", "neighbour"],
    ["keeper:gazette", "slot:flat-gazette", "neighbour"],
    ["keeper:garage", "slot:flat-garage", "neighbour"],
    ["keeper:booth", "slot:flat-booth", "neighbour"],
    // The businesses.
    ["keeper:records", "keeper:post", "kindred"],
    ["keeper:records", "keeper:gazette", "old-friends"],
    ["keeper:post", "keeper:booth", "kindred"],
    ["keeper:clubhouse", "keeper:gazette", "old-friends"],
    ["keeper:workshop", "keeper:garage", "kindred"],
    ["keeper:proshop", "keeper:garage", "rival"],
    // The businesses and their regulars.
    ["keeper:proshop", "walker:holidaymaker", "kindred"],
    ["keeper:clubhouse", "walker:cafe-regular", "old-friends"],
    ["keeper:workshop", "walker:astronaut", "kindred"],
    ["keeper:booth", "walker:trainspotter", "kindred"],
    // The walkers.
    ["walker:holidaymaker", "walker:backpacker", "kindred"],
    ["walker:backpacker", "walker:hiker", "kindred"],
    ["walker:hiker", "walker:roller-skater", "kindred"],
    ["walker:roller-skater", "walker:longboarder", "kindred"],
    ["walker:longboarder", "walker:student", "old-friends"],
    ["walker:student", "walker:trainspotter", "kindred"],
    ["walker:pirate-captain", "walker:astronaut", "old-friends"],
    ["walker:pirate-captain", "walker:angler", "rival"],
    ["walker:angler", "walker:ranger", "kindred"],
    ["walker:ranger", "walker:tour-guide", "kindred"],
    ["walker:tour-guide", "walker:mascot", "old-friends"],
    ["walker:mascot", "walker:magician", "kindred"],
    ["walker:magician", "walker:townswoman", "kindred"],
    ["walker:townswoman", "walker:cafe-regular", "old-friends"],
  ],
  // Who knows whom inside a hand-made district, by district id then [resident id, resident id, kind], with an
  // optional fourth "YYYY-MM-DD" as above (docs/founding-casts.md, each person's Relationships). A generated
  // district's are dealt (src/people/world-web.js). Everyone has two to five; no more than half a district's people
  // are in a rivalry (tests/world-web.test.js).
  localTies: {
    "pink-beak-atoll": [
      ["tribunal-clerk", "flamingo-registrar", "kindred"], // the Clerk stamps what the Registrar writes
      ["tribunal-clerk", "arcade-attendant", "rival"], // the Tribunal ruled pinball too frivolous
      ["kiosk-keeper", "beach-warden", "old-friends"],
      ["kiosk-keeper", "sandcastle-architect", "kindred"], // the buckets
      ["kiosk-keeper", "arcade-attendant", "neighbour"],
      ["beach-warden", "lifeguard", "kindred"], // the whistle rota
      ["flamingo-registrar", "lifeguard", "neighbour"],
      ["swimmer", "lifeguard", "kindred"],
      ["swimmer", "sandcastle-architect", "neighbour"], // views on the splashing
    ],
    "fondant-hills": [
      ["sponge-champion", "gingerbread-builder", "rival"],
      ["bandmaster", "head-judge", "kindred"], // a long and polite standoff over the bandstand
      ["bandmaster", "tearoom-proprietor", "neighbour"],
      ["tearoom-proprietor", "sponge-champion", "kindred"],
      ["tearoom-proprietor", "gingerbread-builder", "kindred"],
      ["village-crier", "gingerbread-builder", "old-friends"], // the Crier's favourite source of news
      ["village-crier", "head-judge", "neighbour"],
    ],
    "windmill-canton": [
      ["stallholder", "west-miller", "kindred"], // flour from both, and no opinions
      ["stallholder", "east-miller", "kindred"],
      ["stallholder", "lock-keeper", "neighbour"],
      ["lock-keeper", "turn-counter", "kindred"],
      ["turn-counter", "west-miller", "old-friends"], // trusted by both millers
      ["turn-counter", "east-miller", "old-friends"],
      ["west-miller", "east-miller", "golf-rival"], // friendly, and on the windmill hole
    ],
    "lunar-dairy": [
      ["herd-singer", "milkbar-keeper", "old-friends"], // a warm milk after every milking
      ["herd-singer", "moon-farmer", "kindred"],
      ["moon-farmer", "stargazer", "kindred"], // both up all night (rivals until 2026-11-08: the Stargazer reads young, so clean)
      ["moon-farmer", "moonwalk-guide", "neighbour"], // a respectful distance from the fences
      ["milkbar-keeper", "moonwalk-guide", "neighbour"],
      ["moonwalk-guide", "stargazer", "kindred"],
    ],
  },
  // Who knows whom across a border, written by hand: [person key, person key, kind, "YYYY-MM-DD"?]. Everyone else's
  // are dealt (src/people/world-web.js). Between two provinces at odds (PROVINCE_RELATIONS) a friendly tie here reads
  // as a rivalry: the contract says so, this list does not.
  crossTies: [
    ["keeper:clubhouse", "local:fondant-hills:tearoom-proprietor", "kindred"], // two counters, one opinion about pie
    ["keeper:records", "local:pink-beak-atoll:flamingo-registrar", "kindred"], // both keep registers
    ["local:fondant-hills:tearoom-proprietor", "local:lunar-dairy:milkbar-keeper", "kindred"],
    ["local:pink-beak-atoll:sandcastle-architect", "local:windmill-canton:west-miller", "kindred"],
    ["local:pink-beak-atoll:sandcastle-architect", "local:lunar-dairy:moon-farmer", "golf-rival"],
    ["local:fondant-hills:village-crier", "local:pink-beak-atoll:arcade-attendant", "golf-rival"],
  ],
};
