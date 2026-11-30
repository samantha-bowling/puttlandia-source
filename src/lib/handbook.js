import { shopIsOpen } from "@/economy/config";

// The Visitor's Handbook (/handbook) and the credits (/credits), as data: the screens only draw what is here, and every
// word is a key in src/lib/strings.js. The plan, the judges it was written for and how the plates were taken are in
// planning doc handbook.
//
// Keep it light: a few short lines a chapter, so players play rather than read. A picture does the explaining.
//
// Adding to it (for any session, the RPG layer's included):
// - A chapter is one entry in CHAPTERS, in the order it should read. Its words go in strings.js under `hb*` keys.
// - `when` keeps a chapter, a line or a plate out until it is true: "ministry" (Ministry Permits is on for this player,
//   `isMinistryOn`), "no-ministry" (it is not: the "coming soon" chapter) or "shop" (the Pro Shop is open,
//   `shopIsOpen`). Add a new condition in `holds` below, never in a screen.
// - `soon: true` stamps a chapter "Coming soon" (`hbSoonTag`).
// - A plate is a real screenshot of the game, never a mockup (AGENTS.md: never promise what the game does not do).
//   Put it in public/handbook/ as WebP (wide plates about 1200 px across, phone plates 390 x 844), add it to PLATES
//   with its size, and give it alt text and a caption in strings.js. tests/handbook.test.js checks the files and keys.

export const PLATES = {
  cover: { src: "/handbook/01-cover.webp", w: 1200, h: 750, alt: "hbAltCover", caption: "hbCapCover" },
  putting: { src: "/handbook/02-putting.webp", w: 390, h: 844, alt: "hbAltPutting", caption: "hbCapPutting" },
  oneTap: { src: "/handbook/18-one-tap.webp", w: 390, h: 844, alt: "hbAltOneTap", caption: "hbCapOneTap" },
  result: { src: "/handbook/03-result-sheet.webp", w: 390, h: 844, alt: "hbAltResult", caption: "hbCapResult" },
  ace: { src: "/handbook/04-ace.webp", w: 390, h: 844, alt: "hbAltAce", caption: "hbCapAce" },
  workshop: { src: "/handbook/06-workshop.webp", w: 390, h: 844, alt: "hbAltWorkshop", caption: "hbCapWorkshop" },
  map: { src: "/handbook/07-world-map.webp", w: 880, h: 800, alt: "hbAltMap", caption: "hbCapMap" },
  // The place card on a phone (2026-11-26): a green's Front and Back with its tiers, and an Encore hole's coins.
  greenCard: { src: "/handbook/24-green-card.webp", w: 390, h: 844, alt: "hbAltGreenCard", caption: "hbCapGreenCard" },
  encore: { src: "/handbook/25-encore.webp", w: 390, h: 844, alt: "hbAltEncore", caption: "hbCapEncore" },
  pennant: { src: "/handbook/07b-championship-pennant.webp", w: 880, h: 800, alt: "hbAltPennant", caption: "hbCapPennant" },
  championship: { src: "/handbook/05-championship.webp", w: 1200, h: 750, alt: "hbAltChampionship", caption: "hbCapChampionship" },
  fondant: { src: "/handbook/08-fondant-hills.webp", w: 1200, h: 750, alt: "hbAltFondant", caption: "hbCapFondant" },
  windmill: { src: "/handbook/09-windmill-canton.webp", w: 1200, h: 750, alt: "hbAltWindmill", caption: "hbCapWindmill" },
  atoll: { src: "/handbook/10-pink-beak-atoll.webp", w: 1200, h: 750, alt: "hbAltAtoll", caption: "hbCapAtoll" },
  lunar: { src: "/handbook/11-lunar-dairy.webp", w: 1200, h: 750, alt: "hbAltLunar", caption: "hbCapLunar" },
  town: { src: "/handbook/12-puttington.webp", w: 1200, h: 750, alt: "hbAltTown", caption: "hbCapTown" },
  shop: { src: "/handbook/13-pro-shop.webp", w: 1200, h: 750, alt: "hbAltShop", caption: "hbCapShop", when: "shop" },
  passport: { src: "/handbook/14-passport.webp", w: 390, h: 844, alt: "hbAltPassport", caption: "hbCapPassport" },
  papers: { src: "/handbook/16-papers.webp", w: 390, h: 844, alt: "hbAltPapers", caption: "hbCapPapers" },
  standIns: { src: "/handbook/17-models-and-stand-ins.webp", w: 1200, h: 424, alt: "hbAltStandIns", caption: "hbCapStandIns" },
  ministryGarden: { src: "/handbook/19-ministry-garden.webp", w: 1200, h: 750, alt: "hbAltMinistryGarden", caption: "hbCapMinistryGarden" },
  ministryRegister: { src: "/handbook/20-ministry-register.webp", w: 1200, h: 784, alt: "hbAltMinistryRegister", caption: "hbCapMinistryRegister" },
  ministryPrologue: { src: "/handbook/21-ministry-prologue.webp", w: 1200, h: 750, alt: "hbAltMinistryPrologue", caption: "hbCapMinistryPrologue" },
  // From the release build (2026-11-22): the passport's Ministry pages on a computer, and the Docket on a phone.
  ministryPassport: { src: "/handbook/22-ministry-passport.webp", w: 1200, h: 750, alt: "hbAltMinistryPassport", caption: "hbCapMinistryPassport" },
  ministryDocket: { src: "/handbook/23-ministry-docket.webp", w: 390, h: 844, alt: "hbAltMinistryDocket", caption: "hbCapMinistryDocket" },
};

// A line is a key, or { key, when } for a line that waits for something. `plates` are names in PLATES; `strip` lays
// them out as one row of small pictures (the four provinces), otherwise they are laid out by their shape.
export const CHAPTERS = [
  { id: "putting", title: "hbPuttingTitle", lines: ["hbPutting1", "hbPutting2", "hbPutting3"], plates: ["putting", "oneTap"] },
  { id: "stars", title: "hbStarsTitle", lines: ["hbStars1", "hbStars2", "hbStars3"], plates: ["result", "ace"] },
  { id: "play", title: "hbPlayTitle", lines: ["hbPlay1", "hbPlay2", "hbPlay3"], plates: ["workshop"] },
  { id: "provinces", title: "hbProvincesTitle", lines: ["hbProvinces1", "hbProvinces2"], plates: ["map", "pennant"] },
  { id: "provinces-strip", title: null, lines: [], plates: ["fondant", "windmill", "atoll", "lunar"], strip: true },
  // Six places a province (owner, 2026-11-24): two holes a green, Tiers I to III at each, and Encore after them.
  { id: "tiers", title: "hbTiersTitle", lines: ["hbTiers1", "hbTiers2", "hbTiers3"], plates: ["greenCard", "encore"] },
  { id: "championships", title: "hbChampTitle", lines: ["hbChamp1"], plates: ["championship"] },
  { id: "town", title: "hbTownTitle", lines: ["hbTown1", { key: "hbTown2", when: "shop" }, "hbTown3"], plates: ["town", "shop"] },
  { id: "passport", title: "hbPassportTitle", lines: ["hbPassport1", "hbPassport2"], plates: ["papers", "passport"] },
  { id: "settings", title: "hbSettingsTitle", lines: ["hbSettings1"], plates: [] },
  { id: "engineers", title: "hbEngineersTitle", lines: ["hbEngineers1", "hbEngineers2"], plates: ["standIns"] },
  // Chapter 11, Ministry Permits, in one of two forms (owner, 2026-11-16): "coming soon" while the layer is off for this
  // player, the chapter itself once it is on. Both show finished work only. The RPG session brings the second up to
  // date at the layer's release (planning doc handbook), and may retire the first once the layer is on for everyone.
  { id: "ministry-soon", title: "hbSoonTitle", lines: ["hbSoon1", "hbSoon2", "hbSoon3"], plates: ["ministryGarden", "ministryRegister", "ministryPrologue"], when: "no-ministry", soon: true },
  // As released (2026-11-23): what the layer holds, then how to say yes or no, with two plates from the release build.
  { id: "ministry", title: "hbMinistryTitle", lines: ["hbMinistry1", "hbMinistry3", "hbMinistry2"], plates: ["ministryPassport", "ministryDocket", "ministryGarden", "ministryRegister"], when: "ministry" },
];

// The full gameplay trailer, linked from the handbook's cover (owner, 2026-11-30).
export const TOUR_URL = "https://youtu.be/xWGI8MSpNsU";

// The credits, top to bottom. `href` is an outside page, opened in a new tab.
export const CREDITS = [
  { role: "crMadeBy", name: "Samantha Bowling", href: "https://samantha-bowling.com/" },
  // The public source snapshot, for anyone who wants to look under the hood (owner, 2026-11-30).
  { role: "crSource", nameKey: "crSourceName", href: "https://github.com/samantha-bowling/puttlandia-source" },
  { role: "crBuiltOn", name: "Base44" },
  { role: "crModels", nameKey: "crModelsName" },
  { role: "crEngine", nameKey: "crEngineName" },
  { role: "crType", nameKey: "crTypeName" },
  { role: "crIcons", nameKey: "crIconsName" },
  { role: "crMusic", nameKey: "crMusicName" },
];

// Whether a `when` holds for this player today. `today` is a UTC day key (src/lib/clock.js), `ministry` whether the
// layer is on. Both are read in the browser after the first render, so the server shows only what needs neither.
export function holds(when, { today = null, ministry = false } = {}) {
  if (!when) return true;
  if (when === "ministry") return Boolean(ministry);
  if (when === "no-ministry") return !ministry;
  if (when === "shop") return shopIsOpen(today);
  return false;
}

// The chapters, lines and plates this player sees, in order, numbered as they are shown.
export function chaptersFor(context) {
  let n = 0;
  return CHAPTERS.filter((chapter) => holds(chapter.when, context)).map((chapter) => ({
    ...chapter,
    n: chapter.title ? ++n : null,
    lines: chapter.lines.map((line) => (typeof line === "string" ? { key: line } : line)).filter((line) => holds(line.when, context)).map((line) => line.key),
    plates: chapter.plates.map((name) => ({ name, ...PLATES[name] })).filter((plate) => holds(plate.when, context)),
  }));
}
