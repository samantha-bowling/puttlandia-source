import { useFinePointer } from "@/design/hooks";
import { Said } from "@/design/scene";
import { t } from "@/lib/i18n";

// The Clerk is the Records Office's keeper, in the Ministry's even voice (src/lib/voices.js, MINISTRY_VOICES).
export const CLERK = "keeper:records";

// When the Clerk made her offer: the card is drawn again after every putt (it hides while the ball rolls), and she says
// it only the first time.
let clerkOfferedAt = null;

// After this many strokes on the entry hole without sinking it, the clerk offers the papers anyway. It is an
// introduction, not a test: the offer can be turned down, and the hole can be putted at or restarted as often as the
// player likes.
export const ENTRY_WAVE_AT = 6;

// The entry hole's thumb zone (docs/onboarding-review.md, finding 2). Before the first putt, the one lesson; after a
// miss, how aiming works; from ENTRY_WAVE_AT strokes, the clerk's offer, and once that is turned down, a key to take
// it up later. Shown only while the ball is still.
//   strokes   strokes taken so far
//   moving    the ball is rolling
//   declined  the offer was turned down (kept by the hole, since this is not drawn while aiming); onDecline says so
//   onPapers  takes the player to their papers without sinking the hole; left out, the clerk offers nothing (a player
//             who has played before)
export default function EntryCoach({ strokes, moving, declined, onDecline, lang, onPapers }) {
  const keys = useFinePointer();
  if (moving) return null;
  const line = "rounded-card bg-ink px-[18px] py-3 text-center text-base font-extrabold leading-snug text-paper";

  if (strokes === 0) {
    return (
      <p data-testid="entry-coach" className={line}>
        {t("entryCoach", lang)}
        {keys && <span className="block text-sm font-bold text-gold">{t("entryCoachKeys", lang)}</span>}
      </p>
    );
  }

  const offered = Boolean(onPapers) && strokes >= ENTRY_WAVE_AT;
  // The stroke the offer first showed at, this attempt (a restart, back under ENTRY_WAVE_AT, forgets it).
  if (strokes < ENTRY_WAVE_AT) clerkOfferedAt = null;
  if (offered && !declined) {
    if (clerkOfferedAt === null) clerkOfferedAt = strokes;
    return (
      <section data-testid="entry-wave" role="status" aria-labelledby="entry-wave-title" className="pointer-events-auto flex w-full flex-col gap-2.5 rounded-sheet bg-paper p-5 shadow-sheet">
        <div className="flex flex-col gap-0.5">
          <p className="eyebrow">{t("entryWaveEyebrow", lang)}</p>
          <h2 id="entry-wave-title" className="font-display text-head font-bold leading-[1.1]">
            {t("entryWaveTitle", lang)}
          </h2>
          {/* Said once, as the offer first appears: the card comes back after every putt, the Clerk does not repeat herself. */}
          <Said who={CLERK} active={strokes === clerkOfferedAt} text={t("entryWaveLine", lang)} className="text-read font-bold text-dim" />
        </div>
        <button type="button" data-testid="entry-wave-go" onClick={onPapers} className="btn btn-primary mb-1.5 w-full">
          {t("entryWaveGo", lang)}
        </button>
        <button type="button" onClick={onDecline} className="btn btn-quiet w-full">
          {t("entryWaveStay", lang)}
        </button>
      </section>
    );
  }

  return (
    <>
      <p data-testid="entry-coach" className={line}>
        {t("entryCoachMiss", lang)}
      </p>
      {offered && declined && (
        <button type="button" data-testid="entry-papers" onClick={onPapers} className="btn btn-secondary pointer-events-auto mb-1">
          {t("entryPapersKey", lang)}
        </button>
      )}
    </>
  );
}
