import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { askCaddie } from "@/lib/caddie-check";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Flag, Play } from "lucide-react";
import { toast } from "sonner";
import AceStamp from "@/components/game/AceStamp";
import { Announce, Letterbox, SkipLayer, TitleCard } from "@/design/cinema";
import { holeCardEyebrow, showsLowerThird } from "@/components/game/play/hole-card";
import { stageFor } from "@/lib/cinema";
import GameViewport from "@/components/game/GameViewport";
import CupLineup from "@/components/game/play/CupLineup";
import { ENTRY_WAVE_AT } from "@/components/game/play/EntryCoach";
import Postcard from "@/components/game/Postcard";
import Hud from "@/components/game/play/Hud";
import PauseMenu from "@/components/game/play/PauseMenu";
import ResultSheet from "@/components/game/play/ResultSheet";
import FirstAcePick from "@/components/game/play/FirstAcePick";
import { useCameFrom } from "@/lib/nav-trail";
import { firstAceDue } from "@/lib/first-ace";
import { stageOn } from "@/economy/config";
import { GENERATOR_VERSION, LAUNCH_VERSION } from "@/game/version";
import { Spinner } from "@/components/game/ui";
import {
  builtHoleToHole,
  heroChecked,
  draftToHole,
  getEntryHole,
  holeFromLinkCode,
  loadDraft,
  quickSeed,
  TEST_PACK_SIZE,
  testPackKey,
} from "@/lib/holes";
import { OBSTACLE_CATALOG } from "@/lib/game-data/obstacles";
import { getDeterministicCalendar } from "@/lib/game-data/calendar";
import { t, tf } from "@/lib/i18n";
import { grumble } from "@/lib/voices";
import { soundFX } from "@/lib/sound";
import { shareLink } from "@/lib/share";
import { writesAccount } from "@/lib/data-mode";
import { shouldNudge } from "@/lib/nudge";
import { paradeKind, provinceOfHole } from "@/lib/ace";
import { keepAcePhoto, keepChampionNews, keepChampionPhoto } from "@/lib/ace-photo";
import { keepHole } from "@/lib/hole-drawer";
import { nameFromParam, nameToParam, renderName } from "@/lib/names";
import { usePuttlandiaSession } from "@/lib/player-session";
import { useInBrowser } from "@/lib/use-in-browser";
import { getSave, updateSave } from "@/lib/player-store";
import { papersOf } from "@/lib/papers";
import { citizenById } from "@/game/citizens";
import { canMarkCard, dayKey, hasFinished, markCard, recordAnswer, recordPlay, withChallenge, worthAsking } from "@/lib/save";
import { withGhost } from "@/lib/ghosts";
import { rememberLastHole } from "@/lib/last-hole";
import { MAX_ENCORE_TIER, findPoi, sectionAt, worldHoleOpen, worldState } from "@/lib/world";
import { primeIntro, warmPlayer } from "@/components/game/intro/IntroHost";
import { blessFilm, introAhead, introShape, warmFilm } from "@/lib/intro";
import { canWarm } from "@/lib/warm";
import { FIRST_ROUND_ACTS, afterPapers, firstRoundOf, firstRoundOpens, noteActOne, roundActOf } from "@/lib/first-round";
import FirstRoundInterlude from "@/components/game/play/FirstRoundInterlude";
import { FirstRoundEnd } from "@/components/game/play/FirstRound";
import { worldNextAfter } from "@/lib/front-door";
import { shotSection } from "@/components/game/play/sections";
import { cardSoFar, cleanWaived, scoreCard } from "@/lib/round";
import { keepRound } from "@/lib/round-store";
import { reportFacts } from "@/lib/facts";
import { MAX_TIER, bossFinish, championBallId, encoreTier, playableTier, tierRecord } from "@/lib/world-progress";
import { useHoleJob, warmHoles } from "@/lib/hole-service";
import { noteQuickPlayed } from "@/lib/quick-play";
import { useWorldExtras } from "@/lib/world-register";
import { getWorldProgress } from "@/lib/world-store";
import { ALL_COSMETICS as COSMETICS_CATALOG } from "@/lib/cosmetics";
import { useCurtainVeil, useFinePointer } from "@/design/hooks";
import { Slot } from "@/lib/slots";
import { citizenWear } from "@/lib/citizen-wear";

// The championship's finishes, as the result sheet names them.
const BOSS_FINISH_LABEL = { silver: "worldFinishSilver", gold: "worldFinishGold", holo: "worldFinishHolo" };

// The hole, full screen. While the ball is in play the HUD is two things: a pause button and the stroke
// count. Everything else (power, hints, the announcer) appears only while it is needed, and the end of the
// hole is one sheet with one obvious next step.
// `entry` is the first hole a new citizen plays (src/lib/holes.js, `getEntryHole`): it ends with their papers at the cup
// (src/components/game/play/CupLineup.jsx: three applicants, the one picker) instead of the usual result sheet.
// `testpack` is the playtesters' fixed set of holes (src/lib/holes.js, `getTestPackHole`), reached by link only.
// `quick` is a fresh hole of the player's own whenever they just want to putt (src/lib/quick-play.js).
const MODES = ["daily", "weekly", "remix", "duel", "custom", "draft", "world", "entry", "testpack", "quick"];
// Where "back" goes from each mode.
// Where a round goes back to. The daily goes on to Puttington, not the menu (owner, 2026-11-16). Any other mode goes
// back to where the player came from (src/lib/nav-trail.js): the Clubhouse for a weekly or remix, the Post Office's
// challenges for a duel, and so on. The menu only on a visit that started on the hole.
const HOME = { custom: "/community", draft: "/builder", world: "/world", quick: "/town", daily: "/town" };
// The daily and quick play go on to Puttington only when they were started from the menu; from anywhere else (the
// Clubhouse, a challenge at the Post Office) they go back there.
const FROM_MENU_ONLY = new Set(["daily", "quick"]);
// { to, search } for Continue, Quit and Back on a hole. A practice round (a Hall of Aces replay) always goes back to
// where it was started.
export function roundReturn(mode, practice, cameFrom) {
  const own = HOME[mode];
  if (cameFrom && (practice || !own || (FROM_MENU_ONLY.has(mode) && cameFrom.to !== "/"))) return cameFrom;
  return { to: own || "/", search: undefined };
}
// The day a guest was last offered, on a result sheet, to keep their passport safe.
const NUDGE_KEY = "puttlandia_nudge_v1";
// Set once the result sheet has asked how a hole felt in this visit: it asks at most once a visit.
const ASKED_KEY = "puttlandia_asked_v1";
// Holes the generator made are the ones worth learning from: every round on one is noted in the player's
// save (src/lib/save.js, `recordPlay`, one row per layout). The player is asked how it felt only when the
// round was surprising (`worthAsking`), at most once a visit, and can always rate it from the pause menu.
// Holes citizens built, and drafts, are not the generator's doing.
const GENERATED = new Set(["daily", "weekly", "remix", "duel", "world", "testpack", "quick"]);

export const Route = createFileRoute("/play")({
  validateSearch: (search) => {
    const out = { mode: MODES.includes(search.mode) ? search.mode : "daily" };
    const holeNumber = Number(search.hole);
    if (out.mode === "weekly" && holeNumber >= 1 && holeNumber <= 3) out.hole = Math.round(holeNumber);
    if (out.mode === "testpack") out.hole = holeNumber >= 1 && holeNumber <= TEST_PACK_SIZE ? Math.round(holeNumber) : 1;
    if (out.mode === "quick") {
      const n = Number(search.n);
      out.n = Number.isInteger(n) && n >= 1 && n <= 1000000 ? n : 1;
    }
    if (out.mode === "duel") {
      if (search.seed !== undefined && search.seed !== "") out.seed = String(search.seed).slice(0, 100);
      const target = Number(search.target);
      if (Number.isFinite(target) && target >= 1 && target <= 50) out.target = Math.round(target);
      // Which generator version made the hole: kept so the link rebuilds that version's hole for good.
      const version = Number(search.v);
      if (Number.isInteger(version) && version >= 1 && version <= GENERATOR_VERSION) out.v = version;
      // A challenge from an older version of the holes (owner, 2026-11-22): the seed is rebuilt as today's version
      // makes it, a different course, so the target is shown for old times' sake and never held to. A link with no
      // `v` was made by the launch version.
      if (search.target !== undefined && (out.v ?? LAUNCH_VERSION) < GENERATOR_VERSION) out.rebuilt = true;
    }
    // How many dispensations changed the sender's card (Ministry Permits, docs/design/m3a-ground.md 2.5): 1 to 9, else
    // left off. Shown to everyone, layer on or off: it is about the score's honesty.
    if (out.mode === "duel") {
      const d = Number(search.d);
      if (Number.isInteger(d) && d >= 1 && d <= 9) out.d = d;
    }
    // A citizen-built hole travels inside the link itself (src/lib/holes.js).
    if (out.mode === "custom" && typeof search.h === "string" && /^[A-Za-z0-9_-]{1,2000}$/.test(search.h)) out.h = search.h;
    // Who sent the link: a name as two numbers ("12-340"), shown on the hole and kept with the challenge.
    if ((out.mode === "duel" || out.mode === "custom") && typeof search.from === "string" && nameFromParam(search.from)) out.from = search.from;
    if (out.mode === "world") {
      out.poi = String(search.poi || "").slice(0, 80);
      const tier = Number(search.tier);
      // Tiers I to III, and Encore's beyond (owner, 2026-11-22): which Encore is open is checked when the hole is asked for.
      out.tier = tier >= 1 && tier <= MAX_ENCORE_TIER ? Math.round(tier) : 1;
      // The first round's interlude (src/lib/first-round.js): the drive card, over Act II while it loads.
      if (search.interlude === 1 || search.interlude === "1") out.interlude = 1;
    }
    // A hole replayed from a plaque in the Hall of Aces: for fun only. Nothing is counted.
    if (search.practice === 1 || search.practice === "1" || search.practice === true) out.practice = true;
    return out;
  },
  head: () => ({ meta: [{ title: "Play: Puttlandia" }] }),
  component: PlayScreen,
});

function PlayScreen() {
  const cameFrom = useCameFrom();
  const search = Route.useSearch();
  const navigate = useNavigate();
  // The first round's interlude between Act I and Act II (src/components/game/play/FirstRoundInterlude.jsx): drawn over
  // the hole while it is made and loads, then taken off the address, so going back or reloading does not show it again.
  const interlude = search.mode === "world" && search.interlude === 1;
  const endInterlude = useCallback(() => {
    navigate({ to: "/play", search: ({ interlude: _shown, ...rest }) => rest, replace: true });
  }, [navigate]);
  // A player who left the cup's lineup without granting (a reload, a closed tab) is in the first round with no citizen.
  // Opening the entry hole again then takes them to their papers in the square instead, whose Grant carries on to
  // Act II (src/routes/town.jsx), as the menu's gold key does: another go at the entry hole would end the round
  // (review of 2026-11-28, finding 2). Asked as the entry hole opens, never once it is being played.
  useEffect(() => {
    if (search.mode !== "entry" || search.practice) return;
    const now = getSave();
    if (!citizenById(now.citizen) && firstRoundOf(now, getWorldProgress()).active) navigate({ to: "/town", search: { papers: 1 }, replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.mode]);
  // The moment this hole was opened: today's date for the daily holes, and which fair is on for a world hole. Taken
  // again for each map hole, so map holes played one after another (Next hole) past midnight count on the right day.
  // The weekly's three keep the moment of the first, so its Next hole never crosses into another week's set.
  const openedAt = useMemo(() => Date.now(), [search.mode, search.poi, search.tier]);
  const calendar = useMemo(() => getDeterministicCalendar(new Date(openedAt)), [openedAt]);
  const { lang } = usePuttlandiaSession();

  // Citizen-built holes come from the database, drafts from the builder; both arrive after the page does.
  const [fetched, setFetched] = useState({ status: "idle", hole: null, record: null });
  useEffect(() => {
    let active = true;
    if (search.mode === "draft") {
      const draft = loadDraft();
      setFetched(draft ? { status: "ready", hole: draftToHole(draft), record: null } : { status: "missing", hole: null, record: null });
    } else if (search.mode === "custom") {
      setFetched({ status: "loading", hole: null, record: null });
      if (!search.h) {
        setFetched({ status: "missing", hole: null, record: null });
      } else {
        // A hero comes only once the caddie has finished the hole with it (src/lib/holes.js heroChecked).
        holeFromLinkCode(search.h).then((built) => heroChecked(built, askCaddie)).then((built) => {
          if (!active) return;
          if (!built) {
            setFetched({ status: "missing", hole: null, record: null });
            return;
          }
          keepHole(search.h, built);
          setFetched({ status: "ready", hole: builtHoleToHole(built), record: null });
        });
      }
    }
    return () => {
      active = false;
    };
  }, [search.mode, search.h]);

  // A world hole may stand in a province made from terrain approved since launch; the register says which.
  const { extras, loaded: extrasLoaded } = useWorldExtras(search.mode === "world");

  const weeklyIndex = (search.hole || 1) - 1;
  // A quick hole is this player's own: numbered on this device. Read in the browser only.
  const device = useInBrowser(() => getSave().device, []);
  // Generated in the browser, never during the server render, and off the main thread: kept holes come at
  // once, others are made in the hole worker (src/lib/hole-service.js). The job is plain data
  // (src/lib/hole-jobs.js), so the worker makes exactly the hole the page would.
  const job = useMemo(() => {
    const date = calendar.dateKey;
    if (search.mode === "daily") return { kind: "daily", date };
    if (search.mode === "weekly") return { kind: "weekly", date };
    if (search.mode === "remix") return { kind: "remix", date };
    if (search.mode === "duel") return { kind: "duel", seed: search.seed || "", date };
    // An Encore only once it is open here (`playableTier`).
    if (search.mode === "world") return { kind: "world", poi: search.poi, tier: playableTier(getWorldProgress(), search.poi, search.tier, search.practice), now: openedAt };
    if (search.mode === "testpack") return { kind: "testpack", hole: search.hole };
    if (search.mode === "quick" && device) return { kind: "quick", seed: quickSeed(device, search.n) };
    return null;
  }, [search.mode, search.seed, search.poi, search.tier, search.practice, search.hole, search.n, calendar, openedAt, device]);
  const made = useHoleJob(job);
  const entry = useInBrowser(() => (search.mode === "entry" ? getEntryHole() : null), [search.mode]);
  const generated = search.mode === "entry" ? entry : search.mode === "weekly" ? made?.[weeklyIndex] || null : made;
  // The entry hole is named in the player's language; every other hole carries its own title. Memoised: the
  // engine starts again whenever it is handed a new hole object.
  const hole = useMemo(() => {
    const found = generated || fetched.hole;
    return found && search.mode === "entry" ? { ...found, title: t("entryHoleTitle", lang), name: t("entryHoleTitle", lang) } : found;
  }, [generated, fetched.hole, search.mode, lang]);

  // A world hole is played only where the map has opened it (`worldHoleOpen`; review of 2026-11-25, G2): a link alone
  // never reaches a province before it arrives, a locked place or a tier not yet open. Asked once the register is in.
  const closed = useMemo(() => {
    if (search.mode !== "world" || !extrasLoaded || typeof window === "undefined") return false;
    const progress = getWorldProgress();
    // The first round's acts are open to it while it is under way (src/lib/first-round.js).
    const opens = firstRoundOpens(firstRoundOf(getSave(), progress));
    const state = worldState(progress, { now: new Date(), extras, papers: papersOf(getSave()), opens });
    return !worldHoleOpen(state, search.poi, search.tier, { practice: Boolean(search.practice), progress });
  }, [search.mode, search.poi, search.tier, search.practice, extras, extrasLoaded]);

  const overlay = interlude ? (
    <FirstRoundInterlude hole={hole} province={hole?.theme?.shortName || findPoi(search.poi)?.province?.shortName || ""} act={2} onDone={endInterlude} />
  ) : null;

  if (!hole || closed) {
    const { to: home, search: homeSearch } = roundReturn(search.mode, Boolean(search.practice), cameFrom);
    const missing = closed || fetched.status === "missing" || (search.mode === "world" && extrasLoaded && generated === false);
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-paper px-8 text-center">
        {overlay}
        {missing ? (
          <>
            <p className="max-w-xs text-base font-bold text-dim">{t(closed ? "playNotOpen" : "playMissing", lang)}</p>
            <Link to={home} search={homeSearch} className="btn btn-primary">
              {t("back", lang)}
            </Link>
          </>
        ) : (
          <Spinner label={t("loading", lang)} />
        )}
      </div>
    );
  }

  // A new hole is a new game: keyed so every counter starts from nothing.
  return (
    <>
      <PlayHole key={hole.seed} hole={hole} search={search} calendar={calendar} extras={extras} held={interlude} />
      {overlay}
    </>
  );
}

// `held`: something of the screen's own covers the hole (the first round's interlude), so the hole waits as it does for
// the loading curtain: no hole card, no HUD, no fly-over until it goes.
function PlayHole({ hole, search, calendar, extras, held = false }) {
  // With a mouse, the skip and replay hints say click rather than tap.
  const click = useFinePointer();
  const cameFrom = useCameFrom();
  const mode = search.mode;
  const navigate = useNavigate();
  const { profile, save, signedIn, navigateToLogin, lang, accessibility, settings, updateSetting } = usePuttlandiaSession();

  // A hole replayed from the Hall of Aces: nothing about it is counted (stars, coins, stamps, streak days,
  // what the generator learns), and nothing is kept.
  const practice = Boolean(search.practice);
  // The first round (src/lib/first-round.js): which act this hole is (2 or 3) when it is played as one, read once as the
  // hole opens, so "Play again" keeps it. Null for every other hole and every other player.
  const [roundAct] = useState(() => (mode === "world" && !practice && hole.world ? roundActOf(firstRoundOf(getSave(), getWorldProgress()), hole.world.poiId, hole.world.tier) : null));
  // After Act III: the card that ends the round is up (over the result sheet, which steps aside).
  const [roundEnd, setRoundEnd] = useState(false);
  // A challenge link is kept in the player's save, so it shows on today's board and in the Post Office.
  useEffect(() => {
    const from = nameFromParam(search.from);
    if (mode === "duel" && !practice && from && search.target) updateSave((save) => withChallenge(save, { seed: hole.seed, from, target: search.target, d: search.d, v: search.v }));
  }, [mode, practice, search.from, search.target, search.d, search.v, hole.seed]);
  const sender = renderName(nameFromParam(search.from));
  const engineRef = useRef(null);

  const [status, setStatus] = useState("loading");
  // Whether the loading curtain is still up. The screen's own buttons and cards wait for it to go: mounted
  // (so they can be measured) but invisible, then they fade in over the scene.
  const { covered: curtainUp, setCovered, veil: curtainVeil } = useCurtainVeil();
  const covered = curtainUp || held;
  const veil = held ? "invisible" : curtainVeil;
  const [strokes, setStrokes] = useState(0);
  // The round's dispensations (an optional layer's, docs/design/m3a-ground.md 2): what they did to the card. Always
  // empty with the layer off, so the card is the strokes swung.
  const [waived, setWaived] = useState([]);
  const [aimPower, setAimPower] = useState(null);
  const [moving, setMoving] = useState(false);
  const [paused, setPaused] = useState(false);
  const [notice, setNotice] = useState(null); // the announcer's current line
  const [result, setResult] = useState(null);
  // The streak and the map's stars before the round, for the result sheet's tally (src/lib/tally.js).
  const [tallyFrom, setTallyFrom] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [feedback, setFeedback] = useState({ difficulty: null });
  // Whether the result sheet asks how the hole felt this time, and whether the pause menu's rating is open.
  const [asking, setAsking] = useState(false);
  const [rating, setRating] = useState(false);
  // A hole in one: the parade's current beat (src/lib/ace.js), the picture taken of it, and the postcard.
  const [aceBeat, setAceBeat] = useState(null);
  // Which parade: "full" or "short" for an ace, "champion" for a championship won.
  const [aceKind, setAceKind] = useState(null);
  // The finish a championship was just won with (or won better with), for the stamp and the postcard.
  const [championFinish, setChampionFinish] = useState(null);
  const championRef = useRef(false);
  const [acePicture, setAcePicture] = useState(null);
  const [postcardOpen, setPostcardOpen] = useState(false);
  // The whole parade for the first ace in this hole's province, the short one otherwise. Read by the engine
  // when the ball drops, so it is always the save as it stands then.
  const province = useMemo(() => provinceOfHole({ mode, hole }), [mode, hole]);
  const ace = useMemo(
    () => ({
      kind: paradeKind(province, save.ace_provinces || [], mode),
      citizen: settings.citizen || null,
      // What a layer has given the citizen to wear (the satchel), read when the ball drops.
      get wear() {
        return citizenWear();
      },
      // A championship: the finish already won, read when the ball drops (before this round is counted).
      champion: hole.world?.boss
        ? {
            get before() {
              return bossFinish(tierRecord(getWorldProgress(), hole.world.poiId, 1)?.best);
            },
          }
        : null,
    }),
    [province, save.ace_provinces, mode, settings.citizen, hole.world?.boss, hole.world?.poiId]
  );

  const noticeTimer = useRef(0);
  const sheetTimer = useRef(0);
  const propsWarned = useRef(false);
  useEffect(
    () => () => {
      clearTimeout(noticeTimer.current);
      clearTimeout(sheetTimer.current);
    },
    []
  );

  const cosmetics = useMemo(
    () => ({
      ball_skin: profile?.equipped_ball_skin,
      ball_finish: profile?.equipped_ball_finish,
      trail: profile?.equipped_trail,
      celebration: profile?.equipped_celebration,
      ace_party: profile?.equipped_ace_party,
    }),
    [profile?.equipped_ball_skin, profile?.equipped_ball_finish, profile?.equipped_trail, profile?.equipped_celebration, profile?.equipped_ace_party]
  );

  const say = useCallback((text, ms = 2400) => {
    clearTimeout(noticeTimer.current);
    setNotice(text);
    noticeTimer.current = setTimeout(() => setNotice(null), ms);
  }, []);

  // What the generator needs to know about this round: how long it took, how often the player started
  // over, and whether they finished it at all.
  const tracked = GENERATED.has(mode) && !practice;
  // A championship's camera: the spot along the lane being looked at, or null when following the ball.
  const [peekZ, setPeekZ] = useState(null);
  // A shaped hole's camera: the section the fly-over is passing, and the one looked at while looking round
  // (null when following the ball). `replay` asks for the fly-over again.
  const shaped = Array.isArray(hole.pads) && hole.pads.length > 0;
  const [flySection, setFlySection] = useState(null);
  const [lookSection, setLookSection] = useState(null);
  // Aiming from a view kept after looking round (src/game/hole/camera.js).
  const [lookHeld, setLookHeld] = useState(false);
  const [replay, setReplay] = useState(0);
  // A championship opens with its entrance (once per visit to the hole); a shaped hole with its fly-over.
  const [entering, setEntering] = useState(Boolean(hole.world?.boss) || shaped);
  // The hole's cinematic moments (docs/cinema.md): the one the engine is playing ("lipout", "pipe-exit", "birdie",
  // "stakes"), or null. A birdie holds the result sheet back for its settle shot.
  const [moment, setMoment] = useState(null);
  const birdieHeld = useRef(false);
  // The replay (docs/cinema.md, moment 2): offered on the result sheet when the engine says the sink is worth it; while
  // it plays the sheet steps aside. The ghost ball (moment 3): whether this hole has one showing.
  const [replayOffered, setReplayOffered] = useState(false);
  // The replay (moment 2): false, or "full" / "calm" while one plays (calm: Calm camera or the Overview camera, which the
  // engine says, so the bars and words follow the engine's choice).
  const [replaying, setReplaying] = useState(false);
  const [ghostShown, setGhostShown] = useState(false);
  // The hole card (moment 10): the line over the hole's name, by mode; a lower-third on a hole with no fly-over, the
  // fly-over's own card on a shaped hole.
  const cardEyebrow = holeCardEyebrow({ mode, hole, weeklyAct: search.hole || 1, dateKey: calendar.dateKey, roundAct, lang });
  const lowerThird = showsLowerThird({ mode, hole, shaped, eyebrow: cardEyebrow });
  const [holeCard, setHoleCard] = useState(false);
  const cardDone = useRef(null);
  useEffect(() => {
    birdieHeld.current = false;
    setMoment(null);
    setReplayOffered(false);
    setReplaying(false);
  }, [hole]);
  const round = useRef({ startedAt: 0, resets: 0, strokes: 0, done: false, sections: [0, 0, 0], waived: [] });
  // Who is listening to the hole for an optional layer (the round object, below).
  const listeners = useRef(new Map());
  const tell = useCallback((name, ...args) => {
    for (const fn of listeners.current.get(name) || []) {
      try {
        fn(...args);
      } catch {
        // A layer's listener can never stop the hole.
      }
    }
  }, []);
  useEffect(() => {
    if (status === "ready" && !round.current.startedAt) round.current.startedAt = Date.now();
  }, [status]);
  // The ghost ball (docs/cinema.md, moment 3): the hole's kept round, rebuilt a moment after the hole is up (so the
  // first frames are never held up) and drawn beside the player. Never on the entry hole, a test play or the tester pack.
  const keptGhost = ["entry", "draft", "testpack"].includes(mode) ? null : save.ghosts?.[hole.seed] || null;
  const ghostBroken = useRef(false);
  const keptGhostKey = keptGhost ? JSON.stringify(keptGhost) : "";
  useEffect(() => {
    ghostBroken.current = false;
    if (status !== "ready" || !keptGhostKey) {
      setGhostShown(false);
      return undefined;
    }
    // The rebuild runs a slice a frame (engine.js setGhost) and says when it knows. A kept round that cannot be played
    // again here (`ghostBroken`) never stands in the way of the next round (src/lib/ghosts.js withGhost's `replace`).
    let live = true;
    const timer = setTimeout(() => {
      engineRef.current?.setGhost?.(JSON.parse(keptGhostKey), (shown) => {
        if (!live) return;
        ghostBroken.current = !shown;
        setGhostShown(Boolean(shown));
      });
    }, 400);
    return () => {
      live = false;
      clearTimeout(timer);
    };
    // The round rebuilt is the one kept when the hole came up: a better one kept mid-visit waits for the next visit.
  }, [status, hole.seed]);
  useEffect(() => {
    engineRef.current?.showGhost?.(settings.ghost !== false);
  }, [settings.ghost, ghostShown]);
  const report = useCallback(
    (extra) => {
      if (!tracked || !hole.layout) return;
      const play = {
        par: hole.par,
        seconds: Math.max(0, Date.now() - (round.current.startedAt || Date.now())) / 1000,
        resets: round.current.resets,
        robot: hole.rating?.average,
        ...extra,
      };
      rememberLastHole({ layout: `${hole.layout}@${GENERATOR_VERSION}`, mode });
      updateSave((save) => {
        let next = recordPlay(save, { ...play, key: `${hole.layout}@${GENERATOR_VERSION}` });
        // A tester's first finished round on each pack hole is also filed under that hole, to be set against
        // the robot's rounds on the very same hole.
        const testKey = mode === "testpack" && play.finished ? testPackKey(hole, GENERATOR_VERSION) : null;
        if (testKey && !hasFinished(save, testKey)) next = recordPlay(next, { ...play, key: testKey });
        return next;
      });
    },
    [tracked, hole, mode]
  );
  // Leaving a hole part-way is worth knowing about too.
  useEffect(
    () => () => {
      const state = round.current;
      if (!state.done && state.strokes > 0) report({ strokes: state.strokes, finished: false });
    },
    [report]
  );

  // The hole's name, shown for a moment once the hole is on screen.
  // Not while the hole card says it (owner, 2026-11-27: the name pill hides while a card shows).
  useEffect(() => {
    if (status === "ready" && !covered && !lowerThird) say(hole.title || hole.name, 2800);
  }, [status, covered, hole, say, lowerThird]);
  // The hole card: once the hole is on screen, for its three seconds, holding the screen's stage. The first aim, a
  // putt or any key puts it away; Calm camera stands it still for the same time.
  useEffect(() => {
    if (status !== "ready" || covered || !lowerThird) return undefined;
    const release = stageFor("play").claim("hole-card");
    if (!release) return undefined;
    setHoleCard(true);
    // The card lets go of the stage as soon as it goes, so a moment after it (a birdie, the stakes) can play.
    const done = () => {
      window.removeEventListener("keydown", done);
      setHoleCard(false);
      release();
    };
    cardDone.current = done;
    const timer = setTimeout(done, 3000);
    window.addEventListener("keydown", done);
    soundFX.playMoment("card");
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", done);
      setHoleCard(false);
      release();
    };
  }, [status, covered, lowerThird, hole]);
  const cardUp = holeCard && aimPower === null && !moving && strokes === 0;
  // Aiming or putting puts the card away (and frees the stage).
  useEffect(() => {
    if (holeCard && !cardUp) cardDone.current?.();
  }, [holeCard, cardUp]);
  // A keyboard player can aim and putt as soon as the hole is up, as the coach line says, without first pressing Tab
  // to reach it: the hole takes focus when nothing else has it (docs/milestones-review.md, K1).
  useEffect(() => {
    if (status !== "ready" || covered || typeof document === "undefined") return;
    if (document.activeElement && document.activeElement !== document.body) return;
    engineRef.current?.canvas?.focus?.({ preventScroll: true });
  }, [status, covered]);

  useEffect(() => {
    engineRef.current?.setPaused(paused);
  }, [paused]);
  // A championship opens on its cup while its card is up (R14, 2026-11-20): asked as the hole is ready, so the moment
  // before the card arrives shows the cup too; the card lets go (FlyOver, Entrance). An engine rebuilt mid-round, once
  // the card has gone, is not held.
  useEffect(() => {
    if (status === "ready" && entering && hole.world?.boss) engineRef.current?.holdOnCup?.(true);
    // Only as the hole opens: the card's own end lets go.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, hole]);
  // A companion a layer asked for before the hole was up (the round object's spectator).
  useEffect(() => {
    if (status === "ready" && round.current.spectator) engineRef.current?.setSpectator?.(round.current.spectator);
  }, [status]);

  // Escape pauses, as it does in every game. (While a dialog is open, Escape belongs to the dialog; while a putt is
  // being dragged, or the camera is looking round, the hole takes it first to call that off: src/game/hole/input.js.)
  useEffect(() => {
    const onKey = (event) => {
      if (event.key === "Escape" && !event.defaultPrevented && !result && !paused && status === "ready") setPaused(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [result, paused, status]);

  // The ghost ball (docs/cinema.md, moment 3): this round is kept as the hole's ghost when it is the player's best (src/lib
  // /ghosts.js decides). Never a practice round, the entry hole, a test play or the tester pack, and never a round a
  // dispensation touched: the engine knows when the ball was moved by hand, and a waived penalty changes the card.
  const keepGhostOfRound = useCallback(() => {
    if (practice || ["entry", "draft", "testpack"].includes(mode) || round.current.waived.length) return;
    const kept = engineRef.current?.roundRecord?.();
    if (!kept) return;
    const replace = ghostBroken.current;
    // Once replaced, the new round is the one to beat for the rest of the visit, by the usual rule.
    ghostBroken.current = false;
    updateSave((current) => withGhost(current, hole.seed, { ...kept, day: dayKey() }, { replace }));
  }, [practice, mode, hole.seed]);

  const finish = useCallback(
    ({ strokes, par, seed, obstaclesHit, penalties }) => {
      // Once only: a round the clerk waved through is over, whatever the ball does next.
      if (round.current.done) return;
      round.current.done = true;
      // Telemetry is the ball's own strokes (docs/design/m3a-ground.md 2.3): dispensations never teach the generator.
      // A round a dispensation touched is not reported at all: a Gimme ends it a stroke short, a Mulligan or a
      // Preferred Lie moves where strokes were played from (the milestone 3 review, 3.9).
      const waivedNow = round.current.waived;
      if (!waivedNow.length) report({ strokes, finished: true, water: penalties || 0 });
      // The rules are src/lib/round.js, and src/lib/round-store.js keeps their answer; here it is shown. The round is
      // counted on this device at once; the account copy, for a signed-in player, catches up a moment later. Nothing
      // here waits for it.
      // Every round counts on the moment it is holed: the device's list of holes played today (decision 42) is only
      // ever today's, so a tab left open from yesterday cannot write yesterday's list over it (the fix review of
      // 2026-11-25). Quick play, duels, built holes and the tester pack are any day's, so they take that moment's
      // event too: a page left open from one day into the next (Next hole after Next hole) never keeps the first day's
      // multiplier (review E3). The daily, remix, weekly and map keep the event of the hole that was opened.
      const anyDay = mode === "quick" || mode === "duel" || mode === "custom" || mode === "testpack";
      const settledAt = Date.now();
      const settleCalendar = anyDay ? getDeterministicCalendar(new Date(settledAt)) : calendar;
      const settled = keepRound({ mode, hole, strokes, par, seed, obstaclesHit, penalties, waived: waivedNow, practice, calendar: settleCalendar, province, extras, sections: round.current.sections, reducedMotion: accessibility.reducedMotion, now: settledAt, gate: true });
      tell("complete", settled.result);
      // Act I of the first round files no result of its own: its strokes are remembered for the round card (in memory).
      if (mode === "entry" && !practice) noteActOne(settled.result.strokes);
      setEntryPapers(mode === "entry" && !practice && !citizenNow.current);
      keepGhostOfRound();
      // "Watch it again" (moment 2): asked of the engine once, as the round is settled.
      setReplayOffered(!practice && mode !== "entry" && Boolean(engineRef.current?.replayable?.()));
      // A newcomer who arrived by someone's link, finishing their very first hole: their papers come next (below).
      setLinkNewcomer((mode === "duel" || mode === "custom") && !practice && !(settled.before.days || []).length);
      setChampionFinish(settled.champion?.finish ?? null);
      championRef.current = Boolean(settled.champion);
      if (settled.championNews) keepChampionNews(settled.championNews);
      round.current.kind = settled.result.kind;
      setTallyFrom(settled.from);
      setResult(settled.result);
      // A birdie's settle shot plays first (docs/cinema.md, moment 4): the sheet waits 1.4 s longer.
      sheetTimer.current = setTimeout(() => setSheetOpen(true), settled.sheetDelay + (birdieHeld.current ? 1400 : 0));
      // Last, so nothing a listener does can stand between the round and its result sheet.
      reportFacts(settled.facts);
    },
    [mode, calendar, accessibility.reducedMotion, report, hole, extras, practice, province, tell, keepGhostOfRound]
  );

  // Where the engine's lineup events go while the papers are at the cup (CupLineup sets it).
  const lineupEvents = useRef(null);
  // Whether this finish of the entry hole brings the papers to the cup: only for a player with no citizen yet, as the
  // link newcomer's papers are (review of 2026-11-28, finding 1). Anyone with a citizen who plays the entry hole again
  // gets the ordinary result sheet. Decided as the round is settled (granting sets a citizen, and must not take the
  // lineup away mid-grant), from the settings as they are then.
  const citizenNow = useRef(settings.citizen);
  citizenNow.current = settings.citizen;
  const [entryPapers, setEntryPapers] = useState(false);

  // Whether this round's gnome has had its grumble (a new hole or a restart gives it back).
  const grumbled = useRef(false);
  useEffect(() => {
    grumbled.current = false;
  }, [hole]);
  const handlers = useMemo(
    () => ({
      stroke: (count, at) => {
        round.current.strokes = count;
        setStrokes(count);
        // On a championship, which section each stroke was played from (for the retry sheet).
        const i = shotSection(hole, at, sectionAt);
        if (i >= 0) round.current.sections[i] = (round.current.sections[i] || 0) + 1;
        tell("stroke", count, at);
      },
      moving: (value) => {
        setMoving(value);
        tell("moving", value);
      },
      water: (at) => tell("water", at),
      placed: (at) => tell("placed", at),
      aim: setAimPower,
      quip: (key) => {
        // The opening hint and the closing lines have their own places on screen.
        if (["quipStart", "quipReady", "quipAce", "quipPar", "quipOverPar"].includes(key)) return;
        say(t(key, lang));
      },
      obstacleHit: (type) => {
        // A gnome the ball strikes grumbles, once a round, so it stays a joke (src/lib/voices.js, grumble).
        if (type !== "gnome" || grumbled.current) return;
        grumbled.current = true;
        grumble();
      },
      assets: (progress) => {
        if (propsWarned.current || progress.loaded + progress.failed < progress.total || progress.failed === 0) return;
        propsWarned.current = true;
        say(tf("hudPropsOffline", lang, progress), 4000);
      },
      peek: setPeekZ,
      flyover: setFlySection,
      look: setLookSection,
      held: setLookHeld,
      replay: ({ phase, calm } = {}) => {
        setReplaying(phase === "start" ? (calm ? "calm" : "full") : false);
      },
      moment: ({ id, phase } = {}) => {
        if (phase === "start") {
          if (id === "birdie") birdieHeld.current = true;
          setMoment(id);
        } else setMoment((now) => (now === id ? null : now));
      },
      reset: () => {
        grumbled.current = false;
        birdieHeld.current = false;
        round.current.sections = [0, 0, 0];
        round.current.waived = [];
        setWaived([]);
        tell("reset");
        setStrokes(0);
        setAimPower(null);
        setMoving(false);
      },
      ace: (beat) => {
        if (!beat?.phase) return;
        setAceBeat(beat.phase);
        setAceKind(beat.kind || null);
        if (beat.phase === "done") {
          clearTimeout(sheetTimer.current);
          setSheetOpen(true);
        }
      },
      snapshot: (blob) => {
        setAcePicture(blob);
        // The newest ace's picture is kept on this device for the Gazette's front page. Not a practice one.
        // Only a real hole in one's (never an Ace on Appeal's or a gimme's: the round's kind, step 3.4). An ace that also
        // wins a championship gets its plaque and the front page too, so its picture is kept for both.
        if (!practice && round.current.kind === "Ace") keepAcePhoto(hole.seed, blob);
        if (!practice && championRef.current && hole.world?.poiId) keepChampionPhoto(hole.world.poiId, blob);
      },
      complete: finish,
      // The applicants' lineup at the cup (CupLineup): whether they are still walking in, and their name tags' places.
      lineup: (state) => lineupEvents.current?.state(state),
      lineupTags: (labels) => lineupEvents.current?.tags(labels),
    }),
    [say, lang, finish, practice, hole.seed, hole.sections, tell]
  );

  // The round, for an optional layer on the hole (slots `hole.tee`, `hole.overlay`, `hole.card`): what the card says,
  // a referee's hand on the ball (src/game/engine.js), and the hole's events. Nothing here is used with the layer off.
  // The engine decides the champion's parade by the card, as the round does (milestone 3 step 3.4's review): with
  // nothing waived the card is the swings. Kept current every render: it reads the round's ref, never stale state.
  useEffect(() => {
    engineRef.current?.setCard?.((swung) => (round.current.waived.length ? Math.max(1, cardSoFar({ swung, waived: round.current.waived })) : swung));
  });

  // What the hole.tee slot is handed of the engine: only a copy of the world (rule 4 and src/lib/hole-aids.js), never
  // the engine itself, so a layer cannot reach a method that moves the ball (review of 2026-11-25, R9).
  const teeView = useMemo(() => ({ current: { worldCopy: () => engineRef.current?.worldCopy?.() ?? null } }), []);
  const holeRound = useMemo(
    () => ({
      waive: (entry) => {
        if (round.current.done) return false;
        const next = cleanWaived([...round.current.waived, entry]);
        if (next.length === round.current.waived.length) return false;
        round.current.waived = next;
        setWaived(next);
        return true;
      },
      waived: () => round.current.waived,
      card: () => scoreCard({ swung: round.current.strokes, waived: round.current.waived }),
      canTakeBack: () => Boolean(engineRef.current?.canTakeBack?.()),
      canHoleOut: (options) => Boolean(engineRef.current?.canHoleOut?.(options)),
      // The stroke a take-back would strike, numbered as the card counts: what the key and its note say.
      lastStroke: () => {
        const n = engineRef.current?.lastStroke?.();
        return Number.isInteger(n) && n > 0 ? cardSoFar({ swung: n - 1, waived: round.current.waived }) + 1 : null;
      },
      takeBack: () => engineRef.current?.takeBack?.() || null,
      // null is "it may go there": only a missing engine reads as not now.
      canPlace: (to) => (engineRef.current?.canPlace ? engineRef.current.canPlace(to) : "moving"),
      placeAt: (to) => Boolean(engineRef.current?.placeAt?.(to)),
      holeOut: (options) => Boolean(engineRef.current?.holeOut?.(options)),
      // A companion beside the tee and in the ace parade (Ministry Permits milestone 6): drawing only. Kept until the
      // hole is up, so a layer can ask before the engine is ready; null takes it away.
      spectator: (spec) => {
        round.current.spectator = spec || null;
        return Boolean(engineRef.current?.setSpectator?.(round.current.spectator));
      },
      screenOf: (at) => engineRef.current?.screenOf?.(at) || null,
      courseAt: (at) => engineRef.current?.courseAt?.(at) || null,
      state: () => engineRef.current?.getState?.() || null,
      onEvent: (name, fn) => {
        const set = listeners.current.get(name) || new Set();
        set.add(fn);
        listeners.current.set(name, set);
        return () => set.delete(fn);
      },
    }),
    []
  );

  // Arrived by a link and this was their first hole (docs/challenge-and-shop-review.md, C2): the result's gold key
  // opens the papers, as the entry hole would have, unless they already have a citizen.
  // Guests only: a signed-in player on a new device has a passport on its way from the account, name and all.
  // The papers open a moment after the result sheet has closed, so each sheet's focus handling finishes in turn, and
  // lead back to it afterwards, so the challenge can still be answered.
  const [linkNewcomer, setLinkNewcomer] = useState(false);
  const [linkPapers, setLinkPapers] = useState(false);
  const [resultAside, setResultAside] = useState(false);
  const openLinkPapers = () => {
    setResultAside(true);
    setTimeout(() => setLinkPapers(true), 0);
  };
  // The first hole in one (docs/economy.md, section 15.3): once the result sheet is up, the choice of an Ace Party,
  // over it in the same way as the papers above, and back to the result after.
  const [acePick, setAcePick] = useState(false);
  const aceDue = Boolean(profile?.first_ace_due);
  useEffect(() => {
    // Never over the papers or the postcard: the result sheet must be the one showing.
    if (!sheetOpen || resultAside || linkPapers || postcardOpen || result?.kind !== "Ace" || mode === "entry" || !firstAceDue({ first_ace_due: aceDue })) return;
    const timer = setTimeout(() => {
      setResultAside(true);
      setTimeout(() => setAcePick(true), 0);
    }, 600);
    return () => clearTimeout(timer);
  }, [sheetOpen, resultAside, linkPapers, postcardOpen, result, mode, aceDue]);
  const closeAcePick = () => {
    setAcePick(false);
    setTimeout(() => setResultAside(false), 0);
  };
  // The papers are at the cup (CupLineup, below).
  const papersAtCup = Boolean(result && ((entryPapers && sheetOpen) || linkPapers));
  // Where the papers lead once granted: on to Act II of the first round, by its interlude (src/lib/first-round.js), or the
  // menu for anyone not in the round. The entry hole's page is replaced, so Back from the round never lands on its cup.
  // The gold key says where it goes (finding 7).
  const papersTo = useMemo(() => (entryPapers ? afterPapers(firstRoundOf(getSave(), getWorldProgress())) : null), [entryPapers]);
  const toFirstRound = useCallback(() => {
    const to = papersTo || afterPapers(firstRoundOf(getSave(), getWorldProgress()));
    // On to Act II by its interlude: the intro film starts here, in the papers' last tap (or their carrying on a
    // moment after it), so it may have sound (docs/intro.md).
    if (to.search?.interlude === 1) primeIntro({ calm: accessibility.reducedMotion });
    navigate({ ...to, replace: true });
  }, [navigate, papersTo, accessibility.reducedMotion]);
  const closeLinkPapers = useCallback(() => {
    setLinkPapers(false);
    setResultAside(false);
    setLinkNewcomer(false);
    setTimeout(() => setResultAside(false), 0);
  }, []);

  // The entry hole, not sunk: the clerk waves a new citizen through to their papers (src/components/game/play/EntryCoach.jsx).
  // Only for a player with no hole played yet (anyone can open the entry hole again, and it pays like any hole), and
  // only from ENTRY_WAVE_AT strokes. The round counts as played, so the menu moves on, at no fewer strokes than that,
  // so it is never an ace or under par. The ball is stopped where it lies.
  const newcomer = !profile?.holes_played;
  const [waved, setWaved] = useState(false);
  const [waveDeclined, setWaveDeclined] = useState(false);
  const waveThrough = () => {
    if (mode !== "entry" || !newcomer || round.current.done || moving || round.current.strokes < ENTRY_WAVE_AT) return;
    engineRef.current?.setPaused(true);
    setWaved(true);
    finish({ strokes: Math.max(ENTRY_WAVE_AT, round.current.strokes), par: hole.par, seed: hole.seed, obstaclesHit: 0, penalties: 0 });
    clearTimeout(sheetTimer.current);
    setSheetOpen(true);
  };

  const restart = () => {
    clearTimeout(sheetTimer.current);
    // Starting over before the ball is down is a reset; playing again after it is a new round.
    // A companion a layer asked for stays for the next go (milestone 6).
    if (round.current.done) round.current = { startedAt: Date.now(), resets: 0, strokes: 0, done: false, sections: [0, 0, 0], waived: [], spectator: round.current.spectator || null };
    else round.current.resets += 1;
    setSheetOpen(false);
    setResult(null);
    setAcePick(false);
    setPaused(false);
    setFeedback({ difficulty: null });
    setAsking(false);
    setAceBeat(null);
    setAceKind(null);
    setChampionFinish(null);
    setAcePicture(null);
    setPostcardOpen(false);
    setWaved(false);
    setWaveDeclined(false);
    setLinkPapers(false);
    setReplayOffered(false);
    setRoundEnd(false);
    engineRef.current?.setPaused(false);
    engineRef.current?.reset();
  };

  // During the parade, a tap or any key skips to the stamp (SkipLayer, src/design/cinema.jsx).
  // Not once the papers are at the cup: a slow device can bring the lineup before the parade has said it is done, and the
  // lineup sends the crowd down, so the parade is over then (CupLineup has its own skip).
  const skippable = (aceBeat === "drop" || aceBeat === "pop" || aceBeat === "cheer") && !papersAtCup;
  useEffect(() => {
    if (papersAtCup && (aceBeat === "drop" || aceBeat === "pop" || aceBeat === "cheer" || aceBeat === "stamp")) setAceBeat("done");
  }, [papersAtCup, aceBeat]);
  const skipAce = useCallback(() => engineRef.current?.skipAce(), []);
  // Skipping a birdie also lets the result sheet come at once, rather than after the settle shot's extra hold.
  const skipMoment = useCallback(() => {
    if (moment === "birdie" && birdieHeld.current && round.current.done) {
      birdieHeld.current = false;
      clearTimeout(sheetTimer.current);
      setSheetOpen(true);
    }
    engineRef.current?.skipMoment?.();
  }, [moment]);
  const stopReplay = useCallback(() => engineRef.current?.stopReplay?.(), []);
  const watchAgain = useCallback(() => engineRef.current?.playReplay?.(), []);
  // The parade holds the screen's stage while it plays (docs/cinema.md, rule 5), so no other moment starts over it.
  // Under Calm camera the parade stops on its stamp and the sheet rises over it, so the stage is let go once the sheet is
  // up (otherwise the replay could never claim it).
  // Under Calm camera the parade's beat can stay on the stamp while the sheet is up: the sheet opening lets the stage go
  // there. With motion, the parade holds the stage until its own end, however late a slow device brings the sheet.
  const parading = (aceBeat === "drop" || aceBeat === "pop" || aceBeat === "cheer" || aceBeat === "stamp") && !(sheetOpen && accessibility.reducedMotion);
  useEffect(() => (parading ? stageFor("play").claim("ace") || undefined : undefined), [parading]);

  // How the hole felt, one tap. Each answer is noted as it is given, filed by layout and generator version
  // like the rounds; changing it moves the count from the old answer to the new.
  const answer = (value) => {
    const before = feedback.difficulty;
    setFeedback({ difficulty: value });
    if (hole.layout) updateSave((save) => recordAnswer(save, `${hole.layout}@${GENERATOR_VERSION}`, before, value));
  };
  // Asked only after a surprising round, and only once a visit. `askedNow` (the round asked about) tells the sign-in line below, which is
  // decided in the same pass, that this round already asks something (one ask a hole: docs/milestones-review.md, M5).
  const askedNow = useRef(null);
  useEffect(() => {
    if (!result || !tracked || !worthAsking({ strokes: result.strokes, par: result.par, robot: hole.rating?.average })) return;
    try {
      if (window.sessionStorage.getItem(ASKED_KEY)) return;
      window.sessionStorage.setItem(ASKED_KEY, "1");
    } catch {
      return;
    }
    askedNow.current = result;
    setAsking(true);
  }, [result, tracked, hole]);

  // A link to this hole for someone else, with strokes to beat. World holes and the entry hole cannot be
  // sent (null): a link rebuilds a hole from its seed alone.
  // `d`: the dispensations that changed this card, carried so the receiver sees how the target was set.
  const challengeUrl = (target, d = 0) => {
    if (typeof window === "undefined" || mode === "world" || mode === "entry" || mode === "draft" || mode === "testpack") return null;
    const from = nameToParam(save.name);
    const by = from ? `&from=${from}` : "";
    const marked = d >= 1 && d <= 9 ? `&d=${Math.round(d)}` : "";
    return mode === "custom"
      ? `${window.location.origin}/play?mode=custom&h=${search.h}${by}`
      : `${window.location.origin}/play?mode=duel&seed=${encodeURIComponent(hole.seed)}&target=${target}&v=${GENERATOR_VERSION}${by}${marked}`;
  };
  const copyChallenge = () => {
    const url = challengeUrl(result?.strokes || hole.par, result ? Math.min(9, result.waived?.length || 0) : 0);
    // No link to send (the entry hole, a world hole): nothing goes, so nothing says it did.
    if (!url) return;
    const strokes = result?.strokes;
    const words = { strokes, hole: hole.title, par: hole.par };
    const text = tf(sender ? "shareChallengeReply" : strokes ? "shareChallengeText" : "shareChallengeOpen", lang, words);
    shareLink({ title: t("shareChallengeTitle", lang), text, url }).then((outcome) => {
      if (outcome === "copied") toast(t(sender ? "resultCopiedReply" : "resultCopied", lang));
      else if (outcome === "failed") toast(t("shareCopyFailed", lang));
    });
  };

  // Once a day, after a guest has something worth keeping, one line on the result sheet offers to keep it safe. Not
  // on a round that already asks how hard the hole was, nor on a hole of the first round, whose sheet is the round's
  // finish line (owner, 2026-11-28): the day is not used up, so the line comes with the next one.
  const [nudge, setNudge] = useState(false);
  useEffect(() => {
    if (result && askedNow.current === result) return;
    if (roundAct) return;
    try {
      const today = dayKey();
      const lastDay = window.localStorage.getItem(NUDGE_KEY);
      if (!shouldNudge({ hasResult: Boolean(result), signedIn, accountsOn: writesAccount(), holesPlayed: profile.holes_played, lastDay, today })) return;
      window.localStorage.setItem(NUDGE_KEY, today);
    } catch {
      return;
    }
    setNudge(true);
  }, [result, signedIn, profile.holes_played, roundAct]);

  // What a world round opened: a province, a harder hole on this spot, the next hole along.
  const worldNews = result?.world
    ? [
        ...(result.world.news.tierOpened ? [tf("resultTierOpened", lang, { n: result.world.news.tierOpened })] : []),
        // Encore (owner, 2026-11-22): opened here by tier III in par, the next one opened, or what opens it.
        // "Make par" only while this is still the Encore open here: one played again after its par says nothing.
        ...(result.world.news.encoreOpened
          ? [result.world.encore ? tf("resultEncoreOpened", lang, { n: result.world.news.encoreOpened - MAX_TIER }) : t("resultEncoreFirst", lang)]
          : result.world.encore && encoreTier(getWorldProgress(), hole.world.poiId) === result.world.encore
            ? [tf("resultEncoreMissed", lang, { n: result.world.encore - MAX_TIER + 1 })]
            : []),
        ...(result.world.news.holeOpened ? [tf("resultHoleOpened", lang, { province: hole.theme?.shortName || hole.world.provinceName })] : []),
        ...(result.world.news.bossFinish ? [tf("resultBossFinish", lang, { finish: t(BOSS_FINISH_LABEL[result.world.news.bossFinish.finish], lang).toLowerCase(), ball: COSMETICS_CATALOG.find((item) => item.id === championBallId(hole.world.provinceId))?.name || "" })] : []),
      ]
    : [];

  // A province this round opened gets a card of its own on the result (docs/milestones-review.md, M3): its name, the
  // stars it took, and the way to see it on the map. The first, if a round ever opens more than one.
  const provinceOpened = useMemo(() => {
    const name = result?.world?.news?.provincesOpened?.[0];
    if (!name) return null;
    // The news names the province (its shape is fixed by the round's golden record), so it is found by name among all
    // provinces: of any that share it, the open one this round's stars reached last.
    const state = worldState(getWorldProgress(), { now: new Date(), extras, papers: papersOf(getSave()) });
    const entry = state.all
      .filter((item) => item.name === name && item.state === "open" && (item.unlockStars || 0) <= state.stars)
      .sort((a, b) => (b.unlockStars || 0) - (a.unlockStars || 0))[0];
    return entry ? { id: entry.id, name: entry.name, stars: entry.unlockStars || state.stars } : null;
  }, [result, extras]);

  // A map hole played: the next open hole in the same province, straight from the result, or, after its last, the
  // province the map points at next (docs/map-next.md). Read from the progress just saved. Not for a championship
  // (its own sheet) or practice.
  const worldNext = useMemo(() => {
    if (mode !== "world" || !result || practice || !hole.world || hole.world.boss) return null;
    // After an Encore: the next Encore at this green once par opened it, else back to the map.
    // (Or, after one played again once its par was made, the Encore open now.)
    if (hole.world.encore) {
      const open = encoreTier(getWorldProgress(), hole.world.poiId);
      return open > hole.world.encore ? { kind: "encore", poiId: hole.world.poiId, tier: open, n: open - MAX_TIER } : null;
    }
    return worldNextAfter(worldState(getWorldProgress(), { now: new Date(), extras, papers: papersOf(getSave()) }), hole.world.poiId);
  }, [mode, result, practice, hole.world, extras]);
  // Its hole is made while this one is played, so Next hole starts at once.
  const nextWorldPoi = mode === "world" && hole.world && !hole.world.boss ? hole.world.poiId : null;
  useEffect(() => {
    if (status !== "ready" || !nextWorldPoi) return undefined;
    // The hole after this one, open yet or not: on a first visit it opens only when this one is finished.
    const state = worldState(getWorldProgress(), { now: new Date(), extras, papers: papersOf(getSave()) });
    const province = state.provinces.find((entry) => entry.id === hole.world.provinceId);
    const at = province ? province.pois.findIndex((poi) => poi.id === nextWorldPoi) : -1;
    const next = at >= 0 ? province.pois[at + 1] : null;
    return next ? warmHoles([{ kind: "world", poi: next.id, tier: next.tier || 1, now: Date.now() }], { delay: 4000 }) : undefined;
    // Once the hole is up; the province's holes do not change while it is played.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, nextWorldPoi]);

  // A championship: the summons when one opens, the retry sheet over par, and the next finish to chase.
  const summons = result?.world?.news.bossOpened || null;
  const bossRound = result?.world?.boss || null;
  const bossRetry = Boolean(bossRound && result.strokes > result.par);
  const nextFinish = bossRound && !bossRetry ? [["worldFinishGold", result.par - 1], ["worldFinishHolo", result.par - 2]].find(([, n]) => bossRound.best > n) : null;
  const bossChase = nextFinish ? tf("worldBossChase", lang, { finish: t(nextFinish[0], lang), strokes: nextFinish[1] }) : null;

  // During the first round the way back is the menu, whose gold key picks the round up again; never the map.
  const { to: home, search: backSearch } = roundAct ? { to: "/", search: undefined } : roundReturn(mode, Boolean(practice), cameFrom);
  // The first round's result (Acts II and III): the round as it stands after this round, for the round card; and, after
  // Act III, the card that ends the round. A round the map did not count (practice) gets the usual sheet.
  const firstRound = useMemo(() => (roundAct && result && !result.practice ? { act: roundAct, state: firstRoundOf(getSave(), getWorldProgress()) } : null), [roundAct, result]);
  // While a new visitor plays the entry hole, the intro film's file and its player's code are fetched, so the interlude
  // has them ready: never for a returning player, under Calm camera, on data saver, on 2G or 3G, or on a modest phone
  // (`canWarm`; those start fetching it when it starts) (docs/intro.md). Any tap on
  // the way (the papers' own, most of all) also lets the film start with sound a moment later (`blessFilm`).
  // How many holes the player had finished as this hole opened: the entry hole itself counts once it is sunk, and the
  // film is still ahead of them then.
  const [introHoles] = useState(() => profile.holes_played);
  const filmAhead = mode === "entry" && !practice && status === "ready" && introAhead({ holesPlayed: introHoles, introSeen: settings.introSeen, calm: accessibility.reducedMotion });
  useEffect(() => {
    if (!filmAhead || !canWarm()) return undefined;
    let cancel = () => {};
    const fetchIt = () => {
      // The same file is kept if the screen's shape has not changed; the other one replaces it if it has.
      cancel = warmFilm(introShape({ width: window.innerWidth, height: window.innerHeight }));
      warmPlayer();
    };
    const timer = setTimeout(fetchIt, 2500);
    const onResize = () => {
      clearTimeout(timer);
      fetchIt();
    };
    window.addEventListener("resize", onResize);
    window.addEventListener("pointerup", blessFilm, true);
    window.addEventListener("click", blessFilm, true);
    window.addEventListener("keyup", blessFilm, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("pointerup", blessFilm, true);
      window.removeEventListener("click", blessFilm, true);
      window.removeEventListener("keyup", blessFilm, true);
      cancel();
    };
  }, [filmAhead]);
  // While the entry hole is played, Act II is made, so the interlude has it ready.
  useEffect(() => {
    if (mode !== "entry" || practice || status !== "ready") return undefined;
    const two = FIRST_ROUND_ACTS[1];
    return warmHoles([{ kind: "world", poi: two.poi, tier: two.tier, now: Date.now() }], { delay: 4000 });
  }, [mode, practice, status]);
  // The card (owner, 2026-11-14): no hole is capped, but a player who has had enough can leave with the strokes taken
  // so far marked, and the mark is the number to beat when they come back. A world hole's own record outranks it.
  const worldBest = hole.world ? tierRecord(getWorldProgress(), hole.world.poiId, hole.world.tier || 1)?.best : null;
  const marked = practice || worldBest ? null : profile.marks?.[hole.seed]?.left || null;
  const markable = !result && canMarkCard({ mode, practice, strokes, par: hole.par });
  const leaveMarked = () => {
    updateSave((current) => markCard(current, { mode, seed: hole.seed, strokes, par: hole.par, practice }));
    keepGhostOfRound();
    toast(tf("cardMarked", lang, { n: strokes }));
    setPaused(false);
    navigate({ to: home, search: backSearch });
  };
  const nextWeekly = mode === "weekly" && (search.hole || 1) < 3 ? (search.hole || 1) + 1 : null;
  const nextTest = mode === "testpack" && (search.hole || 1) < TEST_PACK_SIZE ? (search.hole || 1) + 1 : null;
  const nextQuick = mode === "quick" ? (search.n || 1) + 1 : null;
  useEffect(() => {
    if (result && mode === "quick") noteQuickPlayed(search.n || 1);
  }, [result, mode, search.n]);
  useEffect(
    () => (status === "ready" && nextQuick && save.device ? warmHoles([{ kind: "quick", seed: quickSeed(save.device, nextQuick) }], { delay: 4000 }) : undefined),
    [status, nextQuick, save.device]
  );
  // While this hole is being played, the next one in the pack, or a world hole's next tier once it opens, is
  // made in the background so "Next" is instant.
  useEffect(() => (status === "ready" && nextTest ? warmHoles([{ kind: "testpack", hole: nextTest }], { delay: 4000 }) : undefined), [status, nextTest]);
  // While tier III or an Encore is played: the Encore its par would open, so "On to Encore" is ready when it is
  // tapped. Encore holes are not in the book (Encore never ends), so the device makes each one, and it takes a while.
  const encoreAhead = mode === "world" && !practice && hole.world && !hole.world.boss && hole.world.tier >= MAX_TIER ? hole.world.tier + 1 : null;
  useEffect(
    () => (status === "ready" && encoreAhead ? warmHoles([{ kind: "world", poi: hole.world.poiId, tier: encoreAhead, now: Date.now() }], { delay: 6000 }) : undefined),
    // Once the hole is up; which Encore comes next does not change while it is played.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [status, encoreAhead]
  );
  const tierOpened = result?.world?.news?.tierOpened || result?.world?.news?.encoreOpened || null;
  useEffect(
    () => (tierOpened && hole.world ? warmHoles([{ kind: "world", poi: hole.world.poiId, tier: tierOpened, now: Date.now() }], { delay: 800 }) : undefined),
    [tierOpened, hole.world]
  );
  // A tester's rounds only reach the surveyor's office once they are signed in, so the pack keeps asking.
  const askToSignIn = nudge || (mode === "testpack" && !signedIn && writesAccount());
  const playing = status === "ready" && !result;
  // The card: the strokes swung, as the round's dispensations wrote it (the same number with none).
  const cardStrokes = waived.length ? cardSoFar({ swung: strokes, waived }) : strokes;
  const strokeNumber = result ? result.strokes : cardStrokes + 1;
  const obstacleTypes = OBSTACLE_CATALOG.filter((entry) => hole.obstacles.some((obs) => obs.type === entry.id));

  return (
    <div className="fixed inset-0 overflow-hidden bg-sky">
      <GameViewport
        hole={hole}
        cosmetics={cosmetics}
        accessibility={accessibility}
        lang={lang}
        handlers={handlers}
        engineRef={engineRef}
        onStatus={setStatus}
        onCovered={setCovered}
        loadingKey={search.mode === "world" ? "worldHoleLoading" : "hudLoadingEngine"}
        ace={ace}
        className="absolute inset-0"
      />

      {/* A hole in one (src/lib/ace.js): letterbox bars while the ball drops, then the town's parade, which a
          tap or any key skips, then the Ministry's stamp. The engine says which beat it is on. */}
      {/* The hole's cinematic moments (docs/cinema.md): the stakes' bars, a tap or a key to skip, and their words. */}
      <Letterbox on={moment === "stakes"} calm={accessibility.reducedMotion} />
      {/* No hint pill: the moments are short and the stakes' bars would cover it, as the ace's drop does. A tap or any key
          still skips. */}
      <SkipLayer active={moment !== null && moment !== "stakes"} onSkip={skipMoment} label={t("cinemaSkip", lang)} />
      {/* The stakes play while the ball is still the player's: only the pill skips (no key listener), set above the
          bars so it stays reachable. */}
      {moment === "stakes" && (
        <div className="pointer-events-none absolute inset-0 z-scrim">
          <SkipLayer form="pill" onSkip={skipMoment} label={t("cinemaSkip", lang)} />
        </div>
      )}
      {/* The replay (moment 2): bars while it plays (none under Calm camera, which shows the putt's line and waits for a
          tap), and a tap or any key ends it. */}
      <Letterbox on={Boolean(replaying)} calm={replaying === "calm"} />
      <SkipLayer active={Boolean(replaying)} onSkip={stopReplay} label={t("cinemaSkip", lang)} hint={replaying === "calm" ? t(click ? "replayCalmClick" : "replayCalm", lang) : null} />
      <Announce text={replaying ? t(replaying === "calm" ? (click ? "replayCalmClick" : "replayCalm") : "replayAnnounce", lang) : moment === "stakes" ? t("cinemaStakes", lang) : moment === "lipout" ? t("cinemaLipOut", lang) : moment === "birdie" ? t("cinemaBirdie", lang) : cardUp ? tf("holeCardSpoken", lang, { eyebrow: cardEyebrow, hole: hole.title || hole.name, par: hole.par }) : ""} />
      {cardUp && <TitleCard look="broadcast" eyebrow={cardEyebrow} title={hole.title || hole.name} sub={tf("parN", lang, { n: hole.par })} crest={<Flag aria-hidden="true" size={22} strokeWidth={2.6} />} seconds={3} />}
      <Letterbox on={aceBeat === "drop"} calm={accessibility.reducedMotion} />
      <SkipLayer active={skippable} onSkip={skipAce} label={t("aceSkip", lang)} hint={aceBeat !== "drop" ? t(click ? "aceSkipHintClick" : "aceSkipHint", lang) : null} />
      {(aceBeat === "stamp" || aceBeat === "done") && !sheetOpen && (!result || result.kind === "Ace" || championFinish) && <AceStamp par={hole.par} lang={lang} champion={championFinish} />}
      <p role="status" className="sr-only">
        {aceBeat === "drop" || (accessibility.reducedMotion && aceBeat === "stamp") ? t("aceAnnounce", lang) : ""}
      </p>

      <Hud
        marked={marked}
        status={status}
        mode={mode}
        search={search}
        hole={hole}
        lang={lang}
        settings={settings}
        accessibility={accessibility}
        engineRef={engineRef}
        result={result}
        strokes={strokes}
        strokeNumber={strokeNumber}
        dispensed={waived.length > 0}
        playing={playing}
        moving={moving}
        aimPower={aimPower}
        peekZ={peekZ}
        notice={notice}
        covered={covered}
        // The papers at the cup have the screen: the stroke count steps back for the applicants' name tags.
        veil={papersAtCup ? "invisible" : veil}
        paused={paused}
        setPaused={setPaused}
        entering={entering}
        setEntering={setEntering}
        shaped={shaped}
        cardEyebrow={shaped ? cardEyebrow : null}
        flySection={flySection}
        lookSection={lookSection}
        lookHeld={lookHeld}
        replay={replay}
        onReplay={() => {
          engineRef.current?.lookAround(false);
          setReplay((n) => n + 1);
          setEntering(true);
        }}
        challenger={mode === "duel" || mode === "custom" ? sender || null : null}
        onWaveThrough={newcomer ? waveThrough : undefined}
        waveDeclined={waveDeclined}
        onWaveDecline={() => {
          setWaveDeclined(true);
          // Back to the hole, where the keyboard putts (the offer's buttons are gone).
          engineRef.current?.canvas?.focus?.({ preventScroll: true });
        }}
      />

      {/* A place an optional layer may use on the tee and over the hole (Ministry Permits' survey permits, milestone 3
          step 3.3): empty unless filled, and only while a hole is being played. */}
      {playing && !covered && !paused && <Slot name="hole.tee" engineRef={teeView} round={holeRound} strokes={cardStrokes} swung={strokes} moving={moving} entering={entering} hole={hole} mode={mode} practice={practice} lang={lang} />}
      {playing && !covered && <Slot name="hole.overlay" round={holeRound} strokes={cardStrokes} moving={moving} paused={paused} hole={hole} mode={mode} practice={practice} lang={lang} />}
      {/* The hole just finished, before the result sheet rises (Ace on Appeal's stamp, milestone 3 step 3.4). */}
      {result && !sheetOpen && !covered && <Slot name="hole.finish" result={result} hole={hole} mode={mode} lang={lang} />}

      <PauseMenu
        paused={paused}
        setPaused={setPaused}
        hole={hole}
        strokeNumber={strokeNumber}
        lang={lang}
        restart={restart}
        markable={markable}
        leaveMarked={leaveMarked}
        strokes={strokes}
        settings={settings}
        updateSetting={updateSetting}
        obstacleTypes={obstacleTypes}
        tracked={tracked}
        feedback={feedback}
        answer={answer}
        rating={rating}
        setRating={setRating}
        home={home}
        homeSearch={backSearch}
        ghostAvailable={ghostShown}
      />

      {/* A hole in one replayed from the Hall of Aces is practice: the papers are for a new citizen, never for a
          practice round (stamping them again would rename the player), so practice gets the ordinary sheet. */}
      {/* The papers at the cup (CupLineup): three applicants walk in behind the cup and the player picks who they are. In
          place of the result sheet, once it would rise (after the parade, for an ace). */}
      {result && entryPapers && sheetOpen && (
        <CupLineup
          engineRef={engineRef}
          events={lineupEvents}
          seed={save.device}
          current={save.name}
          arrival={waved ? "waved" : result.strokes === 1 ? "ace" : "strokes"}
          strokes={result.strokes}
          calm={accessibility.reducedMotion}
          lang={lang}
          onDone={toFirstRound}
          onward={papersTo?.to === "/play" ? "arrivalOnward" : "resultContinue"}
        />
      )}

      {result && linkPapers && (
        <CupLineup
          engineRef={engineRef}
          events={lineupEvents}
          seed={save.device}
          current={save.name}
          arrival="challenge"
          strokes={result.strokes}
          calm={accessibility.reducedMotion}
          lang={lang}
          onDone={closeLinkPapers}
          onward="arrivalContinue"
        />
      )}

      {result && !entryPapers && (
        <ResultSheet
          result={result}
          from={tallyFrom}
          calm={accessibility.reducedMotion}
          mode={mode}
          search={search}
          hole={hole}
          lang={lang}
          sheetOpen={sheetOpen && !resultAside && !replaying && !roundEnd}
          summons={summons}
          worldNews={worldNews}
          provinceOpened={provinceOpened}
          championFinish={championFinish}
          bossRetry={bossRetry}
          bossChase={bossChase}
          sender={sender}
          onPapers={linkNewcomer && !signedIn && !settings.citizen ? openLinkPapers : null}
          home={home}
          tracked={tracked}
          feedback={feedback}
          asking={asking}
          answer={answer}
          askToSignIn={askToSignIn}
          navigateToLogin={navigateToLogin}
          save={save}
          signedIn={signedIn}
          acePicture={acePicture}
          setPostcardOpen={setPostcardOpen}
          copyChallenge={copyChallenge}
          restart={restart}
          navigate={navigate}
          nextWeekly={nextWeekly}
          worldNext={worldNext}
          homeSearch={mode === "world" && hole.world && !practice ? { at: hole.world.poiId } : backSearch}
          nextTest={nextTest}
          nextQuick={nextQuick}
          onReplay={replayOffered ? watchAgain : null}
          firstRound={firstRound}
          onRoundEnd={() => setRoundEnd(true)}
        />
      )}

      {firstRound?.act === 3 && <FirstRoundEnd open={roundEnd} state={firstRound.state} save={getSave()} streak={result.streak} lang={lang} />}

      {result && stageOn(dayKey()) >= 2 && <FirstAcePick owned={(profile?.redeemed || []).map((row) => row.key)} open={acePick} onClose={closeAcePick} lang={lang} />}

      {(result?.kind === "Ace" || championFinish) && acePicture && (
        <Postcard
          open={postcardOpen}
          onOpenChange={setPostcardOpen}
          photo={acePicture}
          hole={hole.title || hole.name}
          par={hole.par}
          name={renderName(save.name)}
          url={championFinish ? null : challengeUrl(1)}
          lang={lang}
          champion={championFinish}
        />
      )}
    </div>
  );
}