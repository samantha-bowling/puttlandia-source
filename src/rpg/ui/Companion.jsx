import { useEffect, useRef, useState } from "react";
import { Apple, Box, Carrot, Check, ChevronRight, Cookie, Droplets, Ear, Feather, Flower, Footprints, Hand, HandHeart, Heart, Leaf, Milk, PawPrint, Smile, Soup, Sparkles, Sprout, Star, Tag, Volleyball, Waves, Wheat, Wind, Worm, X } from "lucide-react";
import { Crest } from "@/components/game/post/paper";
import { Sheet } from "@/components/game/ui";
import { dayKey, formatDate } from "@/lib/clock";
import { reportFact } from "@/lib/facts";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { BOND_STEPS, CARE_WAYS, coatOf, kindOf, staysHome } from "@/rpg/companions/pool";
import { adopt, alongCompanion, care, caredToday, dealNames, newCompanionId, offerFor, setAlong, setTee, teeCompanion } from "@/rpg/companions/care";
import { trackOf } from "@/rpg/tracks";
import { getState, updateState } from "@/rpg/store";
import { useCardFocus } from "@/rpg/ui/focus";
import { progressOf } from "@/rpg/progress";
import { DeskCard, useWideScreen } from "@/design/desk";
import { COLOR } from "@/design/tokens";
import { AovCard } from "@/rpg/ui/Register";
import { everSettled, routineOf } from "@/rpg/companions/routine";
import { NECK_BOND_STEP, REGISTER_TAG, SLOTS, SLOT_UNLOCK, accessoryOf, fits, slotOpen, wear } from "@/rpg/companions/accessories";
import { opensAt } from "@/rpg/unlocks";
import { useHeld } from "@/rpg/ui/useHeld";
import { nameOf } from "@/rpg/companions/town-notice";
import { soundFX } from "@/lib/sound";
import { BUZZ, buzz } from "@/lib/haptics";

// The companion's screens at home (docs/rpg-design.md 12.2; the mockups of 2026-11-11, row 9 of the second round):
// Form C (the kind picked on the register, its coat, then a name on file, then the stamp), the care card (Feed, Brush,
// Play), a bond step's moment, and the companion's page. The garden draws the animals (src/game/home-companions.js);
// the rules are src/rpg/companions/care.js.

const asDate = (day) => new Date(`${day}T12:00:00Z`);
const capital = (text) => (text ? text[0].toUpperCase() + text.slice(1) : text);

// --- Words ---

// A name a newer copy dealt (not in this copy's NAMES) has no words here: the kind's own word stands in, never a raw
// key (review A9).
// A companion's name: one copy, in src/rpg/companions/town-notice.js (pure), shared with the townsfolk who greet it.
export { nameOf };
export function kindWords(entry, lang) {
  const kind = kindOf(entry.kind);
  const coat = coatOf(kind, entry.coat);
  return { kind: t(`compKind_${entry.kind}`, lang), coat: coat ? t(coat.word, lang) : "" };
}
export function sayOf(entry, mood, lang) {
  const kind = kindOf(entry.kind);
  return kind ? t(kind.voice[mood], lang) : "";
}
export function bondOf(ledger, id) {
  const track = trackOf(ledger, "bond", id);
  return { step: track.step, name: BOND_STEPS[track.step].name, trick: BOND_STEPS[track.step].trick };
}
export function tricksAt(step) {
  return BOND_STEPS.slice(1, step + 1).map((s) => s.trick);
}

// What the garden is handed to draw a companion (src/game/home-companions.js).
export function companionSpec(entry, extra = {}) {
  const kind = kindOf(entry.kind);
  if (!kind) return null;
  // A kind whose home is the pond swims there (the koi, step 6.10); one whose home is a fairy ring keeps to it by day.
  return { id: entry.id, kind: kind.id, asset: kind.asset, params: coatOf(kind, entry.coat)?.params || {}, size: kind.size, standIn: kind.standIn, ...(kind.home === "pond" ? { swim: true } : {}), ...(kind.home === "ring" ? { ring: true } : {}), ...extra };
}

// A gentle routine's flags for the garden (milestone 6, step 6.16): in its favourite time now, and settled today.
export function routineFlags(ledger, id, today, now = new Date()) {
  const routine = routineOf(ledger, id, today, now);
  return { inTime: routine.inTime, settled: routine.settled };
}

// Where the animal on offer stands on the lawn below the path's end: in the middle, under the frame (a kind picked on
// the register, or a tier's paper). The side places are the old dealt three's; kept so a list of three still lays out.
const OFFER_AT = [
  { x: -0.75, z: 1.0, heading: 0.25 },
  { x: 0.02, z: 1.1, heading: 0 },
  { x: 0.78, z: 1.0, heading: -0.25 },
];
export const OFFER_FRAME = { x: 0.02, z: 1.0 };
export const offerId = (n) => `offer-${n}`;
export function offerSpecs(offers) {
  // A swimmer is offered on the lawn in a fair's knotted bag of water, not in the pond.
  const bagged = (offer) => (kindOf(offer.kind)?.home === "pond" ? { swim: false, bag: true } : {});
  const at = (n) => (offers.length === 1 ? OFFER_AT[1] : OFFER_AT[n]);
  return offers.map((offer, n) => companionSpec({ id: offerId(n), kind: offer.kind, coat: offer.coat }, { ...at(n), ...bagged(offer) })).filter(Boolean);
}

function Hearts({ step, size = 18, className, lang }) {
  return (
    <span className={cn("inline-flex items-center gap-1", className)} role="img" aria-label={tf("compHearts", lang, { n: step + 1 })}>
      {BOND_STEPS.map((_, i) => (
        <Heart key={i} aria-hidden="true" size={size} strokeWidth={2.4} className={i <= step ? "fill-pop text-pop" : "text-pop/50"} />
      ))}
    </span>
  );
}

function FormHead({ section, household, lang }) {
  return (
    <header className="flex items-center gap-2.5 border-b-2 border-ink pb-2.5">
      <Crest />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="font-news text-label font-extrabold uppercase leading-tight tracking-[0.08em]">{t("compFormTitle", lang)}</span>
        <span className="font-news text-note italic">{section || household}</span>
      </div>
    </header>
  );
}

// --- Form C ---

// The form, docked over the garden, for the kind picked on the Register of Kinds (owner, 2026-11-19: a tap picks the
// kind; nothing is dealt). `kind` is its id and `tier` its schedule ("common" or "eccentric"); `seed` the player's own;
// `household` the player's name (or null). The form asks the coat (that animal waits in the garden, `onPreview(offer)`
// as the coat changes), then a name on file, then the stamp. `onSigned(id)` the moment the stamp comes down;
// `onIssued(id)` once its papers have been read; `onBack()` returns to the register; `onLater()` puts the form away (it
// keeps). `progress` is progressOf with the provinces in.
export function FormC({ state, seed, kind: kindId, onPreview, household, onSigned, onIssued, onLater, onBack, portrait, tier = "common", progress = null, lang }) {
  const kind = kindOf(kindId);
  // The keyboard lands on the form's main key when it opens; Escape puts it away (review 4).
  const ref = useRef(null);
  useCardFocus(ref, onLater);
  const [coat, setCoat] = useState(kind?.coats[0]?.id || null);
  const [stage, setStage] = useState("coat");
  const [name, setName] = useState(null);
  const [issued, setIssued] = useState(null); // the new companion's entry
  const chosen = offerFor(seed, kindId, coat, progress || progressOf(state));
  const taken = (state.companions?.list || []).map((c) => c.name);
  const names = chosen ? dealNames(seed, chosen, taken) : [];
  const offerKey = chosen ? `${chosen.kind}/${chosen.coat}` : "";

  useEffect(() => {
    if (chosen) onPreview?.(chosen);
  }, [offerKey]);
  useEffect(() => {
    if (stage === "name" && names.length && !names.includes(name)) setName(names[0]);
  }, [stage, names, name]);

  if (stage === "issued" && issued && tier === "eccentric") return <AovCard entry={issued} portrait={portrait} onGo={() => onIssued(issued.id)} lang={lang} />;
  if (stage === "issued" && issued) return <IssuedCard entry={issued} household={household} portrait={portrait} onGo={() => onIssued(issued.id)} lang={lang} />;
  if (!kind || !chosen) return null;
  const words = kindWords(chosen, lang);

  const sign = () => {
    const today = dayKey();
    const id = newCompanionId();
    const next = updateState((current) => adopt(current, { offer: chosen, name, id, today, seed, tier, progress }));
    const entry = (next.companions?.list || []).find((c) => c.id === id);
    if (!entry) return;
    onSigned?.(entry.id);
    setIssued(entry);
    setStage("issued");
  };

  return (
    <section ref={ref} data-testid="form-c" className="pointer-events-auto flex max-h-[62vh] w-full flex-col gap-3 overflow-y-auto rounded-paper bg-letter px-4 pb-4 pt-3.5 text-ink shadow-paper-lift">
      <FormHead section={tier === "eccentric" && stage === "coat" ? t("compSchedE", lang) : t(stage === "coat" ? "compFormSection1" : "compFormSection2", lang)} lang={lang} />
      {stage === "coat" && (
        <>
          <p className="font-news text-speech italic leading-snug text-dim">{t(chosen.line, lang)}</p>
          <ul className="flex flex-col gap-1" role="radiogroup" aria-label={t("compPaperCoat", lang)}>
            {kind.coats.map((c) => {
              const on = coat === c.id;
              return (
                <li key={c.id}>
                  <button type="button" role="radio" aria-checked={on} onClick={() => setCoat(c.id)} className={cn("flex min-h-12 w-full items-center gap-3 rounded-tile px-2.5 py-2 text-left", on && "bg-tint-butter")}>
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border-2 border-ink bg-white">{on && <Check aria-hidden="true" size={22} strokeWidth={3.2} className="text-turf-dark" />}</span>
                    <span className="font-news text-label font-bold leading-tight">{tf("compOfferName", lang, kindWords({ kind: kind.id, coat: c.id }, lang))}</span>
                  </button>
                </li>
              );
            })}
          </ul>
          <button type="button" onClick={onBack} className="min-h-11 self-center px-2 font-display text-read font-semibold underline decoration-2 underline-offset-4">
            {t("compRegisterBack", lang)}
          </button>
          <button type="button" data-autofocus onClick={() => setStage("name")} className="btn btn-primary mb-1">
            {t("compFormChoose", lang)}
          </button>
          <button type="button" onClick={onLater} className="min-h-11 self-center px-2 text-note font-bold text-dim underline underline-offset-2">
            {t("compFormLater", lang)}
          </button>
        </>
      )}
      {stage === "name" && (
        <>
          <p className="font-news text-speech leading-snug text-dim">{tf("compFormNames", lang, { a: tf("compFormA", lang, words) })}</p>
          <div className="flex flex-col gap-2" role="radiogroup" aria-label={t("compFormSection2", lang)}>
            {names.map((id) => (
              <button key={id} type="button" role="radio" aria-checked={name === id} onClick={() => setName(id)} className={cn("h-12 rounded-xl font-display text-key font-semibold", name === id ? "bg-ink text-paper shadow-lip" : "bg-white text-ink shadow-lip")}>
                {t(`compName_${id}`, lang)}
              </button>
            ))}
          </div>
          <button type="button" disabled={!name} onClick={sign} className="btn btn-primary mb-1">
            {name ? tf("compFormNameGo", lang, { name: t(`compName_${name}`, lang) }) : t("compFormChoose", lang)}
          </button>
          <button type="button" onClick={() => setStage("coat")} className="min-h-11 self-center px-2 text-note font-bold text-dim underline underline-offset-2">
            {t("compFormBackCoat", lang)}
          </button>
        </>
      )}
    </section>
  );
}

// The form, stamped: the companion's papers, with its portrait.
function IssuedCard({ entry, household, portrait, onGo, lang }) {
  const wide = useWideScreen();
  const name = nameOf(entry, lang);
  const w = kindWords(entry, lang);
  const [image, setImage] = useState(null);
  useEffect(() => {
    // The model may still be arriving: try again a few times.
    let tries = 0;
    let timer = 0;
    const take = () => {
      const url = portrait?.(entry.id);
      if (url) setImage(url);
      if (tries++ < 6) timer = setTimeout(take, 900);
    };
    timer = setTimeout(take, 500);
    return () => clearTimeout(timer);
  }, [entry.id, portrait]);
  const card = (
    <article data-testid="form-c-issued" className="relative flex -rotate-1 flex-col gap-3 rounded-paper bg-letter px-4 pb-4 pt-3.5 text-ink shadow-paper-lift">
      <FormHead household={household ? tf("compFormHousehold", lang, { name: household }) : null} section={household ? null : t("compFormSection2", lang)} lang={lang} />
      <div className="flex gap-3">
        {/* The stamp comes down across the photograph's corner, clear of the Clerk's handwriting (sweep polish). */}
        <span className="relative shrink-0">
          <span className="block h-28 w-24 overflow-hidden rounded-tile bg-tint-mint shadow-lip">
            {image && <img src={image} alt={tf("compPortrait", lang, { name })} className="h-full w-full object-cover" />}
          </span>
          <span aria-hidden="true" className="absolute -bottom-3 left-0.5 -rotate-12 animate-pop-in whitespace-nowrap rounded-tile border-[3px] border-pop-deep bg-letter/70 px-1.5 py-0.5 font-display text-note font-bold uppercase text-pop-deep">
            {t("compIssuedStamp", lang)}
          </span>
        </span>
        <dl className="grid flex-1 grid-cols-[auto_1fr] content-start gap-x-3 gap-y-0.5 font-news text-note">
          <dt className="italic text-dim">{t("compIssuedCompanion", lang)}</dt>
          <dd className="font-bold">{name}</dd>
          <dt className="italic text-dim">{t("compIssuedKind", lang)}</dt>
          <dd className="font-bold">{tf("compKindLine", lang, { kind: capital(w.kind), coat: w.coat })}</dd>
          <dt className="italic text-dim">{t("compIssuedIssued", lang)}</dt>
          <dd className="font-bold">{formatDate(asDate(entry.since), { day: "numeric", month: "short", year: "numeric" })}</dd>
          <dt className="italic text-dim">{t("compIssuedLives", lang)}</dt>
          <dd className="font-bold">Lane&apos;s End</dd>
        </dl>
      </div>
      <p className="pt-1 font-hand text-[26px] font-bold leading-[1.05] text-pen">
        {tf("compIssuedLine", lang, { name })}
        <span className="block pt-1 text-head">{t("compIssuedSign", lang)}</span>
      </p>
    </article>
  );
  const go = (
    <button type="button" data-autofocus onClick={onGo} className="btn btn-primary mb-1">
      {t("compIssuedGo", lang)}
    </button>
  );
  // On a computer (C17): the card on the left; who it is, and the one key, on the right. It closes only by its key.
  if (wide) {
    return (
      <DeskCard
        locked
        title={t("compFormSection2", lang)}
        lang={lang}
        testid="form-c-issued-desk"
        left={<div className="py-4">{card}</div>}
        right={
          // Over the scrim, with no surface of its own: white, as the board's header is.
          <div className="flex flex-1 flex-col justify-center gap-4 text-white">
            <h2 className="font-display text-page font-semibold leading-tight">{name}</h2>
            <p className="text-read font-bold leading-snug text-white/90">{tf("compIssuedNote", lang, { name })}</p>
            {go}
          </div>
        }
      />
    );
  }
  return (
    <div className="pointer-events-auto flex w-full flex-col gap-3">
      {card}
      <p className="rounded-card bg-paper px-4 py-3 text-read font-bold leading-snug shadow-lip">{tf("compIssuedNote", lang, { name })}</p>
      {go}
    </div>
  );
}

// --- The Register look (the owner, 2026-11-18: direction A) ---
// Every companion screen is an entry in the Register of Companions: letter paper, a clipped photograph, the entry's
// number in type, and the Ministry's stamps. The keys stay the game's own (docs/paper-look.md).

// The entry's number: the same for a companion on every device, from its id. Decoration only; nothing reads it.
export function registerNo(id) {
  let h = 7;
  for (const c of String(id || "")) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `C-${String(h % 10000).padStart(4, "0")}`;
}

const REF = "font-mono text-fine font-semibold uppercase leading-tight tracking-[0.08em] text-dim";
// The pen-and-stamp stripe along the top of an entry.
const STRIPE = { background: `repeating-linear-gradient(90deg, ${COLOR.pen} 0 18px, transparent 18px 26px, ${COLOR.popDeep} 26px 44px, transparent 44px 52px)` };
// Kraft card for a luggage tag, and its brown ink.
const KRAFT = "bg-[#E2C391] text-[#3B2410] [background-image:radial-gradient(rgba(120,80,30,.08)_1px,transparent_1px)] [background-size:6px_6px] [clip-path:polygon(14px_0,100%_0,100%_100%,14px_100%,0_50%)]";

// Its portrait from the garden; the model may still be arriving, so try again a few times.
function usePortrait(id, portrait, active = true) {
  const [image, setImage] = useState(null);
  useEffect(() => {
    setImage(active && id ? portrait?.(id) || null : null);
    if (!active || !id) return undefined;
    let tries = 0;
    let timer = 0;
    const take = () => {
      const url = portrait?.(id);
      if (url) return setImage(url);
      if (tries++ < 6) timer = setTimeout(take, 900);
      return undefined;
    };
    timer = setTimeout(take, 400);
    return () => clearTimeout(timer);
  }, [id, portrait, active]);
  return image;
}

// A photograph clipped to the entry.
function Photo({ image, name, big = false, className, lang }) {
  return (
    <span className={cn("relative block shrink-0 bg-tint-mint shadow-paper-low", big ? "h-28 w-24 -rotate-2 border-4 border-white roomy:h-[130px] roomy:w-28" : "h-14 w-12 -rotate-3 border-[3px] border-white roomy:h-[72px] roomy:w-16", className)}>
      {image && <img src={image} alt={tf("compPortrait", lang, { name })} className="h-full w-full object-cover object-[center_30%]" />}
      <span aria-hidden="true" className="absolute -top-2.5 left-[38%] h-[22px] w-2.5 rounded-md border-2 border-[#9AA0A6]" />
    </span>
  );
}

// A small rubber stamp in the Ministry's red.
function Stamp({ children, className }) {
  return <span className={cn("rounded border-2 border-pop-deep bg-white/85 px-1 font-mono text-fine font-bold uppercase leading-tight tracking-[0.08em] text-pop-deep", className)}>{children}</span>;
}

// --- Care ---

const WAY_ICON = { feed: Soup, brush: HandHeart, play: Volleyball };
const WAY_TINT = { feed: "bg-tint-butter", brush: "bg-tint-blush", play: "bg-tint-lilac" };
const CHOICE_ICON = {
  biscuit: Cookie, carrot: Carrot, sardine: Waves, cream: Milk, kibble: Soup, dandelion: Flower, apple: Apple, peas: Sprout, oats: Wheat, lettuce: Leaf, corn: Wheat, worm: Worm, seeds: Sprout,
  ears: Ear, tummy: Heart, back: Hand, chin: Smile, cheeks: Smile, neck: Feather, wings: Wind, tail: Feather, comb: Sparkles,
  fetch: Volleyball, tug: PawPrint, bubbles: Sparkles, string: PawPrint, box: Box, feather: Feather, tunnel: Box, chase: Footprints, hop: Flower, splash: Droplets, puddle: Droplets, parade: Footprints, scratch: Footprints, dustbath: Wind,
};
const CHOICE_TINT = ["bg-tint-butter", "bg-tint-blush", "bg-tint-sky"];


// The care card, docked over the garden while the companion stands by the citizen. `onReact(how)` for the garden;
// `onSay(mood)` for its bubble; `onPage()` opens its page; `onStep(step)` when the bond moves up a step.
export function CareCard({ entry, state, onClose, onReact, onFeed, onSay, onPage, onStep, portrait, lang }) {
  const today = dayKey();
  const done = caredToday(state, entry.id, today);
  const kind = kindOf(entry.kind);
  const [way, setWay] = useState(() => CARE_WAYS.find((w) => !done[w]) || null);
  const [said, setSaid] = useState(null);
  const bond = bondOf(state.ledger, entry.id);
  const name = nameOf(entry, lang);
  const all = CARE_WAYS.every((w) => done[w]);
  const image = usePortrait(entry.id, portrait);

  const give = (choice) => {
    const before = bondOf(getState().ledger, entry.id).step;
    let out = null;
    updateState((current) => {
      out = care(current, { id: entry.id, way, choice: choice.id, today });
      return out ? out.state : current;
    });
    if (!out) return;
    reportFact(out.fact.kind, out.fact.data);
    onReact(out.loved ? "loved" : "polite");
    // The garden draws the food for a swimmer (the koi's fish food on the water); for anyone else this does nothing.
    if (way === "feed") onFeed?.();
    onSay(out.loved ? "glad" : "polite");
    const key = `${out.loved ? "compLoved" : "compPolite"}_${entry.kind}_${way}`;
    setSaid(tf(key, lang, { name, thing: t(choice.thing, lang) }));
    setWay(null);
    const after = bondOf(getState().ledger, entry.id).step;
    if (after > before) setTimeout(() => onStep(after), out.loved ? 2600 : 1200);
  };

  return (
    <section data-testid="care-card" aria-label={name} className="pointer-events-auto flex w-full flex-col gap-3 rounded-sheet bg-paper px-4 pb-4 pt-3.5 shadow-sheet">
      <div className="flex items-start gap-2.5">
        <div className="relative grid min-w-0 flex-1 grid-cols-[48px_1fr] items-center gap-2 roomy:grid-cols-[64px_1fr] roomy:gap-3 overflow-hidden rounded-paper bg-letter px-3 pb-3 pt-3.5 shadow-paper">
          <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[5px] opacity-55" style={STRIPE} />
          <Photo image={image} name={name} lang={lang} />
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className={cn(REF, "truncate")}>{tf("compRegRef", lang, { ref: registerNo(entry.id) })}</span>
            <button type="button" onClick={onPage} aria-label={tf("compCareAbout", lang, { name })} className="flex min-h-11 max-w-full items-center gap-0.5 self-start font-display text-label font-bold leading-tight roomy:text-name">
              {/* The name is the card's hero: two lines before it is ever cut (sweep #11, "Ambassador ..." at 390px). */}
              <span className="line-clamp-2 min-w-0 break-words">{name}</span>
              <ChevronRight aria-hidden="true" size={20} strokeWidth={2.8} className="shrink-0" />
            </button>
            <span className="flex flex-wrap items-center gap-x-2">
              <Hearts step={bond.step} size={15} lang={lang} />
              <span className="font-news text-note italic text-dim">{t(bond.name, lang)}</span>
            </span>
          </div>
        </div>
        <button type="button" onClick={onClose} aria-label={t("compCareClose", lang)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-lip">
          <X aria-hidden="true" size={22} strokeWidth={2.8} />
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2.5" role="tablist" aria-label={name}>
        {CARE_WAYS.map((w) => {
          const Icon = WAY_ICON[w];
          return (
            <button
              key={w}
              type="button"
              role="tab"
              aria-selected={way === w}
              disabled={done[w]}
              aria-label={done[w] ? tf("compCareDone", lang, { way: t(`compWay_${w}`, lang) }) : t(`compWay_${w}`, lang)}
              onClick={() => {
                setWay(w);
                setSaid(null);
              }}
              className={cn("relative flex flex-col items-center gap-1 rounded-control bg-white px-1.5 pb-2 pt-2.5 shadow-lip disabled:cursor-default", way === w && "outline outline-[3px] outline-ink")}
            >
              <span className={cn("flex h-11 w-11 items-center justify-center rounded-full", WAY_TINT[w])}>
                <Icon aria-hidden="true" size={24} strokeWidth={2.4} />
              </span>
              <span className="text-read font-bold">{t(`compWay_${w}`, lang)}</span>
              {done[w] && (
                <Stamp className="absolute -right-1.5 top-1 rotate-[9deg]">
                  <span aria-hidden="true">{t("compDoneStamp", lang)}</span>
                </Stamp>
              )}
            </button>
          );
        })}
      </div>
      {way && !done[way] && (
        // The tin: what's in it today, round the ink rim and its gold band.
        <div className="flex flex-col gap-2.5 rounded-key px-4 pb-3.5 pt-4 [background:radial-gradient(circle_at_50%_30%,#FFFDF6_0_60%,#F3EDDC_100%)]" style={{ boxShadow: `inset 0 0 0 6px ${COLOR.ink}, inset 0 0 0 9px ${COLOR.gold}` }}>
          <p className="text-center font-news text-read italic">{t(`compAsk_${way}`, lang)}</p>
          <div className="grid grid-cols-3 gap-2">
            {kind.care[way].map((choice, i) => {
              const Icon = CHOICE_ICON[choice.id] || Star;
              return (
                <button key={choice.id} type="button" onClick={() => give(choice)} className="flex min-h-[92px] flex-col items-center justify-start gap-1 rounded-tile bg-white px-1 pb-2 pt-2 shadow-lip">
                  <span className={cn("flex h-10 w-10 items-center justify-center rounded-xl", CHOICE_TINT[i])}>
                    <Icon aria-hidden="true" size={22} strokeWidth={2.4} />
                  </span>
                  <span className="text-center text-note font-bold leading-tight">{t(choice.label, lang)}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {said && (
        <p role="status" className="rounded-tile bg-white px-4 py-3 text-read font-bold leading-snug shadow-lip">
          {said}
        </p>
      )}
      {all && !said && <p className="rounded-paper bg-letter px-4 py-3 font-news text-read italic leading-snug text-dim shadow-paper">{tf("compCareAllDone", lang, { name })}</p>}
    </section>
  );
}

// A bond step: the Register's amendment, the new step stamped on it, and the trick it teaches. "Show me" performs it.
export function BondMoment({ entry, step, onShow, onClose, lang }) {
  const name = nameOf(entry, lang);
  const at = BOND_STEPS[step];
  const card = useRef(null);
  useCardFocus(card, onClose);
  return (
    <div ref={card} className="pointer-events-auto flex w-full animate-pop-in flex-col gap-3">
      <section role="dialog" aria-label={t(at.name, lang)} data-testid="bond-moment" className="flex flex-col gap-3 rounded-sheet bg-paper p-4 shadow-sheet">
        <div className="relative flex flex-col items-center gap-2 overflow-hidden rounded-paper bg-letter px-3.5 pb-3.5 pt-3.5 text-center shadow-paper">
          <header className="flex w-full items-baseline justify-between gap-2 border-b-2 border-ink pb-1.5">
            <span className="font-news text-label font-bold">{t("compAmendTitle", lang)}</span>
            <span className={REF}>{registerNo(entry.id)}</span>
          </header>
          <span className={REF}>{tf("compBondEyebrow", lang, { name })}</span>
          <Hearts step={step} size={26} lang={lang} />
          <h2 className="-rotate-6 rounded-lg border-4 border-double border-pop-deep bg-white/60 px-3.5 py-1 font-mono text-head font-bold uppercase leading-tight tracking-[0.12em] text-pop-deep">{t(at.name, lang)}</h2>
          <p className="font-news text-read italic leading-snug text-dim">{tf(at.line, lang, { name })}</p>
        </div>
        {at.trick && (
          <div className="flex items-center gap-2.5 rounded-tile bg-white px-3 py-2.5 shadow-lip">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-tint-lilac">
              <Star aria-hidden="true" size={18} strokeWidth={2.6} />
            </span>
            <span className="flex flex-col">
              <span className={REF}>{t("compBondTrickEndorsed", lang)}</span>
              <span className="text-key font-bold leading-tight">{t(`compTrick_${at.trick}`, lang)}</span>
            </span>
          </div>
        )}
        {step === NECK_BOND_STEP && fits(REGISTER_TAG, entry.kind) && (
          <div className="flex items-center gap-2.5 rounded-tile bg-white px-3 py-2.5 shadow-lip">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-tint-lilac">
              <Tag aria-hidden="true" size={18} strokeWidth={2.6} />
            </span>
            <span className="flex flex-col">
              <span className={REF}>{t("compBondIssued", lang)}</span>
              <span className="text-key font-bold leading-tight">{t("compAccRegisterTag", lang)}</span>
            </span>
          </div>
        )}
        {at.trick && (
          <button type="button" data-autofocus onClick={() => onShow(at.trick)} className="btn btn-primary">
            {t("compBondShow", lang)}
          </button>
        )}
        <button type="button" data-autofocus={at.trick ? undefined : true} onClick={onClose} className="btn btn-secondary mb-1">
          {t("compBondLovely", lang)}
        </button>
      </section>
    </div>
  );
}

// The companion's page: its entry in the Register (portrait, who it is, its bond, the tricks endorsed, tap one to see
// it, and the Clerk's line for the step), its fittings, its standing instructions, and the keys.
// `onAdopt`: "Adopt another" at the page's foot, opening Form C's register (milestone 6, step 6.14), when there is room.
export function CompanionPage({ entry, state, open, onClose, onCare, onTrick, onAdopt = null, portrait, lang }) {
  const wide = useWideScreen();
  const image = usePortrait(entry?.id, portrait, open);
  if (!entry) return null;
  const name = nameOf(entry, lang);
  const w = kindWords(entry, lang);
  const bond = bondOf(state.ledger, entry.id);
  const tricks = tricksAt(bond.step);
  const field = (label, value) => (
    <>
      <dt className={cn(REF, "pt-0.5")}>{label}</dt>
      <dd className="min-w-0 border-b border-dotted border-dash font-bold [overflow-wrap:anywhere]">{value}</dd>
    </>
  );
  const entryCard = (
    <article data-testid="companion-page" className={cn("relative flex flex-col gap-3 rounded-paper bg-letter p-3.5 text-ink shadow-paper", wide && "h-full")}>
      <header className="flex items-baseline justify-between gap-2 border-b-2 border-ink pb-1.5">
        <span className="font-news text-label font-bold tracking-[0.02em]">{t("compRegTitle", lang)}</span>
        <span className={REF}>{registerNo(entry.id)}</span>
      </header>
      <div className={cn("grid gap-3", wide ? "grid-cols-[170px_1fr] gap-4" : "grid-cols-[96px_1fr] roomy:grid-cols-[112px_1fr]")}>
        <Photo image={image} name={name} big lang={lang} className={wide ? "h-[196px] w-[170px]" : undefined} />
        <div className="flex min-w-0 flex-col gap-1.5">
          <h2 className="hyphens-auto font-display text-name font-bold leading-tight [overflow-wrap:anywhere] roomy:text-page">{name}</h2>
          <dl className="grid grid-cols-[auto_1fr] content-start gap-x-2 gap-y-1 text-note">
            {field(t("compIssuedKind", lang), capital(w.kind))}
            {field(t("compRegCoat", lang), capital(w.coat))}
            {field(t("compIssuedIssued", lang), formatDate(asDate(entry.since), { day: "numeric", month: "short", year: "numeric" }))}
            {field(t("compIssuedLives", lang), t("compRegLivesAt", lang))}
          </dl>
          <span className="flex flex-wrap items-center gap-x-2">
            <Hearts step={bond.step} size={15} lang={lang} />
            <span className="font-news text-note italic text-dim">{t(bond.name, lang)}</span>
          </span>
        </div>
      </div>
      <section className="flex flex-col gap-1" aria-label={t("compRegTricks", lang)}>
        <h3 className={REF}>{t("compRegTricks", lang)}</h3>
        {tricks.map((trick) => (
          <button key={trick} type="button" onClick={() => onTrick(trick)} className="flex min-h-11 items-center justify-between gap-2 border-b border-dash text-left text-read font-bold">
            {t(`compTrick_${trick}`, lang)}
            <Stamp className="border-0 bg-transparent px-0 font-semibold">
              <span aria-hidden="true">{t("compRegEndorsed", lang)}</span>
            </Stamp>
          </button>
        ))}
        {bond.step < BOND_STEPS.length - 1 && <p className="pt-0.5 font-news text-note italic text-dim">{t(tricks.length ? "compPageMoreTricks" : "compPageNoTricks", lang)}</p>}
      </section>
      <p className="font-hand text-head leading-none text-pen">
        {tf(`compBondLine_${bond.step}`, lang, { name })}
        <span className="block pt-1 text-right text-lg">{t("compRegSigned", lang)}</span>
      </p>
      {/* A gentle routine: one more line in the Clerk's hand once it has been settled (it never names the hour). */}
      {everSettled(state.ledger, entry.id) && (
        <p data-testid="companion-routine" className="font-hand text-head leading-none text-pen">
          {tf("compRoutine", lang, { name })}
        </p>
      )}
    </article>
  );
  const rest = (
    <>
      <WornTags key={entry.id} entry={entry} state={state} name={name} lang={lang} />
      <section className="flex flex-col rounded-tile bg-white px-3.5 py-1 shadow-lip" aria-label={t("compRegStanding", lang)}>
        {staysHome(entry.kind) ? (
          // The water's kinds stay at home (owner, 2026-11-30): no switches, a line saying so.
          <p data-testid="companion-stays-home" className="flex min-h-12 items-center py-2.5 text-note font-semibold leading-snug text-dim">
            {tf("compStaysHome", lang, { name })}
          </p>
        ) : (
          <>
            <AlongSwitch entry={entry} state={state} name={name} lang={lang} />
            <TeeSwitch entry={entry} state={state} name={name} lang={lang} />
          </>
        )}
      </section>
    </>
  );
  const keys = (
    <>
      <button type="button" data-autofocus onClick={onCare} className="btn btn-primary mb-2">
        {tf("compPageCare", lang, { name })}
      </button>
      {onAdopt && (
        <button type="button" data-testid="adopt-another" onClick={onAdopt} className="mb-2 self-center text-read font-bold underline decoration-2 underline-offset-4">
          {t("compAdoptAnother", lang)}
        </button>
      )}
    </>
  );
  // On a computer (C17): a landscape card on the page's own paper, the entry on the left, the fittings, the standing
  // instructions and the keys on the right. A phone keeps its sheet.
  if (wide) {
    return (
      <DeskCard
        open={open}
        onClose={onClose}
        title={name}
        lang={lang}
        testid="companion-page-desk"
        surfaceClassName="bg-paper"
        left={entryCard}
        right={
          <div className="flex flex-1 flex-col gap-3.5 pr-14">
            {rest}
            <div className="mt-auto flex flex-col">{keys}</div>
          </div>
        }
      />
    );
  }
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()} title={name} hideTitle lang={lang} className="gap-3.5">
      {entryCard}
      {rest}
      {keys}
    </Sheet>
  );
}

// What it wears (milestone 6, step 6.15): each slot a luggage tag tied to the entry. A shut slot shows its outline and
// the bond step that opens it (its name, never a number); an open one, what it wears or "Nothing yet", tapped to
// choose from what the player holds that fits. Never better or worse: it changes nothing a companion does.
function WornTags({ entry, state, name, lang }) {
  const wide = useWideScreen();
  const { held, progress } = useHeld(state);
  const [choosing, setChoosing] = useState(null);
  const tags = useRef({});
  // Closing hands focus back to the tag it was opened from.
  const done = () => {
    const slot = choosing;
    setChoosing(null);
    requestAnimationFrame(() => tags.current[slot]?.focus());
  };
  return (
    <section className="flex flex-col gap-2" data-testid="companion-worn">
      <div className="grid grid-cols-2 gap-2.5">
        {SLOTS.map((slot) => {
          const open = slotOpen(slot, entry.id, progress);
          const worn = entry.worn?.[slot] || "";
          const thing = held.find((h) => h.id === worn);
          const step = BOND_STEPS[opensAt(`accessory:${SLOT_UNLOCK[slot]}:${entry.id}`)?.step || 0];
          return (
            <button
              key={slot}
              type="button"
              disabled={!open}
              ref={(el) => {
                tags.current[slot] = el;
              }}
              aria-haspopup={wide ? undefined : "dialog"}
              aria-expanded={choosing === slot}
              onClick={() => (wide && choosing === slot ? done() : setChoosing(slot))}
              className={cn("relative flex min-h-[76px] flex-col items-start justify-center gap-0.5 rounded py-2.5 pl-[26px] pr-2.5 text-left text-note drop-shadow-[0_3px_4px_rgba(31,27,77,0.18)]", KRAFT)}
            >
              {/* The tag's string hole, and a dashed edge while it holds nothing. */}
              <span aria-hidden="true" className="absolute left-3 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-paper shadow-[inset_0_0_0_2px_#8A6316]" />
              {(!open || !thing) && <span aria-hidden="true" className="pointer-events-none absolute inset-[5px] left-[18px] rounded-sm border-2 border-dashed border-[#3B2410]/45" />}
              <span className="font-bold leading-tight">{t(`compAccSlot_${slot}`, lang)}</span>
              <span className="leading-tight">
                {!open ? tf("compAccLocked", lang, { step: t(step.name, lang) }) : thing ? <Worn thing={thing} lang={lang} /> : t("compAccEmpty", lang)}
              </span>
              {open && thing && <span className="font-hand text-lg leading-none text-pen">{tf("compAccTag", lang, { name })}</span>}
            </button>
          );
        })}
      </div>
      <WornChooser key={choosing || "shut"} entry={entry} name={name} slot={choosing} held={held} progress={progress} onDone={done} inline={wide} lang={lang} />
    </section>
  );
}

// A bought one (src/rpg/home-shop.js) goes by the name it sold under.
const heldName = (h, lang) => (h.register ? t("compAccRegisterTag", lang) : h.province ? tf("compAccScarfOf", lang, { province: h.name || h.province }) : h.look && h.name ? h.name : t(`compAcc_${h.accessory}`, lang));

function Swatch({ colours }) {
  if (!colours?.length) return null;
  const band = 26 / colours.length;
  const stops = colours.map((c, i) => `${c} ${i * band}px ${(i + 1) * band}px`).join(", ");
  return <span aria-hidden="true" className="mr-1.5 inline-block h-3 w-[26px] rounded-sm align-[-1px]" style={{ background: `linear-gradient(90deg, ${stops})` }} />;
}

function Worn({ thing, lang }) {
  return (
    <>
      <Swatch colours={thing.colours} />
      {heldName(thing, lang)}
    </>
  );
}

// Choosing what to wear: a sheet of the tags the player holds that fit, one ticked; "Put it on" fits it.
// On a computer it opens in place, under the tags, on the desk card's right; a phone has its own sheet.
function WornChooser({ entry, name, slot, held, progress, onDone, inline = false, lang }) {
  const choices = slot ? held.filter((h) => accessoryOf(h.accessory)?.slot === slot && fits(h, entry.kind)) : [];
  const worn = slot ? entry.worn?.[slot] || null : null;
  // Keyed by its slot, so the pick starts afresh each time it opens, ticked before the sheet sends focus to it.
  const [pick, setPick] = useState(() => (choices.some((h) => h.id === worn) ? worn : choices[0]?.id || null));
  const head = useRef(null);
  useEffect(() => {
    if (inline && slot) head.current?.focus();
  }, [inline, slot]);
  const put = (heldId) => {
    updateState((current) => wear(current, { companionId: entry.id, slot, heldId, held, progress }));
    if (heldId) {
      soundFX.playPaper("rustle");
      buzz(BUZZ.tag);
    }
    onDone();
  };
  const label = slot ? t(`compAccSlot_${slot}`, lang) : "";
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col">
          <span className={REF}>{tf("compFitFor", lang, { name })}</span>
          <h2 ref={head} tabIndex={-1} className="font-display text-head font-bold leading-tight focus:outline-none">
            {label}
          </h2>
        </div>
        <button type="button" data-autofocus={choices.length ? undefined : true} onClick={onDone} aria-label={t("close", lang)} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white shadow-lip">
          <X aria-hidden="true" size={22} strokeWidth={2.8} />
        </button>
      </div>
      {choices.length > 0 && (
        <div role="radiogroup" aria-label={label} className="flex flex-col gap-2">
          {choices.map((h) => (
            <button key={h.id} type="button" role="radio" aria-checked={pick === h.id} data-autofocus={pick === h.id ? true : undefined} onClick={() => setPick(h.id)} className={cn("relative flex min-h-14 flex-col items-start justify-center rounded py-2.5 pl-[26px] pr-10 text-left text-note drop-shadow-[0_3px_4px_rgba(31,27,77,0.18)]", KRAFT)}>
              <span aria-hidden="true" className="absolute left-3 top-1/2 h-2 w-2 -translate-y-1/2 rounded-full bg-paper shadow-[inset_0_0_0_2px_#8A6316]" />
              <span className="font-bold leading-tight">
                <Worn thing={h} lang={lang} />
              </span>
              {h.province && <span className="leading-tight">{tf("compFitEarned", lang, { province: h.name || h.province })}</span>}
              {h.register && <span className="leading-tight">{t("compFitRegister", lang)}</span>}
              {pick === h.id && <Check aria-hidden="true" size={22} strokeWidth={3.2} className="absolute right-3 top-1/2 -translate-y-1/2" />}
            </button>
          ))}
        </div>
      )}
      {choices.length === 0 && <p className="font-news text-read italic leading-snug text-dim">{t("compAccNoneHeld", lang)}</p>}
      {choices.length > 0 && (
        <button type="button" disabled={!pick || pick === worn} onClick={() => put(pick)} className="btn btn-primary disabled:opacity-50">
          {t("compFitPut", lang)}
        </button>
      )}
      {worn && (
        <button type="button" onClick={() => put(null)} className="btn btn-secondary mb-1">
          {t("compAccTakeOff", lang)}
        </button>
      )}
    </>
  );
  if (inline) {
    return slot ? (
      <section role="group" aria-label={label} data-testid="companion-fittings" className="flex flex-col gap-3 rounded-tile bg-white p-3.5 shadow-lip">
        {body}
      </section>
    ) : null;
  }
  return (
    <Sheet open={!!slot} onOpenChange={(next) => !next && onDone()} title={label} hideTitle lang={lang} className="gap-3">
      <div data-testid="companion-fittings" className="contents">
        {body}
      </div>
    </Sheet>
  );
}

// A standing instruction: a switch row on the page's white card.
function SwitchRow({ on, onFlip, testid, label, note, last = false }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onFlip} data-testid={testid} className={cn("flex min-h-12 items-center justify-between gap-3 py-2.5 text-left", !last && "border-b border-tint-sand")}>
      <span className="flex min-w-0 flex-col">
        <span className="text-read font-bold leading-tight">{label}</span>
        <span className="text-note font-semibold leading-snug text-dim">{note}</span>
      </span>
      <span aria-hidden="true" className={cn("relative h-[30px] w-[52px] shrink-0 rounded-full transition-colors", on ? "bg-turf-dark" : "bg-switch-off")}>
        <span className={cn("absolute top-[3px] h-6 w-6 rounded-full bg-white transition-transform motion-reduce:transition-none", on ? "translate-x-[25px]" : "translate-x-[3px]")} />
      </span>
    </button>
  );
}

// "Comes along" (milestone 3, step 3.5; the canvas, AlongSwitch): off by default, one companion at a time. It rides in
// the car's passenger seat on the map and trots at the citizen's heels in town and the districts.
function AlongSwitch({ entry, state, name, lang }) {
  const on = alongCompanion(state)?.id === entry.id;
  const flip = () => updateState((current) => setAlong(current, entry.id, alongCompanion(current)?.id !== entry.id));
  return <SwitchRow on={on} onFlip={flip} testid="companion-along" label={t("compAlong", lang)} note={tf("compAlongNote", lang, { name })} />;
}

// "Sits by the tee" (milestone 6, step 6.17): off by default, one companion at a time. It watches from the grass
// beside the tee; nothing on the hole changes.
function TeeSwitch({ entry, state, name, lang }) {
  const on = teeCompanion(state)?.id === entry.id;
  const flip = () => updateState((current) => setTee(current, entry.id, teeCompanion(current)?.id !== entry.id));
  return <SwitchRow on={on} onFlip={flip} testid="companion-tee" label={t("compTee", lang)} note={tf("compTeeNote", lang, { name })} last />;
}
