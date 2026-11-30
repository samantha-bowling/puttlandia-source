import { Link } from "@tanstack/react-router";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Crown, Footprints, Home, Lock, Navigation, Play, Sparkles, Star } from "lucide-react";
import { canVisit } from "@/lib/district-visits";
import { Segmented } from "@/components/game/ui";
import { TuckHandle } from "@/design/hud";
import { BOSS_PAR, BOSS_STARS } from "@/lib/world";
import { MAX_TIER, STARS_PER_HOLE } from "@/lib/world-progress";
import { formatDate } from "@/lib/clock";
import { strokesText, t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Slot } from "@/lib/slots";
import BossFinishes from "./BossFinishes";
import { ROMAN, Stars, poiLine } from "./parts";

// The map's card, for what the car is beside: one of these at a time (src/routes/world.jsx picks which).
// `coach` is whether a hole is reached by the delegation's coach rather than by road.

// Fast travel (the Look key, docs/fast-travel.md): Puttington and the provinces in turn, the view on whichever is
// chosen, and two ways there: drive (by road, or the delegation's coach) or teleport (set down at once). `stop` is
// { kind: "town" } or { kind: "province", province }; `index` and `total` count the stops. A locked province says
// what opens it and offers nothing to press.
export function FastTravelCard({ stop, index, total, coach = false, onPrev, onNext, onDrive, onTeleport, onBack, lang }) {
  const province = stop?.kind === "province" ? stop.province : null;
  const locked = province?.state === "locked";
  const name = province ? province.shortName || province.name : t("worldHub", lang);
  const holes = province ? province.pois.length : 0;
  // Every star the province's holes have earned, across their tiers (STARS_PER_HOLE in each of MAX_TIER tiers): the current
  // tier alone read "0 of 9" once the holes had levelled up (mobile review R3, 2026-11-20).
  const earned = province ? (province.provinceStars ?? province.pois.reduce((sum, spot) => sum + (spot.allStars ?? spot.stars ?? 0), 0)) : 0;
  const notReady = province && !locked && !canVisit(province);
  return (
    <>
      <div className="flex items-center gap-2">
        <button type="button" onClick={onPrev} aria-label={t("worldPrevStop", lang)} data-testid="world-prev" className="btn btn-icon shrink-0">
          <ChevronLeft aria-hidden="true" size={24} strokeWidth={2.8} />
        </button>
        <div className="flex min-w-0 flex-1 flex-col items-center gap-0.5 text-center">
          <p className="eyebrow">{tf("worldFastTravel", lang, { n: index + 1, total })}</p>
          <h2 data-testid="world-peek-title" className="font-display text-head font-bold leading-[1.1]">
            {name}
          </h2>
          <p className="flex items-center gap-1.5 text-note font-bold text-dim">
            {!province ? (
              t("worldHubLine", lang)
            ) : locked ? (
              <>
                <Lock aria-hidden="true" size={14} strokeWidth={2.6} />
                {tf("worldOpensAt", lang, { n: province.unlockStars })}
              </>
            ) : (
              <>
                {tf("worldProvinceLine", lang, { n: holes, stars: earned, total: holes * STARS_PER_HOLE * MAX_TIER })}
                <Star aria-hidden="true" size={13} strokeWidth={2} className="fill-gold text-ink" />
              </>
            )}
          </p>
        </div>
        <button type="button" onClick={onNext} aria-label={t("worldNextStop", lang)} data-testid="world-next-hole" className="btn btn-icon shrink-0">
          <ChevronRight aria-hidden="true" size={24} strokeWidth={2.8} />
        </button>
      </div>
      {locked ? (
        <>
          <p className="surface px-4 py-3 text-read font-bold text-dim">{tf("worldLockedSub", lang, { total: province.unlockStars, n: province.starsNeeded })}</p>
          <button type="button" onClick={onBack} data-testid="world-look-back" className="btn btn-quiet h-11">
            {t("worldLookBack", lang)}
          </button>
        </>
      ) : (
        <>
          <button type="button" onClick={onDrive} data-testid="world-peek-drive" className="btn btn-primary gap-2">
            <Navigation aria-hidden="true" size={20} strokeWidth={2.6} className="fill-current" />
            {t(coach ? "coachRide" : "worldDriveThere", lang)}
          </button>
          {/* On the smallest phones (below `roomy`) the words step down a size and the sparkle goes, so "Teleport to
              Fondant Hills" keeps to one line in its key; a longer name may take two, and the key grows to hold them (mobile review T3, 2026-11-20). */}
          <button type="button" onClick={onTeleport} data-testid="world-teleport" className="btn btn-secondary mb-1 h-auto min-h-[52px] gap-2 py-1.5 text-read leading-tight roomy:h-[52px] roomy:text-lg">
            <Sparkles aria-hidden="true" size={20} strokeWidth={2.4} className="hidden shrink-0 roomy:block" />
            {tf("worldTeleport", lang, { place: name })}
          </button>
          {notReady && <p className="text-center text-note font-bold text-dim">{t("worldNotReady", lang)}</p>}
          <button type="button" onClick={onBack} data-testid="world-look-back" className="btn btn-quiet h-11">
            {t("worldLookBack", lang)}
          </button>
        </>
      )}
    </>
  );
}

// Arrived by car at a province whose district can be walked: go in, or drive on to its holes.
export function ArrivedCard({ province, onEnter, onHoles, lang }) {
  return (
    <>
      <div className="flex flex-col gap-0.5">
        <p className="eyebrow">{t("worldArrived", lang)}</p>
        <h2 className="font-display text-title font-bold leading-[1.1] short:text-2xl">{province.shortName || province.name}</h2>
        <p className="text-sm font-bold text-dim">{t("worldArrivedLine", lang)}</p>
      </div>
      <button type="button" onClick={onEnter} data-testid="world-enter" className="btn btn-primary gap-2.5">
        <Footprints aria-hidden="true" size={22} strokeWidth={2.6} />
        {tf("worldEnter", lang, { place: province.shortName || province.name })}
      </button>
      <button type="button" onClick={onHoles} className="btn btn-secondary mb-1">
        {t("worldDriveToHoles", lang)}
      </button>
    </>
  );
}

// Just outside a province (back from its district, or asked for its holes): its holes and championship, each a
// tap from the car driving there, and the way back in.
export function OutsideCard({ province, onHole, onBackIn, lang }) {
  const spots = [...province.pois, province.boss].filter(Boolean);
  return (
    <>
      <div className="flex flex-col gap-0.5">
        <p className="eyebrow">{t("worldOutside", lang)}</p>
        <h2 className="font-display text-title font-bold leading-[1.1] short:text-2xl">{province.shortName || province.name}</h2>
        <p className="text-sm font-bold text-dim">{t("worldOutsideLine", lang)}</p>
      </div>
      <ul className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${spots.length}, minmax(0, 1fr))` }}>
        {spots.map((spot) => {
          const locked = spot.state === "locked";
          const stars = spot.stars || 0;
          const label = spot.boss ? spot.name : tf("worldHoleN", lang, { n: spot.index + 1 });
          return (
            <li key={spot.id}>
              <button
                type="button"
                disabled={locked}
                onClick={() => onHole(spot)}
                aria-label={locked ? `${label}, ${t("worldHoleLocked", lang)}` : `${label}, ${tf("worldStarsOf", lang, { n: stars, total: 3 })}`}
                className={cn("btn flex h-14 w-full flex-col gap-0.5 rounded-tile font-display text-label font-bold disabled:opacity-50", stars > 0 ? "bg-tint-mint shadow-lip-mint" : "bg-white shadow-lip")}
              >
                {locked ? <Lock aria-hidden="true" size={16} strokeWidth={2.6} /> : spot.boss ? <Crown aria-hidden="true" size={18} strokeWidth={2.4} /> : spot.index + 1}
                {!locked && <Stars count={stars} size={10} />}
              </button>
            </li>
          );
        })}
      </ul>
      {onBackIn && (
        <button type="button" onClick={onBackIn} className="btn btn-secondary mb-1 gap-2.5">
          <Footprints aria-hidden="true" size={22} strokeWidth={2.6} />
          {t("worldBackIn", lang)}
        </button>
      )}
    </>
  );
}

// Somewhere the player cannot play yet: a locked hole or championship, or a province's gate.
export function LockedCard({ eyebrow, title, line }) {
  return (
    <div className="flex flex-col gap-0.5 pb-2">
      <p className="eyebrow">{eyebrow}</p>
      <h2 className="font-display text-title font-bold leading-[1.1] short:text-2xl">{title}</h2>
      <p className="text-sm font-bold text-dim">{line}</p>
    </div>
  );
}

// Beside a hole the player can play: its name and par, its tiers, the stars to chase (or the championship's
// finishes), and Play. `earned` is the stars held at `tier`; `onPark` keeps the car beside it.
// `onWalk`, when the province is a walkable district, parks the car and goes in on foot.
// `next` ({ poi, province }) and `onNext`: once this hole has a star and the map would suggest another, the card leads
// with that one (mobile sweep #7: back at hole 1 after the result said hole 2 was open, the card still offered hole 1),
// and playing here again is the second key.
// `green` ({ side, backOpen, onSide }), at a green holding two holes (owner, 2026-11-24): the switch between its front
// hole and its back one, the back shown but not pressable until it opens. `coins` ({ finish, par, ace }): what an Encore
// hole pays today, shown in place of the stars it never gives (docs/economy.md: the usual rates).
export function HoleCard({ poi, province, hole, earned, tier, onTier, green = null, coins = null, coach, onPark, onCoachBack, onWalk, next = null, onNext, lang }) {
  const par = hole?.par;
  const encore = tier > MAX_TIER;
  const goals = [
    [1, t("worldGoalFinish", lang)],
    [2, par ? strokesText(par, lang) : "…"],
    [3, par ? tf("worldGoalUnder", lang, { n: Math.max(1, par - 1) }) : "…"],
  ];
  const endsOn = province?.ends ? formatDate(province.ends, { day: "numeric", month: "long" }) : null;
  // Which tier to play: over the goals as a rule, by the Play key when the card leads with the next hole.
  // Encore, once open here, is the last choice on the strip, in gold.
  const tierOptions = [1, 2, 3].slice(0, poi.tier).map((n) => ({ value: n, label: tf("worldTier", lang, { n: ROMAN[n] }) }));
  if (poi.encore > MAX_TIER) tierOptions.push({ value: poi.encore, label: tf("worldEncore", lang, { n: poi.encore - MAX_TIER }), gold: true });
  const tiers = tierOptions.length > 1 && <Segmented label={t("worldTierLabel", lang)} value={tier} onChange={onTier} options={tierOptions} />;
  const sides = green && (
    <Segmented
      label={t("worldGreenLabel", lang)}
      value={green.side}
      onChange={green.onSide}
      options={[
        { value: "front", label: t("worldGreenFront", lang) },
        green.backOpen
          ? { value: "back", label: t("worldGreenBack", lang) }
          : { value: "back", label: <><Lock aria-hidden="true" size={14} strokeWidth={2.6} />{t("worldGreenBack", lang)}</>, disabled: true, aria: t("worldGreenBackLocked", lang) },
      ]}
    />
  );
  const encoreN = encore ? tier - MAX_TIER : 0;
  const parLine = !hole ? " " : encore ? tf("worldEncoreLine", lang, { par: hole.par }) : green?.side === "back" ? tf("worldBackLine", lang, { par: hole.par }) : tf("worldParLine", lang, { par: hole.par });
  return (
    <>
      <div className="flex flex-col gap-0.5">
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow">{poiLine(poi, province, lang)}</p>
          {/* An optional layer's word on the province (Ministry Permits' crest and Almanack): empty unless filled. */}
          <Slot name="world.province" province={province} lang={lang} />
        </div>
        {sides && <div className="mb-1.5 mt-1">{sides}</div>}
        <h2 data-testid="world-hole-title" className="font-display text-title font-bold leading-[1.1] short:text-2xl">
          {!hole ? t("worldHoleLoading", lang) : encore ? tf("worldEncoreTitle", lang, { name: hole.title, n: encoreN }) : hole.title}
        </h2>
        {next ? (
          <p className="text-sm font-bold text-dim">
            {next.province.id === province.id ? tf("worldNextOpen", lang, { n: next.poi.index + 1 }) : tf("worldNextProvince", lang, { province: next.province.shortName })}
          </p>
        ) : (
          <p className="text-sm font-bold text-dim">
            {parLine}
            {endsOn ? ` ${tf("worldSeasonEnds", lang, { date: endsOn })}` : ""}
          </p>
        )}
      </div>

      {!next && tiers}

      {next && (
        <button type="button" onClick={onNext} data-testid="world-on-to-next" className="btn btn-primary mb-1.5 gap-2.5 short:h-14">
          <Navigation aria-hidden="true" size={22} strokeWidth={2.6} className="fill-current" />
          {next.province.id === province.id ? tf("worldOnToHole", lang, { n: next.poi.index + 1 }) : tf("worldOnToProvince", lang, { province: next.province.shortName })}
        </button>
      )}

      {next ? null : poi.boss ? (
        <BossFinishes poi={poi} par={hole?.par || BOSS_PAR} lang={lang} />
      ) : encore ? (
        // Encore: the coins it pays, never stars (owner, 2026-11-22).
        <div className="flex flex-col gap-1.5">
          <ul data-testid="world-encore-coins" aria-label={coins ? tf("worldEncoreCoinsAria", lang, coins) : undefined} className="grid grid-cols-3 gap-2.5">
            {[
              [coins?.finish, "worldEncoreFinish"],
              [coins?.par, "worldEncorePar"],
              [coins?.ace, "worldEncoreAce"],
            ].map(([n, label]) => (
              <li key={label} aria-hidden="true" className="flex flex-col items-center gap-0.5 rounded-control bg-white px-1.5 py-2 short:py-1.5">
                <span className="font-display text-name font-bold tabular-nums text-gold-lip">{n ?? "…"}</span>
                <span className="whitespace-nowrap text-note font-extrabold">{t(label, lang)}</span>
              </li>
            ))}
          </ul>
          <p className="text-note font-bold text-dim">{t("worldEncoreNote", lang)}</p>
        </div>
      ) : (
        <ul className="grid grid-cols-3 gap-2.5">
          {goals.map(([need, label]) => (
            <li key={need} className={cn("flex flex-col items-center gap-1 rounded-control px-1.5 py-2.5 short:py-1.5", earned >= need ? "bg-tint-mint" : "bg-white")}>
              <span aria-hidden="true" className="flex gap-px">
                {Array.from({ length: need }, (_, i) => (
                  <Star key={i} size={16} strokeWidth={2.2} className="fill-gold text-ink" />
                ))}
              </span>
              <span className="whitespace-nowrap text-note font-extrabold">{label}</span>
            </li>
          ))}
        </ul>
      )}

      {next && tiers}
      <Link to="/play" search={{ mode: "world", poi: poi.id, tier }} onClick={onPark} data-testid="world-play" className={cn("btn mb-1.5 gap-2.5", next ? "btn-secondary h-14 text-name short:h-12" : "btn-primary short:h-14")}>
        <Play aria-hidden="true" size={next ? 20 : 24} className="fill-current" />
        {encore ? tf("worldPlayEncore", lang, { n: encoreN }) : !next ? t("worldPlay", lang) : earned > 0 ? t("worldPlayAgain", lang) : tf("worldPlayTier", lang, { n: ROMAN[tier] })}
      </Link>
      {onWalk && (
        <button type="button" onClick={onWalk} data-testid="world-walk-district" className={cn("btn -mt-1 mb-1.5 gap-2", next ? "btn-quiet h-11 text-read" : "btn-secondary short:h-12")}>
          <Footprints aria-hidden="true" size={20} strokeWidth={2.6} />
          {tf("worldWalkDistrict", lang, { place: province.shortName })}
        </button>
      )}
      {coach && (
        <button type="button" onClick={onCoachBack} data-testid="coach-back" className="btn btn-quiet -mt-1 h-11 text-read">
          {t("coachBack", lang)}
        </button>
      )}
    </>
  );
}

// At Puttington's gate: in to town.
export function TownCard({ onPark, lang }) {
  return (
    <>
      <div className="flex flex-col gap-0.5">
        <p className="eyebrow">{t("worldHubEyebrow", lang)}</p>
        <h2 className="font-display text-title font-bold leading-[1.1] short:text-2xl">{t("worldHub", lang)}</h2>
        <p className="text-sm font-bold text-dim">{t("worldTownCard", lang)}</p>
      </div>
      <Link to="/town" onClick={onPark} data-testid="world-enter-town" className="btn btn-primary mb-1.5 gap-2.5 short:h-14">
        <Home aria-hidden="true" size={22} strokeWidth={2.6} />
        {t("worldEnterTown", lang)}
      </Link>
    </>
  );
}

// Pulled up at a walkable district's miniature: walk in, or not now (driving on clears it too).
export function DistrictCard({ province, onWalk, onLater, lang }) {
  return (
    <>
      <div className="flex flex-col gap-0.5">
        <p className="eyebrow">{t("worldMiniatureEyebrow", lang)}</p>
        <h2 className="font-display text-title font-bold leading-[1.1] short:text-2xl">{province.name}</h2>
        <p className="text-sm font-bold text-dim">{t("worldMiniatureLine", lang)}</p>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <button type="button" onClick={onWalk} data-testid="world-miniature-walk" className="btn btn-primary mb-1.5 gap-2.5 short:h-14">
          <Footprints aria-hidden="true" size={22} strokeWidth={2.6} />
          {t("worldMiniatureWalk", lang)}
        </button>
        <button type="button" onClick={onLater} data-testid="world-miniature-later" className="btn btn-secondary mb-1.5 h-16 px-5 short:h-14">
          {t("worldMiniatureLater", lang)}
        </button>
      </div>
    </>
  );
}

// The car driving itself to `place`, and Stop.
export function DrivingCard({ place, onStop, lang }) {
  return (
    <div className="flex items-center justify-between gap-3 pb-2">
      <p className="min-w-0 truncate font-display text-xl font-bold">{tf("worldDriving", lang, { place })}</p>
      <button type="button" onClick={onStop} className="btn btn-secondary mb-1 h-12 shrink-0 px-5 text-base">
        {t("worldStop", lang)}
      </button>
    </div>
  );
}

// Nowhere in particular: the hole the map suggests next (`poi` in `province`), and a drive there.
// `first`: no star on the map yet, so the card names the first hole as such and says what stars are for
// (docs/onboarding-review.md, finding 4), as the menu does on a new citizen's first day.
// On a phone (owner, 2026-11-30; the canvas "Puttlandia Map: Mobile Driving and Rowing"), the card folds to a pill while
// the car is moving or once tucked away by hand: `compact` draws the pill (the next hole, and a short gold Drive key),
// `onOpen` opens the card again from it, and `onTuck` (the open card's chevron, or a swipe down on its handle) folds it.
export function NextCard({ poi, province, first = false, coach, onDrive, compact = false, onOpen, onTuck, lang }) {
  if (compact) {
    return (
      <div className="flex items-center gap-1">
        <button type="button" onClick={onOpen} aria-expanded="false" aria-label={tf("worldCardOpen", lang, { name: province.shortName })} data-testid="world-card-open" className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-full pl-2 pr-1 text-left">
          <ChevronUp aria-hidden="true" size={22} strokeWidth={2.6} className="shrink-0 text-dim" />
          <span className="flex min-w-0 flex-col">
            <span className="eyebrow truncate">{tf("worldNextNumber", lang, { n: poi.index + 1 })}</span>
            <h2 data-testid="world-next" className="truncate font-display text-name font-bold leading-tight">
              {province.shortName}
            </h2>
          </span>
        </button>
        <button type="button" onClick={onDrive} data-testid="world-drive" aria-label={t(coach ? "coachRide" : "worldDriveThere", lang)} className="btn btn-primary h-12 shrink-0 gap-2 rounded-full px-4 text-name shadow-lip-gold-sm">
          <Navigation aria-hidden="true" size={18} strokeWidth={2.6} className="fill-current" />
          {t(coach ? "worldCoachShort" : "worldDriveShort", lang)}
        </button>
      </div>
    );
  }
  return (
    <>
      {onTuck && <TuckHandle onTuck={onTuck} />}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="eyebrow">{t(first ? "menuFirstEyebrow" : "worldNext", lang)}</p>
          <h2 data-testid="world-next" className="font-display text-title font-bold leading-[1.1] short:text-2xl">
            {province.shortName}
          </h2>
          <p className="text-sm font-bold text-dim">{tf(poi.allStars ? "menuNextHole" : "menuNextHoleNew", lang, { n: poi.index + 1, stars: poi.stars })}</p>
          {first && (
            <p className="flex items-center gap-1.5 text-sm font-bold text-dim">
              <Star aria-hidden="true" size={15} strokeWidth={2.4} className="shrink-0 fill-gold text-ink" />
              {t("menuFirstStars", lang)}
            </p>
          )}
        </div>
        {onTuck && (
          <button type="button" onClick={onTuck} aria-expanded="true" aria-label={t("worldCardTuck", lang)} data-testid="world-card-tuck" className="btn h-11 w-11 shrink-0 rounded-full bg-tint-sand">
            <ChevronDown aria-hidden="true" size={22} strokeWidth={2.6} />
          </button>
        )}
      </div>
      <button type="button" onClick={onDrive} data-testid="world-drive" className="btn btn-primary mb-1.5 gap-2.5 short:h-14">
        <Navigation aria-hidden="true" size={22} strokeWidth={2.6} className="fill-current" />
        {t(coach ? "coachRide" : "worldDriveThere", lang)}
      </button>
    </>
  );
}
