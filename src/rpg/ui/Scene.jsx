import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { dayKey } from "@/lib/clock";
import { reportFact } from "@/lib/facts";
import { getSave } from "@/lib/player-store";
import { holdVisit, parkVisit, peekParked, takeParked } from "@/lib/scene-visit";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { useSpokenLine } from "@/lib/voices";
import { CounterSlip } from "@/design/scene";
import { MINISTRY_NAMES, SPEAKERS } from "@/rpg/quests/data";
import { championByKey } from "@/rpg/champion-people";
import { photoOf } from "@/rpg/portraits";
import { hasStory } from "@/rpg/ledger";
import { resolveLines, sceneAt } from "@/rpg/quests/engine";
import { defsFor, personName, personOf, questLine } from "@/rpg/quests/index";
import { hasGrown, questChoice, questSeen } from "@/rpg/quests/runtime";
import { updateState, useMinistryState } from "@/rpg/store";
import { announce } from "@/rpg/ui/announce";
import { feudChoice } from "@/rpg/volume-one";
import { Photograph, pictureOf } from "@/rpg/ui/Photograph";
import { slipForEvents } from "@/rpg/ui/StoryDrive";

// Scenes (docs/rpg-design.md 9.4, 10.3): a quest's lines played on a card at a counter, one tap a line, until the
// conversation screen is built (section 19). The card sits at the top of a business's dialog (slot "business.scene")
// in Puttington or a district. A narrator's line is set on paper, in print; a person's has their face and name.

// A speaker's name: the Ministry's own name for them (the Records Office keeper is the Clerk), a speaker of the
// Ministry's (Inspector Fold), or the person's title.
export function speakerName(who, lang) {
  if (SPEAKERS[who]) return t(SPEAKERS[who].name, lang);
  // A founding champion (milestone 7): one of the layer's own people.
  if (championByKey(who)) return t(championByKey(who).name, lang);
  if (MINISTRY_NAMES[who]) return t(MINISTRY_NAMES[who], lang);
  return personName(who, lang);
}

// A speaker's Polyfork citizen, for their photograph: a Ministry speaker's body, a founding champion's, or the
// person's own; null for the narrator and for a speaker with no figure yet.
export function bodyOf(who) {
  if (!who || who === "narrator") return null;
  if (SPEAKERS[who]) return SPEAKERS[who].body || null;
  const champ = championByKey(who);
  if (champ) return champ.body || null;
  return personOf(who)?.id || null;
}

// Whose voice a scene's speaker has (src/lib/voices.js, docs/voices.md): the stranger is Peregrine before he is
// named, one man with one voice; Inspector Fold speaks in the Ministry's even register, as the Clerk does. The narrator
// is print and never speaks.
export function voiceOfSpeaker(who) {
  if (!who || who === "narrator") return { key: null, register: null };
  if (who === "stranger") return { key: "peregrine", register: null };
  if (who === "fold") return { key: "fold", register: "ministry" };
  return { key: who, register: null };
}

// One line on the card. A person's line is said in their voice, its words typing in step (whole at once with reduced
// motion; a tap on their words hushes the voice and the words go on), on the counter slip (src/design/scene.jsx).
// `photo` false: their photograph stands beside the panel (a computer); `large`: the words a size up.
export function SceneLine({ line, text, lang, photo = true, large = false }) {
  const { key, register } = voiceOfSpeaker(line.who);
  // The line is known by who says it and its words, not by the object passed (some callers make a new one each render).
  const spoken = useSpokenLine(text, key, { register, say: `${line.who}|${line.key || ""}` });
  if (line.who === "narrator") {
    return <p className={cn("-rotate-1 rounded-paper bg-letter px-4 py-3 font-news italic leading-snug text-ink shadow-paper", large ? "text-name" : "text-speech")}>{text}</p>;
  }
  return <CounterSlip data-testid="speaker-slip" body={photoOf(line.who)} name={speakerName(line.who, lang)} text={text} shown={spoken.shown} onHush={spoken.hush} photo={photo} large={large} />;
}

// Who speaks the line shown, for the panel's photograph on a computer (`onSpeaker`, from the business): their key,
// their name in words and their figure.
// `faded`: the photograph kept up through a narrator's line (below).
function useSpeaker(onSpeaker, who, lang, faded = false) {
  // Before the first paint, so a computer never shows the place's tile for a frame before the speaker.
  useLayoutEffect(() => {
    if (!onSpeaker) return undefined;
    onSpeaker(who && who !== "narrator" ? { who, name: speakerName(who, lang), body: photoOf(who), faded } : null);
    return undefined;
  }, [onSpeaker, who, lang, faded]);
  useEffect(() => () => onSpeaker?.(null), [onSpeaker]);
}

// The scene slot a card plays in (src/rpg/mount.js scenesOf), or a name of its own for a story place or the cottage.
// `slotted`: drawn in a business's slot (it is handed the business's onClose); the cottage's card is not.
export const sceneSlotOf = ({ building = null, district = null, spot = null, slotted = true }) =>
  spot ? `spot.${district || ""}.${spot}` : slotted ? `business.scene.${district || "town"}.${building}` : `card.${district || "town"}.${building}`;

// Whose photograph stands beside a line: its speaker; for a narrator's line, the last person to speak before it, or failing
// that the first to speak after it; null when nobody in the lines speaks. PURE.
export function picturedSpeaker(lines, at) {
  const who = (i) => lines[i]?.who;
  if (who(at) && who(at) !== "narrator") return who(at);
  for (let i = at - 1; i >= 0; i--) if (who(i) && who(i) !== "narrator") return who(i);
  for (let i = at + 1; i < lines.length; i++) if (who(i) && who(i) !== "narrator") return who(i);
  return null;
}

// The card, for whichever scene is playing at this building (or district building).
// On a computer (`wide`, the owner 2026-11-19, direction A) the business draws the speaker's photograph beside its panel,
// told who is speaking through `onSpeaker`, so the slip here leaves its own photograph off and its words go a size up.
//
// One visit can hold several scenes in a row (the prologue's three at the Records Office, a reply and then the next
// scene): "Go on" until the visit's last beat, and "Done" only there (mobile sweep #3). From the player's first tap the
// card holds its place (src/lib/scene-visit.js): the business keeps the scene in its slot while a reply plays after the
// step has moved on (Close stays: owner, 2026-11-20, decision 4). If the card is taken down and drawn again in another
// dialog mid-visit (a window crossing to a computer's width, an iPad turned), it carries on where it was (parkVisit).
export function SceneCard({ building = null, district = null, spot = null, wide = false, onSpeaker = null, onClose, lang }) {
  const state = useMinistryState();
  const day = dayKey();
  const defs = useMemo(() => defsFor(state.quests, day), [state.quests, day]);
  // Lines chosen by a story mark (milestone 7) read the player's own story; by a plant grown (milestone 8), the garden.
  const story = useMemo(() => (mark) => hasStory(state.ledger, mark), [state.ledger]);
  const grown = useMemo(() => (plant) => hasGrown(state, plant), [state]);
  const scene = useMemo(() => sceneAt(state.quests, defs, { building, district, spot }, { story, grown }), [state.quests, defs, building, district, spot, story, grown]);
  const slot = sceneSlotOf({ building, district, spot, slotted: typeof onClose === "function" });
  // Where the player is in the scene: the line shown, and once a choice is made, the reply and the lines after it. A
  // card drawn again mid-visit (its dialog redrawn) starts from what the one before it left (parkVisit).
  const [left] = useState(() => peekParked(slot));
  const [at, setAt] = useState(() => left?.at || { id: null, line: 0, reply: null });
  const [reply, setReply] = useState(() => left?.reply || null); // { lines, line } after a choice, kept when the step has moved on
  const [started, setStarted] = useState(() => Boolean(left?.started));
  // The line whose picture has been turned over ("<scene>|<line>"), if any.
  const [turned, setTurned] = useState(null);
  const sceneId = scene ? `${scene.quest}|${scene.step}` : null;
  const line = at.id === sceneId ? at.line : 0;
  const lines = reply ? reply.lines : scene ? scene.lines : [];
  const at_ = reply ? reply.line : Math.min(line, Math.max(0, lines.length - 1));
  const speaking = lines[at_]?.who || null;
  // A narrator's line has no photograph of its own (the owner, 2026-11-23): whoever spoke last stays up, faded; before
  // anyone has spoken, whoever speaks first. Only a scene with nobody in it at all shows the place's tile.
  const pictured = picturedSpeaker(lines, at_);
  useSpeaker(wide ? onSpeaker : null, pictured, lang, pictured !== speaking);

  // Held from the first tap, before the step moves, so the slot is still filled when the state changes under it.
  const hold = useRef(null);
  // Taken back from the card before this one, before anything could let it go. Its progress was read as this card
  // was first drawn (peekParked) when the old card had already gone (a dialog's portal draws a render later); when both
  // change in one commit, the old card parks only now, so the progress is applied here as well.
  const restoring = useRef(false);
  useLayoutEffect(() => {
    const parked = takeParked(slot);
    if (!parked) return;
    if (hold.current) {
      parked.release?.();
      return;
    }
    hold.current = parked.release;
    const progress = parked.progress || {};
    if (progress.reply || progress.started) restoring.current = true;
    if (progress.at) setAt(progress.at);
    setReply(progress.reply || null);
    setStarted(Boolean(progress.started));
    // Once, as the card is drawn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const grab = () => {
    if (!hold.current) hold.current = holdVisit(slot);
    setStarted(true);
  };
  const running = Boolean(reply) || (started && Boolean(scene));
  useEffect(() => {
    if (running) {
      restoring.current = false;
      return;
    }
    // A visit being taken back from a parked card is running as of the next render: keep its hold this once (the
    // next run, with the progress applied, decides).
    if (restoring.current) {
      restoring.current = false;
      return;
    }
    hold.current?.();
    hold.current = null;
    if (started) setStarted(false);
  }, [running, started]);
  // Taken down mid-visit: where it was, and the hold, are left for a moment for a card drawn again (parkVisit); a
  // dialog really closed lets go once that moment is up, and the scene starts over next visit.
  const now = useRef(null);
  now.current = { at, reply, started };
  // A layout cleanup, so it runs before a card drawn in the same commit takes it back.
  useLayoutEffect(
    () => () => {
      if (hold.current) parkVisit(slot, now.current, hold.current);
      hold.current = null;
    },
    // The slot is fixed for a card's life.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  // Whether reading this scene to its end leads straight into another here: then its last line says "Go on".
  const goesOn = useMemo(() => {
    if (!scene || scene.choices) return false;
    const seen = questSeen(state, scene.quest).state;
    if (seen === state) return false;
    const after = defsFor(seen.quests, day);
    return Boolean(sceneAt(seen.quests, after, { building, district, spot }, { story: (mark) => hasStory(seen.ledger, mark), grown: (plant) => hasGrown(seen, plant) }));
  }, [state, scene, day, building, district, spot]);

  if (reply) {
    const shown = reply.lines[reply.line];
    const last = reply.line >= reply.lines.length - 1;
    // After a reply, the step has moved on: another scene waiting here is the same visit.
    const more = !last || Boolean(scene);
    return (
      <section data-testid="scene-card" className="flex flex-col gap-3">
        {/* A lead shown after a choice (Fondant's card, signed with a single letter): face up, never turned. */}
        {pictureOf(shown.picture) && <Photograph picture={shown.picture} turned alt={questLine(reply.quest, shown.key, reply.cast, lang)} wide={wide} lang={lang} />}
        <SceneLine line={shown} text={questLine(reply.quest, shown.key, reply.cast, lang)} lang={lang} photo={!wide} large={wide} />
        <button
          type="button"
          data-autofocus
          onClick={() => {
            if (!last) return setReply({ ...reply, line: reply.line + 1 });
            setReply(null);
            announce(reply.events || [], lang);
            slipForEvents(reply.events || []);
          }}
          className="btn btn-primary mb-1.5"
        >
          {t(more ? "sceneGoOn" : "sceneDone", lang)}
        </button>
      </section>
    );
  }
  if (!scene) return null;

  const quest = defs(scene.quest);
  const shown = scene.lines[Math.min(line, scene.lines.length - 1)];
  const atEnd = line >= scene.lines.length - 1;
  const next = () => {
    grab();
    if (!atEnd) return setAt({ id: sceneId, line: line + 1 });
    setAt({ id: null, line: 0 });
    let events = [];
    updateState((current) => {
      const out = questSeen(current, scene.quest, { device: getSave()?.device });
      events = out.events;
      return out.state;
    });
    announce(events, lang);
    // A chapter now on a drive (milestone 8): its start slip, here at the scene before it.
    slipForEvents(events);
  };
  const choose = (choice) => {
    grab();
    let events = [];
    updateState((current) => {
      const out = questChoice(current, scene.quest, choice.id, { device: getSave()?.device });
      events = out.events;
      return out.state;
    });
    if (!events.length) return;
    reportFact("dialogue.chose", { quest: scene.quest, choice: choice.id });
    // A chapter's choice that takes a side in a feud files it as the notice board does (m4 3.4: Fondant's verdict).
    const side = feudChoice(scene.quest, scene.step, choice.id)?.sided;
    if (side) reportFact("town.sided", side);
    const step = quest.steps.find((s) => s.id === scene.step);
    // Who answers: the choice's own `by` (the person chosen answers: the waltz, m8 closeout), else the step's.
    const replyBy = choice.by || step.replyBy || [...scene.lines].reverse().find((l) => l.who !== "narrator")?.who;
    // The lines after a reply may answer the choice just made, so they are read again with it (resolveLines).
    const chosen = { ...state.quests?.[scene.quest], c: { ...state.quests?.[scene.quest]?.c, [scene.step]: choice.id } };
    const lines = [...(choice.reply ? [{ who: replyBy, key: choice.reply }] : []), ...resolveLines(step.after || [], chosen)];
    setAt({ id: null, line: 0 });
    if (lines.length) setReply({ lines, line: 0, quest, cast: scene.cast, events });
    else {
      announce(events, lang);
      slipForEvents(events);
    }
  };

  // A line with a picture (milestone 8: the hearing's photograph, m8 11): the print face down first, turned over with
  // one gold key, then the line under it. A lead (Volume One, owner 2026-11-24) is face up, its line under it at once;
  // the Dairy's photograph is read on its back (its line shown face down), then turned over.
  const look = pictureOf(shown.picture);
  const facedown = Boolean(look?.flip) && turned !== `${sceneId}|${line}`;
  if (look) {
    return (
      <section data-testid="scene-card" aria-live="polite" className="flex flex-col gap-3">
        <Photograph picture={shown.picture} turned={!facedown} alt={questLine(quest, shown.key, scene.cast, lang)} wide={wide} lang={lang} />
        {(!facedown || look.lineOnBack) && <SceneLine line={shown} text={questLine(quest, shown.key, scene.cast, lang)} lang={lang} photo={!wide} large={wide} />}
        <button
          type="button"
          data-autofocus
          data-testid={facedown ? "photo-turn" : undefined}
          onClick={() => {
            grab();
            if (facedown) setTurned(`${sceneId}|${line}`);
            else next();
          }}
          className="btn btn-primary mb-1.5"
        >
          {t(facedown ? "vo2PhotoTurn" : atEnd && !goesOn ? "sceneDone" : "sceneGoOn", lang)}
        </button>
      </section>
    );
  }
  return (
    <section data-testid="scene-card" aria-live="polite" className="flex flex-col gap-3">
      <SceneLine line={shown} text={questLine(quest, shown.key, scene.cast, lang)} lang={lang} photo={!wide} large={wide} />
      {atEnd && scene.choices ? (
        <div className="flex flex-col gap-2.5">
          {scene.choices.map((choice, i) => (
            // A choice longer than the key (Volume Two's) wraps inside it, never past its edges.
            <button key={choice.id} type="button" data-autofocus={i === 0 ? true : undefined} onClick={() => choose(choice)} className={cn("btn mb-1 h-auto !whitespace-normal py-2 text-balance leading-tight", i === 0 ? "btn-primary min-h-16" : "btn-secondary min-h-[52px]")}>
              {t(choice.key, lang)}
            </button>
          ))}
        </div>
      ) : (
        <button type="button" data-autofocus onClick={next} className="btn btn-primary mb-1.5">
          {t(atEnd && !goesOn ? "sceneDone" : "sceneGoOn", lang)}
        </button>
      )}
    </section>
  );
}
