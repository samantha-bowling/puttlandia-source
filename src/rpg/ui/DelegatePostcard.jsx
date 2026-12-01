import { useState } from "react";
import { useWideScreen } from "@/design/desk";
import { dayKey } from "@/lib/clock";
import { soundFX } from "@/lib/sound";
import { t, tf } from "@/lib/i18n";
import { provinceShortName } from "@/lib/world";
import { personName } from "@/rpg/quests/index";
import { postcardsOn } from "@/rpg/delegate-postcards";
import { isPlaying } from "@/rpg/runtime";
import { useMinistryState } from "@/rpg/store";
import { questLetters } from "@/rpg/quests/runtime";
import { useLayerProvinces } from "@/rpg/ui/world-read";
import { COLOR } from "@/design/tokens";
import { cn } from "@/lib/utils";

// The delegate's postcard at the Post Office (src/rpg/delegate-postcards.js; the canvas, ArrPostcard and DeskPostcard):
// card stock, a stamp, a postmark "Posted beyond the frontier", three lines in the delegate's hand. The picture side is
// a big-letter "Greetings from" card in the province's colour. On a phone it turns over with a key (slot
// "post.letters"); on a computer both sides lie on the counter at once (slot "post.counter").

function Front({ card, tint, lang, counter = false }) {
  return (
    <div data-testid="postcard-front" className="flex aspect-[3/2] w-full flex-col justify-center gap-1 rounded-paper bg-letter p-2 shadow-paper-lift">
      <div className="flex h-full flex-col items-center justify-center gap-1 rounded-[6px] px-3 text-center" style={{ background: tint }}>
        <span className={cn("font-hand leading-none text-ink", counter ? "text-lg" : "text-2xl")}>{t("chdPostcardGreetings", lang)}</span>
        <span className={cn("font-news font-extrabold uppercase leading-none tracking-wide text-paper [text-shadow:2px_3px_0_rgb(31_27_77)]", counter ? "text-title" : "text-[2.6rem]")}>{provinceShortName(card.province) || card.province}</span>
      </div>
    </div>
  );
}

// `counter`: laid on a computer's counter beside the picture side, narrower than a phone's card, so the hand is a size
// smaller and runs round the stamp instead of keeping a column clear of it (a phone's column-wide hand at that width ran
// the card twice its height and the Post Office's desk off the screen; Sam, 2026-11-30).
function Back({ card, lang, counter = false }) {
  const lower = t(card.oddity, lang);
  const oddity = lower ? lower[0].toLowerCase() + lower.slice(1) : "";
  const words = card.lines.map((key) => tf(key, lang, { oddity })).join(" ");
  const signed = tf("chdPostcardSigned", lang, { name: personName(card.delegate, lang) });
  if (counter) {
    return (
      <article data-testid="delegate-postcard" className="flex aspect-[3/2] w-full flex-col gap-1 rounded-paper bg-letter px-4 pb-3 pt-3 text-ink shadow-paper-lift">
        <div>
          <span aria-hidden="true" className="float-right mb-1 ml-3 h-12 w-10 rounded-sm border-2 border-dashed border-pen/60 bg-airmail/40" />
          <span className="block font-mono text-fine font-bold uppercase tracking-widest text-dim">{t("chdPostcardMark", lang)}</span>
          <p className="m-0 mt-1 font-hand text-lg leading-snug text-pen">{words}</p>
        </div>
        <span className="mt-auto self-end font-hand text-lg leading-none text-pen">{signed}</span>
      </article>
    );
  }
  return (
    <article data-testid="delegate-postcard" className="relative flex aspect-[3/2] w-full flex-col gap-2 rounded-paper bg-letter px-5 pb-4 pt-4 text-ink shadow-paper-lift">
      <span aria-hidden="true" className="absolute right-4 top-4 h-14 w-12 rounded-sm border-2 border-dashed border-pen/60 bg-airmail/40" />
      <span className="font-mono text-xs font-bold uppercase tracking-widest text-dim">{t("chdPostcardMark", lang)}</span>
      <p className="m-0 max-w-[80%] font-hand text-2xl leading-snug text-pen">{words}</p>
      <span className="mt-auto self-end font-hand text-xl text-pen">{signed}</span>
    </article>
  );
}

export function useDelegateCards() {
  const state = useMinistryState();
  return isPlaying(state) ? postcardsOn(dayKey()) : [];
}

// On a phone: the message side, turned over with a key to the picture.
export default function DelegatePostcard({ lang }) {
  const cards = useDelegateCards();
  const wide = useWideScreen();
  const provinces = useLayerProvinces();
  const [front, setFront] = useState(false);
  if (wide || !cards.length) return null;
  return (
    <section aria-label={t("chdPostcardHead", lang)} className="flex flex-col gap-3">
      {cards.map((card) => (
        <div key={card.province} className="flex flex-col gap-2">
          {front ? <Front card={card} tint={provinces.find((p) => p.id === card.province)?.colors?.accent || COLOR.tint.sky} lang={lang} /> : <Back card={card} lang={lang} />}
          <button
            type="button"
            onClick={() => {
              // Turned over: a card flick, no buzz (design 12).
              soundFX.playPaper("flick");
              setFront((f) => !f);
            }}
            className="btn btn-secondary mb-1 self-start px-4"
          >
            {t("chdPostcardTurn", lang)}
          </button>
        </div>
      ))}
    </section>
  );
}

// On a computer: both sides at once, the message side taking the wider share (it carries the words; the picture side
// reads at any size).
export function CounterPostcard({ card, lang }) {
  const provinces = useLayerProvinces();
  return (
    <div className="grid grid-cols-[2fr_3fr] items-center gap-4" data-testid="counter-postcard">
      <div className="-rotate-2">
        <Front card={card} tint={provinces.find((p) => p.id === card.province)?.colors?.accent || COLOR.tint.sky} lang={lang} counter />
      </div>
      <div className="rotate-1">
        <Back card={card} lang={lang} counter />
      </div>
    </div>
  );
}

// On a computer, on the counter. While parts or letters wait in the pigeonholes the postcard joins their stack instead
// (PartsCounter, src/rpg/ui/Parts.jsx), so the two never pile up the desk between them (Sam, 2026-11-30).
export function PostcardCounter({ lang }) {
  const state = useMinistryState();
  const cards = useDelegateCards();
  const wide = useWideScreen();
  if (!wide || !cards.length || questLetters(state).length) return null;
  return (
    <section aria-label={t("chdPostcardHead", lang)} className="flex flex-col gap-3 rounded-card bg-[#8A5A32] p-4 shadow-sheet">
      <h3 className="m-0 font-display text-head font-bold text-[#FFF3D6]">{t("chdPostcardHead", lang)}</h3>
      {cards.map((card) => (
        <CounterPostcard key={card.province} card={card} lang={lang} />
      ))}
    </section>
  );
}
