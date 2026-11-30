import { useEffect, useMemo, useRef, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CarFront } from "lucide-react";
import { toast } from "sonner";
import { Segmented } from "@/components/game/ui";
import { BallsReturned, useCurrentCar } from "@/components/game/CarList";
import CarSwatch from "@/components/game/town/CarSwatch";
import GarageFinish from "@/components/game/town/GarageFinish";
import Turntable from "@/components/game/town/Turntable";
import { CounterPage, CounterSheet, Keeper } from "@/components/game/shop/parts";
import { shopIsOpen } from "@/economy/config";
import { wallet } from "@/economy/wallet";
import { decalById, paintById, trimById } from "@/lib/cosmetics";
import { CARS, carPrice, carStatus, chooseCar, finishedCar, garageFinishOpen, garagePartsOpen, unitWords } from "@/lib/garage";
import { t, tf } from "@/lib/i18n";
import { usePuttlandiaSession } from "@/lib/player-session";
import { POIS_PER_PROVINCE } from "@/lib/world";
import { Slot, SlotGuard, useSlot } from "@/lib/slots";
import { cn } from "@/lib/utils";
import { useWideScreen } from "@/design/desk";
import { useShopDay } from "@/lib/true-time";

// The Garage (the owner's revamp, 2026-11-10; the mockups "Garage revamp"): a screen of its own on the prize counter's
// pattern, reached from the Garage in town. The car being looked over turns on a lit turntable; under it, the motor
// pool, every car on a shelf with a ticket (Driving, Issued, or how far along). Tapping a car only looks it over; the
// gold key drives it. Cars are earned on the green, never bought. From stage 2 (docs/economy.md, section 15.4) a second
// tab, Finish, is the paint counter; a paint redeemed there can be undone until the player leaves the Garage.
export const Route = createFileRoute("/garage")({
  head: () => ({ meta: [{ title: "Garage: Puttlandia" }] }),
  component: GarageScreen,
});

// The plate on the turntable's edge: Driving (green), Issued (white), or not yet (dashed).
function Plate({ state, lang }) {
  const word = t(state === "driving" ? "garageDriving" : state === "issued" ? "garageIssued" : "garageNotYet", lang);
  return (
    <span
      className={cn(
        "relative -mt-4 inline-flex h-[26px] -rotate-3 items-center whitespace-nowrap rounded-md px-2.5 text-note font-extrabold",
        state === "driving" ? "bg-turf-dark text-white" : state === "issued" ? "bg-white text-ink shadow-lip" : "border-2 border-dashed border-dim bg-paper text-dim",
      )}
    >
      {word}
    </span>
  );
}

// A car's ticket on the shelf.
function CarTicket({ state, have, need, unit, lang }) {
  if (state === "driving") return <span className="inline-flex h-[26px] -rotate-3 items-center rounded-md bg-turf-dark px-2.5 text-note font-extrabold text-white">{t("garageDriving", lang)}</span>;
  if (state === "issued") return <span className="inline-flex h-[26px] -rotate-3 items-center rounded-md border-2 border-ink bg-white px-2.5 text-note font-extrabold">{t("garageIssued", lang)}</span>;
  return (
    <span className="inline-flex flex-col items-center gap-0.5">
      <span className="inline-flex h-[26px] -rotate-3 items-center rounded-md border-2 border-dashed border-dim bg-white px-2.5 font-display text-read font-bold">{tf("garageHaveOf", lang, { have, need })}</span>
      {/* What the numbers count ("rounds played", "holes aced"): every car's rule is its own (owner, 2026-11-23). */}
      <span className="max-w-[110px] text-center text-fine font-extrabold leading-tight text-dim">{unit || tf("garageToGo", lang, { n: Math.max(0, need - have) })}</span>
    </span>
  );
}

const rows = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, i * size + size));

function GarageScreen() {
  const { profile, save, lang } = usePuttlandiaSession();
  // The shop's day: the real one if the device's clock is ahead (src/lib/true-time.js).
  const today = useShopDay();
  const { balance } = useMemo(() => wallet(save, undefined, today), [save, today]);
  const { car: driving, stats } = useCurrentCar();
  const [tab, setTab] = useState("cars");
  // The car being looked over: the driven one until another is tapped (read each render, as the driven car is only
  // known once this device's progress has loaded).
  const [picked, setPicked] = useState(null);
  const looking = picked ?? driving.id;
  // Paints redeemed at this visit, so they can be undone until the player leaves the Garage (whichever tab).
  const [made, setMade] = useState([]);
  const topRef = useRef(null);
  const paintOpen = garageFinishOpen(today, driving);
  const partsOpen = garagePartsOpen(today);
  const finish = paintOpen || partsOpen;
  // The Finish tab's shelf, for the eyebrow: Paint counter, Transfer rail or Parts boxes.
  const [shelf, setShelf] = useState(paintOpen ? "paint" : "decal");
  // Coins only once the shop is open: until then nothing a player sees changes (src/economy/config.js), and no car is
  // ever bought.
  const shown = shopIsOpen(today) ? balance : null;
  // An optional layer's tabs (slot "garage.tab", items { id, label, eyebrow, Component }): Ministry Permits' parts
  // bench (step 3.5). With nothing in the slot the Garage is as it was.
  const layerTabs = useSlot("garage.tab");
  const layerTab = layerTabs.find((item) => item.id === tab) || null;
  const showing = layerTab ? tab : finish && tab === "finish" ? "finish" : "cars";
  // The driven car wears its Finish here too.
  const worn = { paint: paintOpen ? paintById(profile.equipped_car_paint) : null, decal: partsOpen ? decalById(profile.equipped_car_decal) : null, trim: partsOpen ? trimById(profile.equipped_car_trim) : null };

  const cars = CARS.map((car) => {
    const { unlocked, have, need, ministry } = carStatus(car, stats, POIS_PER_PROVINCE);
    const { kind, note, rule } = carPrice(car, stats, POIS_PER_PROVINCE);
    return { car, have, need, ministry, note, unit: unitWords(kind, rule, lang), state: car.id === driving.id ? "driving" : unlocked ? "issued" : "locked" };
  });
  const looked = cars.find((row) => row.car.id === looking) || cars[0];
  const lookedLine = looked.state === "locked" ? tf(looked.note, lang, { have: looked.have, need: looked.need }) : looked.car.unlock ? t("carIssued", lang) : t(looked.car.note, lang);
  // The heading takes focus on arrival and on a change of tab, as at the Pro Shop.
  useEffect(() => {
    topRef.current?.focus({ preventScroll: true });
  }, [showing]);
  const drive = () => {
    chooseCar(looked.car.id);
    toast(tf("garageCarChosen", lang, { name: t(looked.car.name, lang) }));
  };

  const wide = useWideScreen();
  const pool = (
    <>
      <section className="flex flex-col">
        <div className="mb-2 flex items-baseline justify-between gap-2 px-1">
          <h2 className="whitespace-nowrap font-display text-head font-bold">{t("garageMotorPool", lang)}</h2>
          <span className="text-right text-fine font-extrabold text-dim">{t("garageMotorPoolSub", lang)}</span>
        </div>
        <BallsReturned stats={stats} lang={lang} className="mb-2 px-1" />
        <div className="flex flex-col">
          {rows(cars, 3).map((row) => (
            <div key={row[0].car.id} className="mb-3 flex flex-col last:mb-0">
              <div className="grid grid-cols-3 items-end gap-1.5 px-0.5">
                {row.map(({ car, state, have, need, ministry, unit }) => {
                  const on = car.id === looked.car.id;
                  const word = state === "driving" ? t("garageDriving", lang) : state === "issued" ? t("garageIssued", lang) : tf("garageToGo", lang, { n: Math.max(0, need - have) });
                  const spoken = state === "locked" && unit ? tf("garageCarSpokenCount", lang, { name: t(car.name, lang), have, need, unit }) : tf("garageCarSpoken", lang, { name: t(car.name, lang), state: word });
                  return (
                    <button
                      key={car.id}
                      type="button"
                      aria-pressed={on}
                      data-testid={`car-${car.id}`}
                      aria-label={spoken}
                      onClick={() => setPicked(car.id)}
                      className={cn("flex min-h-[44px] flex-col items-center gap-1.5 rounded-tile border-[3px] px-0.5 pb-1.5 pt-2 text-ink", on ? "border-ink bg-white" : "border-transparent")}
                    >
                      <CarSwatch car={car} color={state === "driving" && worn.paint ? worn.paint.color : undefined} width={78} />
                      <CarTicket state={state} have={have} need={need} unit={unit} lang={lang} />
                      <Slot name="garage.ticket" car={car} state={state} ministry={ministry} lang={lang} />
                    </button>
                  );
                })}
              </div>
              <div aria-hidden="true" className="mt-2 h-3.5 rounded-md bg-tint-sky shadow-board-sky" />
              <div aria-hidden="true" className="grid grid-cols-3 gap-1.5 px-0.5 pt-1.5">
                {row.map(({ car }) => (
                  <span key={car.id} className="text-center text-fine font-extrabold leading-tight">
                    {t(car.name, lang)}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
      <div className="mt-auto flex flex-col gap-2.5">
        {looked.state === "issued" ? (
          <>
            <button type="button" className="btn btn-primary" onClick={drive}>
              {t("garageDriveThis", lang)}
            </button>
            <Link to="/world" className="btn btn-secondary">
              {t("garageToProvinces", lang)}
            </Link>
          </>
        ) : (
          <Link to="/world" className="btn btn-primary">
            {t("garageToProvinces", lang)}
          </Link>
        )}
      </div>
    </>
  );

  return (
    <CounterPage wide={wide} topRef={topRef} balance={shown} lang={lang} eyebrow={t(layerTab ? layerTab.eyebrow : showing === "finish" ? { paint: "garageEyebrowFinish", decal: "garageEyebrowDecals", trim: "garageEyebrowTrims" }[shelf] : "garageEyebrowCars", lang)} title={t("garageTitle", lang)}>
      {(finish || layerTabs.length > 0) && (
        <div className="mx-4 mt-4">
          <Segmented
            dark
            label={t("garageSection", lang)}
            value={showing}
            onChange={setTab}
            options={[
              { value: "cars", label: t("garageCars", lang) },
              ...(finish ? [{ value: "finish", label: t("garageFinish", lang) }] : []),
              ...layerTabs.map((item) => ({ value: item.id, label: t(item.label, lang) })),
            ]}
          />
        </div>
      )}
      {layerTab ? (
        <SlotGuard key={layerTab.id} label={`garage.tab/${layerTab.id}`}>
          <layerTab.Component car={driving} balance={shown} lang={lang} />
        </SlotGuard>
      ) : showing === "finish" ? (
        <div className={wide ? "mx-auto flex w-full max-w-md flex-1 flex-col" : "contents"}>
          <GarageFinish car={driving} made={made} setMade={setMade} paintOpen={paintOpen} partsOpen={partsOpen} onShelf={setShelf} lang={lang} />
        </div>
      ) : (
        <>
          {wide ? (
            // On a computer, the car on its turntable on the left and the motor pool as a paper panel beside it.
            <div className="mt-8 grid grid-cols-[minmax(0,1fr)_440px] items-start gap-14 pb-12">
              <div className="flex flex-col">
              <Turntable car={looked.state === "driving" ? finishedCar(looked.car, worn) : looked.car} name={t(looked.car.name, lang)} line={lookedLine} plate={<Plate state={looked.state} lang={lang} />} />
              <Keeper className="mx-4 mt-4" text={t("garageKeeperCars", lang)} lang={lang} who="garageKeeper" Icon={CarFront} tint="bg-tint-sky" />
              <Slot name="garage.car" car={looked.car} state={looked.state} ministry={looked.ministry} lang={lang} />
              </div>
              <div className="flex flex-col gap-5 rounded-sheet bg-paper p-7 shadow-sheet">{pool}</div>
            </div>
          ) : (
            <>
            <Turntable car={looked.state === "driving" ? finishedCar(looked.car, worn) : looked.car} name={t(looked.car.name, lang)} line={lookedLine} plate={<Plate state={looked.state} lang={lang} />} />
            <Keeper className="mx-4 mt-4" text={t("garageKeeperCars", lang)} lang={lang} who="garageKeeper" Icon={CarFront} tint="bg-tint-sky" />
              <Slot name="garage.car" car={looked.car} state={looked.state} ministry={looked.ministry} lang={lang} />
            </>
          )}
          {!wide && <CounterSheet>{pool}</CounterSheet>}
        </>
      )}
    </CounterPage>
  );
}
