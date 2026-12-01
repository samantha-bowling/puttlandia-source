import { Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, Sparkles } from "lucide-react";
import Swatch, { BallSwatch } from "@/components/game/shop/Swatch";
import ModelPicture from "@/components/game/shop/ModelPicture";
import PrizeStand from "@/components/game/shop/PrizeStand";
import { DEFAULT_CAR, carById, finishedCar, useChosenCar } from "@/lib/garage";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useSpokenLine } from "@/lib/voices";
import { CounterSlip } from "@/design/scene";
import { speakerName } from "@/dialogue/engine";
import { personByKey } from "@/people/registry";

// The prize counter's parts (docs/economy.md, section 12): the coin chip, paper tickets, prizes on shelves, and the
// shopkeeper's speech. Tickets are ink on paper; gold is kept for "Trade in". Whether a prize can be had is said by the
// ticket's edge and words as well as colour: a solid edge and the price, a dashed edge and "N more", or a tick and
// "Yours".

// "November 2026" for "2026-11", or "November" with { month: "long" } alone.
export function monthText(month, parts = { month: "long", year: "numeric" }) {
  const date = new Date(`${month}-01T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? month : date.toLocaleDateString("en-US", { ...parts, timeZone: "UTC" });
}

export const coinsText = (n) => Math.max(0, Math.floor(n || 0)).toLocaleString("en-US");

export function CoinIcon({ size = 26 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className="shrink-0">
      <circle cx="12" cy="12" r="11" className="fill-paper" />
      <circle cx="12" cy="12" r="8" className="fill-gold" />
      <circle cx="12" cy="12" r="4.5" fill="none" strokeWidth="2.2" className="stroke-gold-lip" />
    </svg>
  );
}

export function CoinChip({ balance, lang }) {
  return (
    <span role="status" aria-label={tf("shopCoins", lang, { n: coinsText(balance) })} className="flex h-12 items-center gap-1.5 rounded-full bg-white pl-2 pr-3.5 shadow-lip">
      <CoinIcon />
      <span aria-hidden="true" className="font-display text-head font-bold">
        {coinsText(balance)}
      </span>
    </span>
  );
}

// A prize's state at the counter: "yours", "can" (enough coins), or "short" with how many more.
export function prizeState(piece, { owned, balance, price }) {
  if (owned.has(piece.id)) return { state: "yours" };
  return balance >= price ? { state: "can" } : { state: "short", more: price - balance };
}

// The tag always shows the price (review, 2026-11-10): solid when the player can trade in, dashed with "{n} to go" under
// it when not yet. `onDark`: the grand prize's tag, on the dark counter.
export function Ticket({ state, more, price, lang, className, onDark = false }) {
  if (state === "yours") {
    return (
      <span className={cn("inline-flex h-[26px] -rotate-3 items-center gap-1 rounded-md bg-turf-dark px-2.5 text-note font-extrabold text-white", className)}>
        <Check aria-hidden="true" size={14} strokeWidth={3.4} />
        {t("shopTicketYours", lang)}
      </span>
    );
  }
  if (state === "short") {
    return (
      <span className={cn("inline-flex flex-col items-center gap-0.5", className)}>
        {/* The white fill shows between the dashes, which is what keeps them visible on the dark counter: keep the
            background under the border (no bg-clip-padding). */}
        <span className="inline-flex h-[26px] -rotate-3 items-center rounded-md border-2 border-dashed border-dim bg-white px-2.5 font-display text-read font-bold text-ink">{coinsText(price)}</span>
        <span className={cn("text-fine font-extrabold", onDark ? "text-ink-soft" : "text-dim")}>{tf("shopTicketToGo", lang, { n: coinsText(more) })}</span>
      </span>
    );
  }
  return (
    <span className={cn("inline-flex h-[26px] -rotate-3 items-center rounded-md border-2 border-ink bg-white px-2.5 font-display text-read font-bold", className)}>
      {coinsText(price)}
    </span>
  );
}

const KIND_WORD = { ball_skin: "shopKindBall", trail: "shopKindTrail" };

export function spokenPrize(piece, { state, more }, price, lang) {
  const word = state === "yours" ? t("shopSpokenYours", lang) : state === "short" ? tf("shopSpokenMore", lang, { n: coinsText(more) }) : t("shopSpokenCan", lang);
  return tf("shopSpoken", lang, { name: piece.name, kind: t(KIND_WORD[piece.kind] || "shopKindBall", lang).toLowerCase(), price: coinsText(price), state: word });
}

// One prize on a shelf: its look, its ticket, and its name under the board. One button, with its full spoken name.
export function Prize({ piece, price, status, onPick, lang, size = 50 }) {
  return (
    <button
      type="button"
      onClick={() => onPick(piece)}
      aria-label={spokenPrize(piece, status, price, lang)}
      className="flex min-h-[44px] flex-col items-center gap-1.5 rounded-tile px-0.5 pb-1 pt-1 text-ink"
    >
      <span className="flex h-[54px] items-end justify-center">
        <GolfPicture piece={piece} size={size} />
      </span>
      <Ticket {...status} price={price} lang={lang} />
    </button>
  );
}

// A golf piece as a 3D picture where it is a thing (owner, 2026-11-24): a ball look on the ball itself, a paint, decal
// or trim on the player's own car (the Garage's model, src/lib/garage.js finishedCar), drawn by the shared picture
// renderer (ModelPicture), its drawn swatch standing in until the picture is ready. A trail, a Cheer or an Ace Party is
// motion, so it stays drawn here (its piece page plays it).
const CAR_KINDS = { paint: "paint", decal: "decal", trim: "trim" };
export function GolfPicture({ piece, size = 50 }) {
  const chosen = useChosenCar();
  const swatch = <Swatch item={piece} size={size} />;
  if (piece.kind === "ball_skin") return <ModelPicture spec={{ ball: piece }} className="block" style={{ width: size + 4, height: size + 4 }} fallback={<BallSwatch item={piece} size={size} />} />;
  const slot = CAR_KINDS[piece.kind];
  if (!slot) return swatch;
  const car = finishedCar(carById(chosen) || carById(DEFAULT_CAR), { [slot]: piece });
  if (!car?.asset || (slot === "paint" && !car.paint) || (slot !== "paint" && !car[slot])) return swatch;
  const spec = { asset: car.asset, params: car.params, side: true, ...(car.decal || car.trim ? { dress: { decal: car.decal || null, trim: car.trim || null, band: car.band || null } } : {}) };
  return <ModelPicture spec={spec} className="block" style={{ width: size + 40, height: size + 10 }} fallback={swatch} />;
}

// The two switches over a counter's shelves (owner, 2026-11-23): what it is for (your ball, your car; the garden,
// seeds, your companion), then which shelf, one shelf shown at a time. `uses` and `aisles`: [{ id, label }]; an aisle
// with nothing in it for this use is not offered.
export function ShelfPicker({ uses, use, onUse, aisles, aisle, onAisle, lang }) {
  return (
    <div className="flex flex-col gap-3">
      {uses.length > 1 && (
        <div role="group" aria-label={t("shopUsesLabel", lang)} className="flex gap-1 rounded-full bg-tint-sand p-1">
          {uses.map((row) => (
            <button
              key={row.id}
              type="button"
              aria-pressed={use === row.id}
              onClick={() => onUse(row.id)}
              className={cn("min-h-[44px] flex-1 rounded-full px-2 font-display text-read font-bold leading-tight", use === row.id ? "bg-ink text-paper" : "text-ink")}
            >
              {row.label}
            </button>
          ))}
        </div>
      )}
      {aisles.length > 1 && (
        <div role="group" aria-label={t("shopShelvesNav", lang)} className="flex flex-wrap gap-1.5">
          {aisles.map((row) => (
            <button
              key={row.id}
              type="button"
              aria-pressed={aisle === row.id}
              onClick={() => onAisle(row.id)}
              className={cn("min-h-[44px] rounded-full px-4 text-read font-extrabold", aisle === row.id ? "bg-turf-dark text-white" : "bg-tint-sand text-ink")}
            >
              {row.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// A shelf's heading: its name the full width, and when it is here till on one line under it (owner, 2026-11-23).
export function ShelfHeading({ title, sub, as: Tag = "h2" }) {
  return (
    <div className="flex flex-col gap-0.5 px-1">
      <Tag className="font-display text-head font-bold leading-tight">{title}</Tag>
      {sub && <p className="truncate text-note font-extrabold text-dim">{sub}</p>}
    </div>
  );
}

// Pieces in rows of `size`, one board under each row, so a name always sits under its prize.
const rows = (pieces, size) => Array.from({ length: Math.ceil(pieces.length / size) }, (_, i) => pieces.slice(i * size, i * size + size));

// A shelf: a heading, the prizes standing on a board, and their names under it.
// `label`: a group's eyebrow over its rows (a shelf split by kind: balls, paint), in place of a heading.
export function Shelf({ id, title, sub, label, pieces, priceOf, statusOf, onPick, lang, board = "bg-tint-lilac shadow-board-lilac", columns = 3 }) {
  if (!pieces.length) return null;
  const grid = { 4: "grid-cols-4", 5: "grid-cols-5", 6: "grid-cols-6" }[columns] || "grid-cols-3";
  return (
    <section id={id} className="flex scroll-mt-6 flex-col">
      {title && (
        <div className="mb-2">
          <ShelfHeading title={title} sub={sub} />
        </div>
      )}
      {label && <h3 className="eyebrow mb-2 px-1 text-dim">{label}</h3>}
      {rows(pieces, columns).map((row) => (
        <div key={row[0].id} className="mb-3 flex flex-col last:mb-0">
          <div className={cn("grid items-end gap-1.5 px-1.5", grid)}>
            {row.map((piece) => (
              <Prize key={piece.id} piece={piece} price={priceOf(piece)} status={statusOf(piece)} onPick={onPick} lang={lang} />
            ))}
          </div>
          <div aria-hidden="true" className={cn("mt-2 h-3.5 rounded-md", board)} />
          <div aria-hidden="true" className={cn("grid gap-1.5 px-1.5 pt-1.5", grid)}>
            {row.map((piece) => (
              <span key={piece.id} className="text-center text-fine font-extrabold leading-tight">
                {piece.name}
              </span>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

// The shopkeeper, saying something, in a speech bubble (`bubble`: paper on the dark counter, white on paper). `who`
// names the keeper (the Pro Shop's by default), `Icon` and `tint` are their badge (the Garage's is a car on sky).
// The keeper's line is said in their voice (src/lib/voices.js; the Pro Shop's keeper, or the Garage's), the words
// showing at once.
const KEEPER_VOICES = { shopKeeper: "keeper:proshop", garageKeeper: "keeper:garage" };

// A keeper at their counter, on the counter slip (src/design/scene.jsx; the owner, 2026-11-19: every keeper speaks the
// way a scene's speakers do), with their photograph and their name: `who` names a counter's own keeper (the Pro Shop's,
// the Garage's), or `voice` another keeper's person key, with `name` their name in words where the caller has it.
// `Icon` and `tint` stand in for a photograph when the keeper has no figure.
// `smalltalk` a pleasantry that gives way to business when lines take turns (src/lib/voices.js, SpeakingTurns): it
// takes no room until its turn, then opens as the keeper starts talking (at once with reduced motion), and is never
// shown if it gives way, so nothing at the counter moves when there is business. `onTurn` hears where it is in the
// turns; `active` false shows it without saying it. A tap on a keeper talking hushes them, and whoever is next goes on.
export function Keeper({ text, lang, className, who = "shopKeeper", Icon = Sparkles, tint = "bg-tint-lilac", voice = null, name = null, smalltalk = false, active = true, onTurn = null }) {
  const key = voice || KEEPER_VOICES[who] || null;
  const spoken = useSpokenLine(text, key, { reveal: false, smalltalk, active });
  const person = key ? personByKey(key) : null;
  useEffect(() => {
    onTurn?.(spoken.turn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spoken.turn]);
  if (smalltalk && (spoken.turn === "waiting" || spoken.turn === "skipped")) return null;
  const stand = (
    <span className={cn("flex h-full w-full items-center justify-center", tint)}>
      <Icon size={26} strokeWidth={2.5} className="text-ink" />
    </span>
  );
  return (
    // The greeting opens by height, so it clips; the margin it takes back gives the slip's shadow room inside the clip.
    <div className={cn(smalltalk && "-mx-2 -mb-4 animate-speak-up overflow-hidden px-2 pb-4 motion-reduce:animate-none", className)}>
      {/* voice: said by useSpokenLine(text) above, in the keeper's own voice */}
      <CounterSlip data-testid="keeper-slip" body={person?.id || null} stand={stand} name={name || (person ? speakerName(person, (k) => t(k, lang)) : t(who, lang))} text={text} onHush={spoken.hush} />
    </div>
  );
}

// The lit pedestal a prize turns on.
// `stand` (owner, 2026-12-01): { ball } or { model }, and the prize's `colors`: the pedestal and the prize drawn as one
// little 3D scene (PrizeStand: Polyfork's pedestal, its cushion chosen for the prize). The drawn pedestal and
// `children` stay until it is drawn, and come back if it cannot be; once it is, `children` go, so their own canvas
// gives its context back. The spotlight beam is light, not an object, so it stays drawn either way.
export function Pedestal({ children, className, stand = null }) {
  const [standing, setStanding] = useState(false);
  const drawn = !stand || !standing;
  // The prize's room, kept while its drawing is gone, so the counter does not jump.
  const room = useRef(null);
  const [kept, setKept] = useState(null);
  const onState = (on) => {
    if (on && room.current) setKept({ width: room.current.offsetWidth, height: room.current.offsetHeight });
    setStanding(on);
  };
  return (
    <div className={cn("relative flex flex-col items-center", className)}>
      <div aria-hidden="true" className="pointer-events-none absolute -top-8 left-1/2 h-[300px] w-[200px] -translate-x-1/2 bg-paper/10 [clip-path:polygon(38%_0,62%_0,100%_100%,0_100%)]" />
      <div ref={room} className="relative" style={drawn ? undefined : kept || undefined}>
        {drawn && children}
      </div>
      <div aria-hidden="true" className={cn("relative -mt-2 h-[26px] w-[150px] rounded-[50%] bg-tint-butter shadow-lip-gold transition-opacity duration-300", drawn ? "opacity-100" : "opacity-0")} />
      <div aria-hidden="true" className={cn("h-12 w-[110px] rounded-b-tile bg-tint-lilac transition-opacity duration-300", drawn ? "opacity-100" : "opacity-0")} />
      <div aria-hidden="true" className={cn("h-4 w-[150px] rounded-full bg-tint-lilac shadow-board-lilac transition-opacity duration-300", drawn ? "opacity-100" : "opacity-0")} />
      {stand && <PrizeStand {...stand} onState={onState} className="absolute -top-4 bottom-0 left-1/2 w-[230px] -translate-x-1/2" />}
    </div>
  );
}

// A counter's screen, dark (the Pro Shop's prize counter, the Garage): the header (back, title, coins), whatever stands
// on the counter, and the paper sheet below. `onBack` goes back inside the screen; without it, the way back is to town.
// `balance` null: no coin chip (the Garage before the shop opens).
// `wide`: a computer's window, the counter laid out across 1120 instead of a phone's column (the Garage).
export function CounterPage({ topRef, balance, lang, eyebrow, title, onBack, backLabel, wide = false, children }) {
  const back = onBack ? (
    <button type="button" onClick={onBack} aria-label={backLabel} className="btn btn-icon">
      <ChevronLeft aria-hidden="true" size={24} strokeWidth={3} />
    </button>
  ) : (
    <Link to="/town" aria-label={t("shopBackTown", lang)} className="btn btn-icon">
      <ChevronLeft aria-hidden="true" size={24} strokeWidth={3} />
    </Link>
  );
  return (
    <div className="min-h-dvh bg-ink">
      <main className={cn("mx-auto flex min-h-dvh w-full flex-col safe-top", wide ? "max-w-[1168px] px-6 pt-4" : "max-w-md")}>
        <header className="flex items-center justify-between gap-2 px-4 pt-4">
          {back}
          <h1 ref={topRef} tabIndex={-1} className="flex min-w-0 flex-col items-center whitespace-nowrap outline-none">
            <span className="eyebrow text-ink-soft">{eyebrow}</span>
            <span className="font-display text-key font-bold leading-none text-paper">{title}</span>
          </h1>
          {balance === null ? <span aria-hidden="true" className="w-12 shrink-0" /> : <CoinChip balance={balance} lang={lang} />}
        </header>
        {children}
      </main>
    </div>
  );
}

// The paper sheet under a counter.
export function CounterSheet({ children, tone = "bg-paper" }) {
  return <div className={`mt-6 flex flex-1 flex-col gap-5 rounded-t-sheet px-4 pb-8 pt-6 ${tone}`}>{children}</div>;
}
