import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { Screen, ScreenHeader } from "@/components/game/ui";
import { DeskScreen, useWideScreen } from "@/design/desk";
import { IconTile } from "@/design/primitives";
import { TOWN_PLACES } from "@/components/game/town-places";
import LiveBall from "@/components/game/shop/LiveBall";
import LiveParty from "@/components/game/shop/LiveParty";
import { partyRecipe } from "@/components/game/shop/party-words";
import FirstAcePick from "@/components/game/play/FirstAcePick";
import { firstAceDue } from "@/lib/first-ace";
import Swatch from "@/components/game/shop/Swatch";
import HomeCounter, { CounterTabs } from "@/components/game/shop/HomeCounter";
import { useMinistryConfig } from "@/lib/flags";
import { ballColors } from "@/game/prize-stand";
import { CoinIcon, CounterPage, Keeper, Pedestal, Shelf, ShelfHeading, ShelfPicker, Ticket, coinsText, monthText, prizeState } from "@/components/game/shop/parts";
import { priceFor, onSale } from "@/economy/counter";
import { KINDS } from "@/economy/kinds";
import { stockOn } from "@/economy/shop";
import { wallet } from "@/economy/wallet";
import { t, tf } from "@/lib/i18n";
import { renderName } from "@/lib/names";
import { usePuttlandiaSession } from "@/lib/player-session";
import { getSave, updateSave, useSave } from "@/lib/player-store";
import { redeem, undoRedeem } from "@/lib/prize-counter";
import { cn } from "@/lib/utils";
import { playerView, withEquip } from "@/lib/save";
import { useShopDay } from "@/lib/true-time";

// The Pro Shop's prize counter (docs/economy.md, section 12; decision 31): a screen of its own, reached from the Pro
// Shop in town. The month's grand prize turns on a lit pedestal; the shelves hold the month's collection, the refresh
// from the 16th, returns, and the penny shelf; the Stock Room is through the back once there is a year of stock. A
// prize is redeemed with coins earned on the green, and until the player leaves the counter, Undo puts every coin back
// (decision 33). Before the shop opens (SHOP_OPENS), this screen only says it is not open yet.
export const Route = createFileRoute("/shop")({
  head: () => ({ meta: [{ title: "Pro Shop: Puttlandia" }] }),
  component: ShopScreen,
});

// What each kind is called on its page, and what it does (stage 2's kinds, docs/economy.md, section 15).
const KIND_WORD = { ball_skin: "shopKindBall", trail: "shopKindTrail", celebration: "shopKindCheer", ace_party: "shopKindAceParty", paint: "shopKindPaint", decal: "shopKindDecal", trim: "shopKindTrim" };
const PLAYS = { celebration: "shopPlaysCheer", ace_party: "shopPlaysAce", paint: "shopPlaysPaint", decal: "shopPlaysDecal", trim: "shopPlaysTrim" };

const KEEPER_HELLO = ["shopKeeperHello1", "shopKeeperHello2", "shopKeeperHello3"];
const KEEPER_WON = ["shopKeeperWon1", "shopKeeperWon2", "shopKeeperWon3"];
const dayNumber = (day) => Math.floor(Date.parse(`${day}T00:00:00Z`) / 86400000) || 0;

// A Stock Room box is labelled with its month.
const boxName = (box) => monthText(box.month);

function ShopScreen() {
  const { profile, save, signedIn, lang } = usePuttlandiaSession();
  const live = useSave();
  // The shop's day: the real one if the device's clock is ahead (src/lib/true-time.js).
  const today = useShopDay();
  const stock = useMemo(() => stockOn(today), [today]);
  const { balance } = useMemo(() => wallet(save, undefined, today), [save, today]);
  // Held: redeemed here, or the Ace Party chosen after the first ace.
  const owned = useMemo(() => new Set([...profile.redeemed.map((row) => row.key), ...(profile.first_ace ? [profile.first_ace] : [])]), [profile.redeemed, profile.first_ace]);
  // Trades made at this visit to the counter, so they can be undone until the player leaves.
  const [made, setMade] = useState([]);
  const [view, setView] = useState({ name: "counter" });
  // The counter one shelf at a time, by what it is for (owner, 2026-11-23): your ball or your car, then which shelf.
  const [use, setUse] = useState("ball");
  const [aisle, setAisle] = useState("month");
  const topRef = useRef(null);
  // A player with an ace from before stage 2: the first-ace choice, the first time the counter is opened after it.
  const [acePick, setAcePick] = useState(false);
  const aceDue = Boolean(profile.first_ace_due);
  useEffect(() => {
    if (stock.open && firstAceDue({ first_ace_due: aceDue }, today)) setAcePick(true);
  }, [stock.open, aceDue, today]);

  useEffect(() => {
    topRef.current?.focus({ preventScroll: true });
    window.scrollTo?.(0, 0);
  }, [view.name, view.id]);

  const wide = useWideScreen();
  // Two counters as tabs (docs/home.md 10.1) for a player who took up the Ministry, with the layer on; anyone else sees
  // the Pro Shop as it always was.
  const ministry = useMinistryConfig();
  const [counter, setCounter] = useState("golf");
  const twoCounters = Boolean(ministry?.enabled) && save?.ministry?.optIn === "accepted";
  // Under the header, above whatever stands on the counter (row 16's phone), on either counter.
  const tabs = twoCounters ? <CounterTabs value={counter} onChange={setCounter} lang={lang} /> : null;
  if (!stock.open) {
    // While it is shut, the shop is one thing on any screen: its front, the awning over the notice, the ways out under
    // it. A phone has the same front as a computer (UI pass, 2026-11-18), in its own column.
    const place = TOWN_PLACES.proshop;
    const front = (
      <>
        <ScreenHeader title={t("shopTitle", lang)} backTo="/town" lang={lang} />
        <div className="flex flex-col items-center">
          <span aria-hidden="true" className={cn("block w-full rounded-t-card shadow-paper", wide ? "h-16 bg-[repeating-linear-gradient(90deg,rgb(var(--pl-letter))_0_48px,theme(colors.pop.DEFAULT)_48px_96px)]" : "h-12 bg-[repeating-linear-gradient(90deg,rgb(var(--pl-letter))_0_32px,theme(colors.pop.DEFAULT)_32px_64px)]")} />
          <div className={cn("flex w-[92%] flex-col items-center gap-3.5 rounded-b-sheet bg-letter text-center shadow-paper-lift", wide ? "px-8 pb-9 pt-8" : "px-5 pb-7 pt-6")}>
            <IconTile icon={place.icon} iconSize={30} size={16} tint={place.tint} />
            <p className="eyebrow">{t(place.purpose, lang)}</p>
            <p className="text-label font-bold leading-snug">{t("shopClosed", lang)}</p>
            <p className="text-read font-bold leading-snug text-dim">{t("townProShopCoins", lang)}</p>
          </div>
        </div>
        <div className="mx-auto flex w-[92%] flex-col gap-3">
          <Link to="/town" className="btn btn-primary mb-1.5">
            {t("shopBackTown", lang)}
          </Link>
          <Link to="/passport" className="btn btn-secondary mb-1">
            {t("townProShopGo", lang)}
          </Link>
        </div>
      </>
    );
    return wide ? <DeskScreen width={640}>{front}</DeskScreen> : <Screen>{front}</Screen>;
  }

  if (twoCounters && counter === "home") return <HomeCounter save={save} live={live} today={today} stock={stock} lang={lang} wide={wide} tabs={tabs} />;

  const pieces = onSale(stock);
  const priceOf = (piece) => priceFor(piece);
  const statusOf = (piece) => prizeState(piece, { owned, balance, price: priceOf(piece) });
  const grand = stock.collection.items.find((piece) => piece.tier === "grand") || stock.collection.items[0] || null;
  const shelf = stock.collection.items.filter((piece) => piece !== grand);
  const shelfTitle = t(stock.collection.name === stock.month ? "shopShelfMonth" : `shopShelf${stock.collection.name}`, lang);
  const until = tf("shopUntil", lang, { month: monthText(stock.month, { month: "long" }) });
  // Session save and store agree: a previous account's save is never traded from on the frame before it is isolated.
  // A second tap finds the piece already owned (redeem checks inside the store), so it is never paid for twice.
  const canTrade = save === live;
  const pick = (piece) => setView({ name: "redeem", id: piece.id });
  // How long a piece stays on sale, for the not-yet-affordable page.
  const shelfLife = (piece) =>
    stock.penny.some((row) => row.id === piece.id)
      ? t("shopLifePenny", lang)
      : stock.stockRoom.some((box) => box.items.some((row) => row.id === piece.id))
        ? t("shopLifeStock", lang)
        : tf("shopLifeMonth", lang, { month: monthText(stock.month, { month: "long" }) });

  function undo(entry) {
    const before = wallet(getSave(), undefined, today).balance;
    if (!undoRedeem(entry)) {
      toast(t("shopDidNotGo", lang));
      return;
    }
    setMade((rows) => rows.filter((row) => row !== entry));
    // Every coin comes back unless another device bought the same piece, which is then the one charged and still held
    // (or the purchase was forgiven, decision 29, and there were no coins to give back).
    const after = getSave();
    const held = playerView(after).redeemed.some((row) => row.key === entry.key);
    // A paint, decal or trim no longer held comes off the car.
    for (const slot of ["car_paint", "car_decal", "car_trim"]) {
      if (!held && after.equip[slot] === entry.key) updateSave((current) => withEquip(current, slot, ""));
    }
    toast(t(wallet(after, undefined, today).balance > before ? "shopUndone" : held ? "shopUndoneShared" : "shopUndonePlain", lang));
    setView({ name: "counter" });
  }

  function spokenGrand(piece) {
    const status = statusOf(piece);
    const word = status.state === "yours" ? t("shopSpokenYours", lang) : status.state === "short" ? tf("shopSpokenMore", lang, { n: coinsText(status.more) }) : t("shopSpokenCan", lang);
    return tf("shopSpoken", lang, { name: piece.name, kind: t("shopGrand", lang).toLowerCase(), price: coinsText(priceOf(piece)), state: word });
  }

  if (view.name === "redeem") {
    const piece = pieces.find((row) => row.id === view.id);
    if (piece) {
      const price = priceOf(piece);
      const status = statusOf(piece);
      const undoable = made.findLast((entry) => entry.key === piece.id && owned.has(entry.key));
      const trade = () => {
        if (!canTrade) return;
        const entry = redeem(piece.id, today);
        if (!entry) {
          toast(t("shopDidNotGo", lang));
          return;
        }
        setMade((rows) => [...rows, entry]);
        setView({ name: "won", id: piece.id, entry, first: profile.redeemed.length === 0 });
      };
      // What the piece is and the trade: under the piece on a phone, in a paper panel beside it on a computer.
      const terms = (
        <>
          <div className="flex flex-col items-center gap-0.5 text-center">
            <p className="eyebrow">{t(KIND_WORD[piece.kind] || "shopKindBall", lang)}</p>
            <h2 className="font-display text-title font-bold leading-[1.1]">{piece.name}</h2>
            {PLAYS[piece.kind] && <p className="text-note font-bold leading-snug text-dim">{[partyRecipe(piece.party, lang), t(PLAYS[piece.kind], lang)].filter(Boolean).join(" ")}</p>}
          </div>
          {status.state === "yours" ? (
            <>
              <p className="text-center text-read font-bold text-dim">{t("shopAlready", lang)}</p>
              {undoable && (
                <button type="button" className="btn btn-secondary" onClick={() => undo(undoable)}>
                  {t("shopUndo", lang)}
                </button>
              )}
            </>
          ) : (
            <>
              {status.state === "can" ? (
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
                  <button type="button" className="btn btn-primary" onClick={trade} disabled={!canTrade} aria-label={tf("shopTradeInSpoken", lang, { n: coinsText(price), name: piece.name })}>
                    <CoinIcon />
                    {tf("shopTradeIn", lang, { n: coinsText(price) })}
                  </button>
                </>
              ) : (
                <>
                  {/* Not yet affordable (review, 2026-11-10): the price, what the player has and what is to go, no arrow. */}
                  <dl className="grid grid-cols-3 text-center">
                    {[
                      ["shopFigurePrice", price],
                      ["shopFigureHave", balance],
                      ["shopFigureToGo", status.more],
                    ].map(([label, n]) => (
                      <div key={label} className="flex flex-col-reverse items-center">
                        <dt className="text-note font-bold text-dim">{t(label, lang)}</dt>
                        <dd className="font-display text-key font-bold">
                          {coinsText(n)}
                          <span className="sr-only"> {t("chipCoins", lang)}</span>
                        </dd>
                      </div>
                    ))}
                  </dl>
                  <p className="rounded-card bg-tint-sand px-4 py-3 text-center text-read font-bold text-dim">{tf("shopShortWhere", lang, { where: shelfLife(piece) })}</p>
                </>
              )}
            </>
          )}
          <button type="button" className="btn btn-secondary" onClick={() => setView({ name: "counter" })}>
            {t("shopBackCounter", lang)}
          </button>
        </>
      );
      if (wide) {
        return (
          <ShopPage topRef={topRef} balance={balance} lang={lang} onBack={() => setView({ name: "counter" })} backLabel={t("shopBackCounter", lang)} wide>
            <div className="mt-10 grid grid-cols-[minmax(0,1fr)_400px] items-center gap-14 pb-12">
              <div className="flex justify-center pt-8">
                <Pedestal className="mb-28 origin-top scale-[1.45]" stand={standFor(piece)}>
                  <LiveBallOrSwatch piece={piece} size={140} />
                </Pedestal>
              </div>
              <div className="flex flex-col gap-5 rounded-sheet bg-paper p-7">{terms}</div>
            </div>
          </ShopPage>
        );
      }
      return (
        <ShopPage topRef={topRef} balance={balance} lang={lang} onBack={() => setView({ name: "counter" })} backLabel={t("shopBackCounter", lang)}>
          <div className="flex flex-col items-center pb-2 pt-6">
            <Pedestal stand={standFor(piece)}>
              <LiveBallOrSwatch piece={piece} size={140} />
            </Pedestal>
          </div>
          <Card>{terms}</Card>
        </ShopPage>
      );
    }
  }

  if (view.name === "won") {
    const piece = pieces.find((row) => row.id === view.id);
    if (piece) {
      const slot = KINDS[piece.kind]?.slot;
      const wearing = slot && profile[`equipped_${slot}`] === piece.id;
      // Paint, a decal and a trim are the car's: they go on the car, not on the tee.
      const paint = piece.kind === "paint" || piece.kind === "decal" || piece.kind === "trim";
      const name = renderName(profile.name_parts) || t("passportGuestName", lang);
      return (
        <main className="min-h-dvh bg-paper">
          <div className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center gap-3.5 px-5 pb-8 pt-12 text-center safe-top">
            <p ref={topRef} tabIndex={-1} className="eyebrow text-pop-deep outline-none">
              {t("shopWonEyebrow", lang)}
            </p>
            <h1 className="font-display text-page font-bold leading-[1.1]">{t("shopWonTitle", lang)}</h1>
            <div aria-hidden="true" className="relative mt-2 h-[240px] w-[230px] motion-safe:animate-in motion-safe:zoom-in-90 motion-safe:fade-in">
              <span className="absolute left-[45px] top-2.5">
                <Swatch item={piece} size={140} />
              </span>
              <span className="absolute left-[15px] top-[130px] h-[100px] w-[200px] rounded-tile bg-tint-lilac shadow-board-lilac" />
              <span className="absolute left-[103px] top-[130px] h-[100px] w-6 bg-pop" />
              <span className="absolute left-[5px] top-[116px] h-6 w-[220px] rounded-tile bg-tint-blush shadow-lip-pop" />
              <span className="absolute left-[110px] top-[186px] max-w-[150px] -rotate-6 truncate rounded-md bg-paper px-2 py-1 text-fine font-extrabold shadow-lip">
                {tf("shopWonTag", lang, { name })}
              </span>
            </div>
            <span className="font-display text-head font-bold">{piece.name}</span>
            <p className="text-note font-bold leading-snug text-dim">{t("shopWonBody", lang)}</p>
            <Keeper className="self-stretch" text={t(KEEPER_WON[dayNumber(today) % KEEPER_WON.length], lang)} lang={lang} />
            {view.first && !signedIn && (
              <p className="self-stretch rounded-card bg-tint-sand px-4 py-3 text-left text-note font-bold leading-snug text-dim">
                {t("shopGuestNote", lang)}{" "}
                <Link to="/passport" className="underline">
                  {t("shopGuestPapers", lang)}
                </Link>
              </p>
            )}
            <div className="mt-auto flex flex-col gap-2 self-stretch">
              {wearing ? (
                <p className="btn btn-secondary" role="status">
                  {t(paint ? "shopOnTheCar" : "shopOnTheTee", lang)}
                </p>
              ) : (
                <button type="button" className="btn btn-primary" onClick={() => updateSave((current) => withEquip(current, slot, piece.id))}>
                  {t(piece.kind === "paint" ? "shopPaintCar" : paint ? "shopDecalCar" : piece.kind === "ace_party" || piece.kind === "celebration" ? "shopPutOn" : "shopWearNow", lang)}
                </button>
              )}
              <button type="button" className="btn btn-secondary" onClick={() => setView({ name: "counter" })}>
                {t("shopBackCounter", lang)}
              </button>
              <button type="button" className="btn btn-quiet" onClick={() => undo(view.entry)}>
                {t("shopUndo", lang)}
              </button>
            </div>
          </div>
        </main>
      );
    }
  }

  if (view.name === "stock" && stock.stockRoom.length) {
    const open = stock.stockRoom.find((box) => box.month === view.open) || stock.stockRoom[stock.stockRoom.length - 1];
    return (
      <ShopPage topRef={topRef} balance={balance} lang={lang} eyebrow={t("stockEyebrow", lang)} title={t("shopStockRoom", lang)} onBack={() => setView({ name: "counter" })} backLabel={t("shopBackCounter", lang)}>
        <Keeper className="mx-4 mt-24" text={t("stockKeeper", lang)} lang={lang} />
        <Card tone="bg-tint-dune">
          <div className="grid grid-cols-2 items-end gap-3">
            {[...stock.stockRoom].reverse().map((box) => {
              const mine = box.items.filter((piece) => owned.has(piece.id)).length;
              const ownedText = mine === box.items.length ? tf("stockOwnedAll", lang, { n: box.items.length }) : mine ? tf("stockOwnedSome", lang, { k: mine, n: box.items.length }) : t("stockOwnedNone", lang);
              const isOpen = box === open;
              return (
                <button
                  key={box.month}
                  type="button"
                  aria-pressed={isOpen}
                  aria-label={tf("stockBoxSpoken", lang, { name: boxName(box), owned: ownedText })}
                  onClick={() => setView({ name: "stock", open: box.month })}
                  className={`relative flex min-h-[140px] flex-col rounded-tile bg-crate px-2 pb-3 shadow-board-crate ${isOpen ? "ring-4 ring-gold" : ""}`}
                >
                  <span aria-hidden="true" className="-mt-5 flex justify-center">
                    {box.items.slice(0, 3).map((piece) => (
                      <Swatch key={piece.id} item={piece} size={34} className="-ml-1.5 first:ml-0" />
                    ))}
                  </span>
                  <span aria-hidden="true" className="mt-2 flex -rotate-2 flex-col items-center self-center rounded-md bg-paper px-2.5 py-1.5">
                    <span className="font-display text-read font-bold leading-tight">{boxName(box)}</span>
                  </span>
                  <span aria-hidden="true" className="mt-1.5 self-center text-fine font-extrabold">
                    {ownedText}
                  </span>
                </button>
              );
            })}
          </div>
          {open && (
            <div className="flex flex-col gap-2.5 rounded-card bg-paper p-3.5">
              <div className="flex items-baseline justify-between">
                <span className="font-display text-name font-bold">{boxName(open)}</span>
                <span className="text-fine font-extrabold text-dim">{t("stockBoxOpen", lang)}</span>
              </div>
              <Shelf title="" pieces={open.items} priceOf={priceOf} statusOf={statusOf} onPick={pick} lang={lang} board="bg-tint-sand shadow-board-sand" />
              {open.items.some((piece) => statusOf(piece).state === "short") && <TagKey lang={lang} />}
            </div>
          )}
        </Card>
      </ShopPage>
    );
  }

  // The counter.
  const unowned = pieces.filter((piece) => !owned.has(piece.id));
  const nearest = unowned.reduce((least, piece) => Math.min(least, priceOf(piece) - balance), Infinity);
  const note = !unowned.length
    ? `${t("shopCleared", lang)} ${t("shopClearedNext", lang)}`
    : balance <= 0 && !owned.size
      ? t("shopNoCoins", lang)
      : nearest > 0
        ? tf("shopNearest", lang, { n: coinsText(nearest) })
        : null;

  const grandPrize = grand && (
    <div className="flex flex-col items-center gap-2 pt-8 text-center">
      <p className="eyebrow text-gold">{t("shopGrand", lang)}</p>
      {/* On a computer the whole stand is drawn larger, so the prize still sits on its pedestal. */}
      <Pedestal className={wide ? "mb-12 mt-2 origin-top scale-125" : "mt-2"} stand={standFor(grand)}>
        <LiveBallOrSwatch piece={grand} size={120} />
      </Pedestal>
      <button type="button" onClick={() => pick(grand)} aria-label={spokenGrand(grand)} className="mt-2 flex min-h-[44px] flex-col items-center gap-2 px-4">
        <span className="font-display text-title font-bold leading-[1.1] text-paper">{grand.name}</span>
        <Ticket {...statusOf(grand)} price={priceOf(grand)} lang={lang} onDark />
      </button>
    </div>
  );
  const keeperLine = t(KEEPER_HELLO[dayNumber(today) % KEEPER_HELLO.length], lang);
  // The shelves (owner, 2026-11-23): one shelf at a time, by what it is for. "For your ball" holds the ball looks and the
  // moments (trails, Cheers, Ace Parties); "For your car" the paints, decals and trims. The shelves: this month's (the
  // van's under it from the 16th), the returns (only when there are some) and House Favourites. Inside a shelf the
  // pieces stand in groups by kind. Five or six across on a computer.
  const inUse = (id) => (piece) => (GOLF_USES[id] || []).flat().includes(piece.kind);
  const sections = {
    month: [
      { id: "shelf-month", title: shelfTitle, sub: until, pieces: shelf, columns: wide ? 5 : 3 },
      { id: "shelf-refresh", title: t("shopRefresh", lang), sub: t("shopRefreshSub", lang), pieces: stock.refresh, board: "bg-tint-mint shadow-board-mint", columns: wide ? 5 : 3 },
    ],
    returns: [{ id: "shelf-returns", title: t("shopReturns", lang), sub: t("shopReturnsSub", lang), pieces: stock.returns, board: "bg-tint-sky shadow-board-sky", columns: wide ? 5 : 3 }],
    penny: [{ id: "shelf-penny", title: t("shopPenny", lang), sub: t("shopPennySub", lang), pieces: stock.penny, board: "bg-tint-dune shadow-board-sand", columns: wide ? 6 : 4 }],
  };
  const aisleHas = (id, u) => sections[id].some((row) => row.pieces.some(inUse(u)) || (id === "month" && u === "ball" && grand));
  const uses = ["ball", "car"].filter((u) => Object.keys(sections).some((id) => aisleHas(id, u))).map((id) => ({ id, label: t(id === "ball" ? "shopUseBall" : "shopUseCar", lang) }));
  const useNow = uses.some((row) => row.id === use) ? use : uses[0]?.id || "ball";
  const aisles = [
    { id: "month", label: t("shopAisleMonth", lang) },
    { id: "returns", label: t("shopAisleReturns", lang) },
    { id: "penny", label: t("shopPenny", lang) },
  ].filter((row) => aisleHas(row.id, useNow));
  const aisleNow = aisles.some((row) => row.id === aisle) ? aisle : aisles[0]?.id || "month";
  const showing = sections[aisleNow]
    .map((row) => ({ ...row, groups: GOLF_USES[useNow].map((kinds, i) => ({ label: t(GOLF_GROUPS[useNow][i], lang), pieces: row.pieces.filter((piece) => kinds.includes(piece.kind)) })).filter((group) => group.pieces.length) }))
    .filter((row) => row.groups.length);
  const onShow = [...(useNow === "ball" && aisleNow === "month" && grand ? [grand] : []), ...showing.flatMap((row) => row.groups.flatMap((group) => group.pieces))];
  const picker = <ShelfPicker uses={uses} use={useNow} onUse={setUse} aisles={aisles} aisle={aisleNow} onAisle={setAisle} lang={lang} />;
  const wall = (
    <>
      {picker}
      {showing.map((row) => (
        <section key={row.id} id={row.id} className="flex flex-col gap-3">
          <ShelfHeading title={row.title} sub={row.sub} />
          {row.groups.map((group) => (
            <Shelf key={group.label} label={row.groups.length > 1 ? group.label : null} pieces={group.pieces} board={row.board} columns={row.columns} priceOf={priceOf} statusOf={statusOf} onPick={pick} lang={lang} />
          ))}
        </section>
      ))}
      {note && <p className="rounded-card bg-tint-sand px-4 py-3 text-center text-note font-bold leading-snug text-dim">{note}</p>}
      {onShow.some((piece) => statusOf(piece).state === "short") && <TagKey lang={lang} />}
      <div className={stock.stockRoom.length ? "grid grid-cols-2 gap-2.5" : "grid grid-cols-1"}>
        {stock.stockRoom.length > 0 && (
          <button type="button" className="btn btn-secondary px-3" onClick={() => setView({ name: "stock" })}>
            {t("shopStockRoom", lang)}
          </button>
        )}
        <Link to="/passport" className="btn btn-secondary px-3">
          {t("shopWardrobe", lang)}
        </Link>
      </div>
    </>
  );

  if (wide) {
    // On a computer (owner, 2026-11-16, counter A): the month's grand prize stays in view on the left while the wall of
    // shelves scrolls on the right, with a key for each shelf at its top.
    return (
      <ShopPage topRef={topRef} balance={balance} lang={lang} onBack={null} wide>
        <FirstAcePick owned={(profile.redeemed).map((row) => row.key)} open={acePick} onClose={() => setAcePick(false)} lang={lang} />
        {tabs && <div className="mx-auto mt-4 w-full max-w-md">{tabs}</div>}
        <div className="mt-4 grid grid-cols-[400px_minmax(0,1fr)] items-start gap-14 pb-12">
          <div className="sticky top-6 flex flex-col gap-6">
            {grandPrize}
            <Keeper text={keeperLine} lang={lang} />
          </div>
          <div className="flex flex-col gap-5 rounded-sheet bg-paper p-7">
            {wall}
          </div>
        </div>
      </ShopPage>
    );
  }

  return (
    <ShopPage topRef={topRef} balance={balance} lang={lang} onBack={null}>
      <FirstAcePick owned={(profile.redeemed).map((row) => row.key)} open={acePick} onClose={() => setAcePick(false)} lang={lang} />
      {tabs && <div className="mx-4 mt-4">{tabs}</div>}
      {/* On a phone the grand prize stands over its own shelf: for your ball, this month. */}
      {useNow === "ball" && aisleNow === "month" && grandPrize}
      <Keeper className="mx-4 mt-4" text={keeperLine} lang={lang} />
      <Card>{wall}</Card>
    </ShopPage>
  );
}

// What each use holds, in its groups on a shelf (owner, 2026-11-23), and the groups' names.
const GOLF_USES = { ball: [["ball_skin"], ["trail", "celebration", "ace_party"]], car: [["paint"], ["decal", "trim"]] };
const GOLF_GROUPS = { ball: ["shopGroupBalls", "shopGroupMoments"], car: ["shopGroupPaint", "shopGroupDecals"] };

// What a solid and a dashed tag mean, under any shelf that shows a dashed one (only the tags on that screen count).
function TagKey({ lang }) {
  return <p className="rounded-tile bg-white px-3 py-2.5 text-note font-bold leading-snug text-dim">{t("shopTagKey", lang)}</p>;
}

// The 3D ball for a ball look, a Cheer or an Ace Party playing; a trail or a paint is shown by its swatch.
// A ball stands on the 3D pedestal with its own cushion (owner, 2026-12-01). Other prizes are pictures, not models, so
// they keep the drawn pedestal rather than sit a drawing on a model.
function standFor(piece) {
  return piece?.kind === "ball_skin" ? { ball: { item: piece }, colors: ballColors(piece) } : null;
}

function LiveBallOrSwatch({ piece, size }) {
  if (piece.kind === "ball_skin") return <LiveBall item={piece} size={size} />;
  if (piece.kind === "celebration" || piece.kind === "ace_party") return <LiveParty item={piece} size={size} />;
  return <Swatch item={piece} size={size} />;
}

// The dark counter (CounterPage), the Pro Shop's by default.
function ShopPage({ eyebrow, title, lang, ...rest }) {
  return <CounterPage eyebrow={eyebrow || t("shopEyebrow", lang)} title={title || t("shopTitle", lang)} lang={lang} {...rest} />;
}

function Card({ children, tone = "bg-paper" }) {
  return <div className={`mt-6 flex flex-1 flex-col gap-5 rounded-t-sheet px-4 pb-8 pt-6 ${tone}`}>{children}</div>;
}
