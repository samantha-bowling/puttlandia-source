// The Post Office's scroll (slot "post.letters"): Letters Patent for a fantasy companion, rolled and tied with silk,
// while one waits (milestone 6, step 6.10; the look the owner approved on 2026-11-16). Untying the ribbon unrolls the
// register's own paper (KindPaper, tier "fantasy"): its name, then it is found asleep in a teacup on the garden shelf.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { t } from "@/lib/i18n";
import { renderName } from "@/lib/names";
import { getSave } from "@/lib/player-store";
import { soundFX } from "@/lib/sound";
import { patentKinds } from "@/rpg/companions/patent";
import { KindPaper, useCompanionProgress } from "@/rpg/ui/Register";
import { useMinistryState } from "@/rpg/store";
import { appointmentWaiting } from "@/rpg/afterwards";
import { promotionWaiting } from "@/rpg/promotion";
import { cn } from "@/lib/utils";
import { useLeadKey } from "@/rpg/ui/lead-key";
import { COLOR, VAR } from "@/design/tokens";
import { pileIntoView } from "@/rpg/ui/pile";

export function PostOfficePatent({ onClose, lang }) {
  const state = useMinistryState();
  const navigate = useNavigate();
  const { progress } = useCompanionProgress(state);
  const kinds = patentKinds(state, progress);
  // The kind on the scroll, fixed when it is untied: once named, the household holds it, and the paper stays on its
  // issued page until its key.
  const [open, setOpen] = useState(null);
  // The Post Office's sheet may open scrolled down to the day's round: the scroll, and then its paper, bring themselves
  // into view, as the first thing in the pile.
  const top = useRef(null);
  const waiting = kinds.length > 0;
  // While its paper is open, the patent's key (the paper's own, always gold) comes first on the pile.
  const lead = useLeadKey("patent", open ? -Infinity : -1, waiting || Boolean(open));
  // The Crown's letters (milestone 4) sit above it on the pile: while one waits, the pile opens at them instead.
  const crown = appointmentWaiting(state) || Boolean(promotionWaiting(state));
  useEffect(() => {
    if (open || (waiting && !crown)) pileIntoView(top.current);
  }, [open, waiting, crown]);
  if (open) {
    return (
      <div ref={top} className="scroll-mt-4">
        <KindPaper
          tier="fantasy"
          kinds={[open]}
          state={state}
          seed={getSave()?.device || ""}
          progress={progress}
          household={renderName(getSave()?.name) || null}
          fromCrate
          onBack={() => setOpen(null)}
          onIssued={() => {
            setOpen(null);
            onClose?.();
            navigate({ to: "/home" });
          }}
          goKey="compPatentGo"
          overSheet
          lang={lang}
        />
      </div>
    );
  }
  if (!kinds.length) return null;
  return (
    <section ref={top} aria-label={t("compPatentHead", lang)} data-testid="post-patent" className="flex scroll-mt-4 flex-col gap-3">
      <p className="text-read font-extrabold leading-snug">{t("compPatentArrived", lang)}</p>
      <div className="flex flex-col items-center gap-2 rounded-card bg-tint-sand px-2 py-4">
        <RolledScroll label={t("compPatentRolled", lang)} />
        <p className="text-center font-news text-speech italic leading-snug">{t("compPatentRolled", lang)}</p>
      </div>
      <button
        type="button"
        data-autofocus={lead || undefined}
        onClick={() => {
          soundFX.playPaper("unroll");
          setOpen(kinds[0]);
        }}
        className={cn("btn", lead ? "btn-primary" : "btn-secondary")}
      >
        {t("compPatentKey", lang)}
      </button>
    </section>
  );
}

// The patent rolled: vellum between two end caps, ruled in gilt, tied with a lilac silk ribbon in a bow.
function RolledScroll({ label }) {
  return (
    <svg role="img" aria-label={label} width="260" height="104" viewBox="0 30 300 120" className="max-w-full">
      <ellipse cx="150" cy="104" rx="128" ry="10" style={{ fill: VAR.lip }} />
      <rect x="30" y="40" width="240" height="58" rx="10" fill="#FFF3C9" />
      <rect x="30" y="76" width="240" height="22" rx="8" fill="#F3DFA2" />
      <line x1="38" y1="47" x2="262" y2="47" stroke={COLOR.goldLip} strokeWidth="2" />
      <line x1="38" y1="91" x2="262" y2="91" stroke={COLOR.goldLip} strokeWidth="2" />
      <ellipse cx="30" cy="69" rx="11" ry="29" fill={COLOR.tint.butter} />
      <ellipse cx="30" cy="69" rx="5" ry="14" fill="#E7C66E" />
      <ellipse cx="270" cy="69" rx="11" ry="29" fill={COLOR.tint.butter} />
      <ellipse cx="270" cy="69" rx="5" ry="14" fill="#E7C66E" />
      <rect x="139" y="37" width="22" height="64" rx="3" fill="#9C7AE0" />
      <path d="M150 52 C 122 24, 104 40, 118 58 C 128 70, 142 62, 150 56 Z" fill="#B49BEB" />
      <path d="M150 52 C 178 24, 196 40, 182 58 C 172 70, 158 62, 150 56 Z" fill="#B49BEB" />
      <circle cx="150" cy="55" r="8" fill="#9C7AE0" />
      <path d="M146 60 L 132 96 L 140 92 L 144 100 Z" fill="#9C7AE0" />
      <path d="M154 60 L 168 96 L 160 92 L 156 100 Z" fill="#9C7AE0" />
    </svg>
  );
}
