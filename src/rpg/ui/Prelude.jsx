import { useEffect, useState, useSyncExternalStore } from "react";
import { useNavigate } from "@tanstack/react-router";
import { t, tf } from "@/lib/i18n";
import { dayKey } from "@/lib/clock";
import { cn } from "@/lib/utils";
import { VAR } from "@/design/tokens";
import { delegateOf, preludeFavour, preludeLines, preludeOn } from "@/rpg/compendium/prelude";
import { favoursOf, favoursOpen, isDone, isMet } from "@/rpg/pastimes/favours";
import { isProvinceOpen } from "@/rpg/quests/runtime";
import { personName } from "@/rpg/quests/index";
import { isPlaying } from "@/rpg/runtime";
import { useMinistryState } from "@/rpg/store";
import { openAlmanac, useProvince } from "@/rpg/ui/Almanac";
import { handFavourOver, offerFavour } from "@/rpg/ui/Favours";
import { SceneLine } from "@/rpg/ui/Scene";

// A latecomer's prelude at the Legation (docs/design/m7-compendium.md 4.9, B23; the canvas, row 8): every arrived
// province's row on main's list carries its delegate (slot "world.legation.row"), and a latecomer can have a word,
// played as the gatehouse's scene (slot "business.scene.world.legation", filled by mount.js while a word is had): a
// few lines about home, then one favour in Puttington, done for love. The chapter waits; nothing expires.

// Which province's delegate the player is having a word with, or null.
let talking = null;
const listeners = new Set();
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const talkingTo = () => talking;
export const onTalking = subscribe;
function setTalking(next) {
  talking = next;
  listeners.forEach((fn) => fn());
}
export const haveAWord = (province) => setTalking(province);
export const stopTalking = () => setTalking(null);

// Where the prelude stands for this player: "none" (nothing to say), "offer" (a word to have, the favour not taken),
// "pinned", "met" (ready to hand back), "done", or "open" (the province is open now, its part not begun).
export function preludeStage(state, province, { today = dayKey(), open = isProvinceOpen(province) } = {}) {
  const favour = preludeFavour(province);
  if (!favour || !isPlaying(state)) return "none";
  const done = isDone(state, favour.id);
  if (open) return done && !state.quests?.[`chapter-${province}`] ? "open" : "none";
  if (!preludeOn(province, today, { open })) return "none";
  if (done) return "done";
  const pinned = favoursOf(state).pinned.find((p) => p.id === favour.id);
  if (pinned) return isMet(state, pinned, today) ? "met" : "pinned";
  return favoursOpen(state, today) ? "offer" : "none";
}

// The delegate inside an arrived province's row at the Legation (slot "world.legation.row", given the `province`).
export function LegationRowDelegate({ province, lang }) {
  const state = useMinistryState();
  const navigate = useNavigate();
  const shown = useProvince(province);
  const delegate = delegateOf(province);
  if (!isPlaying(state) || !delegate || !shown) return null;
  const stage = preludeStage(state, province);
  const open = isProvinceOpen(province);
  return (
    <div className="flex flex-col gap-2 border-t border-dashed pt-2.5" style={{ borderColor: VAR.lip }} data-testid="legation-row-delegate">
      <span className="flex flex-col gap-0.5">
        <span className="font-display text-label font-bold">{tf("prlDelegateOf", lang, { name: personName(delegate, lang), province: shown.name })}</span>
        {!open && (
          <span className="text-note font-bold leading-snug text-ink" data-testid="delegate-far">
            {tf("chdLegationFar", lang, { province: shown.name })}
          </span>
        )}
        {stage === "open" && (
          <span className="text-note font-bold leading-snug text-ink" data-testid="prelude-open">
            {tf("prlOpenBody", lang, { province: shown.name })}
          </span>
        )}
      </span>
      <div className="flex items-center gap-2.5">
        {stage === "open" ? (
          <button type="button" onClick={() => navigate({ to: "/town" })} className="btn btn-primary flex-1">
            {t("prlToTown", lang)}
          </button>
        ) : (
          stage !== "none" && (
            <button type="button" data-testid="prelude-word" onClick={() => haveAWord(province)} className="btn btn-primary flex-1">
              {t("prlHaveWord", lang)}
            </button>
          )
        )}
        <button
          type="button"
          onClick={() => openAlmanac(province)}
          aria-label={tf("provAlmanackOf", lang, { province: shown.name })}
          className="inline-flex h-11 shrink-0 items-center rounded-full px-3 text-note font-extrabold text-ink"
          style={{ background: VAR.news, boxShadow: "0 3px 0 #D8CCAA" }}
        >
          {t("provAlmanack", lang)}
        </button>
      </div>
    </div>
  );
}

// The word itself, as the gatehouse's scene: hello, home, why not yet, the narrator, then the favour as it stands.
// One line at a time ("Go on"), as a scene card plays, so no two voices speak at once.
export function PreludeScene({ onClose, lang }) {
  const province = useSyncExternalStore(subscribe, talkingTo, talkingTo);
  const state = useMinistryState();
  const shown = useProvince(province);
  const [said, setSaid] = useState(1);
  // Closing the Legation (its Close, or Escape) ends the word, so it never opens on it next time.
  useEffect(() => () => stopTalking(), []);
  useEffect(() => setSaid(1), [province]);
  const favour = province ? preludeFavour(province) : null;
  if (!province || !favour || !shown) return null;
  const stage = preludeStage(state, province);
  const who = favour.person;
  const friend = personName(favour.ask.person, lang);
  const say = (key) => tf(key, lang, { province: shown.name, friend });
  const lines = preludeLines(province);
  const script =
    stage === "done"
      ? [{ who, key: favour.thanks }, { who: "narrator", key: "prlWaits" }]
      : [{ who, key: lines.hello }, ...(lines.home ? [{ who, key: lines.home }] : []), { who, key: lines.far }, { who: "narrator", key: lines.narrator }];
  const all = said >= script.length;
  // Leaving the word keeps the Legation open (its list again); asking or handing back closes it for the favour's card.
  const leave = () => stopTalking();
  const toCard = (fn) => {
    stopTalking();
    onClose?.();
    fn();
  };
  return (
    <section data-testid="prelude" aria-live="polite" className="flex flex-col gap-3">
      {script.slice(0, said).map((line) => (
        <SceneLine key={line.key} line={line} text={say(line.key)} lang={lang} />
      ))}
      {all && stage === "done" && <p className="m-0 text-speech font-extrabold text-turf-dark">{t("favLove", lang)}</p>}
      {all && stage === "pinned" && (
        <p className="m-0 text-read font-bold leading-snug" data-testid="prelude-pinned">
          {tf("prlPinned", lang, { friend })}
        </p>
      )}
      <div className="flex flex-col gap-2.5">
        {!all ? (
          <button type="button" data-autofocus onClick={() => setSaid((n) => n + 1)} className="btn btn-primary mb-1.5">
            {t("sceneGoOn", lang)}
          </button>
        ) : (
          <>
            {stage === "offer" && (
              <button type="button" data-autofocus data-testid="prelude-ask" onClick={() => toCard(() => offerFavour(favour.id))} className="btn btn-primary mb-1.5">
                {t("prlAsk", lang)}
              </button>
            )}
            {stage === "met" && (
              <button type="button" data-autofocus data-testid="prelude-hand" onClick={() => toCard(() => handFavourOver(favour.id))} className="btn btn-primary mb-1.5">
                {tf("prlHandBack", lang, { friend })}
              </button>
            )}
            <button type="button" data-autofocus={stage === "offer" || stage === "met" ? undefined : true} onClick={leave} className={cn("btn mb-1", stage === "offer" || stage === "met" ? "btn-secondary" : "btn-primary")}>
              {t("prlLeave", lang)}
            </button>
          </>
        )}
      </div>
    </section>
  );
}
