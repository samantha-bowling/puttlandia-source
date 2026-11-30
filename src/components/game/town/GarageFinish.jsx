import { useMemo, useState } from "react";
import { Wrench } from "lucide-react";
import { toast } from "sonner";
import { PaintTin } from "@/components/game/shop/Swatch";
import { PartsBox, TransferSheet } from "@/components/game/shop/FinishSwatch";
import { CoinIcon, CounterSheet, Keeper, Ticket, coinsText, prizeState } from "@/components/game/shop/parts";
import Turntable from "@/components/game/town/Turntable";
import { onSale, priceFor } from "@/economy/counter";
import { stockOn } from "@/economy/shop";
import { wallet } from "@/economy/wallet";
import { decalById, paintById, trimById } from "@/lib/cosmetics";
import { finishedCar, paintAfterUndo } from "@/lib/garage";
import { t, tf } from "@/lib/i18n";
import { usePuttlandiaSession } from "@/lib/player-session";
import { getSave, updateSave, useSave } from "@/lib/player-store";
import { redeem, undoRedeem } from "@/lib/prize-counter";
import { playerView, withEquip } from "@/lib/save";
import { cn } from "@/lib/utils";
import { useShopDay } from "@/lib/true-time";

// The Garage's Finish tab (docs/economy.md, section 15.4; docs/design/m5-pastimes.md, 7.10; the mockups "Ministry
// Permits: second round", row 13): the driven car on the turntable wearing everything at once, and under it three shelves
// behind a switch: paint in tins (stage 2), decals as transfer sheets and trims in parts boxes (from FINISH_OPENS).
// Tapping a piece only shows it on the car; nothing is bought or put on until the gold key. On each shelf: none (factory
// colours, no decal, no trim), every piece the player holds, and the pieces on sale today, at the Pro Shop's own prices
// (the same `priceFor`, the same `redeem`). A piece redeemed here can be undone until the player leaves the Garage
// (`made` is the Garage's, so a change of tab or shelf keeps it); Undo puts back what was on before, and says every coin
// is back only when it is.
const NONE = "none";

const SHELVES = {
  paint: { slot: "car_paint", byId: paintById, word: "garageShelfPaint", eyebrow: "garageEyebrowFinish", outfit: "garageOutfitPaint", shelf: "garagePaintShelf", tryIt: "garagePaintTry", own: "garagePaintOwn", ownChip: "garageFactory", ownLine: "garagePaintOwnLine", keep: "garagePaintKeep", back: "garagePaintBack", keeper: "garagePaintKeeper", none: "garagePaintNone", spoken: "garagePaintSpoken" },
  decal: { slot: "car_decal", byId: decalById, word: "garageShelfDecals", eyebrow: "garageEyebrowDecals", outfit: "garageOutfitDecal", shelf: "garageDecalShelf", tryIt: "garageDecalTry", own: "garageDecalOwn", ownChip: "garageDecalOwn", ownLine: "garageDecalOwnLine", keep: "garageDecalKeep", back: "garageDecalBack", keeper: "garageDecalKeeper", none: "garageDecalNone", spoken: "garageDecalSpoken" },
  trim: { slot: "car_trim", byId: trimById, word: "garageShelfTrims", eyebrow: "garageEyebrowTrims", outfit: "garageOutfitTrim", shelf: "garageTrimShelf", tryIt: "garageTrimTry", own: "garageTrimOwn", ownChip: "garageTrimOwn", ownLine: "garageTrimOwnLine", keep: "garageTrimKeep", back: "garageTrimBack", keeper: "garageTrimKeeper", none: "garageTrimNone", spoken: "garageTrimSpoken" },
};

// What sits on a shelf: the piece, or `null` for none. Paint as a tin, a decal as a sheet, a trim as a box.
function ShelfPiece({ kind, piece, car }) {
  if (kind === "paint") return <PaintTin item={piece || { color: car.standIn?.color }} size={54} />;
  if (kind === "decal") return <TransferSheet item={piece} size={62} />;
  return <PartsBox item={piece} size={64} />;
}

// The equip slot's value on the profile, for a kind.
const onCarOf = (profile, kind) => profile[`equipped_${SHELVES[kind].slot}`] || "";

export default function GarageFinish({ car, made, setMade, paintOpen, partsOpen, onShelf, lang }) {
  const { profile, save } = usePuttlandiaSession();
  const live = useSave();
  // The shop's day: the real one if the device's clock is ahead (src/lib/true-time.js).
  const today = useShopDay();
  const { balance } = useMemo(() => wallet(save, undefined, today), [save, today]);
  // Bought, and won (the car show's prize decals, and the lost balls' pieces: held, never sold).
  const won = useMemo(() => profile.won || [], [profile.won]);
  const owned = useMemo(() => new Set([...profile.redeemed.map((row) => row.key), ...won]), [profile.redeemed, won]);
  const kinds = useMemo(() => ["paint", "decal", "trim"].filter((kind) => (kind === "paint" ? paintOpen : partsOpen)), [paintOpen, partsOpen]);
  const [shelf, setShelf] = useState(kinds[0]);
  const kind = kinds.includes(shelf) ? shelf : kinds[0];
  const config = SHELVES[kind];
  // Each shelf's pieces: those held, then today's on sale (the month's, the penny shelf's), each once. The month's own
  // piece is marked "new this month".
  const shelves = useMemo(() => {
    const stock = stockOn(today);
    const forSale = stock.open ? onSale(stock) : [];
    const month = new Set((stock.collection?.items || []).map((piece) => piece.id));
    const out = {};
    for (const k of ["paint", "decal", "trim"]) {
      const held = [...profile.redeemed.map((row) => row.key), ...won].map((id) => SHELVES[k].byId(id)).filter(Boolean);
      const seen = new Set();
      out[k] = [...held, ...forSale.filter((piece) => piece.kind === k)].filter((piece) => !seen.has(piece.id) && seen.add(piece.id)).map((piece) => ({ piece, fresh: month.has(piece.id), prize: piece.source === "show" || piece.source === "balls" || piece.source === "ministry" ? piece.source : null }));
    }
    return out;
  }, [profile.redeemed, won, today]);
  // What is being tried on each shelf: the piece on the car to start with.
  const [tried, setTried] = useState(() => ({ paint: onCarOf(profile, "paint") || NONE, decal: onCarOf(profile, "decal") || NONE, trim: onCarOf(profile, "trim") || NONE }));
  const canTrade = save === live;
  const pieceOf = (k) => (tried[k] === NONE ? null : shelves[k].find((row) => row.piece.id === tried[k])?.piece || null);

  const piece = pieceOf(kind);
  const price = piece ? priceFor(piece) : 0;
  const status = piece ? prizeState(piece, { owned, balance, price }) : { state: "yours" };
  const onCar = onCarOf(profile, kind);
  const isOn = (piece ? piece.id : "") === onCar;
  const undoable = piece && made.findLast((entry) => entry.key === piece.id && owned.has(entry.key));
  // The car wears every shelf's choice at once (only shelves that are open).
  const shown = finishedCar(car, { paint: kinds.includes("paint") ? pieceOf("paint") : null, decal: kinds.includes("decal") ? pieceOf("decal") : null, trim: kinds.includes("trim") ? pieceOf("trim") : null });

  const choose = (k) => {
    setShelf(k);
    onShelf?.(k);
  };
  const putOn = (id, name) => {
    updateSave((current) => withEquip(current, config.slot, id));
    toast(tf("garagePaintDone", lang, { name }));
  };
  const trade = () => {
    if (!piece || !canTrade) return;
    const before = onCar;
    const entry = redeem(piece.id, today);
    if (!entry) {
      toast(t("shopDidNotGo", lang));
      return;
    }
    setMade((rows) => [...rows, { ...entry, before }]);
    putOn(piece.id, piece.name);
  };
  const undo = () => {
    const before = wallet(getSave(), undefined, today).balance;
    if (!undoRedeem(undoable)) {
      toast(t("shopDidNotGo", lang));
      return;
    }
    setMade((rows) => rows.filter((row) => row !== undoable));
    const after = getSave();
    // Every coin comes back unless another device bought the same piece, which is then the one charged and still held.
    const back = wallet(after, undefined, today).balance > before;
    const heldNow = new Set(playerView(after).redeemed.map((row) => row.key));
    const stillHeld = heldNow.has(piece.id);
    if (!stillHeld && after.equip[config.slot] === piece.id) {
      // What was on before, if still held; otherwise as far back as this visit's trades go.
      const previous = paintAfterUndo(undoable, made, heldNow);
      updateSave((current) => withEquip(current, config.slot, previous));
      setTried((was) => ({ ...was, [kind]: previous || NONE }));
    }
    // "Stays yours" only when it does (another device bought it too); a forgiven purchase gives no coins back.
    toast(t(back ? "shopUndone" : stillHeld ? "shopUndoneShared" : "shopUndonePlain", lang));
  };

  const line = !piece
    ? t(isOn ? "garagePaintOnLine" : config.ownLine, lang)
    : status.state === "yours"
      ? t(isOn ? "garagePaintOnLine" : "garagePaintYoursLine", lang)
      : tf("garagePaintTryLine", lang, { price: tf("shopCoins", lang, { n: coinsText(price) }) });
  const rows = shelves[kind];

  return (
    <>
      <Turntable car={shown} name={piece ? piece.name : t(config.own, lang)} line={line} />
      {kinds.length > 1 && <Outfit kinds={kinds} tried={tried} pieceOf={pieceOf} profile={profile} lang={lang} />}
      <Keeper className="mx-4 mt-4" text={t(config.keeper, lang)} lang={lang} who="garageKeeper" Icon={Wrench} tint="bg-tint-sky" />
      <CounterSheet>
        {kinds.length > 1 && (
          <div role="tablist" aria-label={t("garageShelves", lang)} className="-mb-2 flex items-end gap-1">
            {kinds.map((k) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={k === kind}
                onClick={() => choose(k)}
                className={cn("h-11 flex-1 rounded-t-tile font-display text-label font-semibold", k === kind ? "relative top-0.5 border-[3px] border-b-0 border-ink bg-white text-ink" : "border-b-[3px] border-ink text-dim")}
              >
                {t(SHELVES[k].word, lang)}
              </button>
            ))}
          </div>
        )}
        <section className="flex flex-col" role={kinds.length > 1 ? "tabpanel" : undefined}>
          <div className="mb-2 flex items-baseline justify-between gap-2 px-1">
            <h2 className="font-display text-head font-bold">{t(config.shelf, lang)}</h2>
            <span className="text-right text-fine font-extrabold text-dim">{t(config.tryIt, lang)}</span>
          </div>
          {/* One row that scrolls sideways, so the gold key stays in the thumb's reach however full the shelf. */}
          <div className="-mx-4 flex snap-x gap-1.5 overflow-x-auto px-4 pb-1 pt-1.5 [scrollbar-width:none]">
            {[null, ...rows].map((row) => {
              const shelfPiece = row?.piece || null;
              const id = shelfPiece ? shelfPiece.id : NONE;
              const on = id === (tried[kind] || NONE);
              const piecePrice = shelfPiece ? priceFor(shelfPiece) : 0;
              const pieceStatus = shelfPiece ? prizeState(shelfPiece, { owned, balance, price: piecePrice }) : { state: "yours" };
              const state = pieceStatus.state === "yours" ? t("garagePaintYours", lang) : pieceStatus.state === "can" ? tf("shopCoins", lang, { n: coinsText(piecePrice) }) : tf("shopSpokenMore", lang, { n: coinsText(pieceStatus.more) });
              const name = shelfPiece ? shelfPiece.name : t(config.own, lang);
              const wearing = (shelfPiece ? shelfPiece.id : "") === onCar;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  aria-label={tf(config.spoken, lang, { name, state: wearing ? t("garageOnCar", lang) : state })}
                  onClick={() => setTried((was) => ({ ...was, [kind]: id }))}
                  className={cn("relative flex min-h-[44px] w-[104px] shrink-0 snap-start flex-col items-center justify-end gap-1.5 rounded-tile border-[3px] px-0.5 pb-1.5 pt-3", on ? "border-ink bg-white" : "border-transparent")}
                >
                  <ShelfPiece kind={kind} piece={shelfPiece} car={car} />
                  {/* After the piece, so it is drawn over the sheet's corner. */}
                  {row?.prize && (
                    <span className="absolute inset-x-1 top-0 -rotate-3 text-balance text-center rounded-paper bg-pop-deep px-1.5 py-0.5 text-fine font-extrabold uppercase leading-none tracking-wide text-white">{t(row.prize === "balls" ? "garageFoundTag" : row.prize === "ministry" ? "garageStoryTag" : "showPrizeTag", lang)}</span>
                  )}
                  {row?.fresh && !row?.prize && kind !== "paint" && (
                    <span className="absolute inset-x-1 top-0 -rotate-3 text-balance text-center rounded-paper bg-turf-dark px-1.5 py-0.5 text-fine font-extrabold uppercase leading-none tracking-wide text-white">{t("garageNewThisMonth", lang)}</span>
                  )}
                  {wearing && shelfPiece ? (
                    <span className="inline-flex h-[26px] -rotate-3 items-center rounded-md bg-ink px-2.5 text-note font-extrabold text-paper">{t("garageOnCar", lang)}</span>
                  ) : (
                    <Ticket {...pieceStatus} price={piecePrice} lang={lang} />
                  )}
                </button>
              );
            })}
          </div>
          <div aria-hidden="true" className={cn("mt-2 h-3.5 rounded-md", kind === "paint" ? "bg-tint-sky shadow-board-sky" : kind === "decal" ? "mx-1 h-1.5 bg-gradient-to-b from-[#F4F6FA] to-[#9AA0AE]" : "bg-[#C9955C] shadow-[0_4px_0_#8A6A3B]")} />
        </section>
        {!rows.length && <p className="rounded-card bg-tint-sand px-4 py-3 text-note font-bold leading-snug text-dim">{t(config.none, lang)}</p>}
        {piece && status.state === "short" && (
          <p className="rounded-card bg-tint-sand px-4 py-3 text-center text-read font-bold leading-snug text-dim">{tf("garagePaintShort", lang, { more: tf("shopCoins", lang, { n: coinsText(status.more) }) })}</p>
        )}
        <div className="mt-auto flex flex-col gap-2.5">
          {isOn ? (
            <p className="btn btn-secondary" role="status">
              {t("garagePaintOn", lang)}
            </p>
          ) : !piece ? (
            <button type="button" className="btn btn-primary" onClick={() => putOn("", t(config.own, lang))}>
              {t(config.back, lang)}
            </button>
          ) : status.state === "yours" ? (
            <button type="button" className="btn btn-primary" onClick={() => putOn(piece.id, piece.name)}>
              {t(config.keep, lang)}
            </button>
          ) : status.state === "can" ? (
            <button type="button" className="btn btn-primary" onClick={trade} disabled={!canTrade} aria-label={tf("shopTradeInSpoken", lang, { n: coinsText(price), name: piece.name })}>
              <CoinIcon />
              {tf("shopTradeIn", lang, { n: coinsText(price) })}
            </button>
          ) : null}
          {undoable && (
            <button type="button" className="btn btn-quiet" onClick={undo}>
              {t("shopUndo", lang)}
            </button>
          )}
        </div>
      </CounterSheet>
    </>
  );
}

// Under the car's name: what it is wearing, one chip a shelf, the one being tried (not yet on the car) dashed.
function Outfit({ kinds, tried, pieceOf, profile, lang }) {
  return (
    <ul aria-label={t("garageOnCar", lang)} className="mx-4 mt-2.5 flex flex-wrap justify-center gap-1.5">
      {kinds.map((k) => {
        const piece = pieceOf(k);
        const name = piece ? piece.name : t(SHELVES[k].ownChip, lang);
        const trying = (piece ? piece.id : "") !== onCarOf(profile, k) && !(tried[k] === NONE && !onCarOf(profile, k));
        const label = t(SHELVES[k].outfit, lang);
        return (
          <li
            key={k}
            aria-label={tf(trying ? "garageOutfitTrying" : "garageOutfitOn", lang, { kind: label, name })}
            className={cn("inline-flex h-[26px] items-center gap-1.5 rounded-lg px-2.5 text-fine font-extrabold", trying ? "bg-tint-butter text-ink outline-dashed outline-2 -outline-offset-2 outline-gold-lip" : "bg-paper text-ink")}
          >
            <span aria-hidden="true" className="font-bold opacity-60">
              {label}
            </span>
            <span aria-hidden="true">{name}</span>
          </li>
        );
      })}
    </ul>
  );
}
