import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, HelpCircle, Lock, Sprout } from "lucide-react";
import { toast } from "sonner";
import ModelPicture from "@/components/game/shop/ModelPicture";
import ModelStage from "@/components/game/ModelStage";
import { CoinIcon, CounterPage, CounterSheet, Keeper, Pedestal, ShelfHeading, ShelfPicker, Ticket, coinsText, monthText } from "@/components/game/shop/parts";
import { homeOnSale, homeRedeemProblem, isCopyKind, priceFor } from "@/economy/counter";
import { FURNISHING_FIT, ODD_SEASONS } from "@/economy/home-garden";
import { SURPRISE_ODD_CHANCE, seasonYearOf } from "@/economy/home-seasons";
import { festivalStanding, oddSeedProblem } from "@/economy/odd-seeds";
import { ownsPurchase, wallet } from "@/economy/wallet";
import { HOME_PIECES, PLANTS } from "@/game/home-layout";
import { TONICS } from "@/game/tonic-list";
import { homePreview, packetPreview, surpriseChoices } from "@/game/home-preview";
import { pieceColors } from "@/game/prize-stand";
import { t, tf } from "@/lib/i18n";
import { buyHome, undoHome } from "@/lib/prize-counter";
import { boughtCopies } from "@/lib/save";
import { cn } from "@/lib/utils";
import { COLOR } from "@/design/tokens";
import { useWorldProgress } from "@/lib/world-store";
import { Slot } from "@/lib/slots";

// The Pro Shop's Home & Garden counter (docs/design/home-garden-counter.md, phase 2; docs/home.md 10.1): the counter
// beside Golf, for players who took up the Ministry. Hollis Marrow keeps it, in a glasshouse at night: the season's
// centrepiece on the pedestal, then the shelves: new this month, the season's furnishings, the seed rack (the Ministry
// Surprise, the season's packets, the everyday ones) and the pieces coming back. Every piece is its real model in the
// look it sells in (a picture on the shelf, turning live when opened). A furnishing or a packet can be bought again and
// again (the tray counts them); an accessory once. Undo puts the coins back until the player leaves the counter.

const HOLLIS = ["homeKeeperLine1", "homeKeeperLine2", "homeKeeperLine3"];
const dayNumber = (day) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86400000) || 0;
const KIND_WORD = { furnishing: "homeKindFurnishing", accessory: "homeKindAccessory", seed: "homeKindSeed", tonic: "homeKindTonic" };

// What a piece shows: a furnishing or a plant, its model; a Surprise, its packet; an accessory, its wear model.
// The centrepiece on the 3D pedestal, its cushion chosen for it (owner, 2026-12-01). A Surprise packet, or a piece with
// no model, keeps the drawn pedestal.
function standOf(piece) {
  if (!piece || piece.surprise) return null;
  const view = homePreview(piece);
  if (!view?.asset || (view.kind !== "model" && view.kind !== "accessory")) return null;
  return { model: { asset: view.asset, params: view.params || null, surface: view.surface || null, crop: view.crop || null }, colors: pieceColors(piece) };
}

function PieceLook({ piece, live = false, className }) {
  const view = homePreview(piece);
  if (piece.surprise) return <SurprisePacket className={className} live={live} />;
  if (view?.kind === "accessory") {
    // The owner's wear model in its colours (owner, 2026-11-30: the hat on the shelf is the hat on the animal); its two
    // colours stand in until it arrives, and for good if it cannot.
    const swatch = (
      <span className="flex h-3/5 w-3/5 -rotate-6 overflow-hidden rounded-xl shadow-lip">
        {view.colors.map((colour, i) => (
          <span key={`${colour}-${i}`} className="h-full flex-1" style={{ background: colour }} />
        ))}
      </span>
    );
    if (!view.asset) return <span aria-hidden="true" className={cn("flex items-center justify-center", className)}>{swatch}</span>;
    if (live) return <ModelStage asset={view.asset} params={view.params} className={className} fallback={swatch} />;
    return <ModelPicture spec={{ asset: view.asset, params: view.params }} className={className} fallback={<span className="absolute inset-0 flex items-center justify-center">{swatch}</span>} />;
  }
  if (view?.kind !== "model") return null;
  const standIn = <span className="absolute inset-[18%] rounded-[40%] bg-tint-mint" style={piece.color ? { background: piece.color } : undefined} />;
  if (live) return <ModelStage asset={view.asset} params={view.params} surface={view.surface || null} crop={view.crop || null} className={className} fallback={standIn} />;
  return <ModelPicture spec={view} className={className} fallback={standIn} />;
}

// The sealed packet's faces: a gold question mark on its front and on its seal. Drawn, not modelled: the model carries
// no text (docs/models/brief-home-garden.md).
const mark = (ground, ink) => (g, w, h) => {
  g.fillStyle = ground;
  g.fillRect(0, 0, w, h);
  g.fillStyle = ink;
  g.font = `700 ${Math.round(h * 0.7)}px DynaPuff, system-ui, sans-serif`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("?", w / 2, h * 0.55);
};
export const SURPRISE_FACES = Object.freeze({
  "front-face": { key: "surprise-front", w: 200, h: 240, draw: mark(COLOR.ink, COLOR.gold) },
  "seal-face": { key: "surprise-seal", w: 128, h: 128, draw: mark(COLOR.popDeep, COLOR.paper) },
});

// The Ministry Surprise: the owner's sealed seed packet (`own-seed-packet`, style "surprise"), its marks drawn on.
function SurprisePacket({ className, live = false }) {
  const packet = { ...packetPreview({ kind: "seed", surprise: true }), faces: SURPRISE_FACES };
  const drawn = (
    <span className="absolute inset-[10%] flex -rotate-6 flex-col items-center justify-center rounded-xl bg-ink text-gold shadow-[inset_0_0_0_3px_theme(colors.gold.DEFAULT)]">
      <span className="font-display text-page font-bold leading-none">?</span>
    </span>
  );
  if (live) return <ModelStage asset={packet.asset} params={packet.params} faces={packet.faces} label="" className={className} fallback={drawn} />;
  return <ModelPicture spec={packet} className={className} fallback={drawn} />;
}

function Tile({ piece, status, count, locked, onPick, lang }) {
  const price = priceFor(piece);
  const label = [
    piece.name,
    coinsText(price),
    locked
      ? t("homeChampionsOnly", lang)
      : status.state === "yours"
        ? t("shopTicketYours", lang)
        : status.state === "short"
          ? tf("shopTicketToGo", lang, { n: coinsText(status.more) })
          : "",
    count ? tf("homeInTray", lang, { n: count }) : "",
  ]
    .filter(Boolean)
    .join(". ");
  return (
    <button
      type="button"
      onClick={() => onPick(piece)}
      aria-label={label}
      className="flex min-h-[44px] flex-col items-center gap-1.5 rounded-tile px-0.5 pb-1 pt-1 text-ink"
    >
      <span className="relative flex h-[84px] w-[84px] items-end justify-center">
        <PieceLook piece={piece} className={cn("absolute inset-0", locked && "opacity-60 grayscale")} />
        {ODD_SEASONS[piece.base] && (
          <span
            aria-hidden="true"
            className="absolute -top-1 left-0 right-0 mx-auto w-fit rounded-md bg-[repeating-linear-gradient(45deg,theme(colors.gold.DEFAULT)_0_6px,theme(colors.pop.DEFAULT)_6px_12px)] px-1.5 text-fine font-extrabold tracking-wide text-ink"
          >
            {t("homeOddSeedShort", lang)}
          </span>
        )}
        {locked && <Lock aria-hidden="true" size={18} strokeWidth={2.8} className="absolute bottom-1 right-1 rounded-full bg-white p-0.5 text-pop-deep" />}
        {count > 0 && (
          <span aria-hidden="true" className="absolute right-0 top-0 rounded-full bg-turf-dark px-1.5 text-fine font-extrabold text-white">
            ×{count}
          </span>
        )}
      </span>
      {locked ? (
        <span className="inline-flex h-[26px] -rotate-3 items-center rounded-md border-2 border-dashed border-pop-deep bg-white px-2 text-fine font-extrabold text-pop-deep">
          {t("homeChampionsOnly", lang)}
        </span>
      ) : (
        <Ticket {...status} price={price} lang={lang} />
      )}
    </button>
  );
}

const rows = (pieces, size) => Array.from({ length: Math.ceil(pieces.length / size) }, (_, i) => pieces.slice(i * size, i * size + size));

// `label`: a group's eyebrow over its rows (Small, Everyday, Large; Sealed, This season, All year).
function HomeShelf({ id, label, pieces, columns = 3, board = "bg-tint-mint shadow-board-mint", tileProps, lang }) {
  if (!pieces.length) return null;
  const grid = { 4: "grid-cols-4", 5: "grid-cols-5" }[columns] || "grid-cols-3";
  return (
    <section id={id} className="flex scroll-mt-6 flex-col">
      {label && <h3 className="eyebrow mb-2 px-1 text-dim">{label}</h3>}
      {rows(pieces, columns).map((row) => (
        <div key={row[0].id} className="mb-3 flex flex-col last:mb-0">
          <div className={cn("grid items-end gap-1.5 px-1.5", grid)}>
            {row.map((piece) => (
              <Tile key={piece.id} piece={piece} {...tileProps(piece)} lang={lang} />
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

// What a piece is, in a line: a furnishing's tiles, a seed's days, a Surprise's odds.
function aboutPiece(piece, lang) {
  if (piece.surprise) return tf("homeAboutSurprise", lang, { n: piece.pool.length + piece.only.length, odds: Math.round(1 / SURPRISE_ODD_CHANCE) });
  if (piece.kind === "furnishing") {
    const size = HOME_PIECES[piece.base]?.size;
    return size ? tf("homeAboutTiles", lang, { w: size[0], d: size[1] }) : "";
  }
  if (piece.kind === "seed") return tf("homeAboutSeed", lang, { n: PLANTS[piece.base]?.days || 3 });
  if (piece.kind === "tonic") {
    const only = TONICS[piece.base]?.only;
    return `${t(`almanacAbout_${piece.base}`, lang)} ${only ? tf("homeTonicOnly", lang, { plant: t(`plant_${only}`, lang) }) : t("homeTonicAny", lang)}`;
  }
  if (piece.kind === "accessory") return t("homeAboutAccessory", lang);
  return "";
}

export default function HomeCounter({ save, live, today, stock, lang, wide, tabs }) {
  const progress = useWorldProgress();
  const { balance } = useMemo(() => wallet(save, undefined, today), [save, today]);
  const copies = useMemo(() => boughtCopies(save), [save]);
  const [view, setView] = useState({ name: "counter" });
  const [made, setMade] = useState([]);
  // One shelf at a time, by use (owner, 2026-11-23): the garden, seeds, your companion; then which shelf.
  const [use, setUse] = useState("garden");
  const [aisle, setAisle] = useState("month");
  const topRef = useRef(null);
  useEffect(() => {
    topRef.current?.focus({ preventScroll: true });
    window.scrollTo?.(0, 0);
  }, [view.name, view.id]);

  const home = stock.home;
  // A garden tonic is named from its words (phase 4c); the dealt pieces carry their own names.
  const named = (piece) => (piece.kind === "tonic" ? { ...piece, name: t(`tonic_${piece.base}`, lang) } : piece);
  const pieces = homeOnSale(stock).map(named);
  const canTrade = save === live;
  const centrepiece = home.season.find((piece) => piece.tier === "centrepiece") || null;
  const furnishings = home.season.filter((piece) => piece !== centrepiece);
  const lockedOf = (piece) => oddSeedProblem(piece, progress, today) === "champion";
  const statusOf = (piece) => {
    if (!isCopyKind(piece.kind) && ownsPurchase(save, piece.id)) return { state: "yours" };
    const price = priceFor(piece);
    return balance >= price ? { state: "can" } : { state: "short", more: price - balance };
  };
  const tileProps = (piece) => ({
    status: statusOf(piece),
    count: copies[piece.id] || 0,
    locked: lockedOf(piece),
    onPick: (p) => setView({ name: "piece", id: p.id }),
  });
  const season = seasonYearOf(today.slice(0, 7)).season;
  const next = monthText(today.slice(0, 7), { month: "long" });
  const keeperLine = t(HOLLIS[dayNumber(today) % HOLLIS.length], lang);
  // The dark counter (a call, not a component made here, so nothing under it is made again on every render).
  const page = (props, children) => (
    <CounterPage topRef={topRef} balance={balance} lang={lang} eyebrow={t("shopEyebrow", lang)} title={t("shopTitle", lang)} wide={wide} {...props}>
      {children}
    </CounterPage>
  );

  if (view.name === "piece") {
    const piece = pieces.find((row) => row.id === view.id);
    if (piece) {
      const price = priceFor(piece);
      const status = statusOf(piece);
      const problem = canTrade ? homeRedeemProblem(save, piece.id, today, { progress }) : "busy";
      const count = copies[piece.id] || 0;
      const undoable = made.findLast((entry) => entry.key === piece.id);
      const standing = ODD_SEASONS[piece.base] ? festivalStanding(progress, today) : null;
      const buy = () => {
        const entry = buyHome(piece.id, today, { progress });
        if (!entry) {
          toast(t("shopDidNotGo", lang));
          return;
        }
        setMade((list) => [...list, entry]);
        toast(tf(piece.kind === "tonic" ? "homeBoughtTonic" : isCopyKind(piece.kind) ? "homeBoughtCopy" : "homeBoughtOne", lang, { name: piece.name }));
      };
      const undo = () => {
        if (!undoHome(undoable)) {
          toast(t("shopDidNotGo", lang));
          return;
        }
        setMade((list) => list.filter((entry) => entry !== undoable));
        toast(t("shopUndone", lang));
      };
      const terms = (
        <>
          <div className="flex flex-col items-center gap-0.5 text-center">
            {ODD_SEASONS[piece.base] && (
              <p className="rounded-md bg-[repeating-linear-gradient(45deg,theme(colors.gold.DEFAULT)_0_8px,theme(colors.pop.DEFAULT)_8px_16px)] px-2 py-0.5 text-fine font-extrabold tracking-wide">{`${t("homeOddSeed", lang)} · ${t(`homeOddFrom_${ODD_SEASONS[piece.base]}`, lang)}`}</p>
            )}
            <p className="eyebrow">{t(piece.surprise ? "homeKindSealed" : KIND_WORD[piece.kind], lang)}</p>
            <h2 className="font-display text-title font-bold leading-[1.1]">{piece.name}</h2>
            <p className="text-note font-bold leading-snug text-dim">{aboutPiece(piece, lang)}</p>
            {piece.surface && <p className="text-note font-extrabold text-turf-dark">{t("homeFinished", lang)}</p>}
          </div>
          {piece.surprise && (
            <div className="grid grid-cols-3 gap-2" aria-label={t("homeSurpriseCould", lang)}>
              {surpriseChoices(piece).map((out, i) => (
                <span
                  key={`${out.plant}:${out.only}:${i}`}
                  className={cn("flex flex-col items-center gap-1 rounded-tile p-1.5", out.odd ? "bg-ink" : out.only ? "bg-tint-butter" : "bg-tint-sand")}
                >
                  {out.odd ? (
                    <HelpCircle aria-hidden="true" size={40} strokeWidth={2.4} className="m-2 text-gold" />
                  ) : (
                    <ModelPicture spec={out} className="h-14 w-14" />
                  )}
                  <span className={cn("text-center text-fine font-extrabold leading-tight", out.odd && "text-gold")}>
                    {out.odd ? t("homeOddSecret", lang) : t(`plant_${out.plant}`, lang)}
                  </span>
                  {!out.odd && (out.only || out.looks > 1) && (
                    <span className="text-center text-fine font-bold leading-tight text-dim">
                      {[out.looks > 1 ? tf("homeLooks", lang, { n: out.looks }) : "", out.only ? t("homeOnlySurprise", lang) : ""].filter(Boolean).join(" · ")}
                    </span>
                  )}
                </span>
              ))}
            </div>
          )}
          {standing && problem === "champion" && (
            <ol className="flex flex-col gap-2 rounded-card bg-tint-sand px-4 py-3 text-note font-bold">
              <li>{tf("homeOddStepStars", lang, { n: Math.min(standing.stars, standing.needs), of: standing.needs })}</li>
              <li>{t("homeOddStepWin", lang)}</li>
              <li>{t("homeOddStepCollect", lang)}</li>
            </ol>
          )}
          {count > 0 && <p className="text-center text-read font-extrabold text-turf-dark">{tf(piece.kind === "tonic" ? "homeInTin" : "homeInTray", lang, { n: count })}</p>}
          {/* Why Buy is off, when it is not the coins or the championship (review of #316). */}
          {problem && !["short", "champion", "owned"].includes(problem) && status.state === "can" && (
            <p role="status" className="rounded-card bg-tint-sand px-4 py-3 text-center text-read font-bold">
              {t(problem === "season" ? "homeNotInSeason" : "homeNotNow", lang)}
            </p>
          )}
          {status.state === "yours" ? (
            <p className="text-center text-read font-bold text-dim">{t("shopAlready", lang)}</p>
          ) : problem === "champion" ? (
            <p className="rounded-card bg-tint-blush px-4 py-3 text-center text-read font-bold">{t("homeOddIssued", lang)}</p>
          ) : status.state === "can" ? (
            <>
              <div className="flex items-center justify-center gap-3.5">
                <span className="flex flex-col items-center">
                  <span className="font-display text-page font-bold">{coinsText(balance)}</span>
                  <span className="text-fine font-extrabold text-dim">{t("shopYoursNow", lang)}</span>
                </span>
                <ArrowRight aria-hidden="true" size={28} strokeWidth={2.6} className="text-dim" />
                <span className="flex flex-col items-center">
                  <span className="font-display text-page font-bold text-turf-dark">{coinsText(balance - price)}</span>
                  <span className="text-fine font-extrabold text-dim">{t("shopLeftAfter", lang)}</span>
                </span>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={buy}
                disabled={Boolean(problem)}
                aria-label={tf("shopTradeInSpoken", lang, { n: coinsText(price), name: piece.name })}
              >
                <CoinIcon />
                {tf(count > 0 ? "homeBuyAnother" : "shopTradeIn", lang, { n: coinsText(price) })}
              </button>
            </>
          ) : (
            <p className="rounded-card bg-tint-sand px-4 py-3 text-center text-read font-bold text-dim">
              {tf("homeShort", lang, { n: coinsText(status.more) })}
            </p>
          )}
          {undoable && (
            <button type="button" className="btn btn-quiet" onClick={undo}>
              {t("shopUndo", lang)}
            </button>
          )}
          {/* The layer's, once the cottage is the player's (src/rpg/mount.js): Arrange with this piece in hand. */}
          {piece.kind === "furnishing" && <Slot name="shop.tryHome" pieceId={piece.id} lang={lang} />}
          <button type="button" className="btn btn-secondary" onClick={() => setView({ name: "counter" })}>
            {t("shopBackCounter", lang)}
          </button>
        </>
      );
      const stage = <PieceLook piece={piece} live className={wide ? "h-[300px] w-[300px]" : "h-[200px] w-[200px]"} />;
      return page(
        { onBack: () => setView({ name: "counter" }), backLabel: t("shopBackCounter", lang) },
        wide ? (
          <div className="mt-10 grid grid-cols-[minmax(0,1fr)_420px] items-center gap-14 pb-12">
            <div className="flex justify-center">{stage}</div>
            <div className="flex flex-col gap-5 rounded-sheet bg-paper p-7">{terms}</div>
          </div>
        ) : (
          <>
            <div className="flex justify-center pt-6">{stage}</div>
            <CounterSheet>{terms}</CounterSheet>
          </>
        ),
      );
    }
  }

  // The counter.
  const keeper = (
    <Keeper
      className={wide ? "" : "mx-4 mt-4"}
      text={keeperLine}
      lang={lang}
      who="homeKeeper"
      name={t("homeKeeperName", lang)}
      Icon={Sprout}
      tint="bg-tint-mint"
    />
  );
  const top = (
    <>
      {centrepiece && (
        <div className="flex flex-col items-center gap-2 pt-6 text-center">
          <p className="eyebrow text-gold">{tf("homeCentrepiece", lang, { season: t(`homeSeason_${season}`, lang) })}</p>
          <Pedestal className={wide ? "mb-10 mt-2 origin-top scale-110" : "mt-2"} stand={standOf(centrepiece)}>
            <PieceLook piece={centrepiece} live className="h-[150px] w-[150px]" />
          </Pedestal>
          <button
            type="button"
            onClick={() => setView({ name: "piece", id: centrepiece.id })}
            className="mt-2 flex min-h-[44px] flex-col items-center gap-2 px-4"
            aria-label={`${centrepiece.name}. ${coinsText(priceFor(centrepiece))}`}
          >
            <span className="font-display text-title font-bold leading-[1.1] text-paper">{centrepiece.name}</span>
            {copies[centrepiece.id] > 0 && (
              <span className="text-fine font-extrabold text-tint-mint">{tf("homeInTray", lang, { n: copies[centrepiece.id] })}</span>
            )}
            <Ticket {...statusOf(centrepiece)} price={priceFor(centrepiece)} lang={lang} onDark />
          </button>
        </div>
      )}
      {keeper}
    </>
  );
  const columns = wide ? 5 : 3;
  // The shelves by use (owner, 2026-11-23). Garden: new this month, the season's furnishings (by size) and the returns,
  // with the centrepiece on its pedestal. Seeds: new this month and the seed rack (the sealed Surprise, the season's
  // packets, the everyday ones). Companion: new this month and the returns.
  const ofKind = (kind) => (piece) => (kind === "seed" ? piece.kind === "seed" || piece.surprise : piece.kind === kind && !piece.surprise);
  const sized = (size) => furnishings.filter((piece) => (FURNISHING_FIT[piece.base]?.size || "everyday") === size);
  const monthShelf = (kind) => ({ id: "home-month", title: t("homeShelfMonth", lang), sub: tf("homeShelfMonthSub", lang, { month: next }), board: "bg-tint-lilac shadow-board-lilac", groups: [{ pieces: home.collection.filter(ofKind(kind)) }] });
  const returnsShelf = (kind) => ({ id: "home-returns", title: t("shopReturns", lang), sub: t("shopReturnsSub", lang), board: "bg-tint-sky shadow-board-sky", groups: [{ pieces: home.returns.filter(ofKind(kind)) }] });
  const HOME_USES = {
    garden: {
      month: monthShelf("furnishing"),
      season: {
        id: "home-season",
        title: t("homeShelfSeason", lang),
        sub: t(`homeSeason_${season}`, lang),
        groups: ["small", "everyday", "large"].map((size) => ({ label: t(`homeSize_${size}`, lang), pieces: sized(size) })),
      },
      returns: returnsShelf("furnishing"),
    },
    seeds: {
      month: monthShelf("seed"),
      rack: {
        id: "home-rack",
        title: t("homeShelfRack", lang),
        sub: t("homeShelfRackSub", lang),
        board: "bg-tint-sand shadow-board-sand",
        columns: wide ? 5 : 4,
        groups: [
          { label: t("homeRackSealed", lang), pieces: home.surprise ? [home.surprise] : [] },
          { label: t("homeRackSeason", lang), pieces: home.seasonRack },
          { label: t("homeRackYear", lang), pieces: home.rack },
        ],
      },
      returns: returnsShelf("seed"),
      tonics: {
        id: "home-tonics",
        title: t("homeShelfTonics", lang),
        sub: t("homeShelfTonicsSub", lang),
        board: "bg-tint-mint shadow-board-mint",
        groups: [{ pieces: (home.tonics || []).map(named) }],
      },
    },
    companion: { month: monthShelf("accessory"), returns: returnsShelf("accessory") },
  };
  const AISLE_WORD = { month: "shopAisleMonth", season: "homeAisleSeason", rack: "homeShelfRack", returns: "shopAisleReturns", tonics: "homeAisleTonics" };
  const filled = (shelf) => shelf.groups.some((group) => group.pieces.length);
  const uses = Object.keys(HOME_USES)
    .filter((id) => Object.values(HOME_USES[id]).some(filled) || (id === "garden" && centrepiece))
    .map((id) => ({ id, label: t(`homeUse_${id}`, lang) }));
  const useNow = uses.some((row) => row.id === use) ? use : uses[0]?.id || "garden";
  const aisles = Object.entries(HOME_USES[useNow])
    .filter(([id, shelf]) => filled(shelf) || (useNow === "garden" && id === "season" && centrepiece))
    .map(([id]) => ({ id, label: t(AISLE_WORD[id], lang) }));
  const aisleNow = aisles.some((row) => row.id === aisle) ? aisle : aisles[0]?.id || "month";
  const shelf = HOME_USES[useNow][aisleNow];
  const groups = shelf ? shelf.groups.filter((group) => group.pieces.length) : [];
  const wall = (
    <>
      <ShelfPicker uses={uses} use={useNow} onUse={setUse} aisles={aisles} aisle={aisleNow} onAisle={setAisle} lang={lang} />
      {shelf && groups.length > 0 && (
        <section id={shelf.id} className="flex flex-col gap-3">
          <ShelfHeading title={shelf.title} sub={shelf.sub} />
          {groups.map((group, i) => (
            <HomeShelf
              key={group.label || i}
              label={groups.length > 1 ? group.label : null}
              pieces={group.pieces}
              board={shelf.board}
              columns={shelf.columns || columns}
              tileProps={tileProps}
              lang={lang}
            />
          ))}
        </section>
      )}
      <p className="rounded-card bg-tint-sand px-4 py-3 text-center text-note font-bold leading-snug text-dim">{t("homeTrayNote", lang)}</p>
    </>
  );
  if (wide) {
    return page(
      { onBack: null },
      <>
        {tabs && <div className="mx-auto mt-4 w-full max-w-md">{tabs}</div>}
        <div className="mt-4 grid grid-cols-[400px_minmax(0,1fr)] items-start gap-14 pb-12">
          <div className="sticky top-6 flex flex-col gap-6">{top}</div>
          <div className="flex flex-col gap-5 rounded-sheet bg-paper p-7">{wall}</div>
        </div>
      </>,
    );
  }
  return page(
    { onBack: null },
    <>
      {tabs && <div className="mx-4 mt-4">{tabs}</div>}
      {/* On a phone the centrepiece stands over the Garden only; Hollis greets at every shelf. */}
      {useNow === "garden" ? top : <div className="pt-2">{keeper}</div>}
      <CounterSheet>{wall}</CounterSheet>
    </>,
  );
}

// The two counters' tabs (docs/home.md 10.1): shown only to a player who took up the Ministry, with the layer on.
export function CounterTabs({ value, onChange, lang }) {
  return (
    // A pair of switches, not tabs: each counter is its own page, so there is no tab panel to point at (review of #316).
    <div role="group" aria-label={t("homeCounters", lang)} className="flex gap-1 rounded-full bg-tint-sand p-1">
      {[
        ["golf", "homeTabGolf"],
        ["home", "homeTabHome"],
      ].map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={value === id}
          onClick={() => onChange(id)}
          className={cn("h-11 flex-1 rounded-full font-display text-read font-bold", value === id ? "bg-ink text-paper" : "text-ink")}
        >
          {t(label, lang)}
        </button>
      ))}
    </div>
  );
}
