import { useState } from "react";
import { CheckCircle2, ChevronDown, Pin, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/game/ui";
import { coinsText } from "@/components/game/shop/parts";
import { priceFor } from "@/economy/counter";
import { HOME_MONTHS, MONTHS } from "@/economy/collections";
import { SEED_BASES, isOdd } from "@/economy/home-garden";
import { festivalOdds, rackRows, seasonDeskProblems } from "@/lib/desk-home-seasons";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import HomePicture from "./HomePicture";
import { homeWords } from "./Shop";
import { DeskSection, Pill, monthLabel } from "./parts";

// The owner's desk, Shop: the Home & Garden counter's seasons (phase 4; docs/design/home-garden-counter.md, decision
// 15; src/lib/desk-home-seasons.js). Every season from the engine's first through the end of what the desk deals, and
// the next one the code does not hold: its shelf, its seed rack (pinned plants marked), its Ministry Surprise's pool and
// the festival's Odd Seeds, each drawn from its real model by the counter's one shared renderer. A season the code holds
// is settled and folded away; one dealt here is checked, and can be dealt again, held or approved. Approving puts its
// HOME_SEASONS entry in the Outbox; nothing goes on sale from here.

const plantNoun = (plant) => SEED_BASES.find((b) => b.id === plant)?.noun || plant;

function Check({ ok, children }) {
  return (
    <span className="flex items-center gap-1.5 text-note font-bold">
      {ok ? <CheckCircle2 aria-hidden="true" size={16} strokeWidth={2.8} className="shrink-0 text-turf-dark" /> : <TriangleAlert aria-hidden="true" size={16} strokeWidth={2.8} className="shrink-0 text-pop-deep" />}
      {children}
    </span>
  );
}

function Heading({ title, sub }) {
  return (
    <div className="flex flex-col gap-0.5">
      <h4 className="font-display text-lg font-bold leading-tight">{title}</h4>
      {sub && <p className="text-note font-bold text-dim">{sub}</p>}
    </div>
  );
}

// A shelf piece: its picture, name, size and price. The centrepiece stands larger, as it does on the pedestal.
function ShelfPiece({ piece, big = false, lang }) {
  return (
    <li data-testid="season-piece" className={cn("flex min-w-0 flex-col items-center gap-1 rounded-tile bg-white p-2 text-center", big && "col-span-2 sm:col-span-3 sm:flex-row sm:text-left")}>
      <HomePicture piece={piece} className={cn("shrink-0", big ? "h-32 w-32" : "h-20 w-20")} />
      <span className="flex min-w-0 flex-col leading-tight">
        <span className={cn("font-extrabold", big ? "text-name font-display" : "text-note")}>{piece.name}</span>
        <span className="text-fine font-bold text-dim">{[t(`deskSeasonTier_${piece.tier}`, lang), tf("shopCoins", lang, { n: coinsText(priceFor(piece)) })].join(" · ")}</span>
        {big && <span className="text-fine font-bold text-dim">{homeWords(piece, lang).slice(1).join(" · ")}</span>}
      </span>
    </li>
  );
}

// A plant on the rack or in the Surprise: its picture, its name, and its marks.
function PlantTile({ plant, colorway, marks = [], testId }) {
  return (
    <li data-testid={testId} className="flex min-w-0 flex-col items-center gap-1 rounded-tile bg-white p-1.5 text-center">
      <HomePicture plant={plant} colorway={colorway} className="h-14 w-14" />
      <span className="text-fine font-extrabold leading-tight">{plantNoun(plant)}</span>
      {colorway && <span className="text-fine font-bold leading-tight text-dim">{colorway}</span>}
      {marks.map((mark) => (
        <span key={mark.label} className={cn("flex items-center gap-1 rounded-full px-2 py-0.5 text-fine font-extrabold", mark.tint)}>
          {mark.icon}
          {mark.label}
        </span>
      ))}
    </li>
  );
}

function SeasonBody({ entry, shop, lang }) {
  const shelf = Array.isArray(entry.items) ? entry.items : [];
  const rack = rackRows(entry);
  const surprise = entry.surprise || {};
  const odds = festivalOdds(entry, { months: [...MONTHS, ...HOME_MONTHS], shop });
  const seasonWord = t(`homeSeason_${entry.season}`, lang);
  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="flex min-w-0 flex-col gap-2">
        <Heading title={t("deskSeasonShelf", lang)} sub={t("deskSeasonShelfSub", lang)} />
        <ul className="grid grid-cols-2 gap-2 rounded-tile bg-tint-mint p-2 sm:grid-cols-3">
          {shelf.map((piece, i) => (
            <ShelfPiece key={piece?.id || i} piece={piece} big={i === 0} lang={lang} />
          ))}
        </ul>
      </div>
      <div className="flex min-w-0 flex-col gap-4">
        <div className="flex flex-col gap-2">
          <Heading title={t("deskSeasonRack", lang)} sub={t("deskSeasonRackSub", lang)} />
          <ul className="grid grid-cols-3 gap-2 rounded-tile bg-tint-sand p-2 sm:grid-cols-4">
            {rack.map((row) => (
              <PlantTile
                key={row.plant}
                plant={row.plant}
                testId="season-rack"
                marks={[
                  ...(row.everyday ? [{ label: t("deskSeasonEveryday", lang), tint: "bg-tint-sand" }] : [{ label: seasonWord, tint: "bg-tint-mint" }]),
                  ...(row.pinned ? [{ label: t("deskSeasonPinned", lang), tint: "bg-tint-butter", icon: <Pin aria-hidden="true" size={12} strokeWidth={2.8} /> }] : []),
                ]}
              />
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-2">
          <div className="flex items-center gap-3">
            <HomePicture piece={{ kind: "seed", surprise: true }} className="h-16 w-16 shrink-0" />
            <Heading title={t("deskSeasonSurprise", lang)} sub={t("deskSeasonSurpriseSub", lang)} />
          </div>
          <ul className="grid grid-cols-3 gap-2 rounded-tile bg-tint-sand p-2 sm:grid-cols-4">
            {[...(surprise.pool || []).map((p) => ({ ...p, only: false })), ...(surprise.only || []).map((p) => ({ ...p, only: true }))].map((p) => (
              <PlantTile
                key={`${p.plant}:${p.colorway}:${p.only}`}
                plant={p.plant}
                colorway={p.colorway}
                testId="season-surprise"
                marks={[...(isOdd(p.plant) ? [{ label: t("homeOddSeed", lang), tint: "bg-tint-lilac" }] : []), ...(p.only ? [{ label: t("deskSeasonOnly", lang), tint: "bg-tint-blush" }] : [])]}
              />
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-2">
          <Heading title={t("deskSeasonOdds", lang)} sub={t(`homeOddFrom_${entry.season}`, lang)} />
          <ul className="flex flex-col divide-y divide-lip rounded-tile bg-tint-lilac px-2">
            {odds.map((odd) => (
              <li key={odd.plant} data-testid="season-odd" className="flex items-center gap-3 py-1.5">
                <HomePicture plant={odd.plant} className="h-12 w-12 shrink-0" />
                <span className="flex min-w-0 flex-col leading-tight">
                  <span className="text-note font-extrabold">{odd.noun}</span>
                  <span className="text-fine font-bold text-dim">
                    {[odd.every ? t("homeOddFrom_all", lang) : null, odd.months.length ? tf("deskSeasonOddMonths", lang, { list: odd.months.map((m) => monthLabel(m)).join(", ") }) : t("deskSeasonOddNone", lang)].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <p className="text-fine font-bold text-dim">{t("deskSeasonOddsSub", lang)}</p>
        </div>
      </div>
    </div>
  );
}

const PILL = { settled: "bg-tint-sand", waiting: "bg-tint-butter", approved: "bg-tint-mint", held: "bg-tint-blush", missed: "bg-tint-blush" };
const PILL_WORD = { settled: "deskSeasonSettled", waiting: "deskShopWaiting", approved: "deskShopInOutbox", held: "deskSeasonHeld", missed: "deskSeasonMissed" };

function SeasonCard({ row, entry, state, reserved, shop, onChange, lang }) {
  const settled = state === "settled";
  const [open, setOpen] = useState(!settled);
  const title = tf("deskSeasonTitle", lang, { season: t(`homeSeason_${row.season}`, lang), year: row.year });
  const problems = entry && !settled ? seasonDeskProblems(entry, { reserved }) : [];
  const approved = state === "approved";
  const held = state === "held";
  return (
    <article data-testid="home-season" data-season={row.key} data-state={state} className="surface flex flex-col gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <h3 className="font-display text-name font-bold leading-tight">{title}</h3>
          <p className="text-note font-bold text-dim">{tf("deskSeasonMonths", lang, { from: monthLabel(row.months[0]), to: monthLabel(row.months[2]) })}</p>
        </div>
        <Pill tint={PILL[state]}>{t(PILL_WORD[state], lang)}</Pill>
      </div>
      {entry && (
        <button type="button" aria-expanded={open} onClick={() => setOpen((was) => !was)} className="flex min-h-11 items-center gap-2 self-start text-read font-extrabold">
          <ChevronDown aria-hidden="true" size={18} strokeWidth={2.8} className={cn("transition-transform", open && "rotate-180")} />
          {t(open ? "deskSeasonHide" : "deskSeasonShow", lang)}
        </button>
      )}
      {entry && open && <SeasonBody entry={entry} shop={shop} lang={lang} />}
      {state === "missed" && <p className="text-note font-bold text-dim">{t("deskSeasonMissedSub", lang)}</p>}
      {entry && !settled && (
        <>
          <div className="flex flex-col gap-1 rounded-tile bg-tint-sand px-3 py-2">
            <Check ok={problems.length === 0}>{problems.length ? tf("deskShopProblems", lang, { list: problems.join(", ") }) : t("deskSeasonChecksOk", lang)}</Check>
          </div>
          {approved ? (
            <button type="button" onClick={() => onChange(row.key, "status", "waiting")} className="btn btn-secondary mb-1 h-11 self-start px-4 text-read">
              {t("deskTakeBack", lang)}
            </button>
          ) : (
            <div className="grid gap-2 sm:grid-cols-3">
              <button type="button" disabled={problems.length > 0} onClick={() => onChange(row.key, "status", "approved")} className="btn mb-1 h-12 rounded-control bg-gold text-speech font-bold shadow-lip-gold-sm">
                {tf("deskSeasonApprove", lang, { season: title })}
              </button>
              <button type="button" onClick={() => onChange(row.key, "round")} className="btn mb-1 h-12 rounded-control bg-white text-speech font-semibold shadow-lip">
                {t("deskSeasonAgain", lang)}
              </button>
              <button type="button" onClick={() => onChange(row.key, "status", held ? "waiting" : "held")} className="btn mb-1 h-12 rounded-control bg-white text-speech font-semibold shadow-lip">
                {t(held ? "deskShopUnhold" : "deskShopHold", lang)}
              </button>
            </div>
          )}
        </>
      )}
    </article>
  );
}

export default function HomeSeasons({ desk }) {
  const { lang, seasonRows = [], seasonsDue = [], seasonStore = {}, shopStore = {}, changeSeason, reservedOf } = desk;
  const cards = seasonRows.map((row) => {
    if (row.row) return { row, entry: row.row, state: "settled" };
    const entry = seasonStore[row.key] || null;
    if (!seasonsDue.includes(row.key)) return { row, entry: null, state: "missed" };
    return { row, entry, state: entry?.status || "waiting" };
  });
  return (
    <DeskSection id="seasons" title={t("deskSeasonsTitle", lang)} sub={t("deskSeasonsSub", lang)}>
      {cards.length === 0 ? (
        <EmptyState>{t("deskSeasonsNone", lang)}</EmptyState>
      ) : (
        <div className="grid gap-3">
          {cards.map(({ row, entry, state }) => (
            <SeasonCard key={row.key} row={row} entry={entry} state={state} reserved={reservedOf ? reservedOf(`season:${row.key}`) : undefined} shop={shopStore} onChange={changeSeason} lang={lang} />
          ))}
        </div>
      )}
      <p className="text-note font-bold text-dim">{t("deskSeasonsFallback", lang)}</p>
    </DeskSection>
  );
}
