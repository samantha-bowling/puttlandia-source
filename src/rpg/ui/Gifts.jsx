import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Gift, X } from "lucide-react";
import { DeskCard, useWideScreen } from "@/design/desk";
import { useDeviceReducedMotion } from "@/design/hooks";
import { sayInBubble } from "@/lib/bubble-say";
import { dayKey } from "@/lib/clock";
import { reportFact } from "@/lib/facts";
import { BUZZ, buzz } from "@/lib/haptics";
import { t, tf } from "@/lib/i18n";
import { withGiftGiven } from "@/lib/ministry-record";
import { renderName } from "@/lib/names";
import { useSave } from "@/lib/player-store";
import { useSettings } from "@/lib/settings";
import { soundFX } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { hasStory, markStory, memoriesOf, remember } from "@/rpg/ledger";
import { temperamentOf } from "@/people/temperament";
import { GIFTS, giftsHeld, givenToday, lovedTag, tastesOf, verdictOf } from "@/rpg/gifts";
import { isPlaying } from "@/rpg/runtime";
import { getState, updateState, useMinistryState } from "@/rpg/store";
import { TYPE } from "@/rpg/ui/Deliveries";
import LiveLandmark from "@/rpg/ui/LiveLandmark";
import { sayAloud } from "@/rpg/ui/Moments";
import { focusMain } from "@/rpg/ui/focus";
import { COLOR } from "@/design/tokens";

// Gifts (docs/design/m3a-ground.md 5.2, milestone 3 step 3.7; the canvas, GiftKey, GiftTray, GiftWrap, GiftLoved).
//
// At a speech bubble, a Give key with the person's name (slot "town.bubbleKeys", beside the Chat key). The gift tray,
// in kraft paper: what the player holds, as tiles; the chosen thing turns on a lit plinth. "Wrap it": the parcel on the
// plinth with its tag. "Hand it over": the tray closes back to the bubble, which says what they make of it. Once a day
// a person. On a computer the tray is a landscape card (docs/design/reconciliation.md C17): the plinth on the left,
// the tiles and the keys on the right.

const SEEN = "tip:gifts";
const WRAPPED = "wrapped-present-pile-b2ddd9";
const SWATCH = { tomato: "#E2475C", turnip: COLOR.tint.lilac, corn: "#FFD84D", strawberry: "#E2475C", sunflower: COLOR.gold, pumpkin: "#F08A2E", cupcake: "#F2A9C4", "toy-windmill": "#9EC5F0", "flamingo-float": "#F2A9C4", "moon-milk": "#F5EEDB" };
const KRAFT = { background: "linear-gradient(170deg, #D9B57A, #C89B5B)" };
const STAGE = "#2B2052";

// --- Who the tray is open for: null or { person, name } ---
let open = null;
const listeners = new Set();
function setOpen(next) {
  open = next;
  for (const listener of listeners) listener();
}
function useOpen() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => open,
    () => null
  );
}

const cap = (text) => (text ? text[0].toUpperCase() + text.slice(1) : text);
const itemWords = (id, lang) => t(`gift_${id}`, lang);

// What they say to a gift: by their temperament and the verdict. `Item` is the thing's name at the start of a line.
export function reactionLine(person, gift, verdict, lang) {
  let temper = "sunny";
  try {
    temper = temperamentOf(person);
  } catch {
    // An unknown person reads as sunny.
  }
  const T = temper[0].toUpperCase() + temper.slice(1);
  const V = verdict[0].toUpperCase() + verdict.slice(1);
  const item = itemWords(gift, lang);
  return tf(`gift${V}${T}`, lang, { item, Item: cap(item) });
}

// --- The Give key at a bubble ---
export function GiveKey({ person, speaker, lang }) {
  const state = useMinistryState();
  const tray = useOpen();
  if (!isPlaying(state) || tray || typeof person !== "string" || !person.includes(":")) return null;
  const held = giftsHeld(state);
  // Holding nothing: no key, except the very first time, so the player learns where gifts come from.
  const firstLook = !hasStory(state.ledger, SEEN);
  if ((!held.length && !firstLook) || givenToday(state, person, dayKey())) return null;
  return (
    <button
      type="button"
      data-testid="give-key"
      onClick={() => setOpen({ person, name: speaker })}
      className="pointer-events-auto flex min-h-12 w-full items-center gap-2.5 rounded-full bg-paper py-1 pl-4 pr-4 text-left text-speech font-extrabold shadow-lip ring-2 ring-ink"
    >
      <span className="min-w-0 flex-1 truncate">{tf("giftKey", lang, { name: speaker })}</span>
      <Gift aria-hidden="true" size={22} strokeWidth={2.4} className="shrink-0" />
    </button>
  );
}

// --- The tray ---
export function GiftHost() {
  const who = useOpen();
  const state = useMinistryState();
  if (!who || !isPlaying(state)) return null;
  return <GiftTray key={`${who.person}|${who.name}`} who={who} />;
}

function GiftTray({ who }) {
  const { lang, calmCamera } = useSettings();
  const reduced = useDeviceReducedMotion();
  const calm = Boolean(calmCamera) || reduced;
  const wide = useWideScreen();
  const state = useMinistryState();
  const save = useSave();
  const held = useMemo(() => giftsHeld(state), [state]);
  const [chosen, setChosen] = useState(held[0]?.id || null);
  const [wrapped, setWrapped] = useState(false);
  const first = !hasStory(state.ledger, SEEN);
  const from = save?.name ? renderName(save.name) : "";

  // Once wrapped, the wrap key is gone: focus moves to "Hand it over" rather than dropping to the page.
  const handRef = useRef(null);
  useEffect(() => {
    if (wrapped) handRef.current?.focus();
  }, [wrapped]);

  // Seen once: the tip and the empty tray are for the first time only.
  useEffect(() => {
    if (first) updateState((record) => ({ ...record, ledger: markStory(record.ledger, SEEN) }));
  }, [first]);

  const close = () => setOpen(null);
  const wrap = () => {
    setWrapped(true);
    soundFX.playPaper("rustle");
    if (!calm) setTimeout(() => soundFX.playPaper("bow"), 450);
    buzz(BUZZ.bow);
  };
  const hand = () => {
    const day = dayKey();
    const record = getState();
    if (!chosen || givenToday(record, who.person, day) || !giftsHeld(record).some((g) => g.id === chosen)) return close();
    const tastes = tastesOf(who.person, { day });
    const verdict = verdictOf(tastes, chosen);
    const loved = verdict === "loved" ? lovedTag(tastes, chosen) : null;
    let logged = false;
    updateState((current) => {
      let next = withGiftGiven(current, { day, person: who.person, gift: chosen });
      logged = next !== current && givenToday(next, who.person, day);
      if (!logged) return current;
      // The first time a love is found, the Census Book notes it in the margin (a memory of the tag), once a tag: a
      // memory a gift keeps no room from the person's other memories (the Ledger keeps eight).
      const known = memoriesOf(next.ledger, who.person).some((m) => m.quest === "gift:loved" && m.choice === loved);
      if (loved && !known) next = { ...next, ledger: remember(next.ledger, who.person, { day, quest: "gift:loved", choice: loved, at: Date.now() }) };
      return next;
    });
    // Filed only once the log holds the gift: a gift the record could not keep is not given (nor counted).
    if (!logged) return close();
    reportFact("item.given", { to: who.person, item: chosen, verdict });
    const line = reactionLine(who.person, chosen, verdict, lang);
    close();
    sayInBubble(who.person, line);
    sayAloud(`${who.name}: ${line}`);
  };

  const title = tf("giftTrayTitle", lang, { name: who.name });
  const gift = chosen ? GIFTS[chosen] : null;
  const plinth = (
    <Plinth key={wrapped ? "wrapped" : chosen} asset={wrapped ? WRAPPED : gift?.asset} params={wrapped ? null : gift?.params || null} loop={!wrapped} calm={calm} label={chosen ? [tf("giftPlinth", lang, { Item: cap(itemWords(chosen, lang)) }), wrapped ? tf("giftTagSaid", lang, { name: who.name, from }) : ""].filter(Boolean).join(". ") : ""} swatch={SWATCH[chosen]} wide={wide}>
      {wrapped && <Tag to={who.name} from={from} lang={lang} />}
    </Plinth>
  );
  const about = chosen && !wrapped && (
    <div className="flex min-w-0 flex-1 flex-col gap-1 text-paper">
      <span className="font-display text-[20px] font-bold leading-tight">{cap(itemWords(chosen, lang))}</span>
      <span className="text-note font-bold leading-snug">{t(`giftAbout_${chosen}`, lang)}</span>
    </div>
  );
  const tiles = held.length ? (
    <ul className={cn("m-0 grid list-none gap-2 p-0", wide ? "grid-cols-2" : "grid-cols-3")} data-testid="gift-tiles">
      {held.map(({ id, n }) => (
        <li key={id}>
          <button
            type="button"
            aria-pressed={chosen === id}
            aria-label={tf("giftHeld", lang, { item: cap(itemWords(id, lang)), n })}
            onClick={() => setChosen(id)}
            className={cn("flex min-h-[72px] w-full items-center gap-1.5 rounded-xl border-[3px] bg-white p-1.5 text-left text-ink", chosen === id ? "border-ink" : "border-transparent")}
            style={{ boxShadow: "0 4px 0 #A98652" }}
          >
            <span aria-hidden="true" className="h-7 w-7 flex-none rounded-md" style={{ background: SWATCH[id] || "#FFF8E7" }} />
            <span lang={lang} className="min-w-0 hyphens-auto break-words text-note font-extrabold leading-tight">
              {cap(itemWords(id, lang))}
              <span className="block text-fine" style={{ ...TYPE, color: "#6B4A2B" }}>
                {tf("giftCount", lang, { n })}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  ) : (
    <p className="m-0 rounded-card bg-paper/85 px-3 py-2.5 text-read font-bold leading-snug text-ink">{t("giftTrayEmpty", lang)}</p>
  );
  const tip = first && held.length > 0 && <p className="m-0 font-hand text-head font-bold leading-tight text-pen">{t("giftTip", lang)}</p>;
  const keys = wrapped ? (
    <div className="mt-auto grid gap-2">
      <p className="m-0 text-center text-note font-bold leading-snug" style={{ color: "#2B1E08" }}>
        {t("giftWrapLine", lang)}
      </p>
      <button type="button" ref={handRef} data-autofocus onClick={hand} className="btn btn-primary w-full" data-testid="gift-hand">
        {t("giftHand", lang)}
      </button>
      <button type="button" onClick={() => setWrapped(false)} className="min-h-11 font-display text-label font-bold text-ink">
        {t("giftOther", lang)}
      </button>
    </div>
  ) : (
    <div className="mt-auto">
      {held.length > 0 ? (
        <button type="button" data-autofocus onClick={wrap} disabled={!chosen} className="btn btn-primary w-full" data-testid="gift-wrap">
          {t("giftWrap", lang)}
        </button>
      ) : (
        <button type="button" data-autofocus onClick={close} className="btn btn-primary w-full">
          {t("close", lang)}
        </button>
      )}
    </div>
  );
  const heading = <span className="min-w-0 flex-1 font-display text-head font-bold leading-tight text-ink">{wrapped ? tf("giftWrapped", lang, { Item: cap(itemWords(chosen, lang)) }) : title}</span>;

  if (wide) {
    return (
      <DeskCard
        title={title}
        onClose={close}
        lang={lang}
        testid="gift-tray"
        surfaceStyle={{ ...KRAFT, borderRadius: 24, boxShadow: "0 14px 30px rgba(15,12,40,0.45)" }}
        left={<div className="flex h-full flex-col items-center justify-center gap-3">{held.length ? plinth : null}{about && <div className="rounded-2xl p-3" style={{ background: STAGE }}>{about}</div>}</div>}
        right={
          <div className="flex h-full min-h-[380px] flex-col gap-3">
            <div className="flex items-center gap-2 pr-12">{heading}</div>
            {tip}
            {!wrapped && tiles}
            {keys}
          </div>
        }
      />
    );
  }
  return (
    <Dialog.Root open onOpenChange={(next) => !next && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in bg-scrim" />
        <Dialog.Content aria-describedby={undefined} onOpenAutoFocus={focusMain} data-testid="gift-tray" className="fixed inset-x-0 bottom-0 z-dialog mx-auto flex max-h-[86dvh] max-w-[560px] flex-col gap-2.5 overflow-y-auto rounded-t-[28px] px-4 pb-5 pt-4 outline-none" style={{ ...KRAFT, boxShadow: "0 -6px 24px rgba(31,27,77,0.3)" }}>
          <div className="flex items-center gap-2.5">
            <Dialog.Title asChild>{heading}</Dialog.Title>
            <Dialog.Close aria-label={t("close", lang)} className="flex h-11 w-11 flex-none items-center justify-center rounded-full bg-paper">
              <X aria-hidden="true" size={20} strokeWidth={3} />
            </Dialog.Close>
          </div>
          {tip}
          {held.length > 0 &&
            (wrapped ? (
              <div className="flex justify-center rounded-control pt-2" style={{ background: STAGE }}>
                {plinth}
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-2xl py-1 pl-1 pr-3" style={{ background: STAGE }}>
                {plinth}
                {about}
              </div>
            ))}
          {!wrapped && tiles}
          {keys}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// The lit plinth: a spotlight, the plinth's top, and the thing turning on it (a block of its colour until the model
// arrives, or for good without one). Decorative; `label` says what is on it.
function Plinth({ asset, params = null, loop, calm, label, swatch, wide, children }) {
  const big = !loop || wide;
  const w = big ? 300 : 190;
  const h = big ? 230 : 150;
  return (
    <div role="img" aria-label={label} className="relative flex-none" style={{ width: w, height: h }} data-testid="gift-plinth">
      <span aria-hidden="true" className="absolute top-0" style={{ left: w / 2 - 70, width: 140, height: h - 20, background: "rgba(255,248,231,0.22)", clipPath: "polygon(35% 0, 65% 0, 100% 100%, 0 100%)" }} />
      <span aria-hidden="true" className="absolute bottom-1.5 rounded-[50%]" style={{ left: w / 2 - 90, width: 180, height: 34, background: COLOR.tint.butter, boxShadow: `0 6px 0 ${COLOR.goldLip}` }} />
      {asset && (
        <span className="absolute bottom-6 left-1/2 -translate-x-1/2">
          <LiveLandmark asset={asset} params={params} width={w - 40} height={h - 30} calm={calm} loop={loop} fallback={<span className="block h-12 w-12 rounded-lg" style={{ background: swatch || "#FFF8E7", boxShadow: "inset -4px -6px 0 rgba(31,27,77,0.15)" }} />} />
        </span>
      )}
      {children}
    </div>
  );
}

// The tag on the parcel, in the player's hand.
function Tag({ to, from, lang }) {
  return (
    <div aria-hidden="true" className="absolute right-1 top-[46%] w-[136px] rotate-[8deg] rounded-[4px_14px_14px_4px] p-2" style={{ background: "#F7E6B8", boxShadow: "0 4px 8px rgba(0,0,0,0.3)" }} data-testid="gift-tag">
      <p aria-hidden="true" className="m-0 ml-2.5 font-hand text-[20px] font-bold leading-[1.05] text-pen">
        {t("giftTagTo", lang)} {to}
        <br />
        {t("giftTagFrom", lang)} {from}
      </p>
    </div>
  );
}
