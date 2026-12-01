import { useState } from "react";
import { dayKey, formatDate } from "@/lib/clock";
import { nextPartOn } from "@/rpg/compendium/arrivals";
import { soundFX } from "@/lib/sound";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { provinceShortName } from "@/lib/world";
import { personName, questLine } from "@/rpg/quests/index";
import { questLetters, questOpenLetter } from "@/rpg/quests/runtime";
import { updateState, useMinistryState } from "@/rpg/store";
import { announce } from "@/rpg/ui/announce";
import { Postmark, Stamp } from "@/components/game/post/paper";
import { useLayerProvinces } from "@/rpg/ui/world-read";
import { useWideScreen } from "@/design/desk";
import { isPlaying } from "@/rpg/runtime";
import { useLeadKey } from "@/rpg/ui/lead-key";
import { COLOR } from "@/design/tokens";
import { CounterPostcard, useDelegateCards } from "@/rpg/ui/DelegatePostcard";

// The Post Office's pigeonholes (docs/design/m7-compendium.md 9.1 and 9.2; the canvas, ArrPart and EpiLetter): a dealt
// chapter's monthly part, wrapped in its province's paper and tied with string, and a champion's letter on their own
// notepaper. Opening one begins its quest. One part open at a time ("The archivist insists."); nothing expires.
// Slot "post.letters". Draws nothing when nothing waits.

// Twine round a parcel, crossed, with its bow: drawn once, over any size.
function Twine({ pulled }) {
  if (pulled) return null;
  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
      <path d="M0 56 H100 M58 0 V100" stroke={COLOR.lipCrate} strokeWidth="1.6" vectorEffect="non-scaling-stroke" style={{ strokeWidth: 4 }} />
      <path d="M0 57 H100 M59 0 V100" stroke="#B48A55" strokeWidth="0.6" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
function Bow() {
  return (
    <svg aria-hidden="true" width="46" height="30" viewBox="0 0 46 30" className="absolute left-[58%] top-[56%] -translate-x-1/2 -translate-y-1/2">
      <path d="M23 15 C12 2 2 6 6 14 C9 20 18 18 23 15 Z M23 15 C34 2 44 6 40 14 C37 20 28 18 23 15 Z" fill="#B48A55" stroke="#6E4E2A" strokeWidth="1.4" />
      <path d="M21 16 L14 29 M25 16 L32 29" stroke={COLOR.lipCrate} strokeWidth="3" strokeLinecap="round" />
      <circle cx="23" cy="15" r="3.5" fill={COLOR.lipCrate} />
    </svg>
  );
}

// A monthly part: the instalment wrapped in its province's paper, ruled border, a printed label, twine and a bow.
function PaperWrapper({ item, tint, lang, onOpen, wide = false, gold = true }) {
  const quest = item.quest;
  const waitId = `part-wait-${item.id}`;
  const [pulled, setPulled] = useState(false);
  const open = () => {
    if (!item.open) return;
    setPulled(true);
    // The string pulled: a paper rustle and the knot giving (design 12).
    soundFX.playPaper("rustle");
    setTimeout(() => soundFX.playPaper("knot"), 140);
    buzz(BUZZ.tick);
    onOpen();
  };
  return (
    <article data-testid="monthly-part" className="flex flex-col items-center gap-3">
      <div className="relative w-full -rotate-1 overflow-hidden rounded-[3px] px-6 pb-6 pt-5 text-ink" style={{ background: `repeating-linear-gradient(0deg, rgba(31,27,77,0.035) 0 1px, transparent 1px 4px), ${tint}`, boxShadow: "inset 0 0 0 6px rgba(255,248,231,0.35), inset 0 0 0 7px rgb(var(--pl-ink)), 0 10px 22px rgba(31,27,77,0.3)" }}>
        <div className="relative z-[1] mx-auto flex w-[86%] flex-col items-center gap-1 rounded-[2px] bg-letter px-4 py-3 text-center" style={{ boxShadow: "inset 0 0 0 1px rgb(var(--pl-ink)), inset 0 0 0 4px rgb(var(--pl-letter)), inset 0 0 0 5px rgb(var(--pl-ink)), 0 2px 4px rgba(31,27,77,0.2)" }}>
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.25em]">{tf("chdPartLabel", lang, { n: quest.part })}</span>
          <span className="font-news text-[1.6rem] font-extrabold uppercase leading-none tracking-[0.12em]">{provinceShortName(quest.cast.province) || quest.cast.province}</span>
          <span className="font-news text-read italic leading-snug">{questLine(quest, quest.title, quest.cast, lang)}</span>
          <span className="mt-1 border-t border-ink/30 pt-1 font-news text-[11px] italic">{t("chdPartPrice", lang)}</span>
        </div>
        <Twine pulled={pulled} />
        {!pulled && <Bow />}
      </div>
      <button type="button" disabled={!item.open || pulled} onClick={open} aria-describedby={!item.open ? waitId : undefined} className={cn("h-[56px] w-full rounded-control font-display text-name font-bold shadow-[0_5px_0_theme(colors.gold.lip)] active:translate-y-0.5", item.open ? (gold ? "bg-gold text-ink" : "bg-white text-ink shadow-lip") : "bg-[#FFE8A8] text-ink/60")}>
        {t("chdPartOpen", lang)}
      </button>
      {/* On a computer the counter is wood, so the line goes on a slip of paper there. */}
      {!item.open && (
        <p id={waitId} className={cn("m-0 text-center font-hand text-xl text-pen", wide && "rotate-1 rounded-paper bg-letter px-4 py-2 shadow-paper")}>
          {t("chdPartOneAtATime", lang)}
        </p>
      )}
    </article>
  );
}

// A champion's letter: their headed notepaper, folded in three and opened, over the envelope it came in.
function ChampionLetter({ item, lang, onOpen, wide = false, gold = true }) {
  const quest = item.quest;
  const from = personName(quest.giver, lang);
  // The province by its own name, never its id (the cast keeps the id, so a saved cast reads back whole).
  const place = provinceShortName(quest.cast.province) || quest.cast.province;
  const waitId = `letter-wait-${item.id}`;
  const full = !item.open && <p id={waitId} className="m-0 font-hand text-xl text-pen">{t("chdEpiDocketFull", lang)}</p>;
  const key = (
    <button type="button" disabled={!item.open} onClick={onOpen} aria-describedby={!item.open ? waitId : undefined} className={cn("rounded-control font-display font-bold text-ink active:translate-y-0.5 disabled:bg-[#FFE8A8]", gold || !item.open ? "bg-gold shadow-[0_5px_0_theme(colors.gold.lip)]" : "bg-white shadow-lip", wide ? "min-h-[56px] px-6 text-label" : "h-[56px] w-full text-name")}>
      {t("chdEpiGo", lang)}
    </button>
  );
  return (
    <article data-testid="champion-letter" className={cn("relative flex flex-col", wide ? "gap-3" : "gap-3 pb-2")}>
      <div aria-hidden="true" className="airmail absolute -right-2 top-6 h-40 w-64 rotate-[7deg] rounded-paper p-[5px] shadow-paper">
        <div className="flex h-full w-full items-start justify-end gap-2 rounded-paper bg-letter p-3">
          <Postmark town={place} />
          <Stamp tone="gold" className="h-14 w-12">
            5
          </Stamp>
        </div>
      </div>
      <div className={cn("relative flex -rotate-1 flex-col text-ink", wide ? "mr-10 gap-1 px-5 pb-3 pt-3" : "gap-2.5 px-6 pb-5 pt-5")} style={{ background: "linear-gradient(180deg, rgba(31,27,77,0) 32.6%, rgba(31,27,77,0.07) 33.3%, rgba(31,27,77,0) 34%, rgba(31,27,77,0) 65.9%, rgba(31,27,77,0.07) 66.6%, rgba(31,27,77,0) 67.3%), rgb(var(--pl-letter))", boxShadow: "0 12px 26px rgba(31,27,77,0.28)" }}>
        <div className="flex items-center gap-3 border-b border-[#C9B98F] pb-2">
          <svg aria-hidden="true" width="36" height="30" viewBox="0 0 34 30">
            <g fill="none" stroke="#6B4A2B" strokeWidth="1.4">
              <path d="M4 12 L17 3 L30 12 Z" />
              <path d="M7 12v14M27 12v14M13 12v14M21 12v14M3 27h28" />
            </g>
          </svg>
          <span className="flex flex-col">
            <span className="font-news text-note font-extrabold uppercase tracking-[0.18em]">{from}</span>
            <span className="font-news text-note italic">{place}</span>
          </span>
        </div>
        <span className={cn("font-hand leading-tight text-pen", wide ? "text-xl" : "text-2xl")}>{t("chdEpiDear", lang)}</span>
        <p className={cn("m-0 font-hand leading-snug text-pen", wide ? "text-xl" : "text-2xl")}>{questLine(quest, quest.letter, quest.cast, lang)}</p>
        <span className={cn("self-end font-hand text-pen", wide ? "text-xl" : "text-2xl")}>{from}</span>
        <span className="-mt-2 self-end font-news text-note italic">{tf("chdEpiSignOff", lang, { since: quest.cast.since })}</span>
      </div>
      {wide ? (
        // On a computer the key sits under the letter, and the Docket's word goes on a slip of paper pinned beside it, so
        // neither prints over the town.
        <div className="relative flex items-center justify-end gap-4">
          {full && (
            <div className="min-w-0 flex-1 rotate-1 rounded-paper bg-letter px-4 py-2 shadow-paper">
              <p id={waitId} className="m-0 font-hand text-lg leading-snug text-pen">{t("chdEpiDocketFull", lang)}</p>
            </div>
          )}
          {key}
        </div>
      ) : (
        <div className="relative flex flex-col gap-2">
          {key}
          {full}
        </div>
      )}
    </article>
  );
}

// Opening one, for both layouts.
function useOpenLetter(lang) {
  return (id) => {
    let events = [];
    updateState((s) => {
      const out = questOpenLetter(s, id);
      events = out.events;
      return out.state;
    });
    announce(events, lang);
  };
}

// `lead`: whether the pile has the gold key (one gold key at a time at the Post Office, mobile review R6): then only its
// first part that can be opened is gold, the rest white.
// `bare`: drawn into a box the caller has already sized (the counter's top piece on a computer).
function Pile({ items, tintOf, lang, onOpen, wide, lead = true, bare = false }) {
  const first = items.find((item) => item.open)?.id;
  return items.map((item) =>
    item.kind === "champion" ? (
      <div key={item.id} className={wide ? "w-full" : ""}>
        <ChampionLetter item={item} lang={lang} onOpen={() => onOpen(item.id)} wide={wide} gold={lead && item.id === first} />
      </div>
    ) : (
      <div key={item.id} className={wide && !bare ? "w-[320px]" : ""}>
        <PaperWrapper item={item} tint={tintOf(item.id.replace(/^chapter-/, ""))} lang={lang} onOpen={() => onOpen(item.id)} wide={wide} gold={lead && item.id === first} />
      </div>
    )
  );
}

// The empty pigeonhole, while the Ministry is taken up: when the next monthly part comes, if one is due (m7 9.1, "no
// province this month"). Nothing at all when none is due.
function NextPart({ lang, wide = false }) {
  const state = useMinistryState();
  // Parts come only after the prologue (a chapter requires it), so the date is said only then.
  const next = isPlaying(state) && state.quests?.prologue?.done ? nextPartOn(dayKey()) : null;
  if (!next) return null;
  const date = formatDate(new Date(`${next}T12:00:00Z`), { day: "numeric", month: "long" });
  return (
    // On a computer it sits on the Post Office's counter wood, as the pigeonhole post does, never over the town.
    <section aria-label={t("chdPigeonholes", lang)} data-testid="next-part" className={cn("flex flex-col gap-2", wide && "rounded-card bg-[#8A5A32] p-4 shadow-sheet")}>
      <h3 className={cn("m-0 font-display text-head font-bold", wide && "text-[#FFF3D6]")}>{t("chdPigeonholes", lang)}</h3>
      <p className="m-0 self-start -rotate-1 rounded-paper bg-letter px-4 py-2 font-hand text-name text-pen shadow-paper">{tf("chdNextPart", lang, { date })}</p>
    </section>
  );
}

// On a phone: in the Post Office's sheet (slot "post.letters").
export default function PostOfficeParts({ lang }) {
  const state = useMinistryState();
  const provinces = useLayerProvinces();
  const wide = useWideScreen();
  const open = useOpenLetter(lang);
  const items = questLetters(state);
  const lead = useLeadKey("parts", -2, !wide && items.some((item) => item.open));
  if (wide) return null;
  if (!items.length) return <NextPart lang={lang} />;
  const tintOf = (id) => provinces.find((p) => p.id === id)?.colors?.accent || COLOR.tint.lilac;
  return (
    <section aria-label={t("chdPigeonholes", lang)} data-testid="post-parts" className="flex flex-col gap-3">
      <h3 className="font-display text-head font-bold">{t("chdPigeonholes", lang)}</h3>
      <Pile items={items} tintOf={tintOf} lang={lang} onOpen={open} lead={lead} />
    </section>
  );
}

// On a computer (the canvas, DeskPigeonholes): laid out on the counter under the pigeonholes (slot "post.counter").
// One piece of post lies open at full size and the rest wait beside it as a stack of labelled spines, so the counter
// keeps to the desk's height however many parts have come (Sam, 2026-11-30: four parts laid one under another ran the
// Post Office to 1,772px). Only one part can be opened at a time anyway; a spine brings its post to the top. A delegate's
// postcard that comes while post waits joins the stack (it lies alone on the counter otherwise, PostcardCounter).
export function PartsCounter({ lang }) {
  const state = useMinistryState();
  const provinces = useLayerProvinces();
  const wide = useWideScreen();
  const open = useOpenLetter(lang);
  const letters = questLetters(state);
  const cards = useDelegateCards();
  const [pick, setPick] = useState(null);
  if (!wide) return null;
  if (!letters.length) return <NextPart lang={lang} wide />;
  const items = [...letters, ...cards.map((card) => ({ kind: "postcard", id: `postcard-${card.province}`, card, open: false }))];
  const tintOf = (id) => provinces.find((p) => p.id === id)?.colors?.accent || COLOR.tint.lilac;
  const top = items.find((item) => item.id === pick) || items.find((item) => item.open) || items[0];
  const rest = items.filter((item) => item !== top);
  // A letter or a postcard lies across the whole counter, with the stack under it; a parcel has the stack beside it.
  const letter = top.kind === "champion" || top.kind === "postcard";
  const bring = (id) => {
    soundFX.playPaper("flick");
    setPick(id);
  };
  return (
    // Laid on the Post Office's own counter: the pigeonholes' wood, so the post never floats over the town.
    <section aria-label={t("chdPigeonholes", lang)} data-testid="post-parts" className="flex flex-col gap-2 rounded-card bg-[#8A5A32] px-4 pb-4 pt-3 shadow-sheet">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="m-0 font-display text-head font-bold text-[#FFF3D6]">{t("chdPigeonholes", lang)}</h3>
        {items.length > 1 && <span className="font-hand text-name text-[#FFF3D6]">{tf("chdPartsWaiting", lang, { n: items.length })}</span>}
      </div>
      <div className={cn("flex gap-4", letter ? "flex-col" : "items-start")}>
        <div key={top.id} className={letter ? "w-full" : "w-[290px] shrink-0"}>
          {top.kind === "postcard" ? <CounterPostcard card={top.card} lang={lang} /> : <Pile items={[top]} tintOf={tintOf} lang={lang} onOpen={open} wide bare />}
        </div>
        {rest.length > 0 && (
          <ul data-testid="post-spines" className={cn("m-0 flex min-w-0 list-none flex-col gap-2 p-0", letter ? "grid w-full grid-cols-2" : "max-h-[300px] flex-1 overflow-y-auto pr-1")}>
            {rest.map((item) => (
              <li key={item.id}>
                <Spine item={item} tint={tintOf(item.kind === "postcard" ? item.card.province : item.id.replace(/^chapter-/, ""))} lang={lang} onPick={() => bring(item.id)} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

// A waiting piece of post seen end on in the stack: its province's paper down the side, its label, a turn of twine.
function Spine({ item, tint, lang, onPick }) {
  const postcard = item.kind === "postcard";
  const champion = item.kind === "champion";
  const quest = item.quest;
  const province = postcard ? item.card.province : quest.cast.province;
  const place = provinceShortName(province) || province;
  const kicker = postcard ? t("chdPostcardSpine", lang) : champion ? tf("chdEpiFrom", lang, { name: personName(quest.giver, lang) }) : tf("chdPartSpine", lang, { n: quest.part });
  return (
    <button type="button" onClick={onPick} data-testid="post-spine" className="relative flex w-full items-stretch overflow-hidden rounded-paper bg-letter text-left text-ink shadow-[0_3px_0_rgba(31,27,77,0.35)] transition-transform hover:-translate-y-0.5 active:translate-y-0">
      {/* A postcard's edge is airmail; a part's is its province's paper; a champion's letter is lilac notepaper. */}
      <span aria-hidden="true" className={cn("w-4 shrink-0", postcard && "airmail")} style={postcard ? { boxShadow: "inset -1px 0 0 rgb(var(--pl-ink))" } : { background: champion ? COLOR.tint.lilac : tint, boxShadow: "inset -1px 0 0 rgb(var(--pl-ink))" }} />
      <span className="flex min-w-0 flex-1 flex-col px-3 py-1.5">
        <span className="font-mono text-fine font-bold uppercase tracking-[0.12em] text-dim">{kicker}</span>
        <span className="font-news text-read font-extrabold uppercase leading-tight tracking-[0.06em]">{place}</span>
      </span>
      {!postcard && <span aria-hidden="true" className="mr-3 w-1.5 shrink-0" style={{ background: "#B48A55", boxShadow: `inset 0 0 0 1px ${COLOR.lipCrate}` }} />}
    </button>
  );
}
