import { useState } from "react";
import { Said } from "@/design/scene";
import LiveCitizen from "@/components/game/LiveCitizen";
import { dayKey, formatDate } from "@/lib/clock";
import { BUZZ, buzz } from "@/lib/haptics";
import { soundFX } from "@/lib/sound";
import { t, tf } from "@/lib/i18n";
import { personByKey } from "@/people/registry";
import { PACKS } from "@/lib/chapters/packs";
import { defsFor } from "@/rpg/quests/index";
import { useMinistryState } from "@/rpg/store";
import { nextPlace, partsOf, shelfOf } from "@/rpg/compendium/shelf";
import { openCensus } from "@/rpg/ui/Census";
import { TYPE } from "@/rpg/ui/Deliveries";
import { COLOR } from "@/design/tokens";

// The Records Office shelf (docs/design/m7-compendium.md 9.3; owner, 2026-11-17, as built B11): a tab of the office
// beside the player's record (slot `records.shelf`). A varnished bookcase: each volume bound in cloth once filed (or
// its unbound pages while being counted), the place kept for the next with its day, the monthly parts boxed below,
// the Clerk beside it. A volume taken down opens at its title page and colophon. Paper and wood on screen; the Clerk
// in their own model on a computer.

const SEPIA = "#6B4A2B";
const PEN = COLOR.pen;
const GILT = "#E8C25A";
const GILT_TEXT = { color: GILT, textShadow: "0 1px 0 #6E4E14, 0 -1px 0 rgba(255,241,184,0.55)" };
const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];
const CLOTH = ["#1B2F5E", "#6E1F3A", "#1F5E46", "#5E3A1B", "#3D2A6E", "#2A5A6E"];
const WOOD = {
  background:
    "repeating-linear-gradient(91deg, rgba(0,0,0,0.07) 0 2px, transparent 2px 11px), repeating-linear-gradient(89deg, rgba(255,255,255,0.03) 0 1px, transparent 1px 23px), linear-gradient(180deg, #5E3A22 0%, #48291A 55%, #3B2114 100%)",
  boxShadow: "inset 0 0 0 6px #2E1A0E, inset 0 0 0 8px #7A5230, inset 0 10px 18px rgba(0,0,0,0.35), 0 8px 0 #24140A, 0 18px 30px rgba(31,27,77,0.35)",
};
const PARTS_TINTS = [COLOR.tint.sky, "#FFE1C7", COLOR.tint.lilac, "#FFE1EA", COLOR.tint.mint];

const day = (iso) => (iso ? formatDate(new Date(`${iso}T12:00:00Z`), { day: "numeric", month: "long" }) : "");

// The layer's fill for `records.shelf`: the whole shelf, laid out for the screen it is on.
export function RecordsShelf({ wide = false, onClose, lang }) {
  const state = useMinistryState();
  const today = dayKey();
  const defs = defsFor(state.quests, today);
  const shelf = shelfOf(state, { defs, day: today });
  const place = nextPlace(shelf, today);
  const counted = partsOf(state, { packs: PACKS, defs }).filter((p) => p.status === "counted").length;
  const [taken, setTaken] = useState(null);
  const volume = shelf.find((v) => v.id === taken && v.filed) || null;
  const first = shelf[0];
  const line = first?.filed ? "cmpShelfClerkFiled" : "cmpShelfClerkOpen";
  const read = () => {
    onClose?.();
    openCensus();
  };
  const keys = (
    <div className={wide ? "flex flex-col gap-1" : "flex flex-wrap gap-3"}>
      {volume ? (
        <>
          <button type="button" onClick={read} className="btn btn-primary mb-1.5 flex-1">
            {t("cmpShelfRead", lang)}
          </button>
          <button
            type="button"
            onClick={() => {
              // Shelved again: a book's soft close and a wooden slide (design 12).
              soundFX.playPaper("bookClose");
              buzz(BUZZ.shelve);
              setTaken(null);
            }}
            className="btn btn-secondary mb-1.5"
          >
            {t("cmpShelfBack", lang)}
          </button>
        </>
      ) : (
        <button type="button" onClick={read} className="btn btn-secondary mb-1.5 flex-1">
          {t("cmpShelfBook", lang)}
        </button>
      )}
    </div>
  );
  const take = (id) => {
    soundFX.playPaper(taken === id ? "bookClose" : "page");
    if (taken === id) buzz(BUZZ.shelve);
    setTaken((was) => (was === id ? null : id));
  };
  const bookcase = <Bookcase shelf={shelf} place={place} counted={counted} taken={taken} onTake={take} scale={wide ? 0.8 : 0.74} lang={lang} />;
  if (wide) {
    return (
      <div data-testid="records-shelf" className="relative grid w-[560px] max-w-full grid-cols-[300px_1fr] items-end gap-4 overflow-hidden rounded-sheet p-5 pb-8 shadow-sheet" style={{ background: "#E9DCC4" }}>
        {/* The office's back wall and its floorboards. */}
        <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-16" style={{ background: `repeating-linear-gradient(90deg, ${COLOR.crate} 0 118px, #B88E58 118px 120px)`, boxShadow: `inset 0 6px 0 ${COLOR.lipCrate}` }} />
        <div className="relative">{bookcase}</div>
        <div className="relative flex flex-col gap-4">
          {volume ? (
            <div className="rotate-1">
              <TitlePage volume={volume} compact lang={lang} />
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <LiveCitizen id={personByKey("keeper:records")?.id} className="h-[260px] w-[180px]" backdrop="bg-transparent" />
              <span className="-mt-3 rounded-full bg-paper px-3 py-1 text-note font-extrabold shadow-lip">{t("cmpShelfClerk", lang)}</span>
            </div>
          )}
          {!volume && <ClerkLine line={line} lang={lang} />}
          {keys}
        </div>
      </div>
    );
  }
  return (
    <div data-testid="records-shelf" className="flex flex-col gap-3">
      {bookcase}
      {volume ? (
        <div className="-mt-1 rotate-1 px-2">
          <TitlePage volume={volume} compact lang={lang} />
        </div>
      ) : (
        <ClerkLine line={line} lang={lang} />
      )}
      {keys}
    </div>
  );
}

// The Clerk at the shelf, in the Ministry's even voice (docs/voices.md).
function ClerkLine({ line, lang }) {
  return (
    <Said who="keeper:records" text={t(line, lang)} className="flex flex-col gap-0.5 rounded-[18px_18px_18px_4px] bg-white px-4 py-3 text-speech font-bold leading-snug shadow-lip">
      <span className="font-display text-read font-bold text-pop-deep">{t("cmpShelfClerk", lang)}</span>
    </Said>
  );
}

function Shelf({ children, h }) {
  return (
    <div className="flex items-end gap-1.5 rounded-[3px] px-3 pt-4" style={{ minHeight: h, background: "linear-gradient(#2A170C, #3B2114)", boxShadow: "inset 0 10px 16px rgba(0,0,0,0.55)", borderBottom: "14px solid #7A5230" }}>
      {children}
    </div>
  );
}

function Bookcase({ shelf, place, counted, taken, onTake, scale, lang }) {
  const h = (n) => Math.round(n * scale);
  return (
    <div className="relative flex flex-col gap-3 rounded-[10px] px-4 pb-4 pt-12" style={WOOD}>
      <span
        className="absolute left-1/2 top-3 -translate-x-1/2 whitespace-nowrap rounded-[3px] px-4 py-1 font-news text-fine font-extrabold tracking-[0.3em]"
        style={{ background: "linear-gradient(#F4D98A, #B08A3A)", color: "#4A2E1A", boxShadow: "0 1px 0 rgba(0,0,0,0.4)" }}
      >
        {t("cmpShelfPlate", lang).toUpperCase()}
      </span>
      <Shelf h={h(250)}>
        {shelf.map((volume, i) =>
          volume.filed ? (
            <Spine key={volume.id} volume={volume} cloth={CLOTH[i % CLOTH.length]} out={taken === volume.id ? h(16) : 0} onTake={() => onTake(volume.id)} h={h(232)} w={h(62)} lang={lang} />
          ) : volume.open ? (
            <Unbound key={volume.id} volume={volume} h={h(200)} w={h(64)} lang={lang} />
          ) : null
        )}
        {place && <Waiting place={place} h={h(232)} w={h(62)} lang={lang} />}
        <span className="flex-1" />
        <span aria-hidden="true" className="w-5 rounded-[2px]" style={{ height: h(120), background: "linear-gradient(90deg,#3B2114,#7A5230)" }} />
      </Shelf>
      {counted > 0 && (
        <Shelf h={h(190)}>
          <BoxFile counted={counted} h={h(168)} w={h(116)} lang={lang} />
          <span aria-hidden="true" className="ml-3 flex flex-col-reverse items-start gap-0.5 pb-0.5">
            {PARTS_TINTS.slice(0, Math.min(counted, 3)).map((tint, i) => (
              <span key={tint} className="relative block rounded-[2px]" style={{ width: h(150 - (i % 2) * 4), height: h(20), background: tint, transform: `rotate(${[0, -1.5, 1][i]}deg)`, boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.15), 0 2px 0 rgba(0,0,0,0.3)" }}>
                <span className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-[#8B5E2E]" />
              </span>
            ))}
          </span>
        </Shelf>
      )}
    </div>
  );
}

// A bound volume's spine: cloth, raised bands, gilt title and number; pulled out a little when taken down.
function Spine({ volume, cloth, out, onTake, h, w, lang }) {
  return (
    <button
      type="button"
      onClick={onTake}
      aria-pressed={out > 0}
      aria-label={`${tf("cmpShelfVolume", lang, { n: ROMAN[volume.number - 1] || volume.number, title: t(volume.title, lang) })}${volume.filedOn ? `. ${tf("cmpShelfVolumeFiled", lang, { date: day(volume.filedOn) })}` : ""}`}
      className="relative flex shrink-0 flex-col items-center justify-between rounded-[3px] py-4 transition-transform motion-reduce:transition-none"
      style={{ width: w, height: h, transform: `translateY(${-out}px)`, background: `linear-gradient(90deg, rgba(0,0,0,0.35), rgba(255,255,255,0.12) 30%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.3)), ${cloth}`, boxShadow: out ? "0 14px 18px rgba(0,0,0,0.45)" : "2px 0 0 rgba(0,0,0,0.35)" }}
    >
      {[0.16, 0.84].map((y) => (
        <span key={y} aria-hidden="true" className="absolute inset-x-0 h-1.5" style={{ top: `${y * 100}%`, background: "linear-gradient(#F4D98A, #A07A2A)" }} />
      ))}
      <span aria-hidden="true" className="mt-6 font-news text-note font-extrabold tracking-[0.18em] [writing-mode:vertical-rl]" style={GILT_TEXT}>
        {t(volume.title, lang).toUpperCase()}
      </span>
      <span aria-hidden="true" className="mb-4 font-news text-lg font-extrabold" style={GILT_TEXT}>
        {ROMAN[volume.number - 1] || volume.number}
      </span>
      <span aria-hidden="true" className="absolute -bottom-6 left-1/2 h-8 w-2.5 -translate-x-1/2" style={{ background: "#E0457B", clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 80%, 0 100%)" }} />
    </button>
  );
}

// A volume still being counted: its pages, unbound, tied with tape, with how far it has got.
function Unbound({ volume, h, w, lang }) {
  const label = tf("cmpShelfVolumeOpen", lang, { done: volume.done, of: volume.of });
  return (
    <div role="img" aria-label={`${tf("cmpShelfVolume", lang, { n: ROMAN[volume.number - 1] || volume.number, title: t(volume.title, lang) })}. ${label}`} className="relative flex shrink-0 flex-col items-center justify-end" style={{ width: w, height: h }}>
      <span aria-hidden="true" className="absolute inset-x-1 bottom-0 top-3 rounded-[2px] bg-news" style={{ boxShadow: "inset 0 -2px 0 #D8C9A8, 3px -3px 0 #EDE3CB, 6px -6px 0 #E4D8BB" }} />
      <span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-2 -translate-x-1/2" style={{ background: "#C8322B" }} />
      {/* A luggage-label tag on the tape: how far it has got. */}
      <span aria-hidden="true" className="relative mb-6 rounded-[3px] bg-paper px-1.5 py-0.5 font-hand text-lg font-bold leading-none shadow-[0_2px_3px_rgba(0,0,0,0.35)]" style={{ color: PEN }}>
        {volume.done}/{volume.of}
      </span>
    </div>
  );
}

// The place kept for the next volume: an outline, its day pencilled in once its file names one (none until then).
function Waiting({ place, h, w, lang }) {
  const n = ROMAN[place.number - 1] || place.number;
  return (
    <div role="img" aria-label={place.opensOn ? tf("cmpShelfPlaceSpoken", lang, { n, date: day(place.opensOn) }) : tf("cmpShelfPlaceSpokenUndated", lang, { n })} className="flex shrink-0 items-center justify-center rounded-[3px] border-2 border-dashed" style={{ width: w, height: h, borderColor: "rgba(232,194,90,0.55)" }}>
      <span aria-hidden="true" className="whitespace-nowrap font-hand text-xl font-bold [writing-mode:vertical-rl]" style={{ color: "#F3DFA6" }}>
        {place.opensOn ? `${n} · ${day(place.opensOn)}` : n}
      </span>
    </div>
  );
}

// The box file of monthly parts: marbled board, a label, the parts' tops showing.
function BoxFile({ counted, h, w, lang }) {
  return (
    <div
      role="img"
      aria-label={`${t("cmpShelfParts", lang)}: ${counted === 1 ? t("cmpShelfPartsOne", lang) : tf("cmpShelfPartsRange", lang, { n: counted })}`}
      className="relative shrink-0 rounded-[3px]"
      style={{ width: w, height: h, background: "radial-gradient(circle at 30% 20%, #8BA6C9 0 8%, transparent 9%), radial-gradient(circle at 70% 60%, #C98B8B 0 10%, transparent 11%), radial-gradient(circle at 40% 80%, #9BC98B 0 7%, transparent 8%), #4F5E86", boxShadow: "inset 0 0 0 3px #2F3A57, 2px 0 0 rgba(0,0,0,0.35)" }}
    >
      <span aria-hidden="true" className="absolute -top-2 left-2 right-2 flex gap-0.5">
        {PARTS_TINTS.map((c) => (
          <span key={c} className="h-3 flex-1 rounded-t-sm" style={{ background: c }} />
        ))}
      </span>
      <span aria-hidden="true" className="absolute inset-x-2 top-1/2 flex -translate-y-1/2 flex-col items-center gap-0.5 rounded-[2px] bg-[#FBF7EC] px-1.5 py-2 text-center" style={{ boxShadow: "inset 0 0 0 1px #B89B5E" }}>
        <span className="text-[10px] font-bold tracking-[0.18em]" style={{ ...TYPE, color: SEPIA }}>
          {t("cmpShelfParts", lang).toUpperCase()}
        </span>
        <span className="font-news text-base font-extrabold italic leading-none">{counted === 1 ? t("cmpShelfPartsOne", lang) : tf("cmpShelfPartsRange", lang, { n: counted })}</span>
      </span>
    </div>
  );
}

// A volume taken down, open at its title page: the ordinal, the title, its line, a frontispiece, the day it was filed,
// and the colophon.
export function TitlePage({ volume, compact = false, lang }) {
  const n = ROMAN[volume.number - 1] || volume.number;
  return (
    <section aria-label={t(volume.title, lang)} className="relative flex flex-col items-center gap-2 rounded-paper px-6 py-6 text-center" style={{ background: "#FBF7EC", boxShadow: "inset 0 0 0 1px #D8C9A8, 0 12px 26px rgba(31,27,77,0.35)" }}>
      <span className="text-[10px] font-bold tracking-[0.24em]" style={{ ...TYPE, color: SEPIA }}>
        {t(`cmpOrdinal_${volume.number}`, lang).toUpperCase()}
      </span>
      <h3 className="font-news text-page font-extrabold italic leading-none">{t(volume.title, lang)}</h3>
      <svg aria-hidden="true" width={compact ? 150 : 200} height={compact ? 64 : 86} viewBox="0 0 200 86" className="my-1">
        <path d="M10 76 H190" stroke={SEPIA} strokeWidth="1.2" />
        <path d="M86 76 V30 L100 8 L114 30 V76 Z" fill="none" stroke={SEPIA} strokeWidth="1.4" />
        <circle cx="100" cy="40" r="5" fill="none" stroke={SEPIA} strokeWidth="1.2" />
        <path d="M30 76 Q40 58 52 76 M150 76 Q160 54 172 76" fill="none" stroke={SEPIA} strokeWidth="1.2" />
        <path d="M100 8 V2" stroke={SEPIA} strokeWidth="1.2" />
      </svg>
      {volume.filedOn && (
        <span className="font-hand text-head font-bold leading-none" style={{ color: PEN }}>
          {tf("cmpFiledOn", lang, { date: day(volume.filedOn) })}
        </span>
      )}
      <span className={`${compact ? "mt-1 text-fine" : "mt-2 text-note"} border-t pt-2 font-news italic leading-snug`} style={{ borderColor: "#D8C9A8", color: SEPIA }}>
        {tf("cmpColophon", lang, { n })}
      </span>
    </section>
  );
}
