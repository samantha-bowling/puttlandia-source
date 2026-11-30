import { useMemo } from "react";
import { BookOpen } from "lucide-react";
import { BOOK, BookletField, machineLines, wearOf } from "@/components/game/passport/Booklet";
import { dayKey } from "@/lib/clock";
import { t, tf } from "@/lib/i18n";
import { hasHome } from "@/rpg/home";
import { isEnumerator } from "@/rpg/afterwards";
import { stampsOf } from "@/rpg/moments";
import { defsFor, questLine } from "@/rpg/quests/index";
import { isPlaying } from "@/rpg/runtime";
import { getState, useMinistryState } from "@/rpg/store";
import { titleOf } from "@/rpg/titles";
import { trackOf } from "@/rpg/tracks";
import { openCensus } from "@/rpg/ui/Census";
import { doingOf, useDocket } from "@/rpg/ui/Docket";
import { TYPE, useTypewriter } from "@/rpg/ui/Deliveries";
import { VisaPage } from "@/rpg/ui/Moments";
import { PapersPage } from "@/rpg/ui/Papers";
import { FlavourFrames } from "@/rpg/ui/Flavour";
import { FreedomSeals } from "@/rpg/ui/Standing";

// Ministry Permits in the passport (step 2.9, docs/rpg-design.md 5.4 and R1). The booklet itself is golf's now (owner,
// 2026-11-16, option 1: one booklet, not two; src/components/game/passport/Booklet.jsx): its navy cover, its data
// page, its wear and its machine line began here. The layer adds what is its own: the Ministry's title and where the
// bearer lives on the data page (slot "passport.data"), the grade as a gold-foil seal by the signature
// ("passport.seal"), and a spread behind its own tab ("passport.spreads"): the one next step on an endorsement slip
// under a paperclip and the visa page of stamps facing the papers, the flavour permits and the Census Book.

// Kept here for the tests that read them from the layer.
export { machineLines, wearOf };

// The layer's state while the bearer has taken up the Ministry and finished its prologue; null otherwise.
function useBearer() {
  const state = useMinistryState();
  return isPlaying(state) && state.quests?.prologue?.done ? state : null;
}
export function ministryInPassport() {
  const state = getState();
  return isPlaying(state) && Boolean(state.quests?.prologue?.done);
}

export function GradeSeal({ grade, lang }) {
  const points = [];
  for (let i = 0; i < 48; i++) {
    const r = i % 2 === 0 ? 50 : 45;
    const a = (i * Math.PI) / 24;
    points.push(`${(60 + r * Math.cos(a)).toFixed(1)},${(60 + r * Math.sin(a)).toFixed(1)}`);
  }
  return (
    <svg role="img" aria-label={tf("bookletGrade", lang, { n: grade })} width="74" height="74" viewBox="0 0 120 120" className="shrink-0 -rotate-[8deg]" style={{ filter: "drop-shadow(0 2px 1px rgba(80,50,0,0.35))" }}>
      <defs>
        <radialGradient id="ministry-seal" cx="38%" cy="32%">
          <stop offset="0" stopColor="#FFF1B8" />
          <stop offset="0.55" stopColor="#E6C05C" />
          <stop offset="1" stopColor="#A97E22" />
        </radialGradient>
      </defs>
      <polygon points={points.join(" ")} fill="url(#ministry-seal)" stroke="#94701E" strokeWidth="1.5" />
      <circle cx="60" cy="60" r="34" fill="none" stroke="#94701E" strokeWidth="1.6" strokeDasharray="2 3" />
      <text x="60" y="48" textAnchor="middle" fontFamily="Newsreader, Georgia, serif" fontSize="11" fontWeight="800" letterSpacing="2" fill="#6B4E12">
        {t("bookletSealWord", lang)}
      </text>
      <text x="60" y="80" textAnchor="middle" fontFamily="Newsreader, Georgia, serif" fontSize="34" fontWeight="800" fill="#5A400C">
        {grade}
      </text>
    </svg>
  );
}

// On the data page, under the name: the Ministry's title for the bearer and where they live.
export function PassportData({ lang }) {
  const state = useBearer();
  if (!state) return null;
  const title = titleOf(trackOf(state.ledger, "grade").step);
  const titleWords = title.term ? tf("gradeTerm", lang, { title: t(title.key, lang), n: title.term }) : t(title.key, lang);
  return (
    <>
      <BookletField label={t("bookletTitle", lang)} className="font-news text-[15px] font-extrabold leading-tight">
        {titleWords}
      </BookletField>
      <BookletField label={t("bookletOf", lang)} className="text-[13px] font-bold leading-tight">
        {t(hasHome(state) ? "bookletOfHome" : "bookletOfTown", lang)}
      </BookletField>
      {/* Volume One filed (milestone 4, 8.1): the appointment under the title. */}
      {isEnumerator(state) && (
        <BookletField label={t("bookletAppointment", lang)} className="font-news text-[15px] font-extrabold leading-tight">
          {t("apptTitle", lang)}
        </BookletField>
      )}
    </>
  );
}

// By the signature: the grade, as a gold-foil seal.
export function PassportSeal({ lang }) {
  const state = useBearer();
  if (!state) return null;
  return <GradeSeal grade={trackOf(state.ledger, "grade").step} lang={lang} />;
}

// The Ministry's spread: the endorsement slip and the visa page on the left page, the papers, the flavour permits and
// the Census Book on the right. `Page` is the booklet's page; `wide` lays the two side by side.
export function MinistrySpread({ wide, Page, lang }) {
  const state = useMinistryState();
  const entries = useDocket();
  useTypewriter();
  const stamps = useMemo(() => stampsOf(state, { defs: defsFor(state.quests, dayKey()) }), [state]);
  const first = entries[0];
  const next = first ? questLine(defsFor(state.quests, dayKey())(first.id), doingOf(first), first.cast, lang) : "";
  return (
    <>
      <Page fold={wide ? "right" : null} n={wide ? 8 : null}>
        {next && (
          <div data-testid="passport-endorsement" className="relative mx-1.5 mt-2 flex -rotate-[1.2deg] items-center gap-3 rounded-sm border bg-letter py-3 pl-4 pr-3.5" style={{ borderColor: "#E2D6B8", boxShadow: "0 3px 0 rgba(31,27,77,0.12)" }}>
            <svg aria-hidden="true" width="18" height="46" viewBox="0 0 18 46" className="absolute -top-4 left-[18px]">
              <path d="M5 40V9a4 4 0 0 1 8 0v26a2 2 0 0 1-4 0V12" fill="none" stroke="#8D939C" strokeWidth="2.4" strokeLinecap="round" />
            </svg>
            <span className="ml-2 rotate-180 border-l pl-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#C8322B] [writing-mode:vertical-rl]" style={{ ...TYPE, borderColor: "#E2D6B8" }}>
              {t("bookletNext", lang)}
            </span>
            <span className="font-news text-[17px] font-bold italic leading-snug">{next}</span>
          </div>
        )}
        <VisaPage stamps={stamps} lang={lang} slots={stamps.length > 6 ? stamps.length + 3 - (stamps.length % 3) : 6}>
          <FreedomSeals lang={lang} />
        </VisaPage>
      </Page>
      <Page fold={wide ? "left" : null} n={wide ? 9 : null}>
        <PapersPage lang={lang} />
        <FlavourFrames lang={lang} />
        {/* The Census Book, bound in its own leather with a stitched spine, so it looks like the book it opens. */}
        <button
          type="button"
          onClick={() => openCensus()}
          data-testid="passport-census"
          className="relative mx-1 mb-1.5 flex min-h-14 items-center justify-center gap-2.5 rounded-l-md rounded-r-[14px] pl-6 pr-4 font-news text-[19px] font-extrabold italic text-[#FBF7EC] active:translate-y-0.5"
          style={{ background: "linear-gradient(90deg, #4E2716, #6E3B24 20%, #7D4630)", boxShadow: "0 5px 0 #3A1D10, 0 9px 16px rgba(40,20,8,0.3)" }}
        >
          <span aria-hidden="true" className="absolute bottom-2 left-1.5 top-2 w-1.5 rounded" style={{ background: "repeating-linear-gradient(#C99A5B 0 6px, #8B5E2E 6px 10px)", opacity: 0.8 }} />
          <BookOpen aria-hidden="true" size={20} strokeWidth={2.4} />
          {t("bookletCensus", lang)}
        </button>
      </Page>
    </>
  );
}
