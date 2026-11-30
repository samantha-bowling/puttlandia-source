import { rosettesOf } from "@/rpg/pastimes/produce";
import { ShowRosette } from "@/rpg/ui/ShowRosette";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Sheet } from "@/components/game/ui";
import { PLANTS, bedSpots, dressSpot, emptyGarden, growthOf, pick, produceOf, seedsLeft, sow, sowChampion, sowPacket } from "@/game/home-layout";
import { championSeed } from "@/economy/odd-seeds";
import { getSave, useSave } from "@/lib/player-store";
import { boughtCopies } from "@/lib/save";
import { useWorldProgress } from "@/lib/world-store";
import { packetSowing, packetsHeld } from "@/rpg/home-shop";
import { dayKey } from "@/lib/clock";
import { reportFact } from "@/lib/facts";
import { dateLocale, t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { worldProvinces } from "@/rpg/companions/pedigree";
import { progressOf } from "@/rpg/progress";
import { roundOf, seedsHeld } from "@/rpg/seeds";
import { updateState, useMinistryState } from "@/rpg/store";
import { DeskPanel, DeskPanelHead, useWideScreen } from "@/design/desk";
import { logRipened, tend, tonicRoom, tonicsLeft } from "@/game/tonics";
import { tonicsHeld } from "@/rpg/tonics";
import { AlmanacSheet, DressRow, TonicChips, TonicPicker, tonicName } from "@/rpg/ui/Tonics";
import { useHeld as useAccessories } from "@/rpg/ui/useHeld";
import { COLOR } from "@/design/tokens";

// A bed in the garden, opened with a tap (docs/home.md 7, rpg-design 12.3): its three spots, each empty (choose a seed
// to plant), growing (its tag: how old it is, when it is ripe) or ripe (pick it into the basket, or leave it standing
// for as long as the player likes). Nothing wilts.

export function plantTag(entry, today, lang) {
  const { age, ripe, scale } = growthOf(entry, today);
  const planted = age === 0 ? t("gardenPlantedToday", lang) : age === 1 ? t("gardenPlantedYesterday", lang) : tf("gardenPlantedDays", lang, { n: age });
  const left = PLANTS[entry.plant].days - age;
  const when = ripe ? t(scale > 1.5 ? "gardenEnormous" : "gardenRipe", lang) : left === 1 ? t("gardenRipeTomorrow", lang) : tf("gardenRipeIn", lang, { n: left });
  return { planted, when, ripe };
}

// A spot's name: a Ministry Surprise stays sealed until it sprouts (its first day).
export function spotName(entry, today, lang) {
  return entry.surprise && growthOf(entry, today).age < 1 ? t("gardenSurpriseSpot", lang) : t(`plant_${entry.plant}`, lang);
}

const BAND_NAME = { silver: "worldFinishSilver", gold: "worldFinishGold", holo: "worldFinishHolo" };

function thumbOf(plant) {
  return `https://polyfork.dev/files/${produceOf(plant)}/renders/hero.png`;
}

// The seeds held today (src/rpg/seeds.js): the gift, the month's rounds so far, and the oddities of the provinces
// where the player is at Freedom.
function useHeld(state, today) {
  const ledger = state.ledger;
  return useMemo(() => seedsHeld({ today, standing: progressOf({ ledger }, { provinces: worldProvinces() }).standing }), [ledger, today]);
}

// `onAct(clip)`: the citizen walks over and does it ("Planting", "Harvesting", "Watering").
export function BedSheet({ bedId, title, onClose, onAct, lang }) {
  const state = useMinistryState();
  const garden = state.garden || emptyGarden();
  const today = dayKey();
  const spots = bedSpots(garden, bedId);
  const held = useHeld(state, today);
  const left = seedsLeft(garden, held);
  const round = roundOf(today.slice(0, 7));
  const [choosing, setChoosing] = useState(null); // the spot a seed is being chosen for
  // What the Pro Shop's Home & Garden counter sold (packets bought and not yet sown), and the champion's seed waiting.
  const save = useSave();
  const copies = useMemo(() => boughtCopies(save), [save]);
  const world = useWorldProgress();
  const packets = useMemo(() => packetsHeld(copies, garden), [copies, garden]);
  const champ = useMemo(() => championSeed(world, today, garden.champions), [world, today, garden.champions]);
  const extra = { packets, champ };
  // The garden's tonics (phase 2): those held today less those used, and the spot being tended, and the Almanac.
  const heldTonics = useMemo(() => tonicsHeld(today, state.produce, copies), [today, state.produce, copies]);
  const tonicsNow = useMemo(() => tonicsLeft(garden, heldTonics), [garden, heldTonics]);
  const [tending, setTending] = useState(null);
  const [almanac, setAlmanac] = useState(false);
  const tendOne = (n, entry, id) => {
    updateState((current) => ({ ...current, garden: tend(current.garden || emptyGarden(), bedId, n, id, today, heldTonics) }));
    reportFact("item.used", { item: "bed", how: "tend", plant: entry.plant, tonic: id });
    setTending(null);
    onAct?.("Watering");
    toast(tf("gardenTended", lang, { tonic: tonicName(id, lang), plant: t(`plant_${entry.plant}`, lang).toLowerCase() }));
  };
  // Lending a companion's accessory to a plant (phase 4b): the accessories held, and the spot being dressed.
  const { held: things } = useAccessories(state);
  const [dressing, setDressing] = useState(null);
  const dressOne = (n, entry, id) => {
    updateState((current) => ({ ...current, garden: dressSpot(current.garden || emptyGarden(), `${bedId}:${n}`, id) }));
    reportFact("item.used", { item: "bed", how: "dress", plant: entry.plant });
    setDressing(null);
    const thing = id ? things.find((h) => h.id === id) : null;
    toast(thing ? tf("gardenDressed", lang, { plant: t(`plant_${entry.plant}`, lang).toLowerCase(), thing: t(`compAcc_${thing.accessory}`, lang).toLowerCase() }) : t("gardenUndressed", lang));
  };
  const tendKit = { tonicsNow, tending, setTending, tendOne, today, things, dressing, setDressing, dressOne };

  const plant = (n, kind) => {
    updateState((current) => ({ ...current, garden: sow(current.garden || emptyGarden(), bedId, n, kind, today, held) }));
    reportFact("item.used", { item: "bed", how: "plant", plant: kind });
    setChoosing(null);
    onAct?.("Planting");
  };
  const plantPacket = (n, entry) => {
    updateState((current) => {
      const now = current.garden || emptyGarden();
      const sowing = packetSowing(entry.item, now);
      // The copies as the save has them at this moment (another tab may have undone one since this sheet drew).
      return sowing ? { ...current, garden: sowPacket(now, bedId, n, entry.id, sowing, today, boughtCopies(getSave())) } : current;
    });
    reportFact("item.used", { item: "bed", how: "plant", plant: entry.item.surprise ? "surprise" : entry.item.base });
    setChoosing(null);
    onAct?.("Planting");
  };
  const plantChampion = (n, kind) => {
    if (!champ) return;
    updateState((current) => ({ ...current, garden: sowChampion(current.garden || emptyGarden(), bedId, n, champ.key, kind, today) }));
    reportFact("item.used", { item: "bed", how: "plant", plant: kind });
    setChoosing(null);
    onAct?.("Planting");
  };
  const pickOne = (n, kind) => {
    // Logged in the Almanac as it is picked, if the garden had not been looked at since it ripened.
    updateState((current) => ({ ...current, garden: pick(logRipened(current.garden || emptyGarden(), today), bedId, n, today) }));
    reportFact("item.used", { item: "bed", how: "pick", plant: kind });
    onAct?.("Harvesting");
    toast(tf("gardenPicked", lang, { plant: t(`plant_${kind}`, lang).toLowerCase() }));
  };
  const basket = Object.entries(garden.basket).filter(([, n]) => n > 0);
  const wide = useWideScreen();
  const almanacSheet = <AlmanacSheet open={almanac} onClose={() => setAlmanac(false)} lang={lang} />;
  if (almanac) return almanacSheet;
  if (wide && bedId) return <BedDesk bedId={bedId} title={title} onClose={onClose} spots={spots} left={left} extra={extra} round={round} basket={basket} today={today} plant={plant} plantPacket={plantPacket} plantChampion={plantChampion} pickOne={pickOne} onAct={onAct} tendKit={tendKit} onAlmanac={() => setAlmanac(true)} produce={state.produce} lang={lang} />;

  return (
    <Sheet open={Boolean(bedId)} onOpenChange={(open) => !open && onClose()} title={title} lang={lang}>
      <p className="-mt-2 text-note font-bold text-dim">{t("gardenNever", lang)}</p>
      {round && <RoundLine plant={round} lang={lang} />}
      <ul className="flex flex-col gap-2.5" data-testid="bed-sheet">
        {spots.map((entry, n) => {
          const tag = entry ? plantTag(entry, today, lang) : null;
          return (
            <li key={n} className="surface flex flex-col gap-2 px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-tile bg-tint-sand">
                  {entry && <img src={thumbOf(entry.plant)} alt="" loading="lazy" className="h-12 w-12 object-contain" onError={(event) => (event.currentTarget.style.visibility = "hidden")} />}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="text-read font-extrabold leading-snug">{entry ? spotName(entry, today, lang) : tf("gardenSpot", lang, { n: n + 1 })}</span>
                  <span className="text-note font-bold text-dim">{entry ? `${tag.planted} ${tag.when}` : t("gardenEmpty", lang)}</span>
                  {entry && <RosetteTag produce={state.produce} spot={`${bedId}:${n}`} sown={entry.day} lang={lang} />}
                </span>
                {!entry && (
                  <button type="button" onClick={() => setChoosing(choosing === n ? null : n)} aria-expanded={choosing === n} className="h-11 shrink-0 rounded-xl bg-gold px-4 font-display text-read font-bold text-ink shadow-lip-gold-sm">
                    {t("gardenPlant", lang)}
                  </button>
                )}
                {entry && !tag.ripe && (
                  <button
                    type="button"
                    onClick={() => {
                      reportFact("item.used", { item: "bed", how: "water", plant: entry.plant });
                      onAct?.("Watering");
                      onClose();
                    }}
                    className="h-11 shrink-0 rounded-xl bg-tint-sky px-4 font-display text-read font-bold text-ink"
                  >
                    {t("gardenWater", lang)}
                  </button>
                )}
                {entry && tag.ripe && (
                  <button type="button" onClick={() => pickOne(n, entry.plant)} className="h-11 shrink-0 rounded-xl bg-tint-sand px-4 font-display text-read font-bold text-ink">
                    {t("gardenPick", lang)}
                  </button>
                )}
              </div>
              {entry && PLANTS[entry.plant].crop && <TendRow entry={entry} n={n} kit={tendKit} lang={lang} />}
              {entry && PLANTS[entry.plant].crop && <DressRow entry={entry} held={tendKit.things} open={tendKit.dressing === n} onOpen={() => tendKit.setDressing(tendKit.dressing === n ? null : n)} onDress={(id) => tendKit.dressOne(n, entry, id)} lang={lang} />}
              {choosing === n && (
                <div className="flex flex-col gap-2">
                  <p className="eyebrow">{t("gardenChoose", lang)}</p>
                  {Object.values(left).every((count) => count === 0) && !packets.length && !champ && <p className="text-note font-bold text-dim">{t("gardenNoSeeds", lang)}</p>}
                  <div className="grid grid-cols-3 gap-2">
                    {Object.keys(PLANTS)
                      .filter((kind) => left[kind] > 0)
                      .map((kind) => (
                        <button key={kind} type="button" onClick={() => plant(n, kind)} className={cn("flex flex-col items-center gap-0.5 rounded-tile bg-white px-1.5 py-2 shadow-lip")}>
                          <img src={thumbOf(kind)} alt="" loading="lazy" className="h-10 w-10 object-contain" onError={(event) => (event.currentTarget.style.visibility = "hidden")} />
                          <span className="text-note font-extrabold leading-tight">{t(`plant_${kind}`, lang)}</span>
                          <span className="text-xs font-bold text-dim">{tf("gardenSeedsLeft", lang, { n: left[kind] })}</span>
                        </button>
                      ))}
                  </div>
                  <ShopSeeds extra={extra} onPacket={(entry) => plantPacket(n, entry)} onChampion={(kind) => plantChampion(n, kind)} lang={lang} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {basket.length > 0 && (
        <p className="text-note font-bold text-dim">
          {t("gardenBasket", lang)}: {basket.map(([kind, count]) => `${count} ${t(`plant_${kind}`, lang).toLowerCase()}`).join(", ")}
        </p>
      )}
      <button type="button" onClick={() => setAlmanac(true)} className="btn btn-secondary">
        {t("almanacOpen", lang)}
      </button>
      <button type="button" onClick={onClose} className="btn btn-secondary mb-2">
        {t("close", lang)}
      </button>
    </Sheet>
  );
}

// Under a vegetable plant in the bed: the tonics it has had, and Tend while it has room for one more (one while young,
// a second once leafy), opening the tonics that suit it.
function TendRow({ entry, n, kit, desk = false, lang }) {
  const room = tonicRoom(entry, kit.today);
  const had = entry.treat || [];
  const open = kit.tending === n;
  return (
    <div className="flex flex-col gap-2">
      <TonicChips entry={entry} room={room} lang={lang} />
      {had.length < room && (
        <button type="button" aria-expanded={open} onClick={() => kit.setTending(open ? null : n)} className={cn(desk ? "btn btn-secondary" : "h-12 rounded-xl bg-gold font-display text-read font-bold text-ink shadow-lip-gold-sm")}>
          {t("gardenTend", lang)}
        </button>
      )}
      {open && had.length < room && <TonicPicker entry={entry} left={kit.tonicsNow} today={kit.today} desk={desk} onUse={(id) => kit.tendOne(n, entry, id)} lang={lang} />}
    </div>
  );
}

// The month's seed round, under the bed's title.
function RoundLine({ plant, lang }) {
  return (
    <p className="flex items-center gap-2 text-note font-bold" data-testid="seed-round">
      <img src={thumbOf(plant)} alt="" loading="lazy" className="h-7 w-7 shrink-0 object-contain" onError={(event) => (event.currentTarget.style.visibility = "hidden")} />
      <span>
        {tf("gardenRound", lang, { plant: t(`plant_${plant}`, lang) })} <span className="text-dim">{t("gardenRoundNote", lang)}</span>
      </span>
    </p>
  );
}

// --- On a computer (C17; the canvas "Ministry Permits: milestone 2 on a computer", approved 2026-11-16) ---------------

// The packets a seed comes in: each plant its own colour.
const PACKET = {
  tomato: "#F49B8A", strawberry: "#F7A8B8", sunflower: "#FFE08A", turnip: "#D8C2F0", pumpkin: "#F7C276", corn: "#F3E48B",
  daisy: "#F4F1E4", dandelion: "#FBE88A", clover: "#CDEBC2", carrot: "#F8BE8C", broccoli: "#BFDDB0", chilli: "#F4A196", marrow: "#D3E6B5",
  pinkcoral: "#F9B9D2", sugarcurrant: "#F2A7AE", millwheat: "#EED9A0", moonbonnet: "#CFD6F2",
};

// The bed seen from above on the left, its three spots of soil, each growing plant with its tag on a stick; a paper
// panel on the right for the spot chosen: seed packets for empty soil, Water while it grows, Pick once it is ripe.
function BedDesk({ bedId, title, onClose, spots, left, extra, round, basket, today, plant, plantPacket, plantChampion, pickOne, onAct, tendKit, onAlmanac, produce, lang }) {
  // The spot chosen; until one is, the first empty one (so after planting, the next).
  const [chosen, setChosen] = useState(null);
  const at = Math.min(chosen ?? Math.max(0, spots.findIndex((spot) => !spot)), spots.length - 1);
  const entry = spots[at];
  const tag = entry ? plantTag(entry, today, lang) : null;
  const kinds = Object.keys(PLANTS).filter((kind) => left[kind] > 0);
  return (
    <DeskPanel
      onClose={onClose}
      title={title}
      lang={lang}
      testid="bed-desk"
      panelWidth={420}
      left={
        <div className="flex w-full max-w-[560px] flex-col gap-4">
          <div className="flex gap-3.5 rounded-xl p-[18px] shadow-[0_10px_0_#7A5426,0_18px_30px_rgba(15,12,46,0.4)]" style={{ background: "#A9783D" }} data-testid="bed-sheet">
            {spots.map((spot, n) => {
              const spotTag = spot ? plantTag(spot, today, lang) : null;
              return (
                <button
                  key={n}
                  type="button"
                  aria-pressed={n === at}
                  aria-label={spot ? `${spotName(spot, today, lang)}. ${spotTag.planted} ${spotTag.when}` : tf("gardenSpot", lang, { n: n + 1 })}
                  onClick={() => setChosen(n)}
                  className={cn("relative flex h-[150px] flex-1 items-center justify-center rounded-[10px]", n === at && "ring-4 ring-gold")}
                  style={{ background: "#6A4A2E" }}
                >
                  {spot ? (
                    <>
                      <img src={thumbOf(spot.plant)} alt="" loading="lazy" className="h-20 w-20 object-contain" onError={(event) => (event.currentTarget.style.visibility = "hidden")} />
                      <span aria-hidden="true" className="absolute -bottom-2 right-1 w-[110px] rotate-3 rounded-[3px] bg-letter px-2 py-1.5 text-left font-hand text-[18px] font-bold leading-[1.05] text-pen shadow-[0_3px_6px_rgba(0,0,0,0.25)]">
                        {spotName(spot, today, lang)}
                        <br />
                        {spotTag.when}
                      </span>
                      {rosettesOf(produce, `${bedId}:${n}`, spot.day)[0] && (
                        <span aria-hidden="true" className="absolute -top-3 right-2 rotate-6">
                          <ShowRosette lang={lang} place={TAG_PLACE[rosettesOf(produce, `${bedId}:${n}`, spot.day)[0].best]} width={34} />
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="font-hand text-key text-tint-sand">{tf("gardenSpot", lang, { n: n + 1 })}</span>
                  )}
                </button>
              );
            })}
          </div>
          {basket.length > 0 && (
            <p className="self-start rounded-full bg-paper px-3.5 py-1.5 text-read font-extrabold shadow-lip">
              {t("gardenBasket", lang)}: {basket.map(([kind, count]) => `${count} ${t(`plant_${kind}`, lang).toLowerCase()}`).join(", ")}
            </p>
          )}
        </div>
      }
      panel={
        <>
          <DeskPanelHead title={title} />
          <p className="-mt-2 text-read font-bold text-dim">{t("gardenNever", lang)}</p>
          {round && <RoundLine plant={round} lang={lang} />}
          <div className="mt-1 flex items-baseline justify-between gap-3">
            <b className="text-label font-display">{entry ? spotName(entry, today, lang) : tf("gardenSpot", lang, { n: at + 1 })}</b>
            {!entry && <span className="eyebrow text-dim">{t("gardenChoose", lang)}</span>}
          </div>
          {entry ? (
            <>
              <p className="text-read font-bold leading-snug">
                {tag.planted} {tag.when}
              </p>
              <RosetteTag produce={produce} spot={`${bedId}:${at}`} sown={entry.day} lang={lang} />
              {PLANTS[entry.plant].crop && <TendRow entry={entry} n={at} kit={tendKit} desk lang={lang} />}
              {PLANTS[entry.plant].crop && <DressRow entry={entry} held={tendKit.things} open={tendKit.dressing === at} onOpen={() => tendKit.setDressing(tendKit.dressing === at ? null : at)} onDress={(id) => tendKit.dressOne(at, entry, id)} desk lang={lang} />}
            </>
          ) : kinds.length === 0 && !extra.packets.length && !extra.champ ? (
            <p className="text-read font-bold text-dim">{t("gardenNoSeeds", lang)}</p>
          ) : (
            <>
            <div className="grid grid-cols-3 gap-2.5">
              {kinds.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => {
                    plant(at, kind);
                    setChosen(null);
                  }} className="flex h-[124px] flex-col overflow-hidden rounded-md text-left shadow-[0_4px_0_rgba(74,55,18,0.35)]" style={{ background: PACKET[kind] || COLOR.tint.sand }}>
                  <span className="flex h-[62px] items-center justify-center bg-white/35">
                    <img src={thumbOf(kind)} alt="" loading="lazy" className="h-12 w-12 object-contain" onError={(event) => (event.currentTarget.style.visibility = "hidden")} />
                  </span>
                  <span className="flex flex-col px-2.5 py-1.5">
                    <b className="font-news text-read font-extrabold leading-tight">{t(`plant_${kind}`, lang)}</b>
                    <span className="text-fine font-bold">{tf("gardenSeedsLeft", lang, { n: left[kind] })}</span>
                  </span>
                </button>
              ))}
            </div>
            <ShopSeeds extra={extra} desk onPacket={(one) => {
              plantPacket(at, one);
              setChosen(null);
            }} onChampion={(kind) => {
              plantChampion(at, kind);
              setChosen(null);
            }} lang={lang} />
            </>
          )}
          {entry?.surprise && growthOf(entry, today).age < 1 && <p className="text-read font-bold text-dim">{t("gardenSurpriseNote", lang)}</p>}
          <div className="mt-2 flex flex-col gap-3">
            {entry && !tag.ripe && (
              <button
                type="button"
                data-autofocus
                onClick={() => {
                  reportFact("item.used", { item: "bed", how: "water", plant: entry.plant });
                  onAct?.("Watering");
                  onClose();
                }}
                className="btn btn-primary"
              >
                {t("gardenWater", lang)}
              </button>
            )}
            {entry && tag.ripe && (
              <button type="button" data-autofocus onClick={() => pickOne(at, entry.plant)} className="btn btn-primary">
                {t("gardenPick", lang)}
              </button>
            )}
            <button type="button" onClick={onAlmanac} className="btn btn-secondary">
              {t("almanacOpen", lang)}
            </button>
            <button type="button" onClick={onClose} className="btn btn-secondary mb-1">
              {t("close", lang)}
            </button>
          </div>
        </>
      }
    />
  );
}

// The seeds the Pro Shop's Home & Garden counter sold (src/rpg/home-shop.js), under the everyday ones: each packet bought
// and not yet sown, in its colour, and the champion's seed while it waits to be collected (one of the festival's Odd
// Seeds, sown straight into the spot).
function ShopSeeds({ extra, onPacket, onChampion, desk = false, lang }) {
  const { packets, champ } = extra;
  if (!packets.length && !champ) return null;
  const tile = desk ? "flex h-[124px] flex-col overflow-hidden rounded-md text-left shadow-[0_4px_0_rgba(74,55,18,0.35)]" : "flex flex-col items-center gap-0.5 rounded-tile px-1.5 py-2 shadow-lip";
  const picture = (plant) =>
    plant ? (
      <img src={thumbOf(plant)} alt="" loading="lazy" className={desk ? "h-12 w-12 object-contain" : "h-10 w-10 object-contain"} onError={(event) => (event.currentTarget.style.visibility = "hidden")} />
    ) : (
      <span aria-hidden="true" className="font-display text-head font-bold text-gold">
        ?
      </span>
    );
  const label = (name, sub, sealed = false) =>
    desk ? (
      <span className="flex flex-col px-2.5 py-1.5">
        <b className="font-news text-read font-extrabold leading-tight">{name}</b>
        <span className="text-fine font-bold">{sub}</span>
      </span>
    ) : (
      <>
        <span className="text-note font-extrabold leading-tight">{name}</span>
        <span className={cn("text-xs font-bold", sealed ? "text-white" : "text-dim")}>{sub}</span>
      </>
    );
  return (
    <div className="flex flex-col gap-2" data-testid="garden-shop-seeds">
      {champ && (
        <>
          <p className="eyebrow">{t("gardenChampionSeed", lang)}</p>
          <p className="text-note font-bold text-dim">{tf("gardenChampionNote", lang, { band: t(BAND_NAME[champ.band] || "worldFinishSilver", lang).toLowerCase() })}</p>
          <div className={cn("grid grid-cols-3", desk ? "gap-2.5" : "gap-2")}>
            {champ.plants.map((kind) => (
              <button key={kind} type="button" onClick={() => onChampion(kind)} className={cn(tile, "bg-gold")}>
                {desk ? <span className="flex h-[62px] items-center justify-center bg-white/35">{picture(kind)}</span> : picture(kind)}
                {label(t(`plant_${kind}`, lang), t(`homeOddFrom_${champ.season}`, lang))}
              </button>
            ))}
          </div>
        </>
      )}
      {packets.length > 0 && (
        <>
          <p className="eyebrow">{t("gardenFromShop", lang)}</p>
          <div className={cn("grid grid-cols-3", desk ? "gap-2.5" : "gap-2")}>
            {packets.map((one) => {
              const sealed = one.item.surprise;
              return (
                <button key={one.id} type="button" onClick={() => onPacket(one)} className={cn(tile, sealed ? "bg-ink text-white" : "bg-white")} style={sealed || !one.item.color ? undefined : { boxShadow: `inset 0 -6px 0 ${one.item.color}` }}>
                  {desk ? <span className="flex h-[62px] items-center justify-center bg-white/35">{picture(sealed ? null : one.item.base)}</span> : picture(sealed ? null : one.item.base)}
                  {label(sealed ? t("gardenSurpriseSpot", lang) : one.item.name, tf("gardenSeedsLeft", lang, { n: one.left }), sealed)}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

// A plant's best rosette from the Produce Show, on its tag (phase 5): "First Prize, Most Peculiar, March".
const TAG_PLACE = ["commended", "second", "first"];
function RosetteTag({ produce, spot, sown, lang }) {
  const won = rosettesOf(produce, spot, sown)[0];
  if (!won) return null;
  const month = new Date(`${won.month}-15T12:00:00Z`).toLocaleDateString(dateLocale(), { month: "long", timeZone: "UTC" });
  return (
    <span className="mt-0.5 flex items-center gap-1.5 text-note font-extrabold text-ink" data-testid="rosette-tag">
      <ShowRosette lang={lang} place={TAG_PLACE[won.best]} width={20} />
      {tf("produceRosetteTag", lang, { rosette: t(`produceRosette_${won.best}`, lang), cls: t(`produceClass_${won.cls}`, lang), month })}
    </span>
  );
}
