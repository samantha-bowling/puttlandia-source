import { ChevronLeft, Volume2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { EmptyState } from "@/components/game/ui";
import { speakerName } from "@/dialogue/engine";
import { feelingOf, scheduleLine } from "@/lib/babble";
import { LOOK_NOTE_MAX } from "@/lib/desk-looks";
import { VOICE_STATES, voiceCounts, voicesMessage } from "@/lib/desk-voices";
import { t, tf } from "@/lib/i18n";
import { soundFX } from "@/lib/sound";
import { cn } from "@/lib/utils";
import { GRUMBLE, GNOME, voiceWith } from "@/lib/voices";
import { provinceShortName } from "@/lib/world";
import { VOICE_FIGURES, VOICE_NUDGE, VOICE_SOUNDS } from "@/people/voice-choices";
import { DeskSection, Pill, copyText } from "./parts";

// Voices (docs/owners-desk.md, section 10): everyone with a voice, heard here in the game's own engine, approved once
// and brought back by itself when what their voice is made from changes. The owner can change how someone sounds (a
// sound, a figure, a nudge): heard at once here, sent to the game by the monthly message. The list comes from the
// game's own people, so a new character shows up with no change to the desk.

const TINT = {
  problem: "bg-tint-blush",
  changed: "bg-tint-butter",
  needs: "bg-tint-blush",
  fresh: "bg-tint-lilac",
  approved: "bg-tint-mint",
};
const STORY_NAMES = {
  fold: "speakerFold",
  peregrine: "speakerPeregrine",
  stranger: "speakerStranger",
};
const OWN_NAMES = {
  "show:bandstand": "deskVoiceBandstand",
  [GNOME]: "deskVoiceGnome",
};
const REGARDS = [
  ["warm", "deskVoiceFriend"],
  ["", "deskVoiceNeutral"],
  ["cool", "deskVoiceCool"],
];
const SAMPLES = ["deskVoiceSamplePlain", "deskVoiceSampleQuestion", "deskVoiceSampleGlad"];

// What to call someone on the desk, in words.
export function voiceName(row, lang) {
  const tl = (key) => t(key, lang);
  if (row.person) return speakerName(row.person, tl) || row.key;
  if (STORY_NAMES[row.key]) return tl(STORY_NAMES[row.key]);
  if (row.key.startsWith("champion:"))
    return tf("deskVoiceChampion", lang, {
      place: provinceShortName(row.key.slice(9)) || row.key.slice(9),
    });
  if (OWN_NAMES[row.key]) return tl(OWN_NAMES[row.key]);
  if (row.key.startsWith("recipient:")) return tf("deskVoiceRecipient", lang, { who: tl(`delivWho_${row.key.slice(10)}`) });
  return row.key;
}

const whereOf = (row, lang) => (row.district ? provinceShortName(row.district) || row.district : t(`deskVoiceGroup_${row.group}`, lang));

// What they say on the desk: their own first line where it is plain words, then three the same for everyone. The
// gnome has no words: only the sound of one.
function linesFor(row, lang) {
  if (row.key === GNOME) return [GRUMBLE];
  const own = (row.person?.quips || []).map((key) => t(key, lang)).find((line, i) => line !== row.person.quips[i] && !line.includes("{"));
  return [...(own ? [own] : []), ...SAMPLES.map((key) => t(key, lang))];
}

// Say `text` in the voice `row` would have with `choice`, as the game does, whatever the game's own sound switches say
// (an audition: the owner is here to listen). False only if the browser would not play it.
export function hearVoice(row, choice, text, regard) {
  soundFX.init();
  const voice = voiceWith(row.key, row.parts, choice);
  const schedule = scheduleLine(text, voice, {
    feeling: row.key === GNOME ? null : feelingOf(text),
    regard: regard || (row.key === GNOME ? "cool" : null),
  });
  return soundFX.playVoice(schedule, voice, { audition: true }) !== null;
}

function tagOf(row, choice, lang) {
  const sound = row.parts.register === "ministry" ? t("deskVoiceMinistry", lang) : t(`deskTemper_${choice?.sound || row.parts.temperament}`, lang);
  const figure = choice?.figure || row.parts.figure || "either";
  return `${sound} · ${t(`deskFigure_${figure}`, lang)}`;
}

function stateLine(row, lang) {
  if (row.state === "problem") return t("deskVoiceProblemLine", lang);
  if (row.state === "approved") return tf("deskLookApprovedOn", lang, { day: row.day });
  if (row.state === "changed") return t("deskVoiceChangedLine", lang);
  if (row.state === "needs") return row.note || tf("deskLookNeedsOn", lang, { day: row.day });
  return t("deskVoiceFreshLine", lang);
}

function HearButton({ row, choice, text, regard, label, lang, className }) {
  const play = () => {
    if (!hearVoice(row, choice, text, regard)) toast(t("deskVoiceOff", lang));
  };
  return (
    <button type="button" onClick={play} className={cn("btn btn-secondary mb-1 h-11 gap-1.5 px-3 text-note", className)}>
      <Volume2 aria-hidden="true" size={16} strokeWidth={2.6} />
      {label}
    </button>
  );
}

// Each card says what to do on it: Hear, then Approve right there, or Change to open them (a different sound, range or
// note, or a note asking for work). Approving here keeps whatever choice they already have.
function VoiceCard({ row, onOpen, onApprove, live, busy, lang }) {
  const lines = linesFor(row, lang);
  return (
    <li data-testid="desk-voice" data-state={row.state} className="surface flex flex-col gap-2 p-3.5">
      <button type="button" onClick={() => onOpen(row.key)} className="flex flex-col gap-1 text-left">
        <span className="flex items-start justify-between gap-2">
          <span className="text-read font-extrabold leading-tight">{voiceName(row, lang)}</span>
          <Pill tint={TINT[row.state]}>{t(`deskVoiceState_${row.state}`, lang)}</Pill>
        </span>
        <span className="text-xs font-extrabold text-dim">
          {whereOf(row, lang)} · {tagOf(row, row.choice, lang)}
        </span>
        <span className="line-clamp-2 text-xs font-bold leading-snug text-dim [overflow-wrap:anywhere]">{stateLine(row, lang)}</span>
        {row.sending && <span className="text-xs font-extrabold text-pop-deep">{t("deskVoiceSending", lang)}</span>}
      </button>
      <div className="flex flex-wrap gap-2">
        <HearButton row={row} choice={row.choice} text={lines[0]} label={t("deskVoiceHear", lang)} lang={lang} />
        {row.state !== "approved" && row.state !== "problem" && (
          <button type="button" data-testid="desk-voice-card-approve" disabled={!live || busy} onClick={() => onApprove(row)} className="btn btn-primary mb-1 h-11 px-3 text-note">
            {t("deskVoiceApproveShort", lang)}
          </button>
        )}
        <button type="button" onClick={() => onOpen(row.key)} className="btn btn-secondary mb-1 h-11 px-3 text-note">
          {t(row.state === "problem" ? "deskVoiceFix" : "deskVoiceChange", lang)}
        </button>
      </div>
    </li>
  );
}

function Choice({ label, value, options, onChange, lang, testId }) {
  return (
    <label className="flex flex-col gap-1 text-note font-extrabold">
      {label}
      <select data-testid={testId} value={value} onChange={(event) => onChange(event.target.value)} className="h-11 rounded-tile bg-white px-2 text-sm font-extrabold">
        {options.map(([id, words]) => (
          <option key={id} value={id}>
            {t(words, lang)}
          </option>
        ))}
      </select>
    </label>
  );
}

function VoiceDetail({ row, desk, onBack }) {
  const { lang } = desk;
  const live = desk.data.marksLive;
  const [choice, setChoice] = useState(row.choice || {});
  const [regard, setRegard] = useState("");
  const [writing, setWriting] = useState(row.state === "needs");
  const [note, setNote] = useState(row.note);
  const lines = linesFor(row, lang);
  const ministry = row.parts.register === "ministry";
  const set = (part, value) => setChoice((was) => ({ ...was, [part]: value || undefined }));
  const nudge = choice.nudge || 0;
  const own = (key) => tf("deskVoiceGameOwn", lang, { what: t(key, lang), range: t(`deskFigure_${row.parts.figure || "either"}`, lang).toLowerCase() });
  const decide = (status) => desk.decideVoice(row, status, { note, choice }).then(() => status === "approved" && onBack());
  return (
    <section data-testid="desk-voice-open" className="flex flex-col gap-5">
      <button type="button" onClick={onBack} className="flex min-h-11 items-center gap-1 self-start text-read font-extrabold">
        <ChevronLeft aria-hidden="true" size={18} strokeWidth={2.8} />
        {t("deskVoiceBack", lang)}
      </button>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <span className="eyebrow">{whereOf(row, lang)}</span>
          <span className="flex flex-wrap items-center gap-3">
            <h3 className="font-display text-page font-bold leading-tight">{voiceName(row, lang)}</h3>
            <Pill tint={TINT[row.state]}>{t(`deskVoiceState_${row.state}`, lang)}</Pill>
          </span>
          <span className="text-note font-extrabold text-dim">{tagOf(row, choice, lang)}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={!live} onClick={() => setWriting(true)} className="btn btn-secondary mb-1 h-12 px-5 text-read">
            {t("deskLookNeedsWork", lang)}
          </button>
          <button type="button" data-testid="desk-voice-approve" disabled={!live} onClick={() => decide("approved")} className="btn btn-primary mb-1 h-12 px-5 text-read">
            {t("deskVoiceApprove", lang)}
          </button>
        </div>
      </div>
      {!live && <p className="rounded-tile bg-tint-butter px-3.5 py-2.5 text-note font-extrabold">{t("deskLooksMarksOff", lang)}</p>}
      {row.state === "problem" && <p className="rounded-tile bg-tint-blush px-3.5 py-2.5 text-note font-extrabold">{t("deskVoiceProblemHelp", lang)}</p>}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="surface flex flex-col gap-3 p-4">
          <h4 className="font-display text-name font-bold">{t("deskVoiceListen", lang)}</h4>
          <div role="radiogroup" aria-label={t("deskVoiceRegard", lang)} className="flex flex-wrap items-center gap-2">
            <span className="text-note font-extrabold text-dim">{t("deskVoiceRegard", lang)}</span>
            {REGARDS.map(([id, key]) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={regard === id}
                onClick={() => setRegard(id)}
                className={cn("min-h-11 rounded-full border-2 px-4 text-note font-extrabold", regard === id ? "border-ink bg-ink text-paper" : "border-lip bg-paper text-ink")}
              >
                {t(key, lang)}
              </button>
            ))}
          </div>
          <ul className="flex flex-col gap-2">
            {lines.map((line) => (
              <li key={line} className="flex flex-wrap items-center justify-between gap-2 rounded-tile bg-tint-sand px-3 py-2">
                <span className="min-w-0 flex-1 basis-48 text-read font-bold">{row.key === GNOME ? t("deskVoiceNoWords", lang) : line}</span>
                <HearButton row={row} choice={choice} text={line} regard={regard} label={t("deskVoiceHear", lang)} lang={lang} />
              </li>
            ))}
          </ul>
        </div>
        <div className="flex flex-col gap-3 rounded-card bg-tint-sand p-4">
          <h4 className="font-display text-name font-bold">{t("deskVoiceHow", lang)}</h4>
          <p className="text-xs font-bold text-dim">{t("deskVoiceHowSub", lang)}</p>
          {!ministry && (
            <Choice
              testId="desk-voice-sound"
              label={t("deskVoiceSound", lang)}
              value={choice.sound || ""}
              onChange={(value) => set("sound", value)}
              options={[["", null], ...VOICE_SOUNDS.map((id) => [id, `deskTemper_${id}`])].map(([id, key]) => [id, key || "deskVoiceSoundOwn"])}
              lang={lang}
            />
          )}
          <Choice
            testId="desk-voice-figure"
            label={t("deskVoiceFigure", lang)}
            value={choice.figure || ""}
            onChange={(value) => set("figure", value)}
            options={[["", "deskVoiceFigureOwn"], ...VOICE_FIGURES.map((id) => [id, `deskFigure_${id}`])]}
            lang={lang}
          />
          <div className="flex flex-col gap-1 text-note font-extrabold">
            {t("deskVoiceNudge", lang)}
            <div className="flex items-center gap-2">
              <button type="button" disabled={nudge <= -VOICE_NUDGE} onClick={() => set("nudge", nudge - 1)} className="btn btn-secondary mb-1 h-11 px-4 text-read">
                {t("deskVoiceLower", lang)}
              </button>
              <span className="min-w-16 text-center text-read font-extrabold">
                {nudge === 0 ? t("deskVoiceNudgeNone", lang) : tf(nudge > 0 ? "deskVoiceNudgeUp" : "deskVoiceNudgeDown", lang, { n: Math.abs(nudge) })}
              </span>
              <button type="button" disabled={nudge >= VOICE_NUDGE} onClick={() => set("nudge", nudge + 1)} className="btn btn-secondary mb-1 h-11 px-4 text-read">
                {t("deskVoiceHigher", lang)}
              </button>
            </div>
          </div>
          <p className="text-xs font-bold text-dim">{own(ministry ? "deskVoiceMinistry" : `deskTemper_${row.parts.temperament}`)}</p>
          {Object.values(choice).some(Boolean) && (
            <button type="button" onClick={() => setChoice({})} className="btn btn-secondary mb-1 h-11 self-start px-4 text-read">
              {t("deskVoiceReset", lang)}
            </button>
          )}
        </div>
      </div>
      {writing && (
        <div className="surface flex flex-col gap-2 p-4">
          <label htmlFor="voice-note" className="text-read font-extrabold">
            {t("deskVoiceNote", lang)}
          </label>
          <textarea
            id="voice-note"
            rows={3}
            maxLength={LOOK_NOTE_MAX}
            value={note}
            placeholder={t("deskVoiceNotePlaceholder", lang)}
            onChange={(event) => setNote(event.target.value)}
            className="rounded-control border-2 border-lip bg-paper px-3 py-2.5 text-read font-bold"
          />
          <button type="button" disabled={!live || !note.trim()} onClick={() => decide("needs")} className="btn btn-secondary mb-1 h-11 self-start px-4 text-read">
            {t("deskLookSaveNote", lang)}
          </button>
        </div>
      )}
    </section>
  );
}

export default function Voices({ desk }) {
  const { lang, voices } = desk;
  const [open, setOpen] = useState(null);
  const [show, setShow] = useState("all");
  const counts = voiceCounts(voices);
  const row = open && voices.find((item) => item.key === open);
  // Approving from a card, one at a time: saved, then counted, so a slow save never looks like nothing happened.
  const [approving, setApproving] = useState(null);
  const approve = async (item) => {
    setApproving(item.key);
    try {
      await desk.decideVoice(item, "approved");
    } finally {
      setApproving(null);
    }
  };
  const groups = useMemo(() => {
    const shown = voices.filter((item) => show === "all" || item.state === show);
    const out = [];
    for (const item of shown) {
      const id = item.district ? `district:${item.district}` : item.group;
      let group = out.find((entry) => entry.id === id);
      if (!group) out.push((group = { id, title: whereOf(item, lang), rows: [] }));
      group.rows.push(item);
    }
    return out;
  }, [voices, show, lang]);
  if (row) return <VoiceDetail key={row.key + row.state + row.print} row={row} desk={desk} onBack={() => setOpen(null)} />;
  const copy = () => {
    const text = voicesMessage(voices);
    if (!text) return toast(t("deskLookNothingToCopy", lang));
    copyText(text);
    toast(t("deskLookCopied", lang));
  };
  return (
    <DeskSection
      id="voices"
      title={t("deskVoices", lang)}
      sub={t("deskVoicesSub", lang)}
      action={
        <button type="button" onClick={copy} className="btn btn-secondary mb-1 h-11 px-4 text-read">
          {t("deskLookCopy", lang)}
        </button>
      }
    >
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        {VOICE_STATES.map((state) => (
          <div key={state} className={cn("flex flex-col gap-0.5 rounded-card px-4 py-3", TINT[state])}>
            <span className="font-display text-key font-bold">{counts[state]}</span>
            <span className="text-note font-extrabold">{t(`deskVoiceTile_${state}`, lang)}</span>
          </div>
        ))}
      </div>
      {counts.sending > 0 && <p className="rounded-tile bg-tint-butter px-3.5 py-2.5 text-note font-extrabold">{tf("deskVoiceSendingCount", lang, { n: counts.sending })}</p>}
      <div role="group" aria-label={t("deskVoices", lang)} className="flex flex-wrap gap-2">
        {["all", ...VOICE_STATES].map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={show === id}
            onClick={() => setShow(id)}
            className={cn("min-h-11 rounded-full border-2 px-4 text-note font-extrabold", show === id ? "border-ink bg-ink text-paper" : "border-lip bg-paper text-ink")}
          >
            {id === "all" ? t("deskLookShow_all", lang) : `${t(`deskVoiceState_${id}`, lang)} (${counts[id]})`}
          </button>
        ))}
      </div>
      {groups.length === 0 && <EmptyState>{t("deskVoiceNoneHere", lang)}</EmptyState>}
      {groups.map((group) => (
        <div key={group.id} className="flex flex-col gap-3">
          <h3 className="font-display text-name font-bold">{group.title}</h3>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {group.rows.map((item) => (
              <VoiceCard key={item.key} row={item} onOpen={setOpen} onApprove={approve} live={desk.data.marksLive} busy={approving === item.key} lang={lang} />
            ))}
          </ul>
        </div>
      ))}
    </DeskSection>
  );
}
