// The hole builder's heroes and ground pieces (owner, 2026-11-26; the "v4 hole builder" mockups), shared by the
// quick lane (src/routes/builder.jsx) and course mode (CourseBuilder.jsx): the tray's hero slot and ground keys, the
// hero picker, the selected hero's and ground piece's bars, the blueprint's drawing of them, and their checks.
// Every rule is src/lib/built-hero.js; this file draws and passes taps on.
import { Check, FlipHorizontal2, Plus, RotateCw, Shuffle, Snowflake, Sparkles, Trash2, Wind, X } from "lucide-react";
import { Segmented, Sheet } from "@/components/game/ui";
import { DeskStage } from "@/design/desk";
import { ShapeGlyph } from "@/components/game/icons";
import { obstacleRadius } from "@/game/physics";
import { OBSTACLE_CATALOG } from "@/lib/game-data/obstacles";
import { GROUND_KINDS, groundRect } from "@/lib/built-hero";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { COLOR } from "@/design/tokens";

// Pictures of the owner's models (public/builder/heroes/, from models/hazards' renders), one per hero.
export const heroArt = (id) => `/builder/heroes/${id}.webp`;
// And of each obstacle, as the game draws it (public/builder/obstacles/, taken from Test play; owner, 2026-11-27).
export const obstacleArt = (id) => `/builder/obstacles/${id}.webp`;
export const heroName = (id, lang) => t(`hero_${id}`, lang);
export const variantName = (id, v, lang) => t(`heroVariant_${id}_${v}`, lang);
const GROUND_ICON = { gust: Wind, ice: Snowflake };

export function HeroArt({ id, size = 40, className }) {
  return (
    <span className={cn("flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[#EFECE6]", className)} style={{ width: size, height: size }}>
      <img src={heroArt(id)} alt="" width={size} height={size} loading="lazy" decoding="async" className="h-full w-full object-cover" />
    </span>
  );
}

// The tray's slot: "Choose a hero", or the hero on the hole.
export function HeroSlot({ hero, built, lang, onOpen }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="eyebrow">{t("buildHero", lang)}</h2>
        {!hero && <span className="text-fine font-bold text-dim">{t("buildHeroOnePer", lang)}</span>}
      </div>
      {hero ? (
        <button type="button" onClick={onOpen} className="btn h-auto min-h-14 justify-start gap-2.5 rounded-tile border-[3px] border-ink bg-tint-butter px-2.5 py-2 text-left font-body shadow-lip">
          <HeroArt id={hero.k} size={40} />
          <span className="flex min-w-0 flex-col leading-tight">
            <span className="text-sm font-extrabold">{heroName(hero.k, lang)}</span>
            <span className="text-fine font-bold text-dim">{tf("buildHeroChange", lang, { variant: variantName(hero.k, built || hero.v, lang) })}</span>
          </span>
        </button>
      ) : (
        <button type="button" onClick={onOpen} className="btn h-auto min-h-14 justify-start gap-2.5 rounded-tile border-2 border-dashed border-ink/40 bg-white px-2.5 py-2 text-left font-body text-sm font-extrabold leading-tight">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tint-butter text-ink">
            <Sparkles aria-hidden="true" size={18} />
          </span>
          <span className="min-w-0">{t("buildHeroChoose", lang)}</span>
        </button>
      )}
    </div>
  );
}

// The tray's ground keys.
export function GroundKeys({ lang, onAdd, compact = false }) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <h2 className="eyebrow">{t("buildGround", lang)}</h2>
        <span className="text-fine font-bold text-dim">{t("buildGroundUpTo", lang)}</span>
      </div>
      <div className={cn("flex gap-2", compact ? "flex-row" : "flex-col")}>
        {GROUND_KINDS.map((type) => {
          const Icon = GROUND_ICON[type];
          return (
            <button
              key={type}
              type="button"
              title={t(`groundWhat_${type}`, lang)}
              aria-label={tf("buildAdd", lang, { name: t(`ground_${type}`, lang) })}
              onClick={() => onAdd(type)}
              className={cn("btn h-11 justify-start gap-2 rounded-tile bg-white px-2.5 font-body text-sm font-extrabold shadow-lip", compact && "flex-1")}
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tint-sky text-ink">
                <Icon aria-hidden="true" size={15} strokeWidth={2.6} />
              </span>
              <span className="truncate">{t(`ground_${type}`, lang)}</span>
              <Plus aria-hidden="true" size={16} strokeWidth={3} className="ml-auto shrink-0 text-dim" />
            </button>
          );
        })}
      </div>
    </div>
  );
}

// The picker: every hero on offer, with its variants. A computer gets a wide stage, a phone a sheet.
export function HeroPicker({ open, onClose, offered, choice, setChoice, onPut, wide, lang }) {
  const list = (
    <div className={cn("grid gap-2.5", wide ? "grid-cols-3" : "grid-cols-1")}>
      {offered.map((hero) => {
        const chosen = choice?.k === hero.id;
        return (
          <div
            key={hero.id}
            role="group"
            aria-label={heroName(hero.id, lang)}
            className={cn("flex flex-col gap-2 rounded-tile border-[3px] bg-white p-3", chosen ? "border-ink" : "border-transparent shadow-lip")}
          >
            <button type="button" onClick={() => setChoice({ k: hero.id, v: chosen ? choice.v : hero.variants[0] })} aria-pressed={chosen} className="flex items-center gap-2.5 text-left">
              <HeroArt id={hero.id} size={56} />
              <span className="flex min-w-0 flex-col leading-tight">
                <span className="text-sm font-extrabold">{heroName(hero.id, lang)}</span>
                <span className="text-fine font-bold text-dim">{t(`heroLine_${hero.id}`, lang)}</span>
              </span>
            </button>
            {hero.variants.length > 1 && (
              <div className="flex flex-wrap gap-1.5" role="group" aria-label={t("buildHeroVariant", lang)}>
                {hero.variants.map((v) => {
                  const on = chosen && choice.v === v;
                  return (
                    <button
                      key={v}
                      type="button"
                      aria-pressed={on}
                      title={t(`heroWhat_${hero.id}_${v}`, lang)}
                      onClick={() => setChoice({ k: hero.id, v })}
                      className={cn("min-h-11 rounded-full px-3 py-1 text-fine font-extrabold", on ? "bg-ink text-white" : "bg-tint-sand text-ink")}
                    >
                      {variantName(hero.id, v, lang)}
                    </button>
                  );
                })}
              </div>
            )}
            {chosen && <p className="text-fine font-bold text-dim">{t(`heroWhat_${hero.id}_${choice.v}`, lang)}</p>}
          </div>
        );
      })}
    </div>
  );
  const put = (
    <button type="button" onClick={onPut} disabled={!choice} className="btn btn-primary mb-1.5 h-14 text-lg" data-autofocus>
      {t("buildHeroPut", lang)}
    </button>
  );
  if (wide) {
    return (
      <DeskStage open={open} onClose={onClose} title={t("buildHeroChoose", lang)} lang={lang} width={960}>
        <div className="flex flex-col gap-4 rounded-sheet bg-paper p-6 shadow-sheet">
          {/* The key at the top, beside the title, so it is in view however tall the list is on a short screen. */}
          <div className="flex items-end gap-6">
            <div className="min-w-0 flex-1">
              <p className="eyebrow">{t("buildHeroOnePer", lang)}</p>
              <h2 className="font-display text-title font-bold">{t("buildHeroChoose", lang)}</h2>
              <p className="text-note font-bold text-dim">
                {choice ? tf("buildHeroPicked", lang, { name: heroName(choice.k, lang), variant: variantName(choice.k, choice.v, lang) }) : t("buildHeroPickerSub", lang)}
              </p>
            </div>
            <div className="w-72 shrink-0">{put}</div>
          </div>
          {list}
        </div>
      </DeskStage>
    );
  }
  return (
    <Sheet open={open} onOpenChange={(next) => !next && onClose()} title={t("buildHeroChoose", lang)} lang={lang}>
      <div className="flex flex-col gap-3">
        <p className="text-note font-bold text-dim">{t("buildHeroPickerSub", lang)}</p>
        <div className="max-h-[56vh] overflow-y-auto">{list}</div>
        {put}
      </div>
    </Sheet>
  );
}

// The selected hero's bar: its variant, mirror, a new timing, remove.
export function HeroBar({ hero, built, offered, course, lang, onVariant, onMirror, onTiming, onRemove }) {
  const name = heroName(hero.k, lang);
  const variants = offered.find((h) => h.id === hero.k)?.variants || [hero.v];
  return (
    <div className="flex flex-col gap-2.5 rounded-control bg-tint-sand px-4 py-3">
      <p aria-live="polite" className="text-note font-bold text-dim">
        <span className="font-extrabold text-ink">{tf("buildHeroSelected", lang, { name })}</span> {t(course ? "buildHeroSlideCourse" : "buildHeroSlideLane", lang)}
        {built && built !== hero.v ? ` ${tf("buildHeroBuiltAs", lang, { variant: variantName(hero.k, built, lang) })}` : ""}
      </p>
      {variants.length > 1 && (
        <Segmented label={t("buildHeroVariant", lang)} value={hero.v} onChange={onVariant} options={variants.map((v) => ({ value: v, label: variantName(hero.k, v, lang) }))} />
      )}
      <div className="flex gap-2">
        <button type="button" aria-label={tf("buildHeroMirrorAria", lang, { name })} aria-pressed={Boolean(hero.m)} onClick={onMirror} className="btn h-11 flex-1 gap-1.5 rounded-xl bg-white px-2 text-sm font-semibold">
          <FlipHorizontal2 aria-hidden="true" size={16} strokeWidth={2.6} />
          {t("buildHeroMirror", lang)}
        </button>
        <button type="button" aria-label={tf("buildHeroTimingAria", lang, { name })} onClick={onTiming} className="btn h-11 flex-1 gap-1.5 whitespace-nowrap rounded-xl bg-white px-2 text-sm font-semibold">
          <Shuffle aria-hidden="true" size={16} strokeWidth={2.6} />
          {t("buildHeroTiming", lang)}
        </button>
        <button type="button" aria-label={tf("buildHeroRemoveAria", lang, { name })} onClick={onRemove} className="btn h-11 shrink-0 gap-1.5 rounded-xl bg-tint-blush px-3 text-sm font-semibold">
          <Trash2 aria-hidden="true" size={16} strokeWidth={2.6} />
          {t("buildRemove", lang)}
        </button>
      </div>
    </div>
  );
}

// The selected ground piece's bar.
export function GroundBar({ piece, lang, onTurn, onRemove }) {
  const name = t(`ground_${piece.type}`, lang);
  return (
    <div className="flex min-h-12 items-center justify-between gap-3 rounded-control bg-tint-sand px-4 py-1.5">
      <p aria-live="polite" className="text-note font-bold text-dim">
        <span className="font-extrabold text-ink">{tf("buildHeroSelected", lang, { name })}</span>{" "}
        {piece.type === "gust" ? t(`groundBlows_${piece.turn || 0}`, lang) : t(`groundWhat_${piece.type}`, lang)}
      </p>
      {piece.type === "gust" && (
        <button type="button" aria-label={tf("buildTurnAria", lang, { name })} onClick={onTurn} className="btn ml-auto h-11 shrink-0 gap-1.5 rounded-xl bg-white px-3 text-sm font-semibold">
          <RotateCw aria-hidden="true" size={16} strokeWidth={2.6} />
          {t("buildRotate", lang)}
        </button>
      )}
      <button type="button" aria-label={tf("buildRemoveAria", lang, { name })} onClick={onRemove} className="btn h-11 shrink-0 gap-1.5 rounded-xl bg-tint-blush px-3 text-sm font-semibold">
        <Trash2 aria-hidden="true" size={16} strokeWidth={2.6} />
      </button>
    </div>
  );
}

// The checks for a hero and the ground, in the builder's words. `items`: [{ ok, label, why? }].
export function ExtraChecks({ items, lang, onFix, showTitle = true }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-col gap-2">
      {showTitle && <h2 className="eyebrow">{t("buildChecks", lang)}</h2>}
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.label} className="flex items-start gap-2.5">
            <span className={cn("mt-0.5 flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full text-white", item.ok ? "bg-turf-dark" : "bg-pop-deep")}>
              {item.ok ? <Check aria-hidden="true" size={14} strokeWidth={3.4} /> : <X aria-hidden="true" size={14} strokeWidth={3.4} />}
            </span>
            <span className="flex flex-col leading-snug">
              <span className="text-read font-extrabold">{item.label}</span>
              {item.why && <span className="text-note font-bold text-dim">{item.why}</span>}
            </span>
          </li>
        ))}
      </ul>
      {onFix && (
        <button type="button" onClick={onFix} className="btn btn-secondary mb-1 mt-1 h-12 text-base">
          {t("buildFixIt", lang)}
        </button>
      )}
    </div>
  );
}

const PROBLEM_WORDS = {
  "hero-tee": "buildProblemHeroTee",
  "hero-cup": "buildProblemHeroCup",
  "hero-straight": "buildProblemHeroStraight",
  "hero-run": "buildProblemHeroRun",
  "hero-exit": "buildProblemHeroExit",
  "hero-crowded": "buildProblemHeroCrowded",
  "ground-hero": "buildProblemGroundHero",
  "ground-tee": "buildProblemGroundTee",
  "ground-off": "buildProblemGroundOff",
  "ground-over": "buildProblemGroundOver",
};
export const problemWords = (code, heroId, lang) => tf(PROBLEM_WORDS[code], lang, { name: heroId ? heroName(heroId, lang).toLowerCase() : "" });

// The checks a hero and ground pieces add, from placeHero's problems and each ground piece's.
export function extraCheckItems({ hero, placed, groundIssues, hasGround, lang }) {
  const items = [];
  // A hero with nowhere to stand at all (its piece was taken away).
  if (hero && !placed) items.push({ ok: false, label: t("buildCheckHeroRoom", lang), why: problemWords("hero-straight", hero.k, lang) });
  if (placed) {
    const k = placed.hero.k;
    const codes = placed.problems.map((p) => p.code);
    const first = (list) => list.find((code) => codes.includes(code));
    const room = first(["hero-straight", "hero-run", "hero-tee", "hero-cup"]);
    items.push({ ok: !room, label: t("buildCheckHeroRoom", lang), why: room ? problemWords(room, k, lang) : null });
    items.push({ ok: !codes.includes("hero-crowded"), label: t("buildCheckHeroClear", lang), why: codes.includes("hero-crowded") ? problemWords("hero-crowded", k, lang) : null });
    if (placed.parts.pipes.length) items.push({ ok: !codes.includes("hero-exit"), label: t("buildCheckHeroExits", lang), why: codes.includes("hero-exit") ? problemWords("hero-exit", k, lang) : null });
  }
  if (hasGround) {
    const issue = groundIssues.find(Boolean);
    items.push({ ok: !issue, label: t("buildCheckGround", lang), why: issue ? problemWords(issue, null, lang) : null });
  }
  return items;
}

// --- The drawing ----------------------------------------------------------------------------------------------------
//
// An SVG over the blueprint, in metres: the hero's parts and its band, and the ground pieces. `view` is the SVG's
// viewBox ("-3.75 -9 7.5 18" for the lane; the course board's grid), `shift` where the hole's coordinates sit in it
// (a course's offset). Pointer and key handlers make the band and each ground piece draggable.
export function ExtrasLayer({ view, preserve, shift = { x: 0, z: 0 }, placed, ground, groundIssues = [], selected, crowded = [], obstacles = [], lang, heroHandlers, groundHandlers }) {
  const bad = placed && placed.problems.length > 0;
  const heroSelected = selected === "hero";
  const band = placed?.band;
  return (
    <svg viewBox={view} preserveAspectRatio={preserve} className="pointer-events-none absolute inset-0 h-full w-full" style={{ overflow: "visible" }} aria-hidden={!placed && !ground.length}>
      {ground.map((piece, i) => {
        const r = groundRect(piece);
        const issue = groundIssues[i];
        const sel = selected === piece.id;
        const blow = piece.type === "gust" ? [[0, -1], [1, 0], [0, 1], [-1, 0]][piece.turn || 0] : null;
        return (
          <g key={piece.id} {...groundHandlers(piece)} role="button" tabIndex={0} aria-label={tf("buildGroundAria", lang, { name: t(`ground_${piece.type}`, lang) })} className="pointer-events-auto cursor-grab touch-none focus:outline-none">
            <rect
              x={r.x - r.w / 2}
              y={r.z - r.d / 2}
              width={r.w}
              height={r.d}
              rx="0.25"
              fill={piece.type === "gust" ? "rgba(255,255,255,0.35)" : "rgba(214,238,248,0.9)"}
              stroke={issue ? COLOR.popDeep : sel ? COLOR.gold : "rgba(255,255,255,0.95)"}
              strokeWidth={sel || issue ? 0.16 : 0.07}
              strokeDasharray={piece.type === "gust" ? "0.25 0.18" : undefined}
            />
            {blow &&
              [-1, 0, 1].map((o) => {
                // Spread along the band's length.
                const cx = r.x + (blow[0] !== 0 ? o * 1.6 : 0);
                const cz = r.z + (blow[1] !== 0 ? o * 1.6 : 0);
                const ax = blow[0] * 0.5;
                const az = blow[1] * 0.5;
                return (
                  <path
                    key={o}
                    d={`M ${cx - ax} ${cz - az} L ${cx + ax} ${cz + az} M ${cx + ax - blow[0] * 0.3 - blow[1] * 0.25} ${cz + az - blow[1] * 0.3 - blow[0] * 0.25} L ${cx + ax} ${cz + az} L ${cx + ax - blow[0] * 0.3 + blow[1] * 0.25} ${cz + az - blow[1] * 0.3 + blow[0] * 0.25}`}
                    fill="none"
                    stroke={COLOR.ink}
                    strokeWidth="0.11"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                );
              })}
            {piece.type === "ice" && <path d={`M ${r.x - 0.55} ${r.z - 0.4} l 0.6 0.25 M ${r.x - 0.1} ${r.z + 0.3} l 0.6 0.2`} stroke="#fff" strokeWidth="0.1" strokeLinecap="round" />}
          </g>
        );
      })}
      {placed && (
        <g transform={`translate(${shift.x} ${shift.z})`}>
          {placed.parts.water.map((w, i) => (
            <rect key={`w${i}`} x={w.x - w.w / 2} y={w.z - w.d / 2} width={w.w} height={w.d} rx="0.2" fill="#4A90D9" stroke="#2F6FB8" strokeWidth="0.06" />
          ))}
          {placed.parts.mechanisms.map((m, i) => (
            <MechanismMark key={`m${i}`} m={m} />
          ))}
          {placed.parts.blocks.map((b, i) => (
            <rect key={`b${i}`} x={b.x - b.w / 2} y={b.z - b.d / 2} width={b.w} height={b.d} rx="0.12" fill={b.hz ? "#8B7D6B" : "#5A8F4E"} stroke={COLOR.ink} strokeWidth="0.06" />
          ))}
          {placed.parts.walls.map((w, i) => (
            <line key={`l${i}`} x1={w.x1} y1={w.z1} x2={w.x2} y2={w.z2} stroke={w.timed ? COLOR.gold : COLOR.ink} strokeWidth="0.16" strokeLinecap="round" strokeDasharray={w.timed ? "0.3 0.15" : undefined} />
          ))}
          {placed.parts.obstacles.map((o, i) => (
            <circle key={`o${i}`} cx={o.x} cy={o.z} r={obstacleRadius(o.type)} fill={OBSTACLE_CATALOG.find((e) => e.id === o.type)?.color || COLOR.ink} stroke="rgba(31,27,77,0.55)" strokeWidth="0.07" />
          ))}
          {placed.parts.pipes.map((p, i) => (
            <g key={`p${i}`}>
              <path d={`M ${p.in.x} ${p.in.z} L ${p.out.x} ${p.out.z}`} stroke={COLOR.ink} strokeWidth="0.08" strokeDasharray="0.25 0.2" fill="none" />
              <circle cx={p.in.x} cy={p.in.z} r="0.32" fill={COLOR.ink} />
              <circle cx={p.out.x} cy={p.out.z} r="0.36" fill="#fff" stroke={bad && placed.problems.some((q) => q.code === "hero-exit") ? COLOR.popDeep : COLOR.ink} strokeWidth="0.1" />
            </g>
          ))}
          <g {...heroHandlers} role="button" tabIndex={0} aria-label={tf("buildHeroAria", lang, { name: heroName(placed.hero.k, lang) })} className="pointer-events-auto cursor-grab touch-none focus:outline-none">
            <rect
              x={band.x - band.w / 2 + 0.1}
              y={band.z - band.d / 2}
              width={band.w - 0.2}
              height={band.d}
              fill="rgba(255,255,255,0.01)"
              stroke={bad ? COLOR.popDeep : heroSelected ? COLOR.gold : "rgba(255,255,255,0.7)"}
              strokeWidth="0.12"
              strokeDasharray="0.35 0.2"
            />
          </g>
        </g>
      )}
      {crowded.map((id) => {
        const obs = obstacles.find((o) => o.id === id);
        return obs ? <circle key={id} cx={obs.x} cy={obs.z} r={obstacleRadius(obs.type) + 0.2} fill="none" stroke={COLOR.popDeep} strokeWidth="0.14" /> : null;
      })}
    </svg>
  );
}

function MechanismMark({ m }) {
  if (m.kind === "turntable")
    return <circle cx={m.x} cy={m.z} r={m.r} fill="rgba(155,140,240,0.55)" stroke="#5B4BC4" strokeWidth="0.1" />;
  if (m.kind === "conveyor") return <rect x={m.x - m.w / 2} y={m.z - m.d / 2} width={m.w} height={m.d} fill="rgba(79,179,232,0.75)" stroke="#1F7FB8" strokeWidth="0.08" />;
  if (m.kind === "attractor")
    return (
      <g>
        <circle cx={m.x} cy={m.z} r={m.reach} fill="none" stroke="#E0475B" strokeWidth="0.06" strokeDasharray="0.2 0.15" />
        <circle cx={m.x} cy={m.z} r="0.4" fill="#E0475B" />
      </g>
    );
  if (m.kind === "pendulum") {
    const across = m.axis === "z";
    return (
      <g>
        <line x1={across ? m.x : m.x - 3} y1={across ? m.z - 3 : m.z} x2={across ? m.x : m.x + 3} y2={across ? m.z + 3 : m.z} stroke={COLOR.ink} strokeWidth="0.08" strokeDasharray="0.2 0.15" />
        <rect x={m.x - (across ? 0.18 : 0.65)} y={m.z - (across ? 0.65 : 0.18)} width={across ? 0.36 : 1.3} height={across ? 1.3 : 0.36} rx="0.1" fill="#D4A62A" stroke={COLOR.ink} strokeWidth="0.06" />
      </g>
    );
  }
  if (m.kind === "spinner")
    return (
      <g>
        <circle cx={m.x} cy={m.z} r={m.arm} fill="none" stroke={COLOR.ink} strokeWidth="0.05" strokeDasharray="0.2 0.15" />
        <line x1={m.x - m.arm} y1={m.z} x2={m.x + m.arm} y2={m.z} stroke={COLOR.ink} strokeWidth="0.22" strokeLinecap="round" />
      </g>
    );
  return null;
}

// Obstacles drawn in the tray's colours, for the mix cards.
export function MixDots({ types }) {
  return (
    <span className="flex gap-1">
      {types.map((type, i) => {
        const entry = OBSTACLE_CATALOG.find((e) => e.id === type);
        return (
          <span key={i} className="flex h-6 w-6 items-center justify-center rounded-full" style={{ background: entry.color }}>
            <ShapeGlyph shape={entry.shape} size={11} color="white" />
          </span>
        );
      })}
    </span>
  );
}
