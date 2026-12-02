import { useMemo, useState, useSyncExternalStore } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { t, tf } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";
import { soundFX } from "@/lib/sound";
import { personByKey } from "@/people/registry";
import { crestOf, packOf, provincesOf } from "@/rpg/provinces/index";
import { isPlaying } from "@/rpg/runtime";
import { STANDING_STEPS, standingOf } from "@/rpg/standing";
import { useMinistryState } from "@/rpg/store";
import Crest from "@/rpg/ui/Crest";
import { useLayerWorld } from "@/rpg/ui/world-read";
import { plateOf, waitingFounding } from "@/rpg/census";
import { personName } from "@/rpg/quests/index";
import { VAR } from "@/design/tokens";

// The Provincial Almanack (docs/design/m3a-ground.md 4.2 and 4.3, milestone 3 step 3.6; the canvas, ProvAlmanac and
// ProvMapCard): one woodcut page per province, opened from the map's hole card (slot "world.province"), the Census
// Book's folio and the delegate at the Legation. Its four entries, the delegate and the champion, and at its foot the
// crest and the civic roll. Nothing on it can be bought.

const SEPIA = "#6B4A2B";
const RULE = "#C9BD98";
const NEWS = { fontFamily: "Newsreader, Georgia, serif" };

// --- Which page is open: null or a province id -------------------------------------------------------------------
let open = null;
const listeners = new Set();
function set(next) {
  open = next;
  for (const listener of listeners) listener();
}
export function openAlmanac(provinceId) {
  if (typeof provinceId !== "string" || !provinceId) return;
  soundFX.playPaper?.("page");
  set(provinceId);
}
function useOpen() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => open,
    () => null
  );
}

// One province as the almanac reads it: its name, colours, stars, champion, and the player's Standing there.
export function useProvince(id) {
  const world = useLayerWorld();
  const state = useMinistryState();
  return useMemo(() => {
    if (!id) return null;
    const entry = (world.all || []).find((p) => p.id === id);
    if (!entry) return null;
    const [read] = provincesOf({ all: [{ ...entry, name: entry.shortName || entry.name }] });
    const standing = standingOf(state?.ledger, id, { stars: read.provinceStars });
    return { ...read, champion: entry.boss?.name || "", standing, crest: crestOf(id, read.colors) };
  }, [id, world, state]);
}

// The day each step was first seen, kept by Standing's moment (the record's `standingAt`), or null.
const reachedOn = (state, province, step) => state?.standingAt?.[province]?.[step] || null;
const shortDay = (day) => {
  const date = new Date(`${day}T12:00:00Z`);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
};

// What reaching the next step brings, in a sentence, or null at the top.
const NEXT = ["provNextRegular", "provNextLocal", "provNextFreeholder", "provNextFreedom"];

export function AlmanacPage({ province, lang }) {
  const state = useMinistryState();
  if (!province) return null;
  const pack = packOf(province.id);
  const step = province.standing?.step || 0;
  const delegate = pack ? personByKey(pack.delegate) : null;
  return (
    <article aria-label={tf("provAlmanackOf", lang, { province: province.name })} className="flex w-full flex-col gap-2.5 rounded-paper p-3.5 text-ink" style={{ background: VAR.news, boxShadow: "0 6px 0 #D8CCAA" }} data-testid="almanac-page">
      <header className="pb-1.5 text-center" style={{ borderBottom: "3px double rgb(var(--pl-ink))" }}>
        <span className="block text-[11px] font-extrabold uppercase leading-snug tracking-[0.1em]" style={{ ...NEWS, color: SEPIA }}>
          {t("provAlmanackEdition", lang)}
        </span>
        <h2 className="m-0 text-page font-extrabold uppercase leading-tight tracking-[0.04em]" style={NEWS}>
          {province.name}
        </h2>
      </header>
      <Plate key={province.id} id={province.id} />
      {pack ? (
        <dl className="m-0 grid grid-cols-[96px_1fr] gap-x-2.5 gap-y-1.5 text-read leading-snug" style={NEWS}>
          {[
            ["provCustom", t(pack.almanac.custom, lang)],
            ["provOdd", t(pack.almanac.oddity, lang)],
            ["provPride", t(pack.almanac.pride, lang)],
            ["provSaying", t(pack.almanac.saying, lang)],
            ["provDelegateLabel", delegate ? tf("provDelegateWhere", lang, { name: t(delegate.name, lang) }) : null],
            ["provChampionLabel", province.champion || null],
          ]
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <div key={label} className="contents">
                <dt className="italic" style={{ color: SEPIA }}>
                  {t(label, lang)}
                </dt>
                <dd className="m-0 font-bold">{value}</dd>
              </div>
            ))}
        </dl>
      ) : (
        <p className="m-0 text-center text-read font-bold italic" style={{ ...NEWS, color: SEPIA }}>
          {t("provNotWritten", lang)}
        </p>
      )}
      <div className="flex items-start gap-3 pt-2" style={{ borderTop: `1px solid ${RULE}` }}>
        <Crest crest={province.crest} step={step} name={province.name} size={92} lang={lang} />
        <div className="min-w-0 flex-1">
          <span className="text-fine font-extrabold uppercase tracking-[0.12em]" style={{ ...NEWS, color: SEPIA }}>
            {t("provRoll", lang)}
          </span>
          <ol className="m-0 mb-1.5 mt-1 list-none p-0" data-testid="civic-roll">
            {STANDING_STEPS.map((name, i) => {
              const reached = i <= step;
              const day = reached ? reachedOn(state, province.id, i) : null;
              return (
                <li key={name} className="flex min-h-[34px] items-center justify-between gap-2" style={{ borderBottom: `1px ${reached ? "solid" : "dashed"} ${RULE}` }}>
                  <span className={`text-speech ${reached ? "font-extrabold" : "font-bold italic"}`} style={{ ...NEWS, color: reached ? undefined : "#7A6A48" }}>
                    {t(`provStanding_${name}`, lang)}
                  </span>
                  {reached && (
                    <span className="font-hand text-[20px] font-bold leading-none text-pen">{day ? tf("provEntered", lang, { day: shortDay(day) }) : t("provEnteredBare", lang)}</span>
                  )}
                </li>
              );
            })}
          </ol>
          {step < 4 && <p className="m-0 text-note font-bold leading-snug">{t(NEXT[step], lang)}</p>}
        </div>
      </div>
    </article>
  );
}

// The plate (owner, 2026-12-01): the province's own district as an engraving, its landmark's Census sketch in front
// (plateOf in src/rpg/census.js). The engraving is printed on the page (multiplied into the newsprint). If the plate
// cannot be had, the woodcut below stands in; if only the sketch cannot, the plate shows alone.
function Plate({ id }) {
  const plate = plateOf(id);
  const [missing, setMissing] = useState(false);
  const [noSketch, setNoSketch] = useState(false);
  if (!plate || missing) return <Woodcut id={id} />;
  return (
    <div className="relative w-full overflow-hidden" style={{ aspectRatio: "3 / 1" }} data-testid="almanac-plate">
      <img src={plate.plate} alt="" aria-hidden="true" width={900} height={300} decoding="async" onError={() => setMissing(true)} className="absolute inset-0 h-full w-full object-cover" style={{ mixBlendMode: "multiply" }} />
      {!noSketch && <img src={plate.sketch} alt="" aria-hidden="true" width={480} height={360} decoding="async" onError={() => setNoSketch(true)} className="absolute bottom-[2%] left-1/2 h-[92%] w-auto max-w-none -translate-x-1/2" />}
    </div>
  );
}

// A woodcut vignette of the province's landmark, in sepia on newsprint: the hills and the great cake, the two mills,
// the pink paths and the flamingos, the moon over the dairy. Anything else: the hills alone.
function Woodcut({ id }) {
  const lines = Array.from({ length: 8 }, (_, i) => `M0 ${70 + i * 5} Q80 ${58 + i * 5} 165 ${66 + i * 5} T330 ${62 + i * 5}`);
  const landmark = {
    "fondant-hills": <path d="M130 70 v-20 h70 v20 M140 50 v-16 h50 v16 M150 34 v-12 h30 v12 M165 22 v-10 M160 12 h10" style={{ fill: VAR.news }} />,
    "windmill-canton": (
      <>
        <path d="M110 70 l8 -36 h12 l8 36 M124 34 l-22 -18 M124 34 l22 -18 M124 34 l-18 22 M124 34 l18 22" style={{ fill: VAR.news }} />
        <path d="M200 70 l8 -36 h12 l8 36 M214 34 l-22 -18 M214 34 l22 -18 M214 34 l-18 22 M214 34 l18 22" style={{ fill: VAR.news }} />
      </>
    ),
    "pink-beak-atoll": <path d="M120 70 q0 -24 8 -30 q6 -4 2 -12 q-4 -6 4 -8 M128 40 v30 M190 70 q0 -24 8 -30 q6 -4 2 -12 q-4 -6 4 -8 M198 40 v30" />,
    "lunar-dairy": <path d="M120 70 v-22 h50 v22 M120 48 l25 -14 l25 14 M200 26 a14 14 0 1 0 12 22 a10 10 0 1 1 -12 -22z" style={{ fill: VAR.news }} />,
  }[id];
  return (
    <svg aria-hidden="true" viewBox="0 0 330 110" className="block h-auto w-full">
      <rect width="330" height="110" fill="#EFE3C2" />
      <g stroke={SEPIA} strokeWidth="1.2" fill="none">
        {lines.map((d) => (
          <path key={d} d={d} />
        ))}
        {landmark}
        <path d="M40 70 l12 -24 l12 24 M250 66 l10 -20 l10 20 M280 68 l8 -16 l8 16" />
      </g>
    </svg>
  );
}

// The sheet: the page over the map, with a way back.
export function AlmanacHost() {
  const id = useOpen();
  const { lang } = useSettings();
  const state = useMinistryState();
  const province = useProvince(id);
  if (!id || !isPlaying(state)) return null;
  return (
    <Dialog.Root open onOpenChange={(next) => !next && set(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in bg-scrim" />
        <Dialog.Content aria-describedby={undefined} className="fixed inset-0 z-dialog mx-auto flex max-w-[560px] flex-col gap-1.5 overflow-y-auto px-4 pb-6 outline-none sm:inset-y-4" style={{ background: "rgba(31,27,77,0.82)" }} data-testid="almanac">
          <div className="flex min-h-[70px] items-center gap-3">
            <Dialog.Close aria-label={t("provBack", lang)} className="flex h-11 w-11 items-center justify-center rounded-full bg-white shadow-lip">
              <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                <path d="M12.5 4 L6.5 10 L12.5 16" strokeWidth="2.8" fill="none" strokeLinecap="round" strokeLinejoin="round" style={{ stroke: VAR.ink }} />
              </svg>
            </Dialog.Close>
            <Dialog.Title className="font-display text-page font-bold text-paper">{t("provAlmanack", lang)}</Dialog.Title>
          </div>
          {province ? <AlmanacPage province={province} lang={lang} /> : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// The map's hole card: the province's small crest and the Almanack key, for a player in the layer.
export function MapProvince({ province: entry, lang }) {
  const state = useMinistryState();
  const province = useProvince(entry?.id);
  if (!isPlaying(state) || !province) return null;
  const step = province.standing.step;
  // A founding province whose chapter is not begun carries the Ministry's slip (milestone 4, 2.2).
  const waiting = waitingFounding(state).find((w) => w.place === province.id);
  return (
    <div className="flex shrink-0 items-center gap-2" data-testid="map-province">
      {waiting && (
        <span
          className="max-w-[9.5rem] -rotate-2 px-2 py-1 text-[11px] font-bold leading-tight text-ink"
          style={{ background: VAR.paper, boxShadow: "0 2px 0 rgb(var(--pl-lip))", fontFamily: "'Courier Prime', 'Courier New', monospace" }}
          data-testid="map-census-slip"
        >
          {tf("worldCardCensus", lang, { who: personName(waiting.greeter, lang) })}
        </span>
      )}
      <Crest crest={province.crest} step={step} name={province.name} size={34} lang={lang} />
      <button type="button" onClick={() => openAlmanac(province.id)} className="inline-flex h-11 items-center gap-1.5 rounded-full px-3 text-note font-extrabold text-ink" data-testid="almanack-key" style={{ background: VAR.news, boxShadow: "0 3px 0 #D8CCAA" }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ stroke: VAR.ink }}>
          <path d="M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4z" />
          <path d="M20 4h-4a2 2 0 0 0-2 2" />
          <path d="M20 4v14h-6" />
        </svg>
        {t("provAlmanack", lang)}
      </button>
    </div>
  );
}

