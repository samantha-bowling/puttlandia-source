import { getSave } from "@/lib/player-store";
import { papersOf } from "@/lib/papers";
// Companions beyond Common (docs/design/m6-companions-conversations-desk.md 1.1 to 1.9, milestone 6 step 6.9): Form
// C's Register of Kinds, and each tier's own paper.
//
// - The register: one page in front of Form C, a schedule a row of plates. An open plate is the animal; a shut one a
//   pale silhouette on a blank plate with a slip ("Opens at Grade 5"), read from the Unlocks table, never written here.
//   A province not yet visited is not listed; a fantasy kind is never shown before it is earned.
// - A tap on an open Common or Eccentric plate picks that kind (owner, 2026-11-19): Form C (Companion.jsx) then asks
//   only its coat and its name, with that animal waiting in the garden. These kinds can be adopted as often as the
//   player likes (M6 1.4), so a plate with one at home says so and stays open. Eccentric's papers come back as the
//   show's entry card, "Any Other Variety", with the rosette pinned on.
// - Provincial (a pedigree certificate), Royal (a Royal Warrant, a choice of two) and fantasy (Letters Patent) are one
//   of each kind per household, on their own paper: the kind (a choice of two for Royal), a coat, a name.
//
// How each paper first arrives (the delegate's letter and the crate at the gate, the Clerk's reading at the Records
// Office, the teacup on the shelf) is the paper's way in, built when the first kind of that tier joins the pool
// (step 6.10). Until then a tier opens from the register.
import { useEffect, useMemo, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Crest } from "@/components/game/post/paper";
import { dayKey } from "@/lib/clock";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { soundFX } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { worldState } from "@/lib/world";
import { useWorldProgress } from "@/lib/world-store";
import { SEEN_TIERS, adopt, dealNames, newCompanionId, registerOf, seenMark } from "@/rpg/companions/care";
import { hasStory, markStory } from "@/lib/ledger";
import { coatOf, kindOf } from "@/rpg/companions/pool";
import { progressOf } from "@/rpg/progress";
import { provincesOf } from "@/rpg/provinces";
import { updateState } from "@/rpg/store";
import { opensAt } from "@/rpg/unlocks";
import { STANDING_STEPS } from "@/rpg/standing";
import { kindWords, nameOf } from "@/rpg/ui/Companion";
import { Certificate, PatentScroll, PendantSeal } from "@/rpg/ui/Certificate";
import { DeskBoard, DeskCard, useWideScreen } from "@/design/desk";
import { useCardFocus } from "@/rpg/ui/focus";
import { COLOR } from "@/design/tokens";

// The player's progress with the provinces in (Standing), the provinces themselves, and those visited (a hole played).
export function useCompanionProgress(state) {
  const world = useWorldProgress();
  const provinces = useMemo(() => {
    try {
      return provincesOf(worldState(world, { papers: papersOf(getSave()) }));
    } catch {
      return [];
    }
  }, [world]);
  return useMemo(() => {
    const progress = progressOf(state, { provinces });
    return { progress, provinces, visited: provinces.filter((p) => p.provinceStars > 0).map((p) => p.id) };
  }, [state, provinces]);
}


const SCHEDULE_TITLE = { A: "compSchedA", E: "compSchedE", P: "compSchedP", R: "compSchedR", F: "compSchedF" };
const heroOf = (kindId) => `https://polyfork.dev/files/${kindOf(kindId)?.asset}/renders/hero.png`;

// What a shut plate's slip says, from the Unlocks table: a grade (or a champion beaten), or the province's Freeholder
// step.
export function opensLine(unlockId, { provinces = [], lang }) {
  const at = opensAt(unlockId);
  if (!at) return "";
  // Royal also opens with a champion beaten (milestone 7, R7): the slip says both ways.
  if (at.track === "grade") return tf(at.or?.champions ? "chdOpensGradeOrChampion" : "compOpensGrade", lang, { n: at.step });
  if (at.track === "standing") {
    const province = provinces.find((p) => p.id === at.key);
    return STANDING_STEPS[at.step] === "freeholder" ? tf("compOpensFreeholder", lang, { province: province?.name || at.key }) : "";
  }
  return "";
}

// The household's line on a plate: who of that kind is at home. On the plate itself, short enough for its two lines
// ("In your household", or how many); `full` names them, for the plate's label and the status line.
export function householdLine(plate, lang, { full = false } = {}) {
  const home = plate.held ? [plate.held] : plate.household || [];
  if (!home.length) return "";
  if (full) return tf("compInHousehold", lang, { name: home.map((entry) => nameOf(entry, lang)).join(", ") });
  return home.length === 1 ? t("compInHouseholdHere", lang) : tf("compInHouseholdMany", lang, { n: home.length });
}

// The register. `onPick(tier, kind)` for a Common or Eccentric plate (Form C, that kind); `onPaper(tier, kinds)` for
// one on its own paper.
export function Register({ state, progress, provinces, visited, onPick, onPaper, onLater, lang }) {
  const wide = useWideScreen();
  // On a phone the keyboard lands on the register when it opens; Escape puts it away (review 4). The desk board has its own.
  const ref = useRef(null);
  useCardFocus(ref, onLater, !wide);
  const schedules = registerOf(state, progress, { visited });
  const [said, setSaid] = useState("");
  // Seen: a newly open tier's pink dot at the gate goes once its plates have been on the register (step 6.10).
  const seen = schedules
    .filter((schedule) => SEEN_TIERS.includes(schedule.tier) && schedule.plates.some((plate) => plate.open))
    .map((schedule) => schedule.tier)
    .join(",");
  useEffect(() => {
    if (!seen) return;
    updateState((current) => seen.split(",").reduce((next, tier) => (hasStory(next.ledger, seenMark(tier)) ? next : { ...next, ledger: markStory(next.ledger, seenMark(tier)) }), current));
  }, [seen]);
  const scheduleRows = (cols) => (
    <>
      {schedules.map((schedule) => (
        <div key={schedule.id} className="flex flex-col gap-1.5">
          <h3 className="font-news text-read font-bold">{t(SCHEDULE_TITLE[schedule.id], lang)}</h3>
          <ul className={cn("grid gap-2", cols)}>
            {schedule.plates.map((plate) => {
              const w = kindWords({ kind: plate.kind }, lang);
              const onForm = schedule.tier === "common" || schedule.tier === "eccentric";
              const free = plate.open && !plate.held;
              const slip = !plate.open ? opensLine(plate.opensAt, { provinces, lang }) : householdLine(plate, lang);
              const heard = !plate.open ? slip : householdLine(plate, lang, { full: true });
              const go = () => {
                if (!plate.open) return setSaid(`${capital(w.kind)}. ${slip}`);
                if (plate.held) return setSaid(heard);
                if (onForm) return onPick(schedule.tier, plate.kind);
                const kinds = schedule.tier === "royal" ? schedule.plates.filter((p) => p.open && !p.held).map((p) => p.kind) : [plate.kind];
                return onPaper(schedule.tier, kinds);
              };
              return (
                <li key={plate.kind}>
                  <button
                    type="button"
                    onClick={go}
                    aria-label={`${t(SCHEDULE_TITLE[schedule.id], lang)}: ${w.kind}${heard ? `. ${heard}` : ""}`}
                    className={cn("relative flex min-h-28 w-full flex-col items-center justify-end overflow-hidden rounded-tile border-2 bg-[#FBF6E8] px-1 pb-1", slip && "pt-12", free ? "border-[#6B4A2B]" : "border-dashed border-[#6B4A2B]/40")}
                  >
                    {/* The photo corners. */}
                    <span aria-hidden="true" className="absolute left-0 top-0 h-3 w-3 border-l-2 border-t-2 border-[#6B4A2B]/50" />
                    <span aria-hidden="true" className="absolute right-0 top-0 h-3 w-3 border-r-2 border-t-2 border-[#6B4A2B]/50" />
                    <img src={heroOf(plate.kind)} alt="" loading="lazy" className={cn("absolute inset-x-1 top-1 w-[calc(100%-0.5rem)] object-contain", slip ? "h-11" : "h-14", !plate.open && "opacity-25 mix-blend-multiply [filter:grayscale(1)_contrast(0.5)_brightness(1.35)]")} onError={(event) => (event.currentTarget.style.visibility = "hidden")} />
                    <span className="relative font-news text-fine font-bold capitalize leading-tight">{w.kind}</span>
                    {/* The whole slip, never clipped: the plate grows below the (smaller) photo, and the row grows with it, so
                        "Opens at Grade 15, or with a champion beaten" reads in full on a 320px phone (merged-tracks review). */}
                    {slip && <span className="relative max-w-full text-center font-hand text-read leading-[0.95]">{slip}</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </>
  );
  const status = (
    <p role="status" aria-live="polite" className="min-h-5 font-hand text-lg leading-tight">
      {said}
    </p>
  );
  // On a computer (C17): one wide board, the register's own newsprint, its schedules as rows of plates side by side.
  if (wide) {
    const kinds = schedules.reduce((n, schedule) => n + schedule.plates.length, 0);
    return (
      <DeskBoard
        onClose={onLater}
        title={t("compRegisterTitle", lang)}
        status={tf("compRegisterCount", lang, { n: kinds })}
        lang={lang}
        testid="register-desk"
        surfaceClassName="bg-news text-[#6B4A2B]"
      >
        <div data-testid="register" className="flex flex-col gap-4 px-8 pb-6 pt-5">
          <header className="flex items-center gap-2.5 border-b-2 border-[#6B4A2B] pb-2.5">
            <Crest />
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="font-news text-label font-extrabold uppercase leading-tight tracking-[0.08em]">{t("compRegisterTitle", lang)}</span>
              <span className="font-news text-note italic">{t("compRegisterSub", lang)}</span>
            </div>
          </header>
          {scheduleRows("grid-cols-6")}
          {status}
        </div>
      </DeskBoard>
    );
  }
  return (
    <section ref={ref} data-testid="register" className="pointer-events-auto flex max-h-[62vh] w-full flex-col gap-3 overflow-y-auto rounded-paper bg-news px-4 pb-4 pt-3.5 text-[#6B4A2B] shadow-paper-lift">
      <header className="flex items-center gap-2.5 border-b-2 border-[#6B4A2B] pb-2.5">
        <Crest />
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 className="font-news text-label font-extrabold uppercase leading-tight tracking-[0.08em]">{t("compRegisterTitle", lang)}</h2>
          <span className="font-news text-note italic">{t("compRegisterSub", lang)}</span>
        </div>
      </header>
      {scheduleRows("grid-cols-3")}
      {status}
      <button type="button" onClick={onLater} className="self-center text-note font-bold underline underline-offset-2">
        {t("compFormLater", lang)}
      </button>
    </section>
  );
}

const capital = (text) => String(text || "").replace(/^./, (c) => c.toUpperCase());

// --- Eccentric: the show's entry card, Class 14, with the rosette pinned on ---

export function AovCard({ entry, portrait, onGo, lang }) {
  const wide = useWideScreen();
  const kind = kindOf(entry.kind);
  const name = nameOf(entry, lang);
  const w = kindWords(entry, lang);
  const image = usePortrait(entry.id, portrait);
  useEffect(() => {
    soundFX.playPaper("bow");
    buzz(BUZZ.tag);
  }, []);
  const card = (
    <article data-testid="aov-card" className="relative flex rotate-1 flex-col gap-2 rounded-paper bg-[#E4DCC6] px-4 pb-9 pt-5 text-ink shadow-paper-lift">
      <span aria-hidden="true" className="absolute left-1/2 top-2 h-3 w-3 -translate-x-1/2 rounded-full border-2 border-ink/50 bg-paper" />
      <p className="text-center font-mono text-note font-bold tracking-[0.12em]">{tf("compAovEntry", lang, { n: entryNumber(entry.id) })}</p>
      <h2 className="text-center font-news text-key font-bold">{t("compAovCard", lang)}</h2>
      <div className="flex items-center gap-3">
        <span className="h-24 w-20 shrink-0 overflow-hidden rounded-tile bg-paper shadow-lip">{image && <img src={image} alt={tf("compPortrait", lang, { name })} className="h-full w-full object-cover" />}</span>
        <dl className="grid flex-1 grid-cols-[auto_1fr] content-start gap-x-3 gap-y-0.5 font-news text-note">
          <dt className="italic text-dim">{t("compIssuedCompanion", lang)}</dt>
          <dd className="font-bold">{name}</dd>
          <dt className="italic text-dim">{t("compIssuedKind", lang)}</dt>
          <dd className="font-bold">{tf("compKindLine", lang, { kind: capital(w.kind), coat: w.coat })}</dd>
        </dl>
      </div>
      {kind?.steward && <p className="pr-20 font-hand text-head font-bold leading-tight text-pen">{t(kind.steward, lang)}</p>}
      <Rosette label={t("compAovCommended", lang)} />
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
        title={t("compAovCard", lang)}
        lang={lang}
        testid="aov-card-desk"
        left={<div className="py-4">{card}</div>}
        right={
          // Over the scrim, with no surface of its own: white, as the board's header is.
          <div className="flex flex-1 flex-col justify-center gap-4 text-white">
            <h2 className="font-display text-page font-semibold leading-tight">{name}</h2>
            <p className="text-read font-bold text-white/85">{tf("compKindLine", lang, { kind: capital(w.kind), coat: w.coat })}</p>
            {go}
          </div>
        }
      />
    );
  }
  return (
    <div className="pointer-events-auto flex w-full flex-col gap-3">
      {card}
      {go}
    </div>
  );
}

// "Highly Commended": a lilac rosette with a mint centre, pinned on (step 3.8's shared Rosette.jsx replaces this
// when it lands; reconciliation C5).
function Rosette({ label }) {
  return (
    <span role="img" aria-label={label} className="absolute -bottom-5 right-3 flex h-20 w-20 items-center justify-center motion-safe:animate-[pin-on_0.5s_ease-out_1] [transform:rotate(-4deg)]">
      <span aria-hidden="true" className="absolute inset-0 rounded-full bg-tint-lilac [clip-path:polygon(50%_0,61%_12%,77%_6%,80%_22%,96%_25%,90%_40%,100%_50%,90%_60%,96%_75%,80%_78%,77%_94%,61%_88%,50%_100%,39%_88%,23%_94%,20%_78%,4%_75%,10%_60%,0_50%,10%_40%,4%_25%,20%_22%,23%_6%,39%_12%)]" />
      <span aria-hidden="true" className="relative flex h-10 w-10 items-center justify-center rounded-full border-2 border-ink/30 bg-tint-mint text-center font-news text-[8px] font-extrabold uppercase leading-[1.05]">
        {label}
      </span>
    </span>
  );
}

// The scrim of a paper opened over another sheet: dark enough to set that sheet back.
const OVER_SHEET = Object.freeze({ background: "rgba(31,27,77,0.88)" });

// --- Provincial, Royal and fantasy: one of each kind, on its own paper ---

// Royal is a choice of two: with one open (or one left to adopt), there is nothing to choose.
const STAGES = { provincial: ["coat", "name"], royal: ["kind", "coat", "name"], fantasy: ["name"] };
const stagesOf = (tier, kinds) => (tier === "royal" && kinds.length < 2 ? ["coat", "name"] : STAGES[tier] || ["name"]);

// `tier`, and `kinds` (one, or Royal's open two). `onPreview(offer)` puts the animal in the garden as chosen;
// `onSigned(id)` the moment the paper is signed; `onIssued(id)` once the paper is done.
// `goKey` names the issued paper's one key ("Say hello" in the garden; away from it, the Records Office's own).
// `overSheet`: on a computer, the paper is opened over another sheet (the Records Office), so its scrim covers that too.
export function KindPaper({ tier, kinds, state, seed, progress, provinces = [], household, onPreview, onSigned, onIssued, onBack, fromCrate = false, portrait, goKey = "compIssuedGo", overSheet = false, lang }) {
  const wide = useWideScreen();
  const stages = stagesOf(tier, kinds);
  const [stage, setStage] = useState(stages[0]);
  const [kindId, setKindId] = useState(kinds[0]);
  const kind = kindOf(kindId);
  const [coat, setCoat] = useState(kind?.coats[0]?.id);
  const [name, setName] = useState(null);
  const [issued, setIssued] = useState(null);
  const offer = kind ? { kind: kind.id, coat: coatOf(kind, coat)?.id || kind.coats[0].id, line: kind.lines[0] } : null;
  const taken = (state.companions?.list || []).map((c) => c.name);
  const names = offer ? dealNames(seed, offer, taken) : [];
  const offerKey = offer ? `${offer.kind}/${offer.coat}` : "";
  useEffect(() => {
    if (offer) onPreview?.(offer);
  }, [offerKey]);
  useEffect(() => {
    if (stage === "name" && names.length && !names.includes(name)) setName(names[0]);
  }, [stage, names, name]);
  if (!kind) return null;
  const province = provinces.find((p) => p.id === kind.province);
  const accent = tier === "provincial" ? province?.colors?.accent || COLOR.popDeep : tier === "royal" ? COLOR.goldLip : "#9C7AE0";

  const sign = () => {
    const id = newCompanionId();
    const next = updateState((current) => adopt(current, { offer, name, id, today: dayKey(), seed, tier, progress }));
    const entry = (next.companions?.list || []).find((c) => c.id === id);
    if (!entry) return;
    onSigned?.(entry.id);
    if (tier === "provincial") {
      soundFX.playPaper("crimp");
      buzz(BUZZ.crimp);
    } else if (tier === "royal") {
      soundFX.playPaper("seal");
      buzz(BUZZ.seal);
    } else soundFX.playPaper("unroll");
    setIssued(entry);
  };
  if (issued) return <IssuedPaper tier={tier} entry={issued} province={province} accent={accent} household={household} portrait={portrait} onGo={() => onIssued(issued.id)} goKey={goKey} overSheet={overSheet} lang={lang} />;

  const pickKind = (id) => {
    setKindId(id);
    setCoat(kindOf(id)?.coats[0]?.id);
  };
  const at = stages.indexOf(stage);
  const next = () => (at < stages.length - 1 ? setStage(stages[at + 1]) : sign());
  const back = () => (at > 0 ? setStage(stages[at - 1]) : onBack());
  const title = tier === "provincial" ? t("compPedigreeTitle", lang) : tier === "royal" ? t("compWarrantHead", lang) : t("compPatentHead", lang);
  const sub = tier === "provincial" ? tf("compPedigreeSociety", lang, { province: province?.name || kind.province }) : tier === "royal" ? null : null;
  // The paper itself: Letters Patent are a scroll; the others a certificate.
  const paper = (children) =>
    tier === "fantasy" ? (
      <PatentScroll title={title} lead={t("compPatentBody", lang)} pressed={false}>
        {children}
      </PatentScroll>
    ) : (
      <Certificate title={title} sub={sub} accent={accent} vellum={tier !== "provincial"} ribbon pressed={false}>
        {children}
      </Certificate>
    );
  const choice = (items, value, set, label, render) => (
    <div role="radiogroup" aria-label={label} className="flex flex-col gap-1.5">
      {items.map((item) => (
        <button key={item} type="button" role="radio" aria-checked={value === item} onClick={() => set(item)} className={cn("flex min-h-12 items-center gap-3 rounded-tile px-3 text-left font-news text-read font-bold", value === item ? "bg-tint-butter" : "bg-white/70")}>
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 border-ink bg-white">{value === item && <Check aria-hidden="true" size={20} strokeWidth={3.2} className="text-turf-dark" />}</span>
          {render(item)}
        </button>
      ))}
    </div>
  );
  const head = (
    <>
      {tier === "provincial" && <p className="text-center font-news text-note italic">{t("compPedigreeReserved", lang)}</p>}
      {tier === "fantasy" && <p className="font-news text-note italic">{t(kind?.home === "ring" ? "compPatentFoundRing" : "compPatentFound", lang)}</p>}
    </>
  );
  const form = (
    <>
      {stage === "kind" && choice(kinds, kindId, pickKind, t("compWarrantChoose", lang), (id) => capital(kindWords({ kind: id }, lang).kind))}
      {stage === "coat" && choice(kind.coats.map((c) => c.id), coat, setCoat, t("compPaperCoat", lang), (id) => capital(t(coatOf(kind, id).word, lang)))}
      {stage === "name" && (
        <>
          <p className={cn("font-news text-speech leading-snug", wide ? "text-white" : "text-dim")}>{tf("compFormNames", lang, { a: tf("compFormA", lang, kindWords(offer, lang)) })}</p>
          {choice(names, name, setName, t("compFormSection2", lang), (id) => t(`compName_${id}`, lang))}
        </>
      )}
      <button type="button" data-autofocus disabled={stage === "name" && !name} onClick={next} className="btn btn-primary h-auto min-h-16 whitespace-normal py-2 text-head leading-tight">
        {stage === "name" && name ? tf("compFormNameGo", lang, { name: t(`compName_${name}`, lang) }) : t("compFormChoose", lang)}
      </button>
      <button type="button" onClick={back} className={cn("self-center text-note font-bold underline underline-offset-2", wide ? "text-white" : "text-dim")}>
        {t(at === 0 ? (fromCrate ? "compFormLater" : "compRegisterBack") : stages[at - 1] === "coat" ? "compFormBackCoat" : "compFormBack", lang)}
      </button>
    </>
  );
  // On a computer (C17): the paper itself on the left, filled in as it goes; the choice and the keys on the right.
  if (wide) {
    return (
      <DeskCard
        onClose={onBack}
        scrimStyle={overSheet ? OVER_SHEET : undefined}
        title={title}
        lang={lang}
        testid={`paper-${tier}`}
        left={paper(
          <>
            {head}
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-news text-note">
              <dt className="italic text-dim">{t("compIssuedKind", lang)}</dt>
              <dd className="font-hand text-xl font-bold leading-none text-pen">{capital(kindWords({ kind: kind.id }, lang).kind)}</dd>
              {at > stages.indexOf("coat") || stage === "coat" ? (
                <>
                  <dt className="italic text-dim">{t("compPaperCoat", lang)}</dt>
                  <dd className="font-hand text-xl font-bold leading-none text-pen">{capital(t(coatOf(kind, coat)?.word || "", lang))}</dd>
                </>
              ) : null}
              {stage === "name" && name && (
                <>
                  <dt className="italic text-dim">{t("compIssuedCompanion", lang)}</dt>
                  <dd className="font-hand text-xl font-bold leading-none text-pen">{t(`compName_${name}`, lang)}</dd>
                </>
              )}
            </dl>
          </>
        )}
        right={<div className="flex flex-1 flex-col justify-center gap-3 pr-14">{form}</div>}
      />
    );
  }
  return (
    // In the garden the paper keeps to the thumb dock and scrolls itself; over a business's sheet, the sheet scrolls.
    <div data-testid={`paper-${tier}`} className={cn("pointer-events-auto flex w-full flex-col", !overSheet && "max-h-[62vh] overflow-y-auto")}>
      {paper(
        <>
          {head}
          {form}
        </>
      )}
    </div>
  );
}

function IssuedPaper({ tier, entry, province, accent, household, portrait, onGo, goKey = "compIssuedGo", overSheet = false, lang }) {
  const kind = kindOf(entry.kind);
  const name = nameOf(entry, lang);
  const w = kindWords(entry, lang);
  const image = usePortrait(entry.id, portrait);
  const wide = useWideScreen();
  // Away from the garden (the Records Office) there is no portrait to take, so no frame for one.
  const portraitBox = portrait ? <span className="mx-auto h-20 w-16 shrink-0 overflow-hidden rounded-tile bg-white/70 shadow-lip">{image && <img src={image} alt={tf("compPortrait", lang, { name })} className="h-full w-full object-cover" />}</span> : null;
  const go = (
    <button type="button" data-autofocus onClick={onGo} className="btn btn-primary mb-1 shrink-0">
      {t(goKey, lang)}
    </button>
  );
  const paper = (
    <>
      {tier === "provincial" && (
        <Certificate title={t("compPedigreeTitle", lang)} sub={tf("compPedigreeSociety", lang, { province: province?.name || kind?.province })} accent={accent} label={t("compPedigreeTitle", lang)}>
          <div className="flex gap-3">
            {portraitBox}
            <dl className="grid flex-1 grid-cols-[auto_1fr] content-start gap-x-3 gap-y-0.5 font-news text-note">
              <dt className="italic text-dim">{t("compIssuedCompanion", lang)}</dt>
              <dd className="font-bold">{name}</dd>
              <dt className="italic text-dim">{t("compIssuedKind", lang)}</dt>
              <dd className="font-bold">{tf("compKindLine", lang, { kind: capital(w.kind), coat: w.coat })}</dd>
              {kind?.pedigree?.sire && <dd className="col-span-2 font-bold">{t(kind.pedigree.sire, lang)}</dd>}
              {kind?.pedigree?.dam && <dd className="col-span-2 font-bold">{t(kind.pedigree.dam, lang)}</dd>}
              <dt className="italic text-dim">{t("compPaperReg", lang)}</dt>
              <dd className="font-mono font-bold">{entryNumber(entry.id)}</dd>
            </dl>
          </div>
          <p className="text-fine italic">{t("compPedigreeFine", lang)}</p>
        </Certificate>
      )}
      {tier === "royal" && (
        <Certificate title={t("compWarrantHead", lang)} accent={accent} vellum label={t("compWarrantHead", lang)}>
          {portraitBox}
          <p className="font-news text-read italic leading-snug">{tf("compWarrantBody", lang, { holder: household || t("compWarrantHolder", lang), kind: w.kind, name })}</p>
          <p className="font-hand text-key font-bold leading-none text-pen">{t("compWarrantSign", lang)}</p>
          <PendantSeal label={t("compWarrantSeal", lang)} />
        </Certificate>
      )}
      {tier === "fantasy" && (
        <PatentScroll title={t("compPatentHead", lang)} lead={t("compPatentBody", lang)} label={t("compPatentHead", lang)}>
          {portraitBox}
          <p className="font-hand text-head font-bold text-pen">{tf("compPatentNamed", lang, { name })}</p>
        </PatentScroll>
      )}
    </>
  );
  // On a computer (C17): the paper as issued on the left; who it is and the one key on the right. It closes only by
  // its key, so the papers are never left half-read.
  if (wide) {
    return (
      <DeskCard
        locked
        scrimStyle={overSheet ? OVER_SHEET : undefined}
        title={t(tier === "provincial" ? "compPedigreeTitle" : tier === "royal" ? "compWarrantHead" : "compPatentHead", lang)}
        lang={lang}
        testid={`issued-${tier}`}
        left={paper}
        right={
          // Over the scrim, with no surface of its own: white, as the board's header is.
          <div className="flex flex-1 flex-col justify-center gap-4 text-white">
            <h2 className="font-display text-page font-semibold leading-tight">{name}</h2>
            <p className="text-read font-bold text-white/85">{tf("compKindLine", lang, { kind: capital(w.kind), coat: w.coat })}</p>
            {go}
          </div>
        }
      />
    );
  }
  return (
    <div className="pointer-events-auto flex max-h-[66vh] w-full flex-col gap-3">
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">{paper}</div>
      {go}
    </div>
  );
}

// A paper's number: from the companion's own id, so it never changes.
const entryNumber = (id) => `No. ${String(id || "").slice(1, 6).toUpperCase()}`;

// The new companion's portrait, tried a few times while its model arrives.
function usePortrait(id, portrait) {
  const [image, setImage] = useState(null);
  useEffect(() => {
    let tries = 0;
    let timer = 0;
    const take = () => {
      const url = portrait?.(id);
      if (url) setImage(url);
      if (tries++ < 6) timer = setTimeout(take, 900);
    };
    timer = setTimeout(take, 500);
    return () => clearTimeout(timer);
  }, [id, portrait]);
  return image;
}
