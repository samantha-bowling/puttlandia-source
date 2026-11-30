import { useEffect, useMemo } from "react";
import { SwitchRow } from "@/components/game/ui";
import { setHoleDress } from "@/lib/hole-aids";
import { t, tf } from "@/lib/i18n";
import { flavourOn, withFlavour } from "@/lib/ministry-record";
import { personByKey } from "@/people/registry";
import { FOUNDING_PACKS, crestOf, packOf } from "@/rpg/provinces/index";
import { isPlaying } from "@/rpg/runtime";
import { dayKey } from "@/lib/clock";
import { PACKS } from "@/lib/chapters/packs";
import { EXTRAS } from "@/lib/world-register";
import { provinceArrived } from "@/rpg/compendium/arrivals";
import { provinceArrival } from "@/lib/world";
import { delegateOf } from "@/rpg/compendium/prelude";
import { isProvinceOpen } from "@/rpg/quests/runtime";
import { personName } from "@/rpg/quests/index";
import { STANDING_STEPS, standings } from "@/rpg/standing";
import { updateState, useMinistryState } from "@/rpg/store";
import { openAlmanac, useProvince } from "@/rpg/ui/Almanac";
import Crest from "@/rpg/ui/Crest";
import { useLayerProvinces } from "@/rpg/ui/world-read";
import { TYPE } from "@/rpg/ui/Deliveries";
import { VAR } from "@/design/tokens";

// The Freeholders' flavour permits and the delegates at the Legation (docs/design/m3a-ground.md 4.1 and 4.3, milestone 3
// step 3.6; the canvas, ProvFlavour and ProvDelegate).
//
// A flavour permit comes with Freeholder standing in its province: framed in the passport, never carried (it takes no
// wallet slot), with a switch on its frame. It is drawing only: the hole reads `activeFlavours` and changes nothing
// but how a thing looks (never the ball, the card or what can be seen of the hole).

const FREEHOLDER = STANDING_STEPS.indexOf("freeholder");
const SERIAL = { "fondant-hills": "F-0031", "windmill-canton": "W-0112", "pink-beak-atoll": "P-0007", "lunar-dairy": "L-0384" };
const PAPER = { "fondant-hills": ["#FFF3F6", "#FCDDE6"], "windmill-canton": ["#F1F5FF", "#DCE5FA"], "pink-beak-atoll": ["#FFF1F5", "#FBD7E3"], "lunar-dairy": ["#F3F1FF", "#E1DCF7"] };

// The provinces (in the map's order) whose flavour permit the player holds: Freeholder or above, with a pack.
export function heldFlavours(ledger, provinces) {
  const now = standings(ledger, provinces);
  return provinces.filter((p) => packOf(p.id)?.flavour && (now[p.id]?.step || 0) >= FREEHOLDER).map((p) => ({ province: p, flavour: packOf(p.id).flavour }));
}

// The flavour ids the hole should draw now: held and switched on, for a player in the layer. A Set.
export function activeFlavours(state, provinces) {
  if (!isPlaying(state)) return new Set();
  return new Set(heldFlavours(state.ledger, provinces).filter(({ province }) => flavourOn(state, province.id)).map(({ flavour }) => flavour));
}

const useProvinces = useLayerProvinces;

export function useActiveFlavours() {
  const state = useMinistryState();
  const provinces = useProvinces();
  return useMemo(() => activeFlavours(state, provinces), [state, provinces]);
}

// Tells the hole which flavour permits to draw (src/lib/hole-aids.js), whenever they change. Mounted once, app-wide.
export function FlavourDress() {
  const active = useActiveFlavours();
  const key = [...active].sort().join(",");
  useEffect(() => setHoleDress("ministry-flavour", key ? key.split(",") : []), [key]);
  return null;
}

// --- The passport's frames -----------------------------------------------------------------------------------------

export function FlavourFrames({ lang }) {
  const state = useMinistryState();
  const provinces = useProvinces();
  const held = useMemo(() => (state?.ledger ? heldFlavours(state.ledger, provinces) : []), [state, provinces]);
  if (!isPlaying(state) || !held.length) return null;
  return (
    <div className="flex flex-col gap-4" data-testid="flavour-frames">
      {held.map(({ province, flavour }) => (
        <FlavourFrame key={province.id} province={province} flavour={flavour} on={flavourOn(state, province.id)} lang={lang} />
      ))}
      <p className="m-0 text-center text-note font-bold text-dim">{t("provFlavourFramed", lang)}</p>
    </div>
  );
}

function FlavourFrame({ province, flavour, on, lang }) {
  const name = t(`provFlavour_${flavour}`, lang);
  const [from, to] = PAPER[province.id] || [VAR.paper, "#F2EAD3"];
  return (
    <section className="flex flex-col gap-3" data-testid="flavour-frame">
      <div className="rounded-md p-3.5" style={{ background: "#8A5A2E", boxShadow: "inset 0 0 0 4px #B98A4E, 0 10px 24px rgba(31,27,77,0.3)" }}>
        <article aria-label={tf("provFlavourOf", lang, { province: province.name })} className="flex flex-col gap-2 p-4" style={{ background: `linear-gradient(160deg, ${from}, ${to})` }}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-news text-fine font-extrabold uppercase tracking-[0.11em]">{tf("provFlavourOf", lang, { province: province.name })}</span>
            <span className="shrink-0 text-fine font-bold" style={TYPE}>
              No. {SERIAL[province.id] || "X-0001"}
            </span>
          </div>
          <div className="flex justify-center">
            <Crest crest={crestOf(province.id, province.colors)} step={FREEHOLDER} name={province.name} size={100} lang={lang} />
          </div>
          <h3 className="m-0 text-center font-news text-page font-extrabold italic leading-tight">{name}</h3>
          <p className="m-0 text-center text-read font-bold leading-snug">{t(`provFlavourDoes_${flavour}`, lang)}</p>
          <p className="m-0 text-center text-xs italic" style={{ color: "#6B4A2B" }}>
            {t(`provFlavourJoke_${flavour}`, lang)}
          </p>
        </article>
      </div>
      <SwitchRow label={name} hint={t("provFlavourNoSlot", lang)} checked={on} onChange={(next) => updateState((record) => withFlavour(record, province.id, next, Date.now()))} />
    </section>
  );
}

// --- The delegates at the Legation (slot "world.legation") ---------------------------------------------------------

// Who the layer lists at the Legation on `day`: the founding four's delegates, then those of the built-in provinces
// open at launch whose packs read (m7 4.10), in part order. Every province that arrives in a month of its own (the
// monthly built-ins and approved terrain alike, main's `arrivalLines`) is listed by main's own Legation from its day,
// so the layer never lists it: one list each, no one twice, no one early.
export function delegatesOn(day, { packs = PACKS, terrain = EXTRAS, read = packOf } = {}) {
  const opts = { packs, terrain };
  return [...Object.keys(FOUNDING_PACKS), ...packs.map((p) => p.province).filter((id) => !provinceArrival(id, terrain) && provinceArrived(id, day, opts) && (read(id)?.delegate || delegateOf(id, { packs })))];
}

export function LegationDelegates({ lang }) {
  const state = useMinistryState();
  if (!isPlaying(state)) return null;
  return (
    <section className="flex flex-col gap-1" data-testid="legation-delegates">
      <p className="m-0 text-read font-bold leading-snug">{t("provLegationIntro", lang)}</p>
      <ul className="m-0 list-none p-0">
        {delegatesOn(dayKey()).map((id) => (
          <Delegate key={id} id={id} lang={lang} />
        ))}
      </ul>
    </section>
  );
}

function Delegate({ id, lang }) {
  const province = useProvince(id);
  // A founding pack names its delegate; a dealt one's is its greeter (src/rpg/compendium/prelude.js).
  const delegate = packOf(id)?.delegate || delegateOf(id);
  const person = delegate ? personByKey(delegate) : null;
  if (!province || !person) return null;
  return (
    <li className="flex min-h-[76px] items-center gap-3 border-b" style={{ borderColor: VAR.lip }} data-testid="delegate">
      <Crest crest={province.crest} step={province.standing.step} name={province.name} size={46} lang={lang} />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="font-display text-label font-bold">{typeof person.name === "string" ? tf("provDelegateTitle", lang, { name: t(person.name, lang) }) : personName(delegate, lang)}</span>
        <span className="text-note font-bold text-dim">{province.name}</span>
        {/* A latecomer (m7 9.1): a dealt province not yet open to them; its chapter waits, nothing expires. */}
        {!Object.hasOwn(FOUNDING_PACKS, id) && !isProvinceOpen(id) && (
          <span className="text-note font-bold text-ink" data-testid="delegate-far">
            {tf("chdLegationFar", lang, { province: province.name })}
          </span>
        )}
      </span>
      <button
        type="button"
        onClick={() => openAlmanac(id)}
        aria-label={tf("provAlmanackOf", lang, { province: province.name })}
        className="inline-flex h-11 shrink-0 items-center rounded-full px-3 text-note font-extrabold text-ink"
        style={{ background: VAR.news, boxShadow: "0 3px 0 #D8CCAA" }}
      >
        {t("provAlmanack", lang)}
      </button>
    </li>
  );
}
