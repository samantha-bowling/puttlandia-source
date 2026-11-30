import { papersOf } from "@/lib/papers";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { DeskBoard, DeskCard, DeskTab, useWideScreen } from "@/design/desk";
import { toast } from "sonner";
import { Sheet } from "@/components/game/ui";
import { dayKey } from "@/lib/clock";
import { onFact, reportFacts } from "@/lib/facts";
import { setOfferSource } from "@/dialogue/offers";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { placesOpenTo } from "@/lib/places";
import { getSave, updateSave } from "@/lib/player-store";
import { withDayClaims, withGained } from "@/lib/save";
import { PART } from "@/rpg/car/stats";
import { useSettings } from "@/lib/settings";
import { soundFX } from "@/lib/sound";
import { PUTTINGTON } from "@/lib/story-places";
import { cn } from "@/lib/utils";
import { provinceShortName, worldState } from "@/lib/world";
import { getWorldProgress } from "@/lib/world-store";
import { temperamentOf } from "@/people/temperament";
import { hasHome } from "@/rpg/home";
import { hasStory, markStory } from "@/rpg/ledger";
import { isPlaying } from "@/rpg/runtime";
import { standings } from "@/rpg/standing";
import { getState, updateState, useMinistryState } from "@/rpg/store";
import { fill } from "@/rpg/quests/engine";
import { offeredOn, personName, personOf } from "@/rpg/quests/index";
import { censusOpen, dealDay } from "@/rpg/pastimes/gnomes";
import { postcardsMet, viewByKey } from "@/rpg/pastimes/views";
import {
  CLAIMS as FAVOUR_CLAIMS,
  boardCount,
  chainFact,
  chainOffers,
  chainTalk,
  currentChain,
  favourById,
  favourOf,
  giversOn,
  favoursOf,
  favoursOn,
  favoursOpen,
  feudOfAsk,
  handOver,
  isMet,
  noteFact,
  offersFor,
  pin,
  pinChain,
  stageOf,
  takeChainDown,
  takeDown,
  chainOf,
  startLine,
  talkLine,
  MAX_PINNED,
} from "@/rpg/pastimes/favours";
import { fishById, metFishing } from "@/rpg/pastimes/fishing";
import { placeOf } from "@/rpg/census";
import { viewName } from "@/rpg/ui/Views";
import { openBoardFromNote, sayName, subjectWords } from "@/rpg/ui/Sides";
import { useNavigate } from "@tanstack/react-router";
import { KEEPSAKES } from "@/rpg/keepsakes";
import { askArrange } from "@/rpg/arrange-next";
import { KeepsakeGift } from "@/rpg/ui/Keepsakes";
import { boardAsks } from "@/rpg/sides";
import { sayAloud } from "@/rpg/ui/Moments";
import { COLOR, VAR } from "@/design/tokens";
import { devConsole } from "@/rpg/dev-volumes";

// Favours and chains' screens (docs/design/m5-pastimes.md 5; the canvas's Fav boards):
//   - the host (app.overlay): the day's people offer their notes (src/dialogue/offers.js); talking to one opens their
//     note ("Pin it", "Not now"); a met favour's person takes it down with "Thank you!"; a chain's people say their
//     links; every fact is looked at for what a pinned note waits on;
//   - the pinned-note mark beside a speech bubble (speech.mark);
//   - the corkboard, the Docket's second tab (src/rpg/ui/Docket.jsx), with the biscuit tin of notes done;
//   - one line at the Post Office (post.letters): "Favours pinned: 2".

const HAND = { fontFamily: "var(--font-hand, Caveat, cursive)" };
const NEWS = { fontFamily: "var(--font-news, Newsreader, Georgia, serif)" };
const INK = "#3D3A63";
const CORK = "#6B4A2B";
const STRING = "#C8322B";
const PAPER = VAR.paper;
const PINS = [COLOR.popDeep, COLOR.turfDark, "#3A8DDE"];
// How long a person's bubble stays up on its own before their note opens over it.
const READ_FIRST_MS = 1200;

// Each person's hand (5.1): a slant and a weight by the sort of person they are, never named on screen.
const HANDS = {
  sunny: { rotate: -1, weight: 700, size: 1 },
  proper: { rotate: 0, weight: 500, size: 0.95 },
  shy: { rotate: 2, weight: 400, size: 0.92 },
  prickly: { rotate: -3, weight: 700, size: 1.02 },
  mischief: { rotate: 3, weight: 600, size: 1 },
};
const handOf = (sort) => HANDS[sort] || HANDS.sunny;

// Each person's paper (5.1): the Postmaster's franked compliment slip, the Angler's receipt, a miller's flour-sack
// tag, a custodian's lined official paper, a keeper's card, a walker's notebook page.
function paperOf(person) {
  const key = String(person || "");
  if (key === "keeper:post") return "slip";
  if (key === "walker:angler") return "receipt";
  if (/miller$/.test(key)) return "tag";
  const who = personOf(key);
  if (who?.role === "custodian" || key === "keeper:records") return "lined";
  if (key.startsWith("walker:")) return "notebook";
  return "card";
}
const PAPERS = {
  slip: { background: VAR.letter, border: "1px solid rgb(var(--pl-lip))" },
  receipt: { background: "repeating-linear-gradient(#FBF8F0 0 22px, #F2EEE2 22px 23px)", borderTop: "4px dotted #D8D2C0" },
  tag: { background: "#EBDDBE", borderRadius: "6px 18px 18px 6px", border: "1px solid #C8B48A" },
  lined: { background: "repeating-linear-gradient(#FFFFFF 0 25px, #CFE0F5 25px 26px)", borderLeft: "3px solid #E9A3B5" },
  notebook: { background: "repeating-linear-gradient(#FFFEF8 0 25px, #DCE6F2 25px 26px)", clipPath: "polygon(0 4%, 6% 0, 12% 3%, 18% 0, 24% 3%, 30% 0, 36% 3%, 42% 0, 48% 3%, 54% 0, 60% 3%, 66% 0, 72% 3%, 78% 0, 84% 3%, 90% 0, 96% 3%, 100% 0, 100% 100%, 0 100%)" },
  card: { background: PAPER, borderTop: "3px solid #E06A7E" },
};

const placeName = (place, lang) => (place === PUTTINGTON ? t("censusPuttington", lang) : provinceShortName(place) || place);

// A word's other form when strings.js has one (`key` itself when it has none), else `fallback`.
const formOr = (key, fallback, lang) => {
  const said = t(key, lang);
  return said === key ? fallback : said;
};
// A view's name mid-sentence ("a postcard of the Duck"): strings.js's viewMid_<place>_<id>, or viewGenMid<kind>.
function viewMid(key, lang) {
  const view = viewByKey(key);
  if (!view) return viewName(key, lang);
  const mid = formOr(`viewMid_${view.place}_${view.id}`, null, lang);
  if (mid) return mid;
  const own = `view_${view.place}_${view.id}`;
  if (t(own, lang) !== own) return viewName(key, lang); // a founding view whose name has no "The"
  const kind = view.kind === "landmark" ? "Landmark" : view.kind === "person" ? "Keeper" : "High";
  return formOr(`viewGenMid${kind}`, viewName(key, lang), lang);
}

// A favour's words: the note in its person's voice, the thanks, and what it asks for, as a short line.
function askArgs(ask, lang) {
  if (!ask) return {};
  // A view's name mid-sentence: "a picture of the square", not "of The square".
  if (ask.ask === "view") return { view: viewMid(ask.view, lang) };
  if (ask.ask === "crop") return { plant: t(`plant_${ask.plant}`, lang).toLowerCase() };
  if (ask.ask === "gnome") return { gnome: t(`gnomeName_${ask.gnome}`, lang) };
  if (ask.ask === "hello") return { friend: personName(ask.person, lang), place: placeName(personOf(ask.person)?.district || PUTTINGTON, lang) };
  if (ask.ask === "side") {
    const feud = feudOfAsk(ask);
    return feud ? { subject: subjectWords(feud.subject, lang), a: sayName(feud.a, lang), b: sayName(feud.b, lang) } : { subject: t("sideSubjectPlain", lang) };
  }
  if (ask.ask === "fish") {
    const water = fishById(ask.fish)?.water || "";
    // Mid-sentence forms ("the Pondmaster", "the Duckway") where strings.js has one.
    const waterKey = water.replace(":", "_");
    return { fish: formOr(`fishMid_${ask.fish}`, t(`fish_${ask.fish}`, lang), lang), water: formOr(`fishWaterMid_${waterKey}`, t(`fishWater_${waterKey}`, lang), lang) };
  }
  return {};
}
const noteText = (favour, lang) => tf(favour.note, lang, askArgs(favour.ask, lang));
const thanksText = (favour, lang, key = favour.thanks) => tf(key, lang, askArgs(favour.ask, lang));
// A fish that bites only at an hour, in a weather or in a season says when on its line ("in the rain"), from its first
// condition; the note itself stays in its person's voice.
const fishWhen = (ask, lang) => {
  const first = ask?.ask === "fish" ? fishById(ask.fish)?.when?.[0] : null;
  const tag = Array.isArray(first) ? first[0] : first;
  if (typeof tag !== "string") return null;
  const key = `favWhen_${tag.replace(":", "_")}`;
  const words = t(key, lang);
  return words === key ? null : words;
};
const askLine = (ask, lang) => {
  const when = fishWhen(ask, lang);
  return when ? tf("favDo_fish_when", lang, { ...askArgs(ask, lang), when }) : tf(`favDo_${ask.ask}`, lang, askArgs(ask, lang));
};
const lineText = (line, lang) =>
  tf(line.key, lang, Object.fromEntries(Object.entries(line.args || {}).map(([k, v]) => [k, typeof v === "string" && v.startsWith("favThing_") ? t(v, lang) : v])));
const who = (lang) => (key) => personName(key, lang);
const sortOf = (person) => temperamentOf(person) || "sunny";

// --- What this player can do, now ---------------------------------------------------------------------------------

function playerNow(state, today) {
  const world = worldState(getWorldProgress(), { papers: papersOf(getSave()) });
  const from = placesOpenTo(world);
  const open = new Set(from.map((p) => p.place));
  const provinces = Object.values(standings(state.ledger, (world.all || []).filter((p) => p.state === "open" && open.has(p.id))))
    .filter((s) => s.step >= 1)
    .map((s) => s.province);
  const avoid = offeredOn(today).map((quest) => fill(quest.giver, quest.cast)).filter((key) => typeof key === "string" && !key.startsWith("{"));
  const census = censusOpen(state, today);
  const can = { from, views: postcardsMet(state), garden: hasHome(state), census, gnomesHere: census ? dealDay(today, from).map((g) => g.gnome) : [], fishing: metFishing(state), board: (feud) => boardAsks(state.ledger, feud) };
  return { from, provinces, avoid, can, told: (mark) => hasStory(state.ledger, mark) };
}

// Everything people have to say about favours right now: [{ id, to, kind, ... }].
function allOffers(state, today) {
  if (!isPlaying(state) || !favoursOpen(state, today)) return [];
  const now = playerNow(state, today);
  const dealt = favoursOn(today, { provinces: now.provinces, avoid: now.avoid });
  const chain = chainOffers(state, { today, from: now.from, told: now.told, can: now.can }).map((o) => ({ ...o, kind: "chain" }));
  const favours = offersFor(state, { today, dealt, can: now.can }).map((o) => ({ ...o, kind: "favour" }));
  // One thing each person holds out: a chain's link first.
  const seen = new Set(chain.map((o) => o.to));
  return [...chain, ...favours.filter((o) => !seen.has(o.to))];
}

// --- What is open ---------------------------------------------------------------------------------------------------

let shown = null; // { kind: "offer" | "chainOffer" | "thanks" | "chain", ... }
const listeners = new Set();
const setShown = (next) => {
  shown = next;
  for (const listener of [...listeners]) listener();
};
const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function claimedIn(save) {
  return (source, day) => Boolean(save?.claim_days?.[`${source}:${day.slice(0, 7)}`]?.[Number(day.slice(8, 10)) - 1]);
}
// A favour pays one Spare Part with its coins (m5 1.10, 5.3), for the Garage's bench.
export const FAVOUR_PARTS = 1;
// Pays against the save as it is when written (another tab may have paid a slot): returns what was paid. `parts`
// go with the coins, and only when a slot was written here (another tab that paid the slot has paid them).
function pay(claims, parts = 0) {
  let paid = [];
  if (claims.length) {
    updateSave((save) => {
      const written = withDayClaims(save, claims, [FAVOUR_CLAIMS]);
      paid = written.paid;
      return parts > 0 && paid.length ? withGained(written.save, PART, parts) : written.save;
    });
  }
  return paid;
}

// A favour's note held out to the player (the prelude at the Legation, src/rpg/ui/Prelude.jsx): Pin it or Not now.
export const offerFavour = (id) => setShown({ kind: "offer", id });
// A met favour handed to its person from elsewhere than a bubble (the prelude at the Legation).
export const handFavourOver = (id) => giveOver(id);

// Hand a pinned favour over: its person takes the note down.
function giveOver(id, { gone = false } = {}) {
  const today = dayKey();
  const claimed = claimedIn(getSave());
  let out = null;
  updateState((s) => {
    out = handOver(s, id, { today, claimed, gone });
    return out ? out.state : s;
  });
  if (!out) return;
  const paid = pay(out.claims, FAVOUR_PARTS);
  reportFacts(out.facts);
  soundFX.playPaper("rustle");
  buzz(BUZZ.pin);
  setShown({ kind: "thanks", favour: out.favour, coins: paid[0]?.[2] || 0, parts: paid.length ? FAVOUR_PARTS : 0, gone });
}

function chainTalked(person) {
  const today = dayKey();
  const state = getState();
  const now = playerNow(state, today);
  const chain = currentChain(state, { from: now.from, told: now.told });
  if (!chain) return;
  let out = null;
  updateState((s) => {
    out = chainTalk(s, chain, person, { today });
    if (!out) return s;
    return out.keepsake ? { ...out.state, ledger: markStory(out.state.ledger, out.keepsake) } : out.state;
  });
  if (!out) return;
  const paid = pay(out.claims);
  reportFacts(out.facts);
  soundFX.playPaper(out.done ? "rustle" : "stamp");
  buzz(BUZZ.pin);
  setShown({ kind: "chain", chain: { ...chain, link: chain.link + 1 }, said: { link: chain.link, person }, done: out.done, coins: paid[0]?.[2] || 0 });
}

// --- The host -----------------------------------------------------------------------------------------------------

export function FavoursHost() {
  const open = useSyncExternalStore(subscribe, () => shown, () => null);
  const { lang } = useSettings();

  useEffect(() => {
    const stopOffers = setOfferSource("rpg-favours", () => {
      const state = getState();
      const today = dayKey();
      return allOffers(state, today).map((o) => ({ id: o.id, to: o.to, text: o.kind === "chain" ? lineText(o.line, lang) : o.id.startsWith("fav-give|") ? thanksText(o.favour, lang, o.key) : noteText(o.favour, lang) }));
    });
    const stopFacts = onFact((fact) => {
      const offer = fact?.kind === "town.talked" ? fact.data?.offer : null;
      if (typeof offer === "string" && offer.startsWith("fav-")) {
        const [what, a, b] = offer.split("|");
        // The note opens a moment after the bubble, so their words (and the pin mark beside them) are read first.
        const later = (fn) => setTimeout(fn, READ_FIRST_MS);
        if (what === "fav-offer") later(() => setShown({ kind: "offer", id: a }));
        else if (what === "fav-give") later(() => giveOver(a));
        else if (what === "fav-chain" && b === "start") later(() => setShown({ kind: "chainOffer", week: a }));
        else if (what === "fav-chain") later(() => chainTalked(fact.data?.person));
        return;
      }
      if (!isPlaying(getState())) return;
      const today = dayKey();
      let met = [];
      let chainMet = false;
      updateState((s) => {
        const noted = noteFact(s, fact, today);
        met = noted.met;
        const now = favoursOf(noted.state).chain ? playerNow(noted.state, today) : null;
        const chain = now ? currentChain(noted.state, { from: now.from, told: now.told }) : null;
        const chained = chain ? chainFact(noted.state, chain, fact) : { state: noted.state, met: false };
        chainMet = chained.met;
        return chained.state;
      });
      for (const id of met) {
        const favour = favourById(id);
        if (favour) toast(tf("favMet", lang, { name: personName(favour.person, lang) }));
      }
      if (chainMet) {
        const now = playerNow(getState(), today);
        const chain = currentChain(getState(), { from: now.from, told: now.told });
        const at = chain ? stageOf(chain, chain.link) : null;
        if (at?.person) toast(tf("favChainGive", lang, { name: personName(at.person, lang) }));
      }
    });
    return () => {
      stopOffers();
      stopFacts();
    };
  }, [lang]);

  const close = () => setShown(null);
  if (!open) return null;
  if (open.kind === "offer") return <OfferSheet id={open.id} onClose={close} lang={lang} />;
  if (open.kind === "chainOffer") return <ChainOfferSheet week={open.week} onClose={close} lang={lang} />;
  if (open.kind === "thanks") return <ThanksSheet favour={open.favour} coins={open.coins} parts={open.parts} gone={open.gone} onClose={close} lang={lang} />;
  if (open.kind === "chain") return <ChainSheet shownChain={open} onClose={close} lang={lang} />;
  return null;
}

// --- The note ---------------------------------------------------------------------------------------------------

function DrawingPin({ color = PINS[0], size = 22, className }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className}>
      <ellipse cx="12" cy="20" rx="5" ry="1.6" fill="rgba(31,27,77,0.22)" />
      <circle cx="12" cy="10" r="7" fill={color} />
      <circle cx="9.5" cy="7.5" r="2.2" fill="#FFFFFF" opacity="0.55" />
      <rect x="11" y="16" width="2" height="5" rx="1" fill="#8A8FA3" />
    </svg>
  );
}

// One person's note on their own paper, in their own hand. `children` go under the words (what it asks, the pay).
export function Note({ person, text, pinColor, tilt = 0, big = false, huge = false, faceDown = false, thanked = false, lang, children, testid }) {
  const hand = handOf(sortOf(person));
  const paper = PAPERS[paperOf(person)];
  return (
    <figure
      data-testid={testid}
      className={cn("relative isolate m-0 flex flex-col gap-2", huge ? "min-h-[300px] px-7 pb-7 pt-10" : big ? "px-5 pb-5 pt-7" : "px-3.5 pb-3.5 pt-5")}
      style={{ transform: `rotate(${tilt}deg)`, color: INK, filter: "drop-shadow(0 6px 7px rgba(31,27,77,0.18))" }}
    >
      {/* The paper is its own layer, so a torn edge (the walkers' notebook pages) never clips the pin. */}
      <span aria-hidden="true" className="absolute inset-0 -z-10" style={faceDown ? { background: "#E9DFC8" } : paper} />
      <DrawingPin color={pinColor} size={big ? 28 : 22} className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/3" />
      {faceDown ? (
        <figcaption className="py-3 text-center text-read font-bold" style={{ color: INK }}>
          {text}
        </figcaption>
      ) : (
        <>
          <p className="m-0 leading-snug" style={{ ...HAND, fontWeight: hand.weight, fontSize: `${(huge ? 32 : big ? 25 : 20) * hand.size}px`, transform: `rotate(${hand.rotate * 0.4}deg)` }}>
            {text}
          </p>
          <figcaption className="text-note font-extrabold" style={{ color: INK }}>
            {tf("favNoteFrom", lang, { name: personName(person, lang) })}
          </figcaption>
          {children}
        </>
      )}
      {thanked && (
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 flex items-center justify-center motion-safe:animate-[fav-scrawl_0.5s_ease-out_both]" style={{ ...HAND, color: STRING, fontSize: big ? 52 : 34, fontWeight: 700, transform: "rotate(-14deg)" }}>
          {t("favDone", lang)}
        </span>
      )}
    </figure>
  );
}

const KEYFRAMES = `
@keyframes fav-scrawl { from { opacity: 0; transform: rotate(-14deg) scale(1.4); } to { opacity: 1; transform: rotate(-14deg) scale(1); } }
@keyframes fav-pin { 0% { transform: translateY(-14px) scale(1.04); } 60% { transform: translateY(2px) scale(0.99); } 100% { transform: none; } }
@keyframes fav-drop { 0% { transform: none; opacity: 1; } 100% { transform: translateY(160px) rotate(9deg) scale(0.6); opacity: 0; } }
`;
function useKeyframes() {
  useEffect(() => {
    if (document.getElementById("fav-keyframes")) return;
    const style = document.createElement("style");
    style.id = "fav-keyframes";
    style.textContent = KEYFRAMES;
    document.head.appendChild(style);
  }, []);
}

// `love`: a favour done for love (a latecomer's prelude, m7 B23) pays nothing and says so.
function PayLine({ coins, lang, chain = false, love = false }) {
  return (
    <span className="text-note font-extrabold text-turf-dark">{love ? t("favForLove", lang) : tf(chain ? "favPaysChain" : "favPays", lang, { coins })}</span>
  );
}

// --- Offered: "Pin it", "Not now" -----------------------------------------------------------------------------------

function useFirstPin() {
  const state = useMinistryState();
  const f = favoursOf(state);
  return f.pinned.length === 0 && !f.chain && Object.keys(f.done).length === 0;
}

function FullChooser({ onChoose, lang }) {
  const state = useMinistryState();
  const f = favoursOf(state);
  return (
    <div className="flex flex-col gap-2" data-testid="fav-full">
      <p className="m-0 text-read font-extrabold" style={{ color: INK }}>
        {t("favFull", lang)}
      </p>
      {f.pinned.map((p) => {
        const favour = favourById(p.id);
        if (!favour) return null;
        return (
          <button key={p.id} type="button" onClick={() => onChoose(p.id)} className="surface flex min-h-12 items-center justify-between gap-3 px-3.5 py-2 text-left">
            <span className="flex min-w-0 flex-col">
              <b className="text-read">{personName(favour.person, lang)}</b>
              <span className="truncate text-note font-bold" style={{ color: INK }}>
                {askLine(favour.ask, lang)}
              </span>
            </span>
            <span className="shrink-0 text-note font-extrabold text-[#C8322B]">{t("favTakeDown", lang)}</span>
          </button>
        );
      })}
    </div>
  );
}

function PinnedDone({ first, onClose, lang }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-read font-extrabold text-turf-dark">{t("favPinned", lang)}</p>
      {first && (
        <p className="m-0 -rotate-1 self-start bg-[#FFF3A6] px-3 py-2 text-name font-bold" style={{ ...NEWS, color: INK }}>
          {t("favFirstTip", lang)}
        </p>
      )}
      <button type="button" data-autofocus onClick={onClose} className="btn btn-primary">
        {t("favThanksClose", lang)}
      </button>
    </div>
  );
}

// --- On a computer -------------------------------------------------------------------------------------------------
//
// Desktop first (the owner, 2026-11-15): on a wide screen the corkboard is one wide board, the notes side by side and
// the chain along the bottom, and a note offered (or thanked, or a chain's link) is a landscape card: the note on the
// left, who and what on the right. A phone keeps the sheets.

// A note's sheet on a phone; on a computer, a landscape card over the town with the note left and the rest right.
function Shell({ title, onClose, lang, left, right, testid }) {
  const wide = useWideScreen();
  if (!wide) {
    return (
      <Sheet open onOpenChange={(next) => !next && onClose()} title={title} lang={lang} className="gap-4 pb-5">
        {left}
        {right}
      </Sheet>
    );
  }
  // The shared card (src/design/desk.jsx, C17), on favours' own cream paper.
  return (
    <DeskCard
      onClose={onClose}
      title={title}
      lang={lang}
      testid={testid}
      left={left}
      right={right}
      surfaceClassName="rounded-[28px]"
      surfaceStyle={{ background: PAPER }}
    />
  );
}

// Who asks, with their face and where they are (the card's right column).
function Who({ person, place, lang }) {
  return (
    <div className="flex items-center gap-4 pr-16">
      <Face person={person} size={64} />
      <span className="flex min-w-0 flex-col">
        <b className="text-[26px] leading-tight">{personName(person, lang)}</b>
        {place && (
          <span className="text-[14px] font-bold" style={{ color: INK }}>
            {placeName(place, lang)}
          </span>
        )}
      </span>
    </div>
  );
}

function AskBox({ ask, place, coins, chain = false, love = false, lang }) {
  return (
    <div className="flex flex-col gap-1 rounded-2xl bg-white px-4 py-3.5 shadow-lip" style={{ color: INK }}>
      <span className="text-fine font-extrabold uppercase tracking-[0.08em]">{t("favWhatItAsks", lang)}</span>
      {ask && <b className="text-[18px] leading-snug">{askLine(ask, lang)}</b>}
      {place && <span className="text-[14px] font-bold">{tf("favWhere", lang, { place: placeName(place, lang) })}</span>}
      <span className="mt-1 text-read font-extrabold text-turf-dark">{love ? t("favForLove", lang) : tf(chain ? "favPaysChain" : "favPays", lang, { coins })}</span>
    </div>
  );
}

function Choice({ phase, onPin, onClose, onChoose, first, pinKey, lang }) {
  if (phase === "full") return <FullChooser onChoose={onChoose} lang={lang} />;
  if (phase === "pinned") return <PinnedDone first={first} onClose={onClose} lang={lang} />;
  return (
    <div className="mt-auto flex flex-col gap-2.5">
      <button type="button" data-autofocus data-testid="fav-pin" onClick={onPin} className="btn btn-primary">
        {t(pinKey, lang)}
      </button>
      <button type="button" onClick={onClose} className="btn btn-secondary">
        {t("favNotNow", lang)}
      </button>
    </div>
  );
}

function OfferSheet({ id, onClose, lang }) {
  useKeyframes();
  const wide = useWideScreen();
  const state = useMinistryState();
  const favour = favourById(id);
  const first = useFirstPin();
  const [phase, setPhase] = useState("offer"); // offer | full | pinned
  const [wasFirst] = useState(first);
  if (!favour) return null;
  const doPin = (instead = null) => {
    let into = null;
    updateState((s) => {
      const out = pin(s, id, Date.now(), instead);
      into = out.into;
      return out.state;
    });
    if (into === "full") return setPhase("full");
    if (instead) toast(tf("favTakenDown", lang, { name: personName(favourById(instead)?.person, lang) }));
    soundFX.playPaper("stamp");
    buzz(BUZZ.pin);
    sayAloud(t("favPinned", lang));
    setPhase("pinned");
    return undefined;
  };
  const left = (
    <div data-testid="fav-offer" className={cn(wide ? "px-1" : "px-2 pt-2", phase === "pinned" && "motion-safe:animate-[fav-pin_0.35s_ease-out]")}>
      <Note person={favour.person} text={noteText(favour, lang)} pinColor={PINS[0]} tilt={-1.5} big lang={lang} huge={wide}>
        {!wide && (
          <>
            <span className="text-[14px] font-bold" style={{ color: INK }}>
              {askLine(favour.ask, lang)}
            </span>
            <PayLine coins={favour.pay} love={favour.love} lang={lang} />
          </>
        )}
      </Note>
    </div>
  );
  const right = (
    <>
      {wide && (
        <>
          <Who person={favour.person} place={favour.place} lang={lang} />
          <AskBox ask={favour.ask} place={favour.place} coins={favour.pay} love={favour.love} lang={lang} />
          <span className="text-[14px] font-bold" style={{ color: INK }}>
            {tf("favBoardCount", lang, { n: boardCount(state) })}
          </span>
        </>
      )}
      <Choice phase={phase} onPin={() => doPin()} onClose={onClose} onChoose={(instead) => doPin(instead)} first={wasFirst} pinKey="favPin" lang={lang} />
    </>
  );
  return <Shell title={personName(favour.person, lang)} onClose={onClose} lang={lang} left={left} right={right} testid="fav-offer-card" />;
}

function ChainOfferSheet({ week, onClose, lang }) {
  const wide = useWideScreen();
  const state = useMinistryState();
  const first = useFirstPin();
  const [wasFirst] = useState(first);
  const [phase, setPhase] = useState("offer");
  const chain = useMemo(() => {
    const now = playerNow(state, dayKey());
    return chainOf(week, { from: now.from, told: now.told });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [week]);
  if (!chain) return null;
  const doPin = (instead = null) => {
    let into = null;
    updateState((s) => {
      const out = pinChain(s, week, instead);
      into = out.into;
      return out.state;
    });
    if (into === "full") return setPhase("full");
    soundFX.playPaper("stamp");
    buzz(BUZZ.pin);
    setPhase("pinned");
    return undefined;
  };
  const left = (
    <div data-testid="fav-chain-offer" className={cn("flex flex-col gap-4", wide ? "px-1" : "px-2 pt-2")}>
      <Note person={chain.people[0]} text={lineText(startLine(chain, who(lang)), lang)} pinColor={PINS[0]} tilt={-1} big huge={wide} lang={lang}>
        {!wide && <PayLine coins={150} chain lang={lang} />}
      </Note>
      {!wide && <ChainString chain={{ ...chain, link: -1 }} lang={lang} />}
    </div>
  );
  const right = (
    <>
      {wide && (
        <>
          <Who person={chain.people[0]} place={placeOf(chain.people[0])} lang={lang} />
          <div className="flex flex-col gap-3 rounded-2xl bg-white px-4 py-4 shadow-lip" style={{ color: INK }}>
            <span className="text-fine font-extrabold uppercase tracking-[0.08em]">{t("favChainTitle", lang)}</span>
            <ChainString chain={{ ...chain, link: -1 }} lang={lang} />
            <PayLine coins={150} chain lang={lang} />
          </div>
        </>
      )}
      <Choice phase={phase} onPin={() => doPin()} onClose={onClose} onChoose={(instead) => doPin(instead)} first={wasFirst} pinKey="favPinChain" lang={lang} />
    </>
  );
  return <Shell title={t("favChainTitle", lang)} onClose={onClose} lang={lang} left={left} right={right} testid="fav-chain-offer-card" />;
}

// --- Done: "Thank you!", into the tin -------------------------------------------------------------------------------

function Heart({ size = 30 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.2 0 3.6 1.2 5.3 3.1 1.7-1.9 3.1-3.1 5.3-3.1 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z" fill={COLOR.popDeep} />
    </svg>
  );
}

// `onWood`: standing on the phone board's ledge, its words in cream on the dark wood.
function Tin({ count, lang, small = false, onWood = false }) {
  return (
    <div className="flex items-center gap-3" data-testid="fav-tin">
      <svg width={small ? 52 : 64} height={small ? 40 : 48} viewBox="0 0 64 48" aria-hidden="true">
        <rect x="4" y="14" width="56" height="30" rx="6" fill="#2F6FB8" />
        <rect x="4" y="22" width="56" height="4" fill={COLOR.gold} />
        <rect x="2" y="8" width="60" height="9" rx="4" fill="#24589A" />
        <circle cx="32" cy="34" r="6" style={{ fill: VAR.paper }} />
      </svg>
      <span className="flex flex-col">
        <b className={onWood ? "text-name leading-tight" : "text-read"} style={{ ...HAND, color: onWood ? "rgb(var(--pl-paper))" : undefined }}>
          {t("favTin", lang)}
        </b>
        <span className="text-note font-bold" style={{ color: onWood ? "#FFF3DC" : INK }}>
          {tf("favTinCount", lang, { n: count })}
        </span>
      </span>
    </div>
  );
}

function ThanksSheet({ favour, coins, parts = 0, gone, onClose, lang }) {
  useKeyframes();
  const wide = useWideScreen();
  const state = useMinistryState();
  const [dropping, setDropping] = useState(false);
  const [folded, setFolded] = useState(false);
  useEffect(() => {
    sayAloud(`${t("favDone", lang)} ${thanksText(favour, lang)}`);
    // On a computer the note stays where it is, thanked, beside the tin; on a phone it drops into the tin.
    if (wide) return undefined;
    const drop = setTimeout(() => setDropping(true), 1600);
    const fold = setTimeout(() => setFolded(true), 2300);
    return () => {
      clearTimeout(drop);
      clearTimeout(fold);
    };
  }, [favour, lang, wide]);
  const left = (
    <div data-testid="fav-thanks" className={cn(wide ? "px-1" : "px-2 pt-2")}>
      <div
        className={cn("transition-[max-height] duration-300", dropping && "motion-safe:animate-[fav-drop_0.7s_ease-in_forwards]")}
        style={{ maxHeight: folded ? 0 : 520, overflow: folded ? "hidden" : "visible" }}
      >
        <Note person={favour.person} text={noteText(favour, lang)} pinColor={PINS[1]} tilt={1.5} big huge={wide} thanked lang={lang} />
      </div>
    </div>
  );
  const right = (
    <>
      {wide && <Who person={favour.person} place={favour.place} lang={lang} />}
      {!gone && (
        <p className="m-0 flex items-center gap-2 text-label font-extrabold" style={{ color: INK }}>
          <Heart />
          {thanksText(favour, lang)}
        </p>
      )}
      <p className="m-0 text-speech font-extrabold text-turf-dark">{coins ? tf("favPaid", lang, { coins }) : t(favour.love ? "favLove" : "favNoPay", lang)}</p>
      {parts > 0 && (
        <p className="m-0 text-read font-bold" style={{ color: INK }} data-testid="fav-part">
          {t("favPart", lang)}
        </p>
      )}
      <Tin count={Object.keys(favoursOf(state).done).length} lang={lang} />
      <button type="button" data-autofocus onClick={onClose} className="btn btn-primary mt-auto">
        {t("favThanksClose", lang)}
      </button>
    </>
  );
  return <Shell title={tf("favThanksFrom", lang, { name: personName(favour.person, lang) })} onClose={onClose} lang={lang} left={left} right={right} testid="fav-thanks-card" />;
}

// --- A chain: faces joined by red string ----------------------------------------------------------------------------

function Face({ person, size = 48, done = false, next = false }) {
  const body = personOf(person)?.id;
  return (
    <span
      aria-hidden="true"
      className={cn("relative block shrink-0 overflow-hidden rounded-full border-[3px]", next ? "border-gold-lip" : done ? "border-turf-dark" : "border-white")}
      style={{ width: size, height: size, background: "#E9E2F5" }}
    >
      {body && (
        <img src={`https://polyfork.dev/files/${body}/renders/hero.png`} alt="" loading="lazy" className="h-full w-full object-cover object-top" onError={(event) => (event.currentTarget.style.visibility = "hidden")} />
      )}
    </span>
  );
}

// The chain's faces in a row, joined pin to pin by red string; the people not yet reached face down.
export function ChainString({ chain, lang }) {
  const k = chain.people.length;
  const reached = chain.link < 0 ? 0 : Math.min(k - 1, chain.link + 1);
  const at = chain.link < 0 ? null : stageOf(chain, chain.link);
  return (
    <div className="relative flex items-start justify-between gap-3 px-1" role="list" aria-label={tf("favChainStringLabel", lang, { a: personName(chain.people[0], lang), b: personName(chain.people[k - 1], lang) })}>
      <svg className="pointer-events-none absolute top-5 h-4" style={{ left: `calc(4px + (100% - 8px) / ${2 * k})`, width: `calc((100% - 8px) * ${(k - 1) / k})` }} preserveAspectRatio="none" viewBox="0 0 100 10" aria-hidden="true">
        <path d="M0 5 Q 12 9 25 5 T 50 5 T 75 5 T 100 5" stroke={STRING} strokeWidth="1.4" fill="none" vectorEffect="non-scaling-stroke" />
      </svg>
      {chain.people.map((person, i) => {
        const known = i <= reached;
        const isNext = at && at.person === person && at.stage !== "done";
        const handed = chain.link >= k && i >= 2 * k - chain.link;
        return (
          <span role="listitem" key={person} className="relative z-sign flex min-w-0 flex-1 basis-0 flex-col items-center gap-1 px-1 text-center [hyphens:auto]" lang="en">
            {known ? (
              <Face person={person} done={handed} next={isNext} />
            ) : (
              <span aria-hidden="true" className="block h-12 w-12 rotate-3 rounded-md border border-[#C8B48A] bg-[#E9DFC8] shadow" />
            )}
            {(() => {
              const label = known ? personName(person, lang) : tf("favChainUnknown", lang, { name: personName(chain.people[i - 1], lang) });
              // A long one-word name ("Holidaymaker") gets a size smaller rather than breaking mid-word.
              const long = label.split(" ").some((word) => word.length > 9);
              return (
                <span className={cn("font-extrabold leading-tight", long ? "text-[10.5px]" : "text-fine")} style={{ color: INK }}>
                  {label}
                </span>
              );
            })()}
          </span>
        );
      })}
    </div>
  );
}

function ChainSheet({ shownChain, onClose, lang }) {
  useKeyframes();
  const wide = useWideScreen();
  const { chain, done, coins } = shownChain;
  const navigate = useNavigate();
  // The garden piece a written string's keepsake is (src/economy/ministry-items.js), when it has one.
  const piece = done && chain.keepsake ? KEEPSAKES.find((item) => item.mark === chain.keepsake)?.piece || null : null;
  // "Put it out" only for a player with a garden to put it in (src/rpg/home.js).
  const canPutOut = Boolean(piece) && hasHome(getState());
  const at = done ? null : stageOf(chain, chain.link);
  useEffect(() => {
    if (done) sayAloud(t("favChainDone", lang));
  }, [done, lang]);
  const said = shownChain.said ? talkLine(chain, shownChain.said.link, who(lang)) : null;
  const left = (
    <div data-testid="fav-chain" className={cn("flex flex-col gap-5", wide ? "px-1" : "px-1 pt-1")}>
      {wide && said && shownChain.said.person && <Note person={shownChain.said.person} text={lineText(said, lang)} pinColor={PINS[2]} tilt={-1} big huge lang={lang} />}
      {!wide && <ChainString chain={chain} lang={lang} />}
      {at?.stage === "ask" && !wide && (
        <Note person={at.person} text={tf("favChainAsk", lang, { name: personName(at.person, lang) })} pinColor={PINS[2]} tilt={-1} lang={lang}>
          <span className="text-read font-bold" style={{ color: INK }}>
            {askLine(chain.ask, lang)}
          </span>
        </Note>
      )}
    </div>
  );
  const right = (
    <>
      {wide && (
        <div className="mr-16 flex flex-col gap-3 rounded-2xl bg-white px-4 py-4 shadow-lip" style={{ color: INK }}>
          <span className="text-fine font-extrabold uppercase tracking-[0.08em]">{done ? t("favChainDone", lang) : t("favChainTitle", lang)}</span>
          <ChainString chain={chain} lang={lang} />
        </div>
      )}
      {at?.stage === "ask" && wide && <AskBox ask={chain.ask} place={placeOf(at.person)} coins={150} chain lang={lang} />}
      {at && at.stage !== "ask" && (
        <p className="m-0 text-label font-extrabold" style={{ color: INK }}>
          {tf(at.stage === "give" ? "favChainGive" : at.stage === "back" ? "favChainBackTo" : "favChainNext", lang, { name: personName(at.person, lang) })}
        </p>
      )}
      {done && (
        <div className="flex flex-col gap-3">
          {/* A written string's keepsake (m5 5.11), handed over on its tag; a string without one says it is done. */}
          {piece ? (
            <KeepsakeGift piece={piece} line={t(`keepLine_${piece}`, lang)} lang={lang} stacked={wide} />
          ) : (
            <p className="m-0 flex items-center gap-2 text-label font-extrabold" style={{ color: INK }}>
              <Heart />
              {t("favDone", lang)}
            </p>
          )}
          {coins > 0 && <p className="m-0 text-speech font-extrabold text-turf-dark">{tf("favPaid", lang, { coins })}</p>}
        </div>
      )}
      <div className={cn("mt-auto grid gap-2.5", canPutOut && "grid-cols-2")}>
        {canPutOut && (
          <button
            type="button"
            data-testid="keepsake-put-out"
            onClick={() => {
              onClose();
              askArrange();
              navigate({ to: "/home" });
            }}
            className="btn btn-secondary"
          >
            {t("keepPutOut", lang)}
          </button>
        )}
        <button type="button" data-autofocus onClick={onClose} className="btn btn-primary">
          {t("favThanksClose", lang)}
        </button>
      </div>
    </>
  );
  return <Shell title={done ? t("favChainDone", lang) : t("favChainTitle", lang)} onClose={onClose} lang={lang} left={left} right={right} testid="fav-chain-card" />;
}

// --- The pinned-note mark (speech.mark) -----------------------------------------------------------------------------

export function FavourMark({ person }) {
  const { lang } = useSettings();
  const state = useMinistryState();
  const has = useMemo(() => allOffers(state, dayKey()).some((o) => o.to === person), [state, person]);
  if (!has) return null;
  return (
    <span data-testid="fav-mark" role="img" aria-label={t("favMarkLabel", lang)} className="relative block h-0 w-0">
      <span className="absolute left-7 -top-9 flex items-start">
        <span className="block h-7 w-6 -rotate-6 rounded-sm bg-paper shadow-[0_2px_4px_rgba(31,27,77,0.3)]" />
        <DrawingPin size={18} className="-ml-4 -mt-1.5" />
      </span>
    </span>
  );
}

// --- The corkboard (the Docket's second tab) ------------------------------------------------------------------------

function BoardNote({ pinned, i, lang, phone = false }) {
  const state = useMinistryState();
  const favour = favourById(pinned.id);
  if (!favour) return null;
  const gone = !personOf(favour.person);
  const met = isMet(state, pinned, dayKey());
  // A small choice (5.3): the note's key opens the parish notice board, while it still asks.
  const feud = !met && !gone ? feudOfAsk(favour.ask) : null;
  // A prelude's note, once done, goes back to the delegate at the Legation (m7 B23).
  const where = met && favour.prelude ? t("favAtLegation", lang) : tf("favWhere", lang, { place: placeName(favour.place, lang) });
  const status = gone ? (
    <span className="text-note font-bold italic" style={{ ...NEWS, color: INK }}>
      {tf("favMovedAway", lang, { place: placeName(favour.place, lang) })}
    </span>
  ) : met ? (
    <span className="text-note font-extrabold text-turf-dark">{tf("favMet", lang, { name: personName(favour.person, lang) })}</span>
  ) : null;
  const keys = (
    <>
      {feud && (
        <button
          type="button"
          data-testid="fav-side-key"
          onClick={() => openBoardFromNote({ feud, place: placeName(favour.place, lang), note: { person: favour.person, name: personName(favour.person, lang), text: noteText(favour, lang) } })}
          className="btn btn-primary mt-1 min-h-12 w-full text-speech"
        >
          {t("favSideKey", lang)}
        </button>
      )}
      <button
        type="button"
        onClick={() => {
          if (gone) return giveOver(pinned.id, { gone: true });
          updateState((s) => takeDown(s, pinned.id));
          soundFX.playPaper("rustle");
          toast(tf("favTakenDown", lang, { name: personName(favour.person, lang) }));
          return undefined;
        }}
        className="mt-1 min-h-11 self-start text-note font-extrabold text-[#C8322B] underline"
      >
        {gone ? t("favGone", lang) : t("favTakeDown", lang)}
      </button>
    </>
  );
  // On a phone (UI pass round 3, the owner 2026-11-18): one note a row at a readable size. Who it is from in mono
  // capitals, the ask in their hand in pen blue, the place and the pay on a meta line; the person's own paper and pin.
  if (phone) {
    const hand = handOf(sortOf(favour.person));
    return (
      <li className="list-none">
        <figure
          data-testid="fav-board-note"
          className="relative isolate m-0 flex flex-col gap-1.5 px-4 pb-3 pt-5"
          style={{ transform: `rotate(${[-1.5, 1.2, -0.8][i % 3]}deg)`, color: INK, filter: "drop-shadow(0 6px 7px rgba(31,27,77,0.28))" }}
        >
          <span aria-hidden="true" className="absolute inset-0 -z-10" style={PAPERS[paperOf(favour.person)]} />
          <DrawingPin color={PINS[i % PINS.length]} size={24} className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/3" />
          <figcaption className="font-mono text-note font-semibold uppercase tracking-[0.06em] text-dim">{tf("favNoteFrom", lang, { name: personName(favour.person, lang) })}</figcaption>
          <p className="m-0 text-pen" style={{ ...HAND, fontWeight: Math.max(600, hand.weight), fontSize: `${25 * hand.size}px`, lineHeight: 1.05 }}>
            {noteText(favour, lang)}
          </p>
          <span className="text-note font-bold">{askLine(favour.ask, lang)}</span>
          <span className="flex flex-wrap items-baseline justify-between gap-x-3 text-note font-bold text-dim">
            <span>{where}</span>
            {!status && <PayLine coins={favour.pay} love={favour.love} lang={lang} />}
          </span>
          {status}
          {keys}
        </figure>
      </li>
    );
  }
  return (
    <li className="list-none">
      <Note person={favour.person} text={noteText(favour, lang)} pinColor={PINS[i % PINS.length]} tilt={[-2, 1.5, -1][i % 3]} lang={lang} testid="fav-board-note">
        <span className="text-note font-bold" style={{ color: INK }}>
          {askLine(favour.ask, lang)}
        </span>
        <span className="text-fine font-bold" style={{ color: INK }}>
          {where}
        </span>
        {status || <PayLine coins={favour.pay} love={favour.love} lang={lang} />}
        {keys}
      </Note>
    </li>
  );
}

// The cork, its wooden frame and the ledge the tin stands on (a phone's board; the computer's is FavoursDesk).
const CORK_FACE = "radial-gradient(circle at 20% 30%, #B98A55 0 1px, transparent 2px) 0 0/9px 9px, radial-gradient(circle at 70% 60%, #A87A47 0 1px, transparent 2px) 0 0/13px 13px, #C49764";

// The corkboard, the Docket's Favours tab on a phone (UI pass round 3; the mockup "Favours, on a phone"): the board
// fills the sheet edge to edge in its wooden frame, the notes one a row, the tin on the frame's ledge at its foot.
export function Corkboard({ lang }) {
  const state = useMinistryState();
  const f = favoursOf(state);
  const today = dayKey();
  const chain = useMemo(() => {
    if (!f.chain || f.chain.done) return null;
    const now = playerNow(state, today);
    return currentChain(state, { from: now.from, told: now.told });
  }, [state, f.chain, today]);
  const count = boardCount(state);
  return (
    <div
      className="-mx-5 flex min-h-[calc(94dvh-104px)] flex-1 flex-col overflow-hidden rounded-t-tile"
      // Down over the sheet's own foot (its safe-bottom padding), so the ledge reaches the bottom of the screen.
      style={{ marginBottom: "calc(-1 * max(1rem, env(safe-area-inset-bottom)))", border: `10px solid ${CORK}`, borderBottom: 0, background: CORK_FACE, boxShadow: "inset 0 2px 10px rgba(0,0,0,0.3)" }}
      data-testid="fav-board"
    >
      <span aria-hidden="true" className="mx-auto mt-1 block h-3 w-6 shrink-0 rounded-b-full border-[3px] border-t-0 border-[#C9A227]" />
      <p className="sr-only">{tf("favPostSlip", lang, { n: count })}</p>
      <div className="flex flex-1 flex-col px-3 pb-6 pt-5 roomy:px-4">
        {count === 0 ? (
          <figure className="relative m-auto w-[86%] -rotate-2 px-5 pb-6 pt-8 text-center shadow-[0_6px_10px_rgba(0,0,0,0.28)]" style={{ background: PAPER }}>
            <DrawingPin color={PINS[0]} size={24} className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/3" />
            <p className="m-0 text-head font-medium leading-snug" style={{ ...NEWS, color: INK }}>
              {t("favEmpty", lang)}
            </p>
          </figure>
        ) : (
          <ul className="m-0 flex flex-col gap-7 p-0">
            {f.pinned.map((pinned, i) => (
              <BoardNote key={pinned.id} pinned={pinned} i={i} lang={lang} phone />
            ))}
            {chain && (
              <li className="list-none">
                <div className="flex flex-col gap-3 rounded-sm px-3 pb-3 pt-5 shadow-[0_6px_14px_rgba(31,27,77,0.28)]" style={{ background: PAPER, color: INK }} data-testid="fav-board-chain">
                  <b className="text-read">{t("favChainTitle", lang)}</b>
                  <ChainString chain={chain} lang={lang} />
                  {(() => {
                    const at = stageOf(chain, chain.link);
                    if (at.stage === "ask") return <span className="text-[14px] font-bold">{tf("favChainAsk", lang, { name: personName(at.person, lang) })} {askLine(chain.ask, lang)}</span>;
                    return <span className="text-[14px] font-extrabold">{tf(at.stage === "give" ? "favChainGive" : at.stage === "back" ? "favChainBackTo" : "favChainNext", lang, { name: personName(at.person, lang) })}</span>;
                  })()}
                  <PayLine coins={150} chain lang={lang} />
                  <button type="button" onClick={() => updateState((s) => takeChainDown(s))} className="min-h-11 self-start text-note font-extrabold text-[#C8322B] underline">
                    {t("favTakeDown", lang)}
                  </button>
                </div>
              </li>
            )}
          </ul>
        )}
      </div>
      {/* The frame's ledge, the same wood as the frame, with the tin standing on it: cream words on dark wood. */}
      <div className="shrink-0 px-4 pt-3" style={{ paddingBottom: "calc(20px + env(safe-area-inset-bottom))", background: CORK, boxShadow: "inset 0 3px 0 rgba(0,0,0,0.25)" }}>
        <Tin count={Object.keys(f.done).length} lang={lang} small onWood />
      </div>
    </div>
  );
}

// The chain as a strip along the bottom of the wide board: what it is, the string, what it waits on.
function ChainStrip({ chain, lang }) {
  const at = stageOf(chain, chain.link);
  return (
    <div data-testid="fav-board-chain" className="relative flex items-center gap-6 px-6 pb-4 pt-6 shadow-[0_8px_16px_rgba(31,27,77,0.22)]" style={{ background: PAPER, color: INK, transform: "rotate(0.4deg)" }}>
      <DrawingPin color={PINS[2]} className="absolute left-8 top-0 -translate-y-1/3" />
      <div className="flex min-w-[150px] flex-col">
        <b className="text-label">{t("favChainTitle", lang)}</b>
        <PayLine coins={150} chain lang={lang} />
        <button type="button" onClick={() => updateState((s) => takeChainDown(s))} className="min-h-11 self-start text-note font-extrabold text-[#C8322B] underline">
          {t("favTakeDown", lang)}
        </button>
      </div>
      <div className="min-w-0 flex-1">
        <ChainString chain={chain} lang={lang} />
      </div>
      <div className="flex w-[220px] flex-col">
        {at.stage === "ask" ? (
          <>
            <span className="text-note font-bold">{tf("favChainAsk", lang, { name: personName(at.person, lang) })}</span>
            <b className="text-speech leading-snug">{askLine(chain.ask, lang)}</b>
          </>
        ) : (
          <b className="text-speech leading-snug">{tf(at.stage === "give" ? "favChainGive" : at.stage === "back" ? "favChainBackTo" : "favChainNext", lang, { name: personName(at.person, lang) })}</b>
        )}
      </div>
    </div>
  );
}

// The corkboard on a computer (the Docket's Favours tab, wide): one board, the notes side by side, an empty space
// for each note still to come, the chain along the bottom and the tin in the corner.
// `tabs`: the board's tab keys, when the Docket draws them (it adds its letters, the owner, 2026-11-16).
export function FavoursDesk({ onClose, onDocket, lang, tabs = null }) {
  const state = useMinistryState();
  const f = favoursOf(state);
  const today = dayKey();
  const chain = useMemo(() => {
    if (!f.chain || f.chain.done) return null;
    const now = playerNow(state, today);
    return currentChain(state, { from: now.from, told: now.told });
  }, [state, f.chain, today]);
  const count = boardCount(state);
  const room = Math.max(0, MAX_PINNED - count);
  // The shared board (src/design/desk.jsx, C17), in favours' own cork, its brass hook and its oak frame.
  return (
    <DeskBoard
      onClose={onClose}
      title={t("favBoardTitle", lang)}
      lang={lang}
      testid="fav-desk"
      status={tf("favDeskCount", lang, { n: count })}
      tabs={
        tabs || <>
          <DeskTab selected={false} onClick={onDocket} testid="docket-tab-docket">
            {t("favTabDocket", lang)}
          </DeskTab>
          <DeskTab selected>{t("favBoardTitle", lang)}</DeskTab>
        </>
      }
      surfaceClassName="rounded-[16px]"
      surfaceStyle={{ background: `radial-gradient(circle at 20% 30%, #B98A55 0 1px, transparent 2px) 0 0/9px 9px, radial-gradient(circle at 70% 60%, #A87A47 0 1px, transparent 2px) 0 0/13px 13px, #C49764`, border: `14px solid ${CORK}`, boxShadow: "inset 0 2px 10px rgba(0,0,0,0.3), 0 20px 50px rgba(0,0,0,0.35)" }}
    >
      <div data-testid="fav-board" className="relative flex min-h-full flex-1 flex-col gap-6 px-8 pb-6 pt-9">
        <span aria-hidden="true" className="absolute left-1/2 top-1 h-3.5 w-8 -translate-x-1/2 rounded-b-full border-[3px] border-t-0 border-[#C9A227]" />
        {count === 0 ? (
          <p className="m-auto w-[min(460px,80%)] -rotate-1 bg-white px-6 py-6 text-center text-[26px] leading-snug" style={{ ...HAND, color: INK, fontWeight: 600 }}>
            {t("favEmpty", lang)}
          </p>
        ) : (
          <ul className="m-0 grid grid-cols-3 items-start gap-9 p-0">
            {f.pinned.map((pinned, i) => (
              <BoardNote key={pinned.id} pinned={pinned} i={i} lang={lang} />
            ))}
            {Array.from({ length: room }, (_, i) => (
              <li key={`room-${i}`} className="list-none">
                <div className="flex h-[190px] items-center justify-center rounded-md border-[3px] border-dashed px-6 text-center text-key leading-snug" style={{ ...HAND, color: PAPER, borderColor: "rgba(255,248,231,0.7)", fontWeight: 700, transform: `rotate(${i ? 1 : -1}deg)` }}>
                  {t("favRoomForMore", lang)}
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-auto flex items-end gap-6">
          <div className="min-w-0 flex-1">{chain && <ChainStrip chain={chain} lang={lang} />}</div>
          <div className="-rotate-3 [&_b]:text-head [&_b]:text-paper [&_span]:text-paper">
            <Tin count={Object.keys(f.done).length} lang={lang} />
          </div>
        </div>
      </div>
    </DeskBoard>
  );
}

// --- The Post Office's slip line ----------------------------------------------------------------------------------

export function PostOfficeFavours({ lang }) {
  const state = useMinistryState();
  if (!isPlaying(state) || !favoursOpen(state, dayKey())) return null;
  const n = boardCount(state);
  if (!n) return null;
  return (
    <p className="m-0 rounded-2xl bg-white px-3.5 py-2.5 text-[14px] font-extrabold shadow-lip" style={{ color: INK }} data-testid="fav-post-line">
      {tf("favPostSlip", lang, { n })}
    </p>
  );
}

// Where a pinned favour's person can be found to take it down: their building, for the pink dot (src/rpg/mount.js).
export function favourActivities(state, today) {
  if (!isPlaying(state) || !favoursOpen(state, today)) return [];
  return allOffers(state, today)
    .filter((o) => o.id.startsWith("fav-give|") && o.to.startsWith("keeper:"))
    .map((o) => ({ id: `favour|${o.id}`, place: o.to.slice("keeper:".length), kind: "quest" }));
}


// For scripted checks on a development server only (as window.ministryRides): the record, a day's favours, pinning.
if (import.meta.env?.DEV && devConsole()) {
  window.ministryFavours = { getState, updateState, favourOf, giversOn, pin, giveOver, preview: (shown) => setShown(shown), openFavours: () => import("@/rpg/ui/Docket").then((m) => m.openFavours()) };
}
