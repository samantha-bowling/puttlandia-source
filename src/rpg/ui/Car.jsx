import { useEffect, useMemo } from "react";
import { CARS, useChosenCar } from "@/lib/garage";
import { provinceShortName } from "@/lib/world";
import { withCarKeys } from "@/lib/ministry-record";
import { useSave } from "@/lib/player-store";
import { NICKNAMED, PLAIN_TUNE, TRAITS, levelsOf, tuneFor } from "@/rpg/car/stats";
import { t, tf } from "@/lib/i18n";
import { progressOf } from "@/rpg/progress";
import { isPlaying } from "@/rpg/runtime";
import { updateState, useMinistryState } from "@/rpg/store";
import { isOpen, opensAt } from "@/rpg/unlocks";
import { useLayerProvinces } from "@/rpg/ui/world-read";
import { alongCompanion } from "@/rpg/companions/care";
import { companionSpec } from "@/rpg/ui/Companion";
import { useHeld } from "@/rpg/ui/useHeld";
import { wornOf } from "@/rpg/companions/accessories";
import { reportFact } from "@/lib/facts";
import { dayKey } from "@/lib/clock";
import { dayNumber, recentDays } from "@/rpg/ledger";
import { getState } from "@/rpg/store";
import { outOf } from "@/rpg/pastimes/rides";
import { personByKey } from "@/people/registry";
import { citizenParams } from "@/game/citizens";

// A passenger in the seat (milestone 5's rides): their own body, sitting, while their fare is in the car.
export function passengerSpec(who) {
  const person = personByKey(who);
  if (!person?.id) return null;
  return { id: who, asset: person.id, params: { ...citizenParams(person.id), ...(person.params || {}) }, standIn: { body: "#6B6890", light: "#F2C9A0" }, pose: "Sitting" };
}

// A day out together (companion.along), once a day: Bond counts it (src/rpg/tracks.js).
export function reportAlong(id) {
  if (!id) return;
  try {
    const today = dayNumber(dayKey());
    if (recentDays(getState().ledger, "companion.along", id).some(({ day }) => day === today)) return;
  } catch {
    return;
  }
  reportFact("companion.along", { companion: id });
}

// The car's upgrades on the map (docs/design/m3a-ground.md 3.1; milestone 3, step 3.5): slot "world.overlay". Each
// time the map is up, the layer works out the player's tune from what they have bought at the parts bench and hands
// it to the map engine (`errands.tune`). Nothing is drawn here and nothing is stored: with the layer off this is not
// mounted, and on the way out it puts today's tune back, so every car drives exactly as it always has.
export function CarTune({ errands }) {
  const state = useMinistryState();
  // A companion coming along rides in the passenger seat (drawing only); a passenger's fare has the seat while it is in
  // the car, and the companion hops in the back (milestone 5's rides).
  const fare = isPlaying(state) ? outOf(state) : null;
  const passenger = fare ? passengerSpec(fare.who) : null;
  const riding = isPlaying(state) && !passenger ? alongCompanion(state) : null;
  // What it wears comes along too (2026-11-30).
  const { held } = useHeld(state);
  const riderSpec = passenger || (riding ? companionSpec(riding, { worn: wornOf(riding, held) }) : null);
  const rider = riderSpec ? JSON.stringify(riderSpec) : "";
  useEffect(() => {
    if (!errands?.seat) return undefined;
    if (!rider) {
      errands.seat(null);
      return undefined;
    }
    const spec = JSON.parse(rider);
    errands.seat(spec);
    if (!spec.pose) reportAlong(spec.id);
    return () => errands.seat(null);
  }, [errands, rider]);
  // In the back for a fare, the companion is still along for the day.
  const backSeat = passenger && isPlaying(state) ? alongCompanion(state)?.id || "" : "";
  useEffect(() => {
    if (backSeat && errands?.seat) reportAlong(backSeat);
  }, [backSeat, errands]);
  const save = useSave();
  const playing = isPlaying(state);
  const levels = levelsOf(save);
  // The car chosen too: its trait goes with it (the rover's grass, the wedge's straight; review, 3.5).
  const chosen = useChosenCar();
  const key = playing ? `${levels.engine}|${levels.tyres}|${levels.boot}|${chosen}|${fare ? 1 : 0}` : "";
  useEffect(() => {
    if (!errands?.tune) return undefined;
    if (!key) {
      errands.tune(PLAIN_TUNE);
      return undefined;
    }
    const [engine, tyres, boot] = key.split("|").slice(0, 3).map(Number);
    const luggage = key.endsWith("|1");
    const apply = () => {
      const tune = tuneFor({ engine, tyres, boot }, errands.carId?.());
      errands.tune(luggage ? { ...tune, kit: { ...tune.kit, luggage: true } } : tune);
    };
    apply();
    // Again on the next frame, once the map has the newly chosen car on its chassis (its trait goes with it).
    const frame = typeof requestAnimationFrame === "function" ? requestAnimationFrame(apply) : 0;
    return () => {
      if (frame) cancelAnimationFrame(frame);
      errands.tune(PLAIN_TUNE);
    };
  }, [errands, key]);
  return null;
}

// The cars' second keys (m3a-ground 3.3, step 3.5): slot "app.overlay". Whenever the player's progress moves, the cars
// the Unlocks table's `car:<id>` rows open are written to the record (`keys`), once, so each stays issued with the
// layer off. The motor pool reads them through main's `ministryCarKeys`. Draws nothing.
export function carsOpenedBy(progress) {
  return CARS.map((car) => car.id).filter((id) => isOpen(`car:${id}`, progress));
}

export function CarKeys() {
  const state = useMinistryState();
  const provinces = useLayerProvinces();
  const playing = isPlaying(state);
  const missing = useMemo(() => {
    if (!playing) return "";
    return carsOpenedBy(progressOf(state, { provinces }))
      .filter((id) => !(state.keys || []).includes(id))
      .join("|");
  }, [playing, state, provinces]);
  useEffect(() => {
    if (!missing) return;
    updateState((record) => withCarKeys(record, missing.split("|")));
  }, [missing]);
  return null;
}

// --- In the motor pool (the canvas, CarPool and CarTrait) ---

// What the Ministry's key for a car asks, in words: "Grade 6", "a real knack for driving", "Freeholder of Lunar Dairy".
export function carRuleWords(carId, lang) {
  const at = opensAt(`car:${carId}`);
  if (!at) return null;
  if (at.track === "grade") return tf("carRuleGrade", lang, { n: at.step });
  if (at.track === "knack") return t("carRuleKnack", lang);
  if (at.track === "standing") return tf("carRuleFreeholder", lang, { province: provinceShortName(at.key) || at.key });
  return null;
}

// Under a car's ticket (slot "garage.ticket"): golf's key stays on top; the Ministry's under it, in the Ministry's type
// ("or Grade 6"); a car the Ministry issued says so.
export function CarTicketKey({ car, state, ministry, lang }) {
  const playing = isPlaying(useMinistryState());
  if (!playing && !ministry) return null;
  if (state !== "locked") return ministry ? <span className="font-news text-[11px] font-bold italic leading-tight text-dim">{t("carIssuedMinistry", lang)}</span> : null;
  const rule = carRuleWords(car.id, lang);
  if (!rule) return null;
  return (
    <span data-testid={`car-key-${car.id}`} className="text-center font-news text-fine font-bold italic leading-tight text-pen">
      {tf("carKeyOr", lang, { rule })}
    </span>
  );
}

// The car looked over (slot "garage.car"): its nickname always, and what its trait does once the system behind it
// exists (the kei van, the rover, the wedge in milestone 3; the others show only the nickname).
export function CarPlate({ car, lang }) {
  const playing = isPlaying(useMinistryState());
  if (!playing || !NICKNAMED.includes(car.id)) return null;
  const id = car.id.replace(/-/g, "_");
  const live = Boolean(TRAITS[car.id]);
  return (
    <div data-testid="car-trait" className="mx-4 mt-3 rounded-[8px] border-[3px] border-ink bg-white px-3.5 py-2.5 text-ink shadow-lip">
      <span className="text-fine font-bold uppercase tracking-[1px] text-dim" style={{ fontFamily: "'Courier Prime', 'Courier New', monospace" }}>
        {t("carTraitLabel", lang)}
      </span>
      <p className="m-0 font-news text-head font-extrabold italic leading-tight">{t(`carNick_${id}`, lang)}</p>
      {live && <p className="m-0 text-read font-bold">{t(`carTrait_${id}`, lang)}</p>}
    </div>
  );
}

// At the citizen's heels (step 3.5): slots "town.overlay" and "district.overlay". The companion that comes along trots
// behind the citizen in Puttington and the districts (drawing only, the scene's `errands.follower`). Draws nothing here.
export function AtHeels({ errands }) {
  const state = useMinistryState();
  const along = isPlaying(state) ? alongCompanion(state) : null;
  const { held } = useHeld(state);
  const alongSpec = along ? companionSpec(along, { worn: wornOf(along, held) }) : null;
  const spec = alongSpec ? JSON.stringify(alongSpec) : "";
  useEffect(() => {
    if (!errands?.follower) return undefined;
    if (!spec) {
      errands.follower(null);
      return undefined;
    }
    const parsed = JSON.parse(spec);
    errands.follower(parsed);
    reportAlong(parsed.id);
    return () => errands.follower(null);
  }, [errands, spec]);
  return null;
}
