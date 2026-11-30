import { Link } from "@tanstack/react-router";
import { parseSeasonKey, seasonTitle } from "@/lib/desk-home-seasons";
import { lookCounts } from "@/lib/desk-looks";
import { voiceCounts } from "@/lib/desk-voices";
import { t } from "@/lib/i18n";
import Catalogues from "./Catalogues";
import Closures from "./Closures";
import Credits from "./Credits";
import { HoleBook, HoleFeedback } from "./HoleFeedback";
import HolesReport from "./HolesReport";
import Looks from "./Looks";
import Voices, { voiceName } from "./Voices";
import Outbox from "./Outbox";
import Provinces from "./Provinces";
import Saying from "./Saying";
import Settings from "./Settings";
import Shop from "./Shop";
import Themes from "./Themes";
import Today from "./Today";
import WorkOrders from "./WorkOrders";
import Companions from "./Companions";
import HomeGarden from "./HomeGarden";
import HomeSeasons from "./HomeSeasons";
import Pacing from "./Pacing";
import { BallotTab, VolumeTab } from "./Story";
import { monthLabel } from "./parts";

// The owner's desk, one entry per area (docs/owners-desk.md, section 8). The left rail, its groups, each area's opening
// lines, its tabs, the counts, the overview's tiles and its list of what is waiting all come from this list.
//
//   id       the area's address (/surveyor?area=<id>)
//   label    the string key for its name in the rail
//   group    where it sits in the rail: "home", "decide", "send" or "run" (DESK_GROUPS)
//   intro    true when the area opens with its three lines: deskIntro_<id>_decides, _game and _often. Every area does
//   Panel    what it shows, given `desk` (./useDesk.js) and the open `tab`; or
//   tabs     [{ id, label, Panel }] when it holds more than one tool, each at /surveyor?area=<id>&tab=<tab id>
//   summary  optional, pure: (desk) => { badge?, tiles?, needs? }
//     badge  { key, n } a short count in the rail
//     tiles  [{ id, n, label, tint, sub? }] headline numbers on the overview. Only shown above zero
//     needs  [{ id, title, vars?, sub, day?, tint, tab? }] individual things waiting on the owner, oldest first on the
//            overview. `title` and `sub` are string keys unless `plain` / `subPlain` says they are words to show as
//            they are; `tab` opens that tab of the area
//
// A new tool joins the area it decides about as a tab; it gets an area of its own only when nothing fits.

const flagged = (row) => row.tooHard >= 3 && row.tooHard > row.aboutRight + row.tooEasy;

const waitingProvinces = (desk) => desk.data.candidates.filter((row) => row.status === "pending" || row.status === "held");
const waitingCitizens = (desk) => desk.citizens.filter((row) => row.status === "pending");

function BuilderTab({ desk }) {
  return (
    <section data-testid="desk-builder" className="surface flex flex-col items-start gap-3 p-4">
      <p className="text-read font-bold">{t("builderDeskLine", desk.lang)}</p>
      <Link to="/surveyor/builder" data-testid="open-builder" className="btn btn-primary mb-1 h-11 px-5 text-read">
        {t("deskOpenBuilder", desk.lang)}
      </Link>
    </section>
  );
}

export const DESK_GROUPS = [
  { id: "home", label: "" },
  { id: "decide", label: "deskGroupDecide" },
  { id: "send", label: "deskGroupSend" },
  { id: "run", label: "deskGroupRun" },
];

export const DESK_AREAS = [
  {
    id: "home",
    label: "deskAreaHome",
    group: "home",
    intro: true,
    Panel: Today,
    summary: ({ checklist }) => ({
      badge: { key: "deskBadgeOf", n: checklist.steps.filter((step) => step.state === "done").length, of: checklist.steps.length },
    }),
  },
  {
    id: "places",
    label: "deskAreaPlaces",
    group: "decide",
    intro: true,
    tabs: [
      {
        id: "coming",
        label: "deskTabComing",
        Panel: ({ desk }) => (
          <Provinces
            data={desk.data}
            now={desk.now}
            entryState={desk.entryState}
            setEntryState={desk.setEntryState}
            picked={desk.picked}
            onPick={desk.setPicked}
            marksLive={desk.data.marksLive}
            busy={desk.busy}
            onDecide={desk.decideEntry}
            onWalk={desk.setWalking}
            onMark={desk.mark}
            scan={desk.scanTerrain}
            scanning={desk.scanning === "terrain"}
            scanNote={desk.scanNote}
            lang={desk.lang}
          />
        ),
      },
      { id: "looks", label: "deskTabLooks", Panel: Looks },
      { id: "builder", label: "deskTabBuilder", Panel: BuilderTab },
    ],
    summary: (desk) => {
      const waiting = waitingProvinces(desk);
      const looks = desk.looks || [];
      const counts = lookCounts(looks);
      const lookNeeds = looks
        .filter((row) => row.state === "changed" || row.state === "needs")
        .map((row) => ({ id: `look-${row.id}`, title: row.name, plain: true, sub: row.state === "changed" ? "deskNeedLookChanged" : "deskNeedLookNeeds", day: row.day || undefined, tint: "bg-tint-butter", tab: "looks" }));
      if (counts.fresh) lookNeeds.push({ id: "looks-fresh", title: "deskNeedLooksFresh", vars: { n: counts.fresh }, sub: "deskTabLooks", tint: "bg-tint-lilac", tab: "looks" });
      return {
        badge: { key: "deskBadgeWaiting", n: waiting.length + counts.waiting },
        tiles: [
          { id: "provinces", n: waiting.length, label: "deskTileProvinces", tint: "bg-tint-mint" },
          { id: "looks", n: counts.changed + counts.needs, label: "deskTileLooks", tint: "bg-tint-butter" },
        ],
        needs: [...waiting.map((row) => ({ id: row.id, title: row.name || row.title, plain: true, sub: "deskNeedProvince", tint: "bg-tint-mint", tab: "coming" })), ...lookNeeds],
      };
    },
  },
  {
    id: "people",
    label: "deskAreaPeople",
    group: "decide",
    intro: true,
    // Companions joined as a second tab with Ministry Permits (milestone 6; docs/owners-desk.md, section 3c, stage 3).
    tabs: [
      {
        id: "citizens",
        label: "deskTabCitizens",
        Panel: ({ desk }) => (
          <Catalogues
            citizens={desk.citizens}
            scannedOn={desk.scannedOn}
            marksLive={desk.data.marksLive}
            busy={desk.busy}
            onDecide={desk.decideCitizen}
            scan={desk.scanCitizens}
            scanning={desk.scanning === "citizens"}
            note={desk.citizenNote}
            drafts={desk.citizenDrafts}
            onDraft={desk.onCitizenDraft}
            lang={desk.lang}
          />
        ),
      },
      { id: "companions", label: "deskTabCompanions", Panel: Companions },
      // Everyone with a voice (docs/owners-desk.md, section 10).
      { id: "voices", label: "deskTabVoices", Panel: Voices },
    ],
    summary: (desk) => {
      const waiting = waitingCitizens(desk);
      const animals = (desk.companions || []).filter((row) => row.status === "pending");
      const voices = desk.voices || [];
      const counts = voiceCounts(voices);
      // A voice waits on its own when it has a problem, has changed or needs work; those not heard yet wait as one line.
      const voiceNeeds = voices
        .filter((row) => row.state === "problem" || row.state === "changed" || row.state === "needs")
        .map((row) => ({ id: `voice-${row.key}`, title: voiceName(row, desk.lang), plain: true, sub: `deskNeedVoice_${row.state}`, day: row.day || undefined, tint: row.state === "changed" ? "bg-tint-butter" : "bg-tint-blush", tab: "voices" }));
      if (counts.fresh) voiceNeeds.push({ id: "voices-fresh", title: "deskNeedVoicesFresh", vars: { n: counts.fresh }, sub: "deskTabVoices", tint: "bg-tint-lilac", tab: "voices" });
      return {
        badge: { key: "deskBadgeWaiting", n: waiting.length + animals.length + counts.waiting },
        tiles: [
          { id: "citizens", n: waiting.length, label: "deskTileCitizens", tint: "bg-tint-mint" },
          { id: "companions", n: animals.length, label: "deskTileCompanions", tint: "bg-tint-lilac" },
          { id: "voices", n: counts.waiting, label: "deskTileVoices", tint: "bg-tint-blush" },
        ],
        needs: [
          ...waiting.map((row) => ({ id: row.key, title: row.data.title || row.key, plain: true, sub: "deskNeedCitizen", tint: "bg-tint-mint", tab: "citizens" })),
          ...animals.map((row) => ({ id: `companion-${row.key}`, title: row.data.title || row.key, plain: true, sub: "deskNeedCompanion", tint: "bg-tint-lilac", tab: "companions" })),
          ...voiceNeeds,
        ],
      };
    },
  },
  {
    id: "shop",
    label: "deskShop",
    group: "decide",
    intro: true,
    // The months, and the Home & Garden catalogue check as a second tab (owner, 2026-11-23).
    tabs: [
      { id: "months", label: "deskTabShopMonths", Panel: ({ desk }) => <Shop months={desk.shopMonths} store={desk.shopStore} onChange={desk.changeShop} opens={desk.shopOpens} reservedOf={desk.reservedOf} lang={desk.lang} /> },
      { id: "seasons", label: "deskTabHomeSeasons", Panel: HomeSeasons },
      { id: "homegarden", label: "deskTabHomeGarden", Panel: HomeGarden },
    ],
    summary: ({ shopMonths = [], shopStore = {}, homeGarden = [], seasonsDue = [], seasonStore = {} }) => {
      const waiting = shopMonths.filter((month) => (shopStore[month]?.status || "waiting") === "waiting");
      const pieces = homeGarden.filter((row) => row.status === "pending");
      const seasons = seasonsDue.filter((key) => (seasonStore[key]?.status || "waiting") === "waiting");
      return {
        badge: { key: "deskBadgeWaiting", n: waiting.length + pieces.length + seasons.length },
        tiles: [
          { id: "shop", n: waiting.length, label: "deskTileShop", tint: "bg-tint-lilac" },
          { id: "seasons", n: seasons.length, label: "deskTileHomeSeasons", tint: "bg-tint-butter" },
          { id: "homegarden", n: pieces.length, label: "deskTileHomeGarden", tint: "bg-tint-mint" },
        ],
        needs: [
          ...waiting.map((month) => ({ id: `shop-${month}`, title: month, plain: true, sub: "deskNeedShop", day: `${month}-01`, tint: "bg-tint-lilac", tab: "months" })),
          ...seasons.map((key) => ({ id: `season-${key}`, title: seasonTitle(seasonStore[key] || parseSeasonKey(key)), plain: true, sub: "deskNeedHomeSeason", tint: "bg-tint-butter", tab: "seasons" })),
          ...pieces.map((row) => ({ id: `homegarden-${row.key}`, title: row.data.title || row.key, plain: true, sub: "deskNeedHomeGarden", tint: "bg-tint-mint", tab: "homegarden" })),
        ],
      };
    },
  },
  {
    id: "players",
    label: "deskAreaPlayers",
    group: "decide",
    intro: true,
    tabs: [
      { id: "themes", label: "deskTabThemes", Panel: Themes },
      { id: "letters", label: "deskTabLetters", Panel: ({ desk }) => <Saying desk={desk} /> },
      {
        id: "closing",
        label: "deskTabClosing",
        Panel: ({ desk }) => <Closures requests={desk.closures} marksLive={desk.data.marksLive} busy={desk.busy} onFinish={desk.closeRecord} onDismiss={(id) => desk.mark({ kind: "letter", key: `close:${id}`, status: "noted" })} lang={desk.lang} />,
      },
      // Milestone 6: read when wanted, never a checklist step (docs/rpg-design.md 21).
      { id: "pacing", label: "deskTabPacing", Panel: Pacing },
    ],
    summary: ({ closures, said, feedback }) => {
      const letters = said.letters.filter((letter) => !letter.mark);
      // Fix now: people cannot play. Each such theme waits on its own; the letters no theme holds yet wait as one line.
      const urgent = (feedback?.themes || []).filter((theme) => theme.tray === "fix_now");
      const loose = feedback?.looseCount || 0;
      return {
        badge: { key: "deskBadgeNew", n: said.unread + closures.length },
        tiles: [
          { id: "closures", n: closures.length, label: "deskTileClosures", tint: "bg-tint-blush" },
          { id: "letters", n: said.unread, label: "deskTileLetters", tint: "bg-tint-butter" },
        ],
        needs: [
          ...closures.map((row) => ({ id: `close-${row.id}`, title: "deskNeedClosure", sub: row.email || row.userId, subPlain: true, day: row.day, tint: "bg-tint-blush", tab: "closing" })),
          ...urgent.map((theme) => ({ id: `theme-${theme.key}`, title: theme.title || `letterKind_${theme.kind}`, plain: Boolean(theme.title), sub: "deskNeedFixNow", day: theme.first, tint: "bg-tint-blush", tab: "themes" })),
          ...(loose ? [{ id: "loose", title: "deskNeedLoose", vars: { n: loose }, sub: "deskTabThemes", tint: "bg-tint-butter", tab: "themes" }] : []),
          ...letters.map((letter) => ({ id: `letter-${letter.id}`, title: letter.text, plain: true, sub: `letterKind_${letter.kind}`, day: letter.day, tint: "bg-tint-butter", tab: "letters" })),
        ],
      };
    },
  },
  {
    id: "outbox",
    label: "deskOutbox",
    group: "send",
    intro: true,
    Panel: ({ desk }) => (
      <div className="flex flex-col gap-9">
        <Credits credits={desk.credits} marksLive={desk.data.marksLive} onSave={desk.setCredits} lang={desk.lang} />
        <WorkOrders desk={desk} />
        <Outbox message={desk.message} decisions={desk.decisions} sent={desk.sent} onCopied={desk.copiedMessage} lang={desk.lang} />
      </div>
    ),
    summary: ({ decisions, orders = [] }) => {
      const waiting = orders.filter((order) => !order.landed);
      return {
        badge: { key: "deskBadgeToSend", n: decisions.filter((row) => !row.landed).length },
        needs: waiting.map((order) => ({ id: `order-${order.id}`, title: "deskNeedOrder", vars: { id: order.id }, sub: "deskOutbox", day: order.day, tint: "bg-tint-butter" })),
      };
    },
  },
  {
    id: "holes",
    label: "deskHoles",
    group: "run",
    intro: true,
    tabs: [
      {
        id: "play",
        label: "deskTabPlay",
        Panel: ({ desk }) => (
          <div className="flex flex-col gap-9">
            <HolesReport report={desk.data.report} lang={desk.lang} />
            <HoleFeedback said={desk.said} marksLive={desk.data.marksLive} onMark={desk.mark} lang={desk.lang} />
          </div>
        ),
      },
      { id: "book", label: "deskTabBook", Panel: ({ desk }) => <HoleBook month={desk.month} lang={desk.lang} /> },
    ],
    summary: ({ data, said }) => {
      const rows = data.report.rows.filter(flagged);
      const fresh = said.holes.filter((row) => row.fresh);
      return {
        badge: { key: "deskBadgeFlagged", n: rows.length + fresh.length },
        tiles: [{ id: "flagged", n: rows.length, label: "deskTileHoles", tint: "bg-tint-sky" }],
        needs: [
          ...rows.map((row) => ({ id: row.layout, title: row.layout, plain: true, sub: "deskNeedHole", tint: "bg-tint-sky", tab: "play" })),
          ...fresh.filter((row) => !rows.some((flag) => flag.layout === row.layout)).map((row) => ({ id: `felt-${row.layout}`, title: row.layout, plain: true, sub: "deskNeedHoleFelt", tint: "bg-tint-sky", tab: "play" })),
        ],
      };
    },
  },
  {
    id: "settings",
    label: "deskAreaSettings",
    group: "run",
    intro: true,
    Panel: ({ desk }) => <Settings marksLive={desk.data.marksLive} lang={desk.lang} />,
  },
  // Milestone 6 (step 6.12): the volume being made, and the town's monthly ballot. The Lines tab (question 5) was
  // dropped by the owner on 2026-11-22: the voice rules run in the tests on every change, and players' notes reach the
  // desk as letters. Dealt chapters live in Places (milestone 7).
  {
    id: "story",
    label: "deskAreaStory",
    group: "decide",
    intro: true,
    tabs: [
      { id: "volume", label: "deskTabVolume", Panel: VolumeTab },
      { id: "ballot", label: "deskTabBallot", Panel: BallotTab },
    ],
    summary: ({ ballot, checklist }) => {
      const steps = (checklist?.steps || []).filter((step) => ["ballot", "nextBallot", "story", "volume"].includes(step.id) && (step.state === "waiting" || step.state === "late"));
      const tab = (id) => (id === "ballot" || id === "nextBallot" ? "ballot" : "volume");
      return {
        badge: { key: "deskBadgeWaiting", n: steps.length },
        tiles: ballot?.box.state === "closed" ? [{ id: "ballot", n: 1, label: "deskTileBallot", tint: "bg-tint-butter" }] : [],
        needs: steps.map((step) => ({ id: `story-${step.id}`, title: step.detail, vars: { ...step.vars, month: step.vars?.month ? monthLabel(step.vars.month) : undefined }, sub: step.label, tint: "bg-tint-butter", tab: tab(step.id) })),
      };
    },
  },
];

// Addresses from before the areas were brought together (2026-11-12), so an old link or bookmark still lands.
const MOVED = {
  today: { area: "home" },
  month: { area: "home" },
  provinces: { area: "places", tab: "coming" },
  catalogues: { area: "people", tab: "citizens" },
};

export const deskArea = (id) => DESK_AREAS.find((area) => area.id === (MOVED[id]?.area || id)) || DESK_AREAS[0];

// The tab open in an area: the one asked for, else the one an old address meant, else the first.
export function deskTab(area, tabId, areaId) {
  if (!area.tabs?.length) return null;
  return area.tabs.find((tab) => tab.id === tabId) || area.tabs.find((tab) => tab.id === MOVED[areaId]?.tab) || area.tabs[0];
}

const summaries = (desk, areas) => areas.map((area) => ({ area, summary: area.summary ? area.summary(desk) : {} }));

// Every headline number above zero, and every thing waiting, oldest first and dated ones before undated. PURE.
export function deskOverview(desk, areas = DESK_AREAS) {
  const all = summaries(desk, areas);
  const tiles = all.flatMap(({ area, summary }) => (summary.tiles || []).filter((tile) => tile.n > 0).map((tile) => ({ ...tile, area: area.id })));
  const rank = (row) => row.day || "9999";
  const needs = all
    .flatMap(({ area, summary }) => (summary.needs || []).map((need) => ({ ...need, area: area.id })))
    .sort((a, b) => (rank(a) < rank(b) ? -1 : rank(a) > rank(b) ? 1 : 0));
  return { tiles, needs };
}
