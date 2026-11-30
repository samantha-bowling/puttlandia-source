import { useEffect, useMemo, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useWideScreen } from "@/design/desk";
import { dayKey } from "@/lib/clock";
import { reportFact } from "@/lib/facts";
import { t, tf } from "@/lib/i18n";
import { getPlaced, onPlacedTap, setPlaced } from "@/lib/placed";
import { COLOR } from "@/design/tokens";
import { useSettings } from "@/lib/settings";
import { bossNameOf } from "@/lib/world";
import { shownTitle } from "@/lib/hole-titles";
import { championOfPlaced, championsPlaced, quipOn } from "@/rpg/champion-people";
import { isPlaying } from "@/rpg/runtime";
import { useMinistryState } from "@/rpg/store";
import { SceneLine } from "@/rpg/ui/Scene";

// The founding champions out in the world (docs/design/m7-compendium.md 6.2 and 6.5; owner, 2026-11-17: they live on
// the layer's side): each stands at their spot in their province, and up to two whose epilogue the player has done
// take a turn on Puttington's Big Loop. A tap is a word with them: their line for the day, and a `town.talked` fact,
// so they are befriended like anyone. Nothing is placed for a player not in the layer.
//
// On a computer (owner, 2026-11-17: "frame them large"; the canvas, DeskChampion) the camera frames the champion in the
// scene itself, the real model large, with the line in a panel at the side and their framed card beside it. On a
// phone, the line comes up as a sheet from the bottom.
const SOURCE = "ministry-champions";

// Where the champions stand. Mounted once (app.overlay).
export default function ChampionsOut() {
  const state = useMinistryState();
  const day = dayKey();
  const playing = isPlaying(state);
  const done = useMemo(() => Object.keys(state.quests || {}).filter((id) => state.quests[id]?.done && id.startsWith("champion-")).map((id) => id.slice("champion-".length)).sort().join(","), [state.quests]);
  useEffect(() => {
    setPlaced(SOURCE, playing ? championsPlaced(day, new Set(done ? done.split(",") : [])) : []);
  }, [playing, day, done]);
  useEffect(() => () => setPlaced(SOURCE, []), []);
  return null;
}

// The framed card: the champion's score on their championship (paper in a wooden frame, as on the honours board).
// `matched` ({ year, name }) once the player has matched the card (round 6, the owner 2026-11-20): a gilt rule,
// MATCHED, the player's name in their own hand (ink, so the two signatures read as two people) and a gold star.
export function FramedCard({ champion, lang, className = "", compact = false, matched = null }) {
  return (
    // Placed by the caller when it says so (the champion's talk hangs it absolutely); a frame for its star otherwise.
    <div className={`${/\b(absolute|fixed)\b/.test(className) ? "" : "relative "}bg-[#6B4A2B] p-2 shadow-paper-lift ${className}`} data-testid="framed-card">
      <div className={compact ? "flex flex-col gap-0.5 bg-[#FFFBEA] px-2.5 py-2" : "flex flex-col gap-1 bg-[#FFFBEA] px-3 py-2.5"}>
        {!compact && <span className="font-mono text-[11px] font-bold tracking-widest">{t("chdCardOfficial", lang)}</span>}
        <span className={compact ? "font-news text-note font-extrabold italic leading-tight" : "font-news text-speech font-extrabold italic leading-tight"}>{shownTitle(bossNameOf(champion.province))}</span>
        {[
          ["chdCardPar", "5"],
          ["chdCardStrokes", String(champion.card)],
        ].map(([key, value]) => (
          <span key={key} className="flex items-center justify-between border-b border-[#C9B98F] font-mono text-xs font-bold">
            {t(key, lang)}
            <span className={compact ? "font-hand text-lg leading-tight text-pen" : "font-hand text-xl text-pen"}>{value}</span>
          </span>
        ))}
        <span className={compact ? "mt-0.5 font-hand text-lg leading-none text-pen" : "mt-1 font-hand text-xl leading-none text-pen"}>{tf("chdCardSigned", lang, { name: t(champion.name, lang), since: champion.since })}</span>
        {matched && (
          <>
            <span className="mt-1 border-t-[1.5px] pt-0.5 font-mono text-fine font-bold tracking-[0.1em] text-dim" style={{ borderColor: COLOR.giltRule }}>
              {t("chdCardMatched", lang)}
            </span>
            <span className={compact ? "font-hand text-name font-bold leading-none text-ink" : "font-hand text-head font-bold leading-none text-ink"}>{tf("chdCardSigned", lang, { name: matched.name, since: matched.year })}</span>
          </>
        )}
      </div>
      {matched && (
        <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" className="absolute -bottom-2 -right-2 rotate-12">
          <path d="M12 2l2.9 6.3 6.9.7-5.2 4.6 1.5 6.8L12 17l-6.1 3.4 1.5-6.8L2.2 9l6.9-.7z" fill={COLOR.gold} stroke={COLOR.goldLip} strokeWidth="1.2" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
}

// A word with a champion, in a walkable scene (town.overlay and district.overlay, which hand over the scene's errands).
export function ChampionTalk({ errands }) {
  const { lang } = useSettings();
  const wide = useWideScreen();
  const day = dayKey();
  const [talking, setTalking] = useState(null); // { champion, spot }

  useEffect(
    () =>
      onPlacedTap((id, source) => {
        if (source !== SOURCE) return;
        const champion = championOfPlaced(id);
        const entry = getPlaced().find((e) => e.source === SOURCE && e.id === id);
        if (!champion || !entry) return;
        reportFact("town.talked", { person: champion.key });
        setTalking({ champion, spot: entry.spot });
      }),
    []
  );
  // On a computer, walk up and frame them; the view is handed back on the way out, by any road.
  useEffect(() => {
    if (!talking || !wide || !errands) return undefined;
    errands.walkTo?.(talking.spot, { nudge: 1 })?.then?.(() => errands.frame?.(talking.spot, "photo"));
    return () => errands.frame?.(null);
  }, [talking, wide, errands]);

  if (!talking) return null;
  const { champion } = talking;
  const close = () => setTalking(null);
  const title = tf("chdChampTitle", lang, { name: t(champion.name, lang), since: champion.since });
  const line = <SceneLine line={{ who: champion.key }} text={t(quipOn(champion, day), lang)} lang={lang} />;

  if (wide) {
    return (
      <Dialog.Root open modal={false} onOpenChange={(next) => !next && close()}>
        <Dialog.Portal>
          <Dialog.Content data-testid="champion-talk" aria-describedby={undefined} onInteractOutside={(e) => e.preventDefault()} className="pointer-events-none fixed inset-0 z-dialog text-ink outline-none">
            <div className="pointer-events-auto absolute bottom-10 left-10 flex w-[560px] flex-col gap-3 rounded-sheet bg-paper p-6 shadow-sheet">
              <div className="flex items-start gap-3">
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="text-fine font-extrabold uppercase tracking-[0.1em] text-dim">{tf("chdChampOf", lang, { championship: shownTitle(bossNameOf(champion.province)), since: champion.since })}</span>
                  <Dialog.Title className="m-0 font-display text-title font-bold leading-[1.1]">{t(champion.name, lang)}</Dialog.Title>
                </span>
                <Dialog.Close aria-label={t("close", lang)} className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-white shadow-lip">
                  <X className="h-5 w-5" strokeWidth={2.8} />
                </Dialog.Close>
              </div>
              <p className="m-0 text-page font-bold leading-snug">{t(quipOn(champion, day), lang)}</p>
              <Dialog.Close data-autofocus className="btn btn-primary mb-1.5 self-start px-6">
                {t("chdChampGoodDay", lang)}
              </Dialog.Close>
            </div>
            <FramedCard champion={champion} lang={lang} className="pointer-events-auto absolute right-16 top-1/4 w-56 rotate-3" />
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }
  return (
    <Dialog.Root open onOpenChange={(next) => !next && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in" style={{ background: "rgba(31,27,77,0.55)" }} />
        <Dialog.Content data-testid="champion-talk" aria-describedby={undefined} className="fixed inset-x-0 bottom-0 z-dialog mx-auto flex max-w-[460px] flex-col gap-3 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] text-ink outline-none">
          <div className="flex items-center justify-between gap-3">
            <Dialog.Title className="rounded-full bg-paper px-4 py-2 font-display text-read font-bold shadow-lip">{title}</Dialog.Title>
            <Dialog.Close aria-label={t("close", lang)} className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-white shadow-lip">
              <X className="h-5 w-5" strokeWidth={2.8} />
            </Dialog.Close>
          </div>
          {line}
          <Dialog.Close data-autofocus className="btn btn-primary mb-1.5">
            {t("chdChampGoodDay", lang)}
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
