import { CheckCircle2, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/game/ui";
import Swatch from "@/components/game/shop/Swatch";
import { coinsText } from "@/components/game/shop/parts";
import { priceFor } from "@/economy/counter";
import { DESK_THEMES, entryProblems, reservedFor } from "@/economy/desk-shop";
import { ODD_SEASONS, SURFACES, homeBase } from "@/economy/home-garden";
import { partyProblem } from "@/economy/party";
import { stageOn } from "@/economy/config";
import { dayKey } from "@/lib/clock";
import { homeSlots, monthPanels } from "@/lib/desk-home-seasons";
import { slotOf as slotOfPiece } from "@/economy/dealer";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import HomePicture from "./HomePicture";
import { DeskSection, Pill, monthLabel } from "./parts";

// The shop on the owner's desk (docs/economy.md, section 11.7): each month that needs a collection, dealt and kept as
// first dealt on this device; Approve, Deal again (the month or one piece), Change theme, Hold. Approving puts the
// month's entry in the Outbox; nothing goes on sale from here. From February 2027 a month has two panels side by side,
// golf's and the Home & Garden counter's (phase 4, canvas row 15), each with its pieces and its checks; the month is
// still approved as one, and its one Outbox entry covers both counters.

const KIND_WORD = { ball_skin: "shopKindBall", trail: "shopKindTrail", celebration: "deskShopKindCheer", ace_party: "deskShopKindAceParty", paint: "deskShopKindPaint", decal: "shopKindDecal", trim: "shopKindTrim", furnishing: "deskShopKindFurnishing", accessory: "deskShopKindAccessory", seed: "deskShopKindSeed" };

const HOME_KIND_WORD = { furnishing: "homeKindFurnishing", accessory: "homeKindAccessory", seed: "homeKindSeed" };

// A party's blocks in words for the desk ("paper and ribbon, shoot, ring"); the live preview comes with the engine.
const partyWords = (party, kind) => (party && !partyProblem(party, kind) ? [party.shapes.join(" and "), party.motion, party.extra].filter(Boolean).join(", ") : null);
export const themeLabel = (theme) =>
  String(theme)
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

function Check({ ok, children }) {
  return (
    <span className="flex items-center gap-1.5 text-note font-bold">
      {ok ? <CheckCircle2 aria-hidden="true" size={16} strokeWidth={2.8} className="shrink-0 text-turf-dark" /> : <TriangleAlert aria-hidden="true" size={16} strokeWidth={2.8} className="shrink-0 text-pop-deep" />}
      {children}
    </span>
  );
}

// A golf piece's row: its swatch, its words, and Deal again.
function GolfRow({ piece, locked, onAgain, lang }) {
  return (
    <li className="flex flex-wrap items-center gap-3 py-2">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center">
        <Swatch item={piece} size={40} />
      </span>
      <span className="flex min-w-0 flex-1 basis-40 flex-col leading-tight">
        <span className="text-read font-extrabold">{piece.name}</span>
        <span className="text-note font-bold text-dim">
          {[t(KIND_WORD[piece.kind] || "shopKindBall", lang), piece.tier === "grand" ? t("shopGrand", lang) : null, partyWords(piece.party, piece.kind), tf("deskShopStage", lang, { n: piece.stage }), tf("shopCoins", lang, { n: coinsText(priceFor(piece)) }), tf("deskShopBack", lang, { month: monthLabel(piece.returns[0]) })].filter(Boolean).join(" · ")}
        </span>
      </span>
      {!locked && (
        <button type="button" onClick={onAgain} aria-label={tf("deskShopAgainPiece", lang, { name: piece.name })} className="btn btn-secondary mb-1 h-11 px-3 text-read">
          {t("deskShopAgain", lang)}
        </button>
      )}
    </li>
  );
}

// A Home & Garden piece's words: its kind, what it is (the base, the plant), its look, a finish or an Odd Seed's festival.
export function homeWords(piece, lang) {
  const base = homeBase(piece.kind, piece.base);
  const look = piece.kind === "accessory" ? null : piece.tint ? tf("deskHomeTinted", lang, { part: piece.tint, way: piece.colorway }) : piece.colorway;
  return [
    t(HOME_KIND_WORD[piece.kind], lang),
    base && base.noun !== piece.name ? base.noun : null,
    look,
    piece.surface && SURFACES[piece.surface] ? tf("deskHomeFinish", lang, { finish: SURFACES[piece.surface].word }) : null,
    piece.kind === "seed" && ODD_SEASONS[piece.base] ? `${t("homeOddSeed", lang)}, ${t(`homeOddFrom_${ODD_SEASONS[piece.base]}`, lang)}` : null,
  ].filter(Boolean);
}

// A Home & Garden piece's row on the month card: its picture (the real model in the look it sells in), its words, and
// Deal again.
function HomeRow({ piece, locked, onAgain, lang }) {
  return (
    <li data-testid="shop-home-piece" className="flex flex-wrap items-center gap-3 py-2">
      <HomePicture piece={piece} className="h-16 w-16 shrink-0 rounded-tile bg-white" />
      <span className="flex min-w-0 flex-1 basis-40 flex-col leading-tight">
        <span className="text-read font-extrabold">{piece.name}</span>
        <span className="text-note font-bold text-dim">
          {[...homeWords(piece, lang), tf("deskShopStage", lang, { n: piece.stage }), tf("shopCoins", lang, { n: coinsText(priceFor(piece)) }), tf("deskShopBack", lang, { month: monthLabel(piece.returns[0]) })].join(" · ")}
        </span>
      </span>
      {!locked && (
        <button type="button" onClick={onAgain} aria-label={tf("deskShopAgainPiece", lang, { name: piece.name })} className="btn btn-secondary mb-1 h-11 px-3 text-read">
          {t("deskShopAgain", lang)}
        </button>
      )}
    </li>
  );
}

// One counter's half of the month: its pieces, its checks, and a slot left without a piece.
function Panel({ title, tint, panel, Row, entry, locked, onChange, testId, lang }) {
  const slotOf = (piece) => slotOfPiece(entry.month, piece.id);
  return (
    <section data-testid={testId} className={cn("flex min-w-0 flex-col gap-2 rounded-tile p-3", tint)}>
      <h4 className="font-display text-lg font-bold leading-tight">{title}</h4>
      <ul className="flex flex-col divide-y divide-lip">
        {panel.pieces.map((piece) => (
          <Row key={piece.id} piece={piece} locked={locked} onAgain={() => onChange(entry.month, "piece", slotOf(piece))} lang={lang} />
        ))}
      </ul>
      <div className="flex flex-col gap-1 rounded-tile bg-white/70 px-3 py-2">
        <Check ok={panel.problems.length === 0}>{panel.problems.length ? tf("deskShopProblems", lang, { list: panel.problems.join(", ") }) : t("deskShopPanelOk", lang)}</Check>
        {panel.short.length > 0 && <Check ok={false}>{tf("deskShopShort", lang, { list: panel.short.join(", ") })}</Check>}
        {!locked &&
          panel.short.map((slot) => (
            <button key={slot} type="button" onClick={() => onChange(entry.month, "piece", slot)} className="btn btn-secondary mb-1 h-11 self-start px-3 text-read">
              {tf("deskShopDealSlot", lang, { n: slot })}
            </button>
          ))}
      </div>
    </section>
  );
}

function MonthCard({ entry, reserved, onChange, lang }) {
  const problems = entryProblems(entry, { reserved });
  const panels = monthPanels(entry, problems);
  const both = homeSlots(entry.month).length > 0;
  const label = monthLabel(entry.month);
  const later = entry.items.filter((p) => p.stage > stageOn(dayKey())).length;
  const approved = entry.status === "approved";
  const held = entry.status === "held";
  const locked = approved;
  return (
    <article data-testid="shop-month" className="surface flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-name font-bold leading-tight">{tf("deskShopMonthTitle", lang, { month: label, theme: themeLabel(entry.theme) })}</h3>
        <Pill tint={approved ? "bg-tint-mint" : held ? "bg-tint-blush" : "bg-tint-butter"}>{t(approved ? "deskShopInOutbox" : held ? "deskShopHeld" : "deskShopWaiting", lang)}</Pill>
      </div>
      <label className="flex flex-col gap-1 text-note font-extrabold sm:max-w-xs">
        {t("deskShopTheme", lang)}
        <select className="field" value={entry.theme} disabled={locked} onChange={(event) => onChange(entry.month, "theme", event.target.value)}>
          {DESK_THEMES.map((theme) => (
            <option key={theme} value={theme}>
              {themeLabel(theme)}
            </option>
          ))}
        </select>
      </label>
      <div className={cn("grid gap-3", both && "lg:grid-cols-2 lg:items-start")}>
        <Panel title={t("deskShopGolf", lang)} tint="bg-tint-sand" panel={panels.golf} Row={GolfRow} entry={entry} locked={locked} onChange={onChange} testId="shop-golf-panel" lang={lang} />
        {both && <Panel title={t("deskShopHomeGarden", lang)} tint="bg-tint-mint" panel={panels.home} Row={HomeRow} entry={entry} locked={locked} onChange={onChange} testId="shop-home-panel" lang={lang} />}
      </div>
      <div className="flex flex-col gap-1 rounded-tile bg-tint-sand px-3 py-2">
        <Check ok={problems.length === 0}>{problems.length ? tf("deskShopProblems", lang, { list: (panels.month.length ? panels.month : problems).join(", ") }) : t(both ? "deskShopChecksBoth" : "deskShopChecksOk", lang)}</Check>
        {later > 0 && <Check ok>{tf("deskShopLater", lang, { n: later })}</Check>}
      </div>
      {approved ? (
        <button type="button" onClick={() => onChange(entry.month, "status", "waiting")} className="btn btn-secondary mb-1 h-11 self-start px-4 text-read">
          {t("deskTakeBack", lang)}
        </button>
      ) : (
        <div className="grid gap-2 sm:grid-cols-3">
          <button type="button" disabled={problems.length > 0} onClick={() => onChange(entry.month, "status", "approved")} className="btn mb-1 h-12 rounded-control bg-gold text-speech font-bold shadow-lip-gold-sm">
            {tf("deskShopApprove", lang, { month: label })}
          </button>
          <button type="button" onClick={() => onChange(entry.month, "round")} className="btn mb-1 h-12 rounded-control bg-white text-speech font-semibold shadow-lip">
            {t("deskShopAgainMonth", lang)}
          </button>
          <button type="button" onClick={() => onChange(entry.month, "status", held ? "waiting" : "held")} className="btn mb-1 h-12 rounded-control bg-white text-speech font-semibold shadow-lip">
            {t(held ? "deskShopUnhold" : "deskShopHold", lang)}
          </button>
        </div>
      )}
    </article>
  );
}

// `months`: the months to deal for now, in order; `store`: the deals on this device; `onChange(month, what, value)`.
// `reservedOf(month)`: everything else taken for that month (the code, the other months and the seasons waiting on the
// desk); by default the code and the other months.
export default function Shop({ months, store, onChange, opens, reservedOf, lang }) {
  const entries = months.map((month) => store[month]).filter(Boolean);
  return (
    <DeskSection id="shop" title={t("deskShopMonths", lang)} sub={t("deskShopSub", lang)}>
      {!opens ? (
        <EmptyState>{t("deskShopNotOpen", lang)}</EmptyState>
      ) : entries.length === 0 ? (
        <EmptyState>{t("deskShopNone", lang)}</EmptyState>
      ) : (
        <div className="grid gap-3">
          {entries.map((entry) => (
            <MonthCard key={entry.month} entry={entry} reserved={reservedOf ? reservedOf(entry.month) : reservedFor({ waiting: store, except: entry.month })} onChange={onChange} lang={lang} />
          ))}
        </div>
      )}
      <p className="text-note font-bold text-dim">{t("deskShopFallback", lang)}</p>
    </DeskSection>
  );
}
