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
import { useLayerProvinces } from "@/rpg/ui/world-read";
import { COLOR } from "@/design/tokens";

// The delegate's postcard at the Post Office (src/rpg/delegate-postcards.js; the canvas, ArrPostcard and DeskPostcard):
// card stock, a stamp, a postmark "Posted beyond the frontier", three lines in the delegate's hand. The picture side is
// a big-letter "Greetings from" card in the province's colour. On a phone it turns over with a key (slot
// "post.letters"); on a computer both sides lie on the counter at once (slot "post.counter").

function Front({ card, tint, lang }) {
  return (
    <div data-testid="postcard-front" className="flex aspect-[3/2] w-full flex-col justify-center gap-1 rounded-paper bg-letter p-2 shadow-paper-lift">
      <div className="flex h-full flex-col items-center justify-center gap-1 rounded-[6px] px-4 text-center" style={{ background: tint }}>
        <span className="font-hand text-2xl leading-none text-ink">{t("chdPostcardGreetings", lang)}</span>
        <span className="font-news text-[2.6rem] font-extrabold uppercase leading-none tracking-wide text-paper [text-shadow:2px_3px_0_rgb(31_27_77)]">{provinceShortName(card.province) || card.province}</span>
      </div>
    </div>
  );
}

function Back({ card, lang }) {
  const lower = t(card.oddity, lang);
  const oddity = lower ? lower[0].toLowerCase() + lower.slice(1) : "";
  return (
    <article data-testid="delegate-postcard" className="relative flex aspect-[3/2] w-full flex-col gap-2 rounded-paper bg-letter px-5 pb-4 pt-4 text-ink shadow-paper-lift">
      <span aria-hidden="true" className="absolute right-4 top-4 h-14 w-12 rounded-sm border-2 border-dashed border-pen/60 bg-airmail/40" />
      <span className="font-mono text-xs font-bold uppercase tracking-widest text-dim">{t("chdPostcardMark", lang)}</span>
      <p className="m-0 max-w-[80%] font-hand text-2xl leading-snug text-pen">{card.lines.map((key) => tf(key, lang, { oddity })).join(" ")}</p>
      <span className="mt-auto self-end font-hand text-xl text-pen">{tf("chdPostcardSigned", lang, { name: personName(card.delegate, lang) })}</span>
    </article>
  );
}

function useCards() {
  const state = useMinistryState();
  return isPlaying(state) ? postcardsOn(dayKey()) : [];
}

// On a phone: the message side, turned over with a key to the picture.
export default function DelegatePostcard({ lang }) {
  const cards = useCards();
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

// On a computer: both sides at once, on the counter.
export function PostcardCounter({ lang }) {
  const cards = useCards();
  const wide = useWideScreen();
  const provinces = useLayerProvinces();
  if (!wide || !cards.length) return null;
  return (
    <section aria-label={t("chdPostcardHead", lang)} className="flex flex-col gap-3 rounded-card bg-[#8A5A32] p-4 shadow-sheet">
      <h3 className="m-0 font-display text-head font-bold text-[#FFF3D6]">{t("chdPostcardHead", lang)}</h3>
      {cards.map((card) => (
        <div key={card.province} className="grid grid-cols-2 gap-5">
          <div className="-rotate-2">
            <Front card={card} tint={provinces.find((p) => p.id === card.province)?.colors?.accent || COLOR.tint.sky} lang={lang} />
          </div>
          <div className="rotate-1">
            <Back card={card} lang={lang} />
          </div>
        </div>
      ))}
    </section>
  );
}
