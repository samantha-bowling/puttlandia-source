import { useEffect, useId, useLayoutEffect, useMemo, useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { t, tf } from "@/lib/i18n";
import { getSave } from "@/lib/player-store";
import { Slot } from "@/lib/slots";
import { cn } from "@/lib/utils";
import { dayKey } from "@/lib/clock";
import { Crest } from "@/components/game/post/paper";
import { CountBadge } from "@/design/primitives";
import { useWideScreen } from "@/design/desk";
import { postcardsOn } from "@/rpg/delegate-postcards";
import { useMinistryState } from "@/rpg/store";
import { isPlaying } from "@/rpg/runtime";
import { appointmentWaiting } from "@/rpg/afterwards";
import { promotionWaiting } from "@/rpg/promotion";
import { questLetters } from "@/rpg/quests/runtime";
import { patentKinds } from "@/rpg/companions/patent";
import { pouchCards } from "@/rpg/pastimes/views";
import { roundOf } from "@/rpg/pastimes/deliveries";
import { unreadLetters } from "@/rpg/letters";
import { useLetters } from "@/rpg/ui/Docket";
import { useCompanionProgress } from "@/rpg/ui/Register";
import { useCourierOffer, useSettleOldRound } from "@/rpg/ui/Deliveries";
import { useViewAsk } from "@/rpg/ui/Views";
import { LeadProvider, createLead, useAnyLead } from "@/rpg/ui/lead-key";

// The Ministry's post at the Post Office, for a player who has taken the Ministry up (slot "post.letters"; mobile review
// R6, the owner, 2026-11-20): one manila fold under the counter slip, so golf's own keys stay in reach. Closed, it says
// what is in it and how much is new; opened, the pile in its order (slot "post.ministry": the Crown's letters, the
// pigeonholes, the patent, the Docket and letters, the round, the views, the favours). One gold key at a time: while it
// is open and something in it has a main action, the first on the pile has the gold (src/rpg/ui/lead-key.js) and golf's
// "Open the post" draws white (`onGold`). It opens by itself while a letter from the Crown waits (the owner's call). The
// Courier says the round's line on the counter slip while one is on offer, in place of the keeper's greeting.

const claimedIn = (save) => (key) => Object.hasOwn(save?.claimed || {}, key);

// What is in the fold, in words, and how much of it is new. PURE apart from the hooks' values handed in.
export function foldSummary({ crown, parts, postcards = 0, patent, round, letters, views, viewAsk = false }) {
  const items = [];
  let fresh = 0;
  if (crown) {
    items.push({ key: "postFoldCrown" });
    fresh += 1;
  }
  if (parts > 0) {
    items.push({ key: "postFoldParts" });
    fresh += parts;
  }
  // Named, not counted new: a delegate's postcard stays on the pile the rest of the month, with nothing to mark it read.
  if (postcards > 0) items.push({ key: "postFoldPostcard" });
  if (patent) {
    items.push({ key: "postFoldPatent" });
    fresh += 1;
  }
  if (round === "offer") {
    items.push({ key: "postFoldRound" });
    fresh += 1;
  } else if (round === "out") items.push({ key: "postFoldRoundOut" });
  if (letters > 0) {
    items.push({ key: letters === 1 ? "postFoldLetter" : "postFoldLetters", n: letters });
    fresh += letters;
  }
  if (viewAsk) {
    items.push({ key: "postFoldView" });
    fresh += 1;
  }
  if (views > 0) {
    items.push({ key: "postFoldViews", n: views });
    fresh += 1;
  }
  items.push({ key: "postFoldDocket" });
  return { items, fresh };
}

export function PostOfficeFold({ onClose, onGo, onGold, onSlip, lang }) {
  const state = useMinistryState();
  const today = dayKey();
  const letters = useLetters();
  const { progress } = useCompanionProgress(state);
  const courier = useCourierOffer(lang);
  // Run here, not in the pile, so they happen whenever the Post Office opens, fold closed or not: yesterday's round
  // settled and paid, and Gill met.
  const settled = useSettleOldRound(lang);
  const viewAsk = useViewAsk();
  const wide = useWideScreen();
  const save = getSave();
  const crown = appointmentWaiting(state) || Boolean(promotionWaiting(state, { claimed: claimedIn(save) }));
  const summary = foldSummary({
    crown,
    // On a computer the pigeonhole post and the delegates' postcards lie on the counter, not in the fold.
    parts: wide ? 0 : questLetters(state).filter((item) => item.open).length,
    postcards: wide || !isPlaying(state) ? 0 : postcardsOn(today).length,
    viewAsk,
    patent: patentKinds(state, progress).length > 0,
    round: courier ? "offer" : roundOf(state, today) ? "out" : null,
    letters: unreadLetters(letters),
    views: pouchCards(state, save?.device || "").here.length,
  });
  const [open, setOpen] = useState(crown);
  useEffect(() => {
    if (crown) setOpen(true);
  }, [crown]);
  const store = useMemo(createLead, []);
  const anyLead = useAnyLead(store);
  // Layout effects, so the counter is right before it is first painted (no frame of two gold keys, or of the greeting).
  useLayoutEffect(() => {
    onGold?.(open && anyLead);
  }, [open, anyLead, onGold]);
  useLayoutEffect(() => () => onGold?.(false), [onGold]);
  // The Courier's line goes on the Post Office's own counter slip, in place of the greeting (Business's `slip`).
  useLayoutEffect(() => {
    onSlip?.(courier ? { text: courier, voice: "keeper:post" } : null);
  }, [courier, onSlip]);
  useLayoutEffect(() => () => onSlip?.(null), [onSlip]);
  const bodyId = useId();
  const words = summary.items.map((item, i) => {
    const said = tf(item.key, lang, { n: item.n });
    return i === 0 ? said.charAt(0).toUpperCase() + said.slice(1) : said;
  });
  return (
    <div className="flex flex-col gap-2.5" data-testid="post-fold">
      {settled && <p className="rounded-tile bg-white px-3.5 py-2.5 text-note font-bold leading-snug shadow-lip">{settled}</p>}
      <div className={cn("post-fold rounded-control bg-manila text-manila-ink shadow-[0_3px_0_rgb(var(--pl-manila-ink)/0.35)]", open && "pb-3")}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? bodyId : undefined}
          data-testid="post-fold-key"
          onClick={() => setOpen((was) => !was)}
          className="relative flex min-h-16 w-full items-center gap-3 rounded-control px-3.5 py-3 text-left"
        >
          <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-tile bg-tint-butter text-ink">
            <Crest />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-read font-extrabold leading-tight">{t("postFoldTitle", lang)}</span>
            <span className="text-note font-bold leading-snug">{open ? t("postFoldHide", lang) : words.join(t("postFoldJoin", lang))}</span>
          </span>
          {open ? <ChevronUp aria-hidden="true" size={20} strokeWidth={2.6} className="shrink-0" /> : <ChevronDown aria-hidden="true" size={20} strokeWidth={2.6} className="shrink-0" />}
          {!open && summary.fresh > 0 && (
            <>
              <span className="sr-only">{tf("postFoldNew", lang, { n: summary.fresh })}</span>
              <CountBadge aria-hidden="true" className="absolute -right-1.5 -top-2 ring-[3px] ring-white">
                {summary.fresh}
              </CountBadge>
            </>
          )}
        </button>
        {open && (
          <LeadProvider store={store}>
            <div id={bodyId} className="flex flex-col gap-3 px-1.5 text-ink">
              <Slot name="post.ministry" onClose={onClose} onGo={onGo} lang={lang} />
            </div>
          </LeadProvider>
        )}
      </div>
    </div>
  );
}
