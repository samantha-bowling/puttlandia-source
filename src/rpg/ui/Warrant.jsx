// The Records Office's clerk (slot "records.clerk"): a Royal Warrant read aloud while one waits (milestone 6, step
// 6.10; docs/design/m6-companions-conversations-desk.md 1.3), and the permits window once the appointment is made.
// The warrant itself is the register's own paper (KindPaper, tier "royal"): a choice of the Royal kinds open, a coat
// and a name; the seal is pressed, and the animal waits in the garden for the player's next visit home.
import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { t, tf } from "@/lib/i18n";
import { renderName } from "@/lib/names";
import { getSave } from "@/lib/player-store";
import { WARRANT_FROM, warrantKinds } from "@/rpg/companions/warrant";
import { kindWords } from "@/rpg/ui/Companion";
import { RecordsPermits } from "@/rpg/ui/Permits";
import { KindPaper, useCompanionProgress } from "@/rpg/ui/Register";
import { SceneLine } from "@/rpg/ui/Scene";
import { useMinistryState } from "@/rpg/store";
import { COLOR } from "@/design/tokens";

export function RecordsDesk({ onClose, lang }) {
  return (
    <>
      <RecordsWarrant onClose={onClose} lang={lang} />
      <RecordsPermits lang={lang} />
    </>
  );
}

export function RecordsWarrant({ onClose, lang }) {
  const state = useMinistryState();
  const navigate = useNavigate();
  const { progress } = useCompanionProgress(state);
  const kinds = warrantKinds(state, progress);
  // The kinds on the paper, fixed when it opens: once sealed the household holds one, and the paper stays on its
  // issued page until its key. (The slot itself stays while the appointment holds, as it does by Grade 15; if it did
  // not, only the issued page would close early: the animal is adopted all the same.)
  const [paper, setPaper] = useState(null);
  if (paper) {
    return (
      <KindPaper
        tier="royal"
        kinds={paper}
        state={state}
        seed={getSave()?.device || ""}
        progress={progress}
        household={renderName(getSave()?.name) || null}
        fromCrate
        onBack={() => setPaper(null)}
        onIssued={() => {
          setPaper(null);
          onClose?.();
          navigate({ to: "/home" });
        }}
        goKey="compWarrantGo"
        overSheet
        lang={lang}
      />
    );
  }
  if (!kinds.length) return null;
  // The Clerk names what the Crown has written about: one kind, both of a choice of two, or how many.
  const words = kinds.map((id) => kindWords({ kind: id }, lang).kind);
  const clerkLine =
    words.length > 2 ? t("compWarrantClerkMany", lang) : words.length > 1 ? tf("compWarrantClerkTwo", lang, { a: words[0], b: words[1] }) : tf("compWarrantClerk", lang, { kind: words[0] });
  return (
    <section aria-label={t("compWarrantHead", lang)} data-testid="records-warrant" className="flex flex-col gap-3">
      <SceneLine line={{ who: WARRANT_FROM }} text={t("compWarrantRead", lang)} lang={lang} />
      <SceneLine line={{ who: WARRANT_FROM }} text={clerkLine} lang={lang} />
      <button
        type="button"
        data-autofocus
        onClick={() => setPaper(kinds)}
        className="flex min-h-[64px] items-center gap-3 rounded-control bg-paper px-3.5 py-2.5 text-left shadow-lip"
      >
        <span aria-hidden="true" className="flex h-12 w-10 shrink-0 rotate-2 items-center justify-center rounded-md shadow-lip" style={{ background: `linear-gradient(#FFF6DA, ${COLOR.tint.butter})` }}>
          <span className="h-5 w-5 rounded-full shadow-lip" style={{ background: COLOR.popDeep }} />
        </span>
        <span className="flex flex-1 flex-col">
          <span className="font-display text-read font-bold">{t("compWarrantKey", lang)}</span>
          <span className="text-note font-bold text-dim">{t("compWarrantKeySub", lang)}</span>
        </span>
      </button>
    </section>
  );
}
