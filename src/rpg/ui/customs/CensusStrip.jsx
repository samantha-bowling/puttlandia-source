import { t, tf } from "@/lib/i18n";
import { CUSTOMS } from "@/rpg/customs/index";
import { isPlaying } from "@/rpg/runtime";
import { useMinistryState } from "@/rpg/store";
import { Rosette } from "@/rpg/ui/Rosette";
import { PLACES } from "@/rpg/customs/judging";
import { COLOR, VAR } from "@/design/tokens";

// The customs' strip on a founding province's page of the Census Book (docs/design/m3b-customs.md 1.3, 2.6, 3.6,
// 4.6; the customs canvas, CensusStrip). The first finish ever puts it there, and it fills as the custom is played:
// Fondant Hills' ribbons (an outcome found pins one), the Canton's field book (the turns counted), the Dairy's verses
// heard. Blank, never locked: an outcome not found yet is an empty ribbon, not a padlock.

const PEN = COLOR.pen;
const SEPIA = "#6B4A2B";
// Each custom's string prefix: its outcomes are `<prefix>Outcome_<id>`.
export const CUSTOM_PREFIX = Object.freeze({ "fondant-hills": "judg", "windmill-canton": "turn", "lunar-dairy": "song" });
export const VERSES = 11;

const keyOf = (province) => province.replace(/-/g, "_");

export function CensusStrip({ place, lang }) {
  const state = useMinistryState();
  const custom = CUSTOMS[place];
  const record = state?.customs?.[place];
  if (!custom || !isPlaying(state) || !record || !(record.n > 0)) return null;
  const prefix = CUSTOM_PREFIX[place];
  const ids = Object.keys(custom.outcomes);
  const seen = ids.filter((id) => record.seen.includes(id));
  const names = seen.map((id) => t(`${prefix}Outcome_${id}`, lang));
  const found = names.length ? tf("censusCustomFound", lang, { list: names.join(", ") }) : "";
  return (
    <section aria-labelledby={`census-custom-${place}`} data-testid="census-custom" className="flex flex-col gap-1.5">
      <h3 id={`census-custom-${place}`} className="border-b-2 pb-0.5 font-news text-label font-extrabold italic leading-tight" style={{ color: SEPIA, borderColor: SEPIA }}>
        {t(`censusCustom_${keyOf(place)}`, lang)}
      </h3>
      {place === "fondant-hills" && (
        <>
          <div role="img" aria-label={`${tf("censusJudgLine", lang, { n: seen.length, of: ids.length, times: record.n })} ${found}`} className="flex flex-wrap gap-1">
            {ids.map((id, i) =>
              record.seen.includes(id) ? (
                <Rosette key={id} place={PLACES[i % PLACES.length]} short="" size={30} />
              ) : (
                <span key={id} aria-hidden="true" className="mt-0.5 block h-[30px] w-[30px] rounded-full border-[1.5px] border-dashed" style={{ borderColor: "#B9A68A" }} />
              )
            )}
          </div>
          <p className="m-0 font-hand text-name font-bold leading-tight" style={{ color: PEN }} aria-hidden="true">
            {tf("censusJudgLine", lang, { n: seen.length, of: ids.length, times: record.n })}
          </p>
        </>
      )}
      {place === "windmill-canton" && (
        <>
          <div className="flex items-center gap-2.5">
            <Tallies n={Math.min(17, record.extra || 0)} />
            <span className="font-hand text-name font-bold leading-tight" style={{ color: PEN }}>
              {tf("censusTurnLine", lang, { turns: (record.extra || 0).toLocaleString(lang === "en" ? "en-GB" : undefined) })}
            </span>
          </div>
          {found && <p className="m-0 text-note leading-snug">{found}</p>}
        </>
      )}
      {place === "lunar-dairy" && (
        <>
          <div role="img" aria-label={tf("censusSongLine", lang, { n: heardCount(record.extra) })} className="flex flex-wrap gap-1">
            {Array.from({ length: VERSES }, (_, i) => {
              const heard = Boolean((record.extra || 0) & (1 << i));
              return (
                <span key={i} aria-hidden="true" className="inline-flex h-[22px] w-[22px] items-center justify-center rounded-full border-[1.5px] text-[10px] font-extrabold" style={{ borderColor: PEN, background: heard ? PEN : "transparent", color: heard ? "rgb(var(--pl-paper))" : PEN }}>
                  {i + 1}
                </span>
              );
            })}
          </div>
          <p className="m-0 font-hand text-name font-bold leading-tight" style={{ color: PEN }} aria-hidden="true">
            {t(heardCount(record.extra) >= VERSES ? "censusSongAll" : "censusSongMore", lang)}
          </p>
          {found && <p className="m-0 text-note leading-snug">{found}</p>}
        </>
      )}
    </section>
  );
}

export function heardCount(bits) {
  let n = 0;
  for (let i = 0; i < VERSES; i++) if ((bits || 0) & (1 << i)) n++;
  return n;
}

// Graphite tallies in gates of five (the field book's), at most a few gates: the strip's picture, not the count.
export function Tallies({ n, height = 32 }) {
  const strokes = [];
  for (let i = 0; i < n; i++) {
    const gate = Math.floor(i / 5);
    const k = i % 5;
    const x0 = 4 + gate * 34;
    if (k < 4) {
      const x = x0 + k * 6.2;
      strokes.push(<path key={i} d={`M${x} 4L${x + (k % 2 ? 0.8 : -0.8)} ${height - 4}`} />);
    } else strokes.push(<path key={i} d={`M${x0 - 3} ${height - 9}L${x0 + 22} ${8}`} />);
  }
  const width = 8 + Math.max(1, Math.ceil(n / 5)) * 34;
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" strokeWidth="2.6" strokeLinecap="round" fill="none" style={{ stroke: VAR.ink }}>
      {strokes}
    </svg>
  );
}
