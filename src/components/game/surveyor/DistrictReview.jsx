import { useMemo } from "react";
import { Link } from "@tanstack/react-router";
import { Footprints } from "lucide-react";
import AssetCheck from "@/components/game/surveyor/AssetCheck";
import { districtAssets } from "@/lib/asset-check";
import { allDistricts } from "@/game/district-layout";
import { provinceShortName } from "@/lib/world";
import { t, tf } from "@/lib/i18n";

// The walkable districts, for the owner to walk round and to check every model of before the same work goes
// to other provinces (docs/province-continuity.md).
export default function DistrictReview({ lang }) {
  const districts = useMemo(() => allDistricts(), []);
  return (
    <section data-testid="district-review" className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-display text-head font-bold">{t("surveyorDistricts", lang)}</h2>
        <p className="text-note font-bold text-dim">{t("surveyorDistrictsSub", lang)}</p>
      </div>
      {districts.map((district) => (
        <DistrictRow key={district.id} district={district} lang={lang} />
      ))}
    </section>
  );
}

function DistrictRow({ district, lang }) {
  const items = useMemo(() => districtAssets(district), [district]);
  const name = provinceShortName(district.id) || district.id;
  return (
    <article className="surface flex flex-col gap-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h3 className="font-display text-lg font-bold leading-tight">{name}</h3>
          <p className="text-note font-bold text-dim">
            {tf("surveyorDistrictLine", lang, { buildings: district.buildings.length, residents: district.residents.length, models: items.length })}
          </p>
        </div>
        <Link to="/district/$districtId" params={{ districtId: district.id }} className="btn btn-ink mb-1 h-11 shrink-0 gap-1.5 px-4 text-read">
          <Footprints aria-hidden="true" size={18} strokeWidth={2.6} />
          {t("surveyorWalk", lang)}
        </Link>
      </div>
      <AssetCheck items={items} lang={lang} />
    </article>
  );
}