// The map's roadside sign (docs/cinema.md, moment 12): what it says for a place the car has driven into. Pure: the
// place's id and the world's state in, { name, motto, band } out, or null for a place that gets no sign.
//
// Mottos are words in src/lib/strings.js, signMotto_<id> with hyphens as underscores; a seasonal fair's by its theme
// (signMotto_frost_fair), since its id changes each year. A place with no motto (a province the surveyor's office has
// dealt and nobody has written one for) shows its name alone.
import { HUB } from "@/lib/world";
import { TRANSLATIONS } from "@/lib/strings";
import { t } from "@/lib/i18n";

const keyOf = (id) => `signMotto_${String(id).replace(/-/g, "_")}`;

function mottoOf(ids, lang) {
  for (const id of ids) {
    if (!id) continue;
    const key = keyOf(id);
    if (TRANSLATIONS[lang]?.[key] || TRANSLATIONS.en[key]) return t(key, lang);
  }
  return null;
}

// `state`: worldState's result (its `all`: every province, with name, state and theme). Locked places get no sign.
export function signFor(id, state, lang = "en") {
  if (!id) return null;
  if (id === HUB.id) return { name: HUB.name, motto: mottoOf([HUB.id], lang), band: HUB.color };
  if (id === "border-crossing") return { name: t("signWelcomeGate", lang), motto: mottoOf([id], lang), band: "#FFC533" };
  const province = (state?.all || state?.provinces || []).find((entry) => entry.id === id);
  if (!province || province.state === "locked") return null;
  return {
    name: province.name || province.shortName || null,
    motto: mottoOf([province.id, province.theme?.id], lang),
    band: province.theme?.accentColor || province.ground || "#FFC533",
  };
}
