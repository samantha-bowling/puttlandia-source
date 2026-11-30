import { Check } from "lucide-react";
import { Modal } from "@/components/game/ui";
import { CountBadge, IconTile } from "@/design/primitives";
import { DeskBoard, DeskPanel, useWideScreen } from "@/design/desk";
import { useLayoutEffect, useRef, useState } from "react";
import { TOWN_PLACES, greetingOn, hasGreeted, markGreeted } from "@/components/game/town-places";
import { Keeper } from "@/components/game/shop/parts";
import { SpeakingTurns, useTurns } from "@/lib/voices";
import { speakerName } from "@/dialogue/engine";
import { dayKey } from "@/lib/clock";
import { personByKey } from "@/people/registry";
import { TOWN } from "@/game/town-layout";
import { t } from "@/lib/i18n";
import { Slot, useSlot } from "@/lib/slots";
import { SpeakerPortrait } from "@/design/scene";

// Every business is met the same way (AGENTS.md): a dialog headed like a shop counter (the place's icon on its
// tint, what it is for, its name, a line in the town's voice), then one card saying where the player stands
// (Standing), one short gold button, anything else in white, and Close at the foot. Business draws the counter
// and the Close button, so a business only says what is behind it. An optional layer may play a scene at a business
// (slot "business.scene.town.<building id>"): while it does, the scene is the business's whole business, then Close.
//
// On a computer (the owner, 2026-11-16: the golf game's screens get the Ministry Permits treatment) a business is the
// place's own thing on the left (`object`: the scorecard, the ticket, the car) and the counter on the right, a paper
// panel with the same heading and keys and the close key in its corner. A business passes `object` only on a computer
// and keeps drawing it among its children on a phone, so the phone's order never changes. With no `object`, the
// place's icon stands in. `board`: the Gazette, which is read across a whole board instead. `subText`: the line under the
// name already in words (one with a date in it), in place of a key.
//
// While a scene plays (`SceneCounter`), the counter's heading gives the scene its room: on a phone one line says where
// the player is; on a computer the scene is a desk panel, the speaker's photograph beside it (the owner, 2026-11-19).
// `header`: "none" for a business whose content carries its own heading on a phone (the Gazette's masthead).
// `slip`: { text, voice } for a line an optional layer has the keeper say on the counter slip in place of the day's
// greeting (Ministry Permits' Courier with the day's round, mobile review R6), or null.
export function Business({ id, open, onClose, lang, compact = false, header = "full", sub, subText = null, object = null, board = null, slip = null, children }) {
  const place = TOWN_PLACES[id];
  const sceneSlot = `business.scene.town.${id}`;
  const scene = useSlot(sceneSlot).length > 0;
  const wide = useWideScreen();
  // A business opens on arrival, after the walk, so it has no button of its own to hand focus back to: closing it
  // left focus on the page. Its sign over the door takes it instead, so a keyboard player carries on from where
  // they went in (docs/milestones-review.md, K4). If the sign is not there to take it (off screen, or the player
  // has left the square), the dialog does as it always has.
  const backToSign = (event) => {
    const sign = document.querySelector(`[data-sign="${CSS.escape(`building:${id}`)}"]`);
    if (!sign || sign.disabled || getComputedStyle(sign).visibility === "hidden") return;
    event.preventDefault();
    sign.focus({ preventScroll: true });
  };
  const title = t(TOWN.buildings.find((entry) => entry.id === id).label, lang);
  const greeting = useGreeting(id, open, scene);
  // One queue for the visit, shared by both halves of a computer's panel, so nothing at the counter cuts anything off.
  const turns = useTurns(open);
  if (scene && wide) {
    return (
      <SceneCounter
        open={open}
        onClose={onClose}
        sceneSlot={sceneSlot}
        slotProps={{ building: id }}
        icon={place.icon}
        tint={place.tint}
        title={title}
        purpose={t(place.purpose, lang)}
        testid={`business-${id}`}
        onCloseAutoFocus={backToSign}
        lang={lang}
      />
    );
  }
  if (wide && board) {
    return (
      <DeskBoard open={open} onClose={onClose} title={title} titleShown={header !== "none"} lang={lang} testid={`business-${id}`} className="h-fit max-h-[92vh]" surfaceClassName="bg-news">
        {board}
      </DeskBoard>
    );
  }
  if (wide) {
    return (
      <DeskPanel
        open={open}
        onClose={onClose}
        title={title}
        lang={lang}
        testid={`business-${id}`}
        onCloseAutoFocus={backToSign}
        left={<SpeakingTurns queue={turns}>{object ?? <IconTile icon={place.icon} iconSize={72} size={16} tint={place.tint} className="h-48 w-48 rounded-sheet" />}</SpeakingTurns>}
        panel={
          <>
            <div className="flex min-h-12 items-center gap-3.5 pr-14">
              <IconTile icon={place.icon} iconSize={24} size={12} tint={place.tint} />
              <div className="flex min-w-0 flex-col gap-0.5">
                <p className="eyebrow">{t(place.purpose, lang)}</p>
                <h2 className="m-0 font-display text-title font-bold leading-[1.1]">{title}</h2>
              </div>
            </div>
            <p className="text-read font-bold leading-snug">{subText || t(sub || place.sub, lang)}</p>
            {/* An optional layer's own line for the place (slot "place.line.<id>": the Records Office's Clerk). */}
            <p className="-mt-2 text-note font-extrabold leading-snug text-pop-deep empty:hidden">
              <Slot name={`place.line.${id}`} lang={lang} />
            </p>
            {/* Everyone at the counter takes turns: business first, then the greeting if nobody has any. */}
            <SpeakingTurns queue={turns}>
              {slip ? <LayerSlip id={id} slip={slip} lang={lang} /> : greeting && <KeeperGreeting id={id} line={greeting} lang={lang} />}
              <div className="mt-2 flex flex-col gap-3">{children}</div>
            </SpeakingTurns>
          </>
        }
      />
    );
  }
  return (
    <Modal
      open={open}
      onOpenChange={onClose}
      icon={place.icon}
      tint={place.tint}
      eyebrow={t(place.purpose, lang)}
      title={title}
      subtitle={
        <>
          {subText || t(sub || place.sub, lang)}
          <span className="block font-extrabold text-pop-deep empty:hidden">
            <Slot name={`place.line.${id}`} lang={lang} />
          </span>
        </>
      }
      compact={compact}
      header={scene ? "strip" : header}
      onCloseAutoFocus={backToSign}
    >
      {/* One dialog whether or not a scene plays, so a scene starting or ending swaps what is in it, never the dialog. */}
      {scene ? (
        <Slot name={sceneSlot} building={id} onClose={onClose} lang={lang} />
      ) : (
        <SpeakingTurns queue={turns}>
          {slip ? <LayerSlip id={id} slip={slip} lang={lang} /> : greeting && <KeeperGreeting id={id} line={greeting} lang={lang} />}
          {object}
          {children}
        </SpeakingTurns>
      )}
      <CloseButton onClick={onClose} lang={lang} />
    </Modal>
  );
}

// A scene playing at a place on a computer (slot `sceneSlot`, given `slotProps`): Puttington's businesses and a
// district's. The scene is the visit's whole business, so it is a desk panel like the business's own (direction A, the
// owner, 2026-11-19; new finding 4): the speaker's photograph on the left, told by the scene who is speaking
// (`onSpeaker`), and the panel with the place's heading, the scene and its keys on the right. On a phone the place's
// own dialog keeps the scene, its heading one line (Modal's `header="strip"`, finding 9).
export function SceneCounter({ open, onClose, sceneSlot, slotProps, icon, tint, title, purpose, testid, onCloseAutoFocus, lang }) {
  const [speaker, setSpeaker] = useState(null);
  const stand = <IconTile icon={icon} iconSize={72} size={16} tint={tint} className="h-48 w-48 rounded-sheet" />;
  return (
    <DeskPanel
      open={open}
      onClose={onClose}
      title={title}
      lang={lang}
      testid={testid}
      onCloseAutoFocus={onCloseAutoFocus}
      left={<SpeakerPortrait body={speaker?.body} name={speaker?.name} place={title} stand={stand} faded={Boolean(speaker?.faded)} />}
      panel={
        <>
          <div className="flex min-h-12 items-center gap-3.5 pr-14">
            <IconTile icon={icon} iconSize={24} size={12} tint={tint} />
            <div className="flex min-w-0 flex-col gap-0.5">
              {purpose && <p className="eyebrow">{purpose}</p>}
              <h2 className="m-0 font-display text-title font-bold leading-[1.1]">{title}</h2>
            </div>
          </div>
          <div data-testid="scene-panel" className="flex flex-col gap-4">
            <Slot name={sceneSlot} {...slotProps} onClose={onClose} wide onSpeaker={setSpeaker} lang={lang} />
          </div>
          <CloseButton onClick={onClose} lang={lang} />
        </>
      }
    />
  );
}

// The keeper's greeting on offer as the business opens: today's line, unless it has been said today on this visit
// (town-places.js). Decided before the dialog paints and cleared as it closes, so a later opening never starts with
// an old one. Offered is not said: it is small talk, and gives way to anyone at the counter with business. Nor is it
// offered once a scene has played at this opening: the keeper does not say hello straight after the scene's "Done"
// (the merged tracks' review, 2026-11-19); it is still on offer the next time the business opens today.
function useGreeting(id, open, scene) {
  const [greeting, setGreeting] = useState(null);
  const hadScene = useRef(false);
  if (!open) hadScene.current = false;
  else if (scene) hadScene.current = true;
  const quiet = scene || hadScene.current;
  useLayoutEffect(() => {
    if (!open || quiet) return undefined;
    const day = dayKey();
    setGreeting(hasGreeted(id, day) ? null : greetingOn(id, day));
    return () => setGreeting(null);
  }, [id, open, quiet]);
  return quiet ? null : greeting;
}

// The keeper at the door, saying hello in their own voice (src/lib/voices.js), on the counter slip: small
// talk, so it waits for its turn and is only shown, and counted as said, when it takes it (owner, 2026-11-19: business
// before small talk). A greeting that gave way is still on offer the next time this business opens today.
function KeeperGreeting({ id, line, lang }) {
  const place = TOWN_PLACES[id];
  const key = `keeper:${id}`;
  const person = personByKey(key);
  const name = person ? speakerName(person, (k) => t(k, lang)) : t(place.purpose, lang);
  // Said already this visit (the panel redrawn as the window crosses to a phone's width, say): shown, not said again.
  const [said] = useState(() => hasGreeted(id, dayKey()));
  const onTurn = (turn) => {
    if (turn === "speaking" || turn === "done") markGreeted(id, dayKey());
  };
  return <Keeper text={t(line, lang)} voice={key} name={name} Icon={place.icon} tint={place.tint} smalltalk active={!said} onTurn={onTurn} lang={lang} />;
}

// A layer's line on the counter slip, in the keeper's place and voice: business, so it does not wait its turn as small
// talk does. The day's greeting stays on offer for the next visit.
function LayerSlip({ id, slip, lang }) {
  const place = TOWN_PLACES[id];
  return <Keeper text={slip.text} voice={slip.voice} Icon={place.icon} tint={place.tint} lang={lang} />;
}

// Where the player stands at a business: one card, a bold line and a dim one, with a tick when it is done and
// a count when something is waiting. Anything more (pips, today's event) goes inside it.
export function Standing({ title, line, done = false, badge = null, children }) {
  return (
    <div className="surface flex flex-col px-4 py-3 text-left">
      <span className="flex items-center gap-2">
        {done && <Check aria-hidden="true" size={18} strokeWidth={3.2} className="shrink-0 text-turf-dark" />}
        {badge !== null && (
          <CountBadge aria-hidden="true">{badge}</CountBadge>
        )}
        <span className="text-read font-extrabold leading-snug">{title}</span>
      </span>
      {line && <span className="text-note font-bold text-dim">{line}</span>}
      {children}
    </div>
  );
}

// Close, the quiet text key at the foot of a business. It stays for the whole of a layer's scene, under "Go on", on a
// phone and a computer alike (owner, 2026-11-20, decision 4 of the mobile review's close-out): leaving mid-scene is
// safe (the scene starts over next visit), and a phone has no other visible way out. This reverses mobile sweep #3,
// which hid it from the first tap until the visit's last beat.
export function CloseButton({ onClick, lang }) {
  return (
    <button type="button" onClick={onClick} className="btn btn-quiet">
      {t("close", lang)}
    </button>
  );
}
