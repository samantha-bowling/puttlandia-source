import { useEffect, useRef } from "react";
import { useWideScreen } from "@/design/desk";
import { MessageCircle } from "lucide-react";
import { COLOR } from "@/design/tokens";
import { GOODBYE } from "@/dialogue/conversation";
import { dayKey } from "@/lib/clock";
import { hasStory } from "@/lib/ledger";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { sayAnswer } from "@/lib/voices";
import { soundFX } from "@/lib/sound";
import { allProvinces, provinceShortName } from "@/lib/world";
import { isPlaying } from "@/rpg/runtime";
import { useMinistryState } from "@/rpg/store";
import { chatNudgeDue } from "@/rpg/conversation/nudge";
import { useDocket } from "@/rpg/ui/Docket";
import { FIRST_MARK, SEEN_MARK, chatPerson, endChat, hubNow, raise, reply, startChat, useConversation } from "@/rpg/conversation/session";

// Conversations (Ministry Permits milestone 6, step 6.3; docs/design/m6-companions-conversations-desk.md 2): the Chat
// key beside the speech bubble (slot "town.bubbleKeys"), and the census-taker's notebook over the lower part of the
// scene (slots "town.overlay" and "district.overlay"), while the camera holds the two-shot. Only for a player who took
// up the Ministry, and only with the conversations flag on (src/rpg/mount.js fills these only then).

// A line from the conversation: ready words, or a string key with its {placeholders}.
export function lineText(line, lang) {
  if (!line) return "";
  if (typeof line.text === "string") return line.text;
  return line.vars ? tf(line.key, lang, line.vars) : t(line.key, lang);
}

// What the place a chat happens in is called, for its place topic: the district's province, or the town.
export function placeNameOf(district, lang) {
  if (!district?.id) return t("townName", lang);
  try {
    return provinceShortName(district.id) || allProvinces().find((p) => p.id === district.id)?.name || "";
  } catch {
    return "";
  }
}

// The Chat key: "Chat with {name}", with their small portrait. It pulses once, the first time it is ever shown.
export function ChatKey({ person, speaker, errands, district = null, lang }) {
  const state = useMinistryState();
  const open = useConversation();
  const who = chatPerson(person, dayKey());
  if (!isPlaying(state) || open || !who) return null;
  const first = !hasStory(state.ledger, SEEN_MARK);
  return (
    <button
      type="button"
      data-testid="chat-key"
      onClick={() => startChat({ personKey: person, name: speaker, errands, place: district?.id || "puttington", placeName: placeNameOf(district, lang), lang })}
      className={cn("pointer-events-auto flex min-h-12 w-full items-center gap-2.5 rounded-full bg-paper py-1 pl-1.5 pr-4 text-left text-speech font-extrabold shadow-lip ring-2 ring-ink", first && "motion-safe:animate-[pulse_1.2s_ease-in-out_1]")}
    >
      <span aria-hidden="true" className="h-10 w-10 shrink-0 overflow-hidden rounded-full bg-tint-lilac">
        {who?.id && <img src={`https://polyfork.dev/files/${who.id}/renders/hero.png`} alt="" loading="lazy" className="h-full w-full object-cover object-top" onError={(event) => (event.currentTarget.style.visibility = "hidden")} />}
      </span>
      <span className="min-w-0 flex-1 truncate">{tf("convChat", lang, { name: speaker })}</span>
      <MessageCircle aria-hidden="true" size={20} strokeWidth={2.6} className="shrink-0" />
    </button>
  );
}

// The notebook's page: feint sky rules and a pink margin, drawn as backgrounds.
const RULED = {
  backgroundImage: `linear-gradient(90deg, transparent 2.6rem, ${COLOR.popDeep} 2.6rem, ${COLOR.popDeep} calc(2.6rem + 1.5px), transparent calc(2.6rem + 1.5px)), repeating-linear-gradient(transparent 0, transparent 1.6rem, ${COLOR.tint.sky} 1.6rem, ${COLOR.tint.sky} calc(1.6rem + 1px))`,
};

// The spiral along the top: small ink loops.
function Spiral() {
  return (
    <div aria-hidden="true" className="absolute inset-x-6 -top-2.5 flex justify-between">
      {Array.from({ length: 14 }, (_, i) => (
        <span key={i} className="h-5 w-2.5 rounded-full border-2 border-ink bg-paper" />
      ))}
    </div>
  );
}

// The notebook: their line (live), then the topics or the replies, Goodbye always last and pinned.
export function Notebook({ lang }) {
  const session = useConversation();
  const wide = useWideScreen();
  const sheet = useRef(null);
  const said = useRef(null);
  const flip = session?.flip;
  useEffect(() => {
    if (session) said.current?.focus({ preventScroll: true });
  }, [flip, session]);
  useEffect(() => {
    if (!session) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") endChat();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [session]);
  // What they say is said in their voice (src/lib/voices.js), the words on the page at once: the notebook is read.
  // The player has no voice (owner, 2026-11-18): only the person answering hums.
  const answer = session ? session.lines.map((line) => lineText(line, lang)).join(" ") : "";
  const speaker = session?.personKey || null;
  useEffect(() => {
    if (!speaker || !answer) return undefined;
    const token = sayAnswer({ text: answer, personKey: speaker });
    return () => {
      if (token !== null) soundFX.stopVoice(token);
    };
    // Said once per page of the notebook (`flip`), and again whenever their words change on the same page (a reply's
    // reaction before the topics come back).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flip, speaker, answer]);
  if (!session) return null;
  const hub = hubNow(session).filter((topic) => topic.id !== GOODBYE);
  const choices = session.replies || [];
  const name = <h2 className="font-hand text-2xl leading-tight text-pen">{session.name}</h2>;
  const lines = (
    <div ref={said} tabIndex={-1} role="status" aria-live="polite" className="flex flex-col gap-1.5 outline-none">
      {session.lines.map((line, index) => (
        <p key={index} className="font-body text-speech font-bold leading-snug">
          {lineText(line, lang)}
        </p>
      ))}
    </div>
  );
  const options = (
    <>
      <ul className="flex flex-col gap-1.5 pb-1">
        {(choices.length ? choices : hub).map((item) => (
          <li key={item.id}>
            <button
              type="button"
              onClick={() => (choices.length ? reply(item.id) : raise(item.id))}
              className="flex min-h-11 w-full items-center rounded-tile bg-white px-3 py-2 text-left font-body text-read font-extrabold shadow-lip"
            >
              {lineText(choices.length ? item.line : item.ask, lang)}
            </button>
          </li>
        ))}
      </ul>
      {!choices.length && hub.length > 2 && <p className="sr-only">{t("convMore", lang)}</p>}
    </>
  );
  const goodbye = (
    <button type="button" onClick={endChat} data-testid="conversation-goodbye" className="btn btn-secondary mt-2 h-12 w-full text-speech">
      {t("convGoodbye", lang)}
    </button>
  );
  return (
    <div className="pointer-events-none fixed inset-0 z-dialog flex flex-col justify-end">
      {/* A tap above the notebook is Goodbye. */}
      <button type="button" tabIndex={-1} aria-hidden="true" onClick={endChat} className="pointer-events-auto min-h-0 flex-1 cursor-default" />
      {wide ? (
        // On a computer (C17): the card's two columns, their words on the ruled page on the left and the topics or
        // replies on the right, but along the bottom and with no scrim, so the conversation's own shot of the two of
        // them stays in view above it.
        <section
          ref={sheet}
          role="dialog"
          aria-modal="true"
          aria-label={tf("convDialog", lang, { name: session.name })}
          data-testid="conversation"
          className="pointer-events-auto relative mx-auto mb-6 grid max-h-[44vh] w-[min(920px,92vw)] grid-cols-[1.2fr_1fr] gap-8 rounded-key bg-paper px-6 pb-5 pt-5 shadow-sheet"
        >
          <Spiral />
          <div key={flip} style={RULED} className="flex min-h-0 flex-col gap-2 overflow-y-auto pl-12 pr-1">
            {name}
            {lines}
          </div>
          <div className="flex min-h-0 flex-col">
            <div className="min-h-0 flex-1 overflow-y-auto">{options}</div>
            {goodbye}
          </div>
        </section>
      ) : (
        <section
          ref={sheet}
          role="dialog"
          aria-modal="true"
          aria-label={tf("convDialog", lang, { name: session.name })}
          data-testid="conversation"
          className="pointer-events-auto relative mx-auto flex max-h-[46vh] w-full max-w-xl flex-col rounded-t-key bg-paper px-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] pt-5 shadow-lip"
        >
          <Spiral />
          <div key={flip} style={RULED} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto pl-12 pr-1">
            {name}
            {lines}
            {options}
          </div>
          {goodbye}
        </section>
      )}
    </div>
  );
}

// The Docket's one line from day 3 (rpg-design 21.1, "People remember me"), until the first chat.
// When the Docket has a line of its own, the nudge rides on it in Puttington (TownDocketLine, src/rpg/ui/Docket.jsx),
// so this strip shows only while the Docket is empty: one strip, never two. Both give way after the nudge's days
// (chatNudgeDue), as the taxi rank's line expects; the Docket's own card asks until the first chat.
export function ChatDocketLine({ lang }) {
  const state = useMinistryState();
  const entries = useDocket();
  if (!chatNudgeDue(state) || entries.length) return null;
  return (
    <p data-testid="chat-docket-line" className="pointer-events-auto flex min-h-11 max-w-full items-center gap-2 self-center rounded-full bg-paper px-3.5 py-1.5 text-sm font-extrabold shadow-lip">
      <span className="eyebrow shrink-0 text-pop-deep">{t("docketOpen", lang)}</span>
      <span className="min-w-0">{t("convDocket", lang)}</span>
    </p>
  );
}
