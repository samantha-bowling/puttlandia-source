import { Link } from "@tanstack/react-router";
import { shownTitle } from "@/lib/hole-titles";
import { ChevronRight, Crown } from "lucide-react";
import { t, tf } from "@/lib/i18n";
import { provinceShortName } from "@/lib/world";
import { formatDate } from "@/lib/clock";

// The Hall of Aces: a brass plaque for every hole the player has aced, newest first (the save's `aces`,
// src/lib/save.js). A crown marks the first ace in a province (the one that got the whole parade). Tapping a
// plaque plays the hole again as practice: nothing about the round is counted (src/routes/play.jsx).
// Shown at Puttington's Records Office (the newest few) and in the passport (all of them).

const MODE_LABEL = {
  daily: "hallDaily",
  weekly: "hallWeekly",
  remix: "hallRemix",
  duel: "hallDuel",
  custom: "hallCustom",
  entry: "hallEntry",
  testpack: "hallTestpack",
  quick: "hallQuick",
};

// Where a plaque's hole can be played again, or null: a seed rebuilds the daily, weekly, remix, challenge and
// quick-play holes exactly, a world hole is found by its spot and tier, and the entry hole is one fixed hole.
function replayOf(ace) {
  if (ace.mode === "world") return ace.poi ? { mode: "world", poi: ace.poi, tier: ace.tier || 1, practice: 1 } : null;
  if (ace.mode === "entry") return { mode: "entry", practice: 1 };
  if (["daily", "weekly", "remix", "duel", "quick"].includes(ace.mode)) return { mode: "duel", seed: ace.key, practice: 1 };
  return null;
}

function dayText(day) {
  try {
    return formatDate(new Date(`${day}T00:00:00Z`), { day: "numeric", month: "short" });
  } catch {
    return day;
  }
}

// The keys of the aces that were the first in their province.
function firstsIn(aces) {
  const first = new Map();
  for (const ace of aces) {
    if (!ace.province) continue;
    const had = first.get(ace.province);
    if (!had || ace.day < had.day || (ace.day === had.day && ace.key < had.key)) first.set(ace.province, ace);
  }
  return new Set([...first.values()].map((ace) => ace.key));
}

export default function HallOfAces({ aces = [], limit = Infinity, lang, more = true }) {
  const firsts = firstsIn(aces);
  const shown = aces.slice(0, limit);
  const rest = aces.length - shown.length;

  if (!aces.length) {
    return (
      <div className="flex items-center gap-3 rounded-control border-[3px] border-dashed border-dash bg-tint-butter px-3 py-2.5">
        <span aria-hidden="true" className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-white font-display text-label font-bold text-dim">
          1
        </span>
        <span className="text-read font-bold text-dim">{t("hallEmpty", lang)}</span>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2.5">
      <ul className="flex flex-col gap-2.5">
        {shown.map((ace) => {
          const title = shownTitle(ace.title) || t("hallUntitled", lang);
          const province = provinceShortName(ace.province);
          const parts = [ace.mode === "world" ? null : t(MODE_LABEL[ace.mode] || "hallDuel", lang), province, tf("hallPar", lang, { par: ace.par }), dayText(ace.day)].filter(Boolean);
          const line = parts.join(" · ");
          const first = firsts.has(ace.key);
          const replay = replayOf(ace);
          const body = (
            <>
              <span
                aria-hidden="true"
                className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-full bg-tint-butter font-display text-label font-bold shadow-[inset_0_0_0_2px_theme(colors.gold.lip)]"
              >
                {first ? <Crown size={20} strokeWidth={2.4} /> : "1"}
              </span>
              <span className="flex min-w-0 flex-1 flex-col text-left">
                <span className="font-display text-label font-bold leading-tight">{title}</span>
                <span className="text-note font-bold">{line}</span>
                {first && <span className="sr-only">{t("hallFirst", lang)}</span>}
              </span>
              {replay && <ChevronRight aria-hidden="true" size={20} strokeWidth={2.6} className="shrink-0" />}
            </>
          );
          const plaque = "flex min-h-[58px] items-center gap-3 rounded-control bg-gold px-3 py-2.5 text-ink shadow-lip-gold";
          return (
            <li key={ace.key}>
              {replay ? (
                <Link to="/play" search={replay} aria-label={`${tf("hallReplay", lang, { hole: title })}. ${line}`} className={`${plaque} mb-1 no-underline`}>
                  {body}
                </Link>
              ) : (
                <div className={`${plaque} mb-1`}>{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      {more && rest > 0 && <p className="text-center text-note font-bold text-dim">{rest === 1 ? t("hallMoreOne", lang) : tf("hallMore", lang, { n: rest })}</p>}
    </div>
  );
}