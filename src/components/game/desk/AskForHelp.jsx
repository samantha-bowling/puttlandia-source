import { useState } from "react";
import { toast } from "sonner";
import { kindByAsset } from "@/lib/companion-kinds";
import { optionKey, questionFor, questionKey } from "@/lib/ballots";
import { packFor } from "@/lib/desk-packs";
import { t } from "@/lib/i18n";
import { copyText, monthLabel } from "./parts";

// Ask for help (milestone 6, step 6.13): a manila requisition envelope, "Form R", that copies a ready prompt for the
// owner's own Claude session. It never sends anything. What goes in is the area's totals, the game's own words and the
// owner's question (src/lib/desk-packs.js); never a player's id, email, name or words.
export default function AskForHelp({ desk, areaId, tabId }) {
  const { lang } = desk;
  if (!desk.data) return null;
  const month = desk.ballot?.box.month;
  const asked = questionFor(month || "");
  const inputs = {
    monthName: monthLabel(desk.month),
    pacing: desk.pacing,
    volumes: desk.volumes,
    said: desk.said,
    holes: desk.data.report?.rows || [],
    approvedCompanion: (desk.companions || []).find((row) => row.status === "approved" && !kindByAsset(row.key)) || null,
    ballotWords: asked ? { month, question: t(questionKey(month), lang), options: asked.options.map((id) => ({ id, words: t(optionKey(month, id), lang) })), tally: desk.ballot.tally, box: desk.ballot.box } : null,
  };
  return <AskEnvelope build={(question) => packFor(areaId, tabId, inputs, question)} lang={lang} />;
}

// The envelope itself: open it, ask your own question or keep the pack's, and copy. `build(question)` gives the pack
// ({ text, question }) or null. Used by each desk area's pack and by a chapter's galley.
export function AskEnvelope({ build, contents = "deskAskContents", lang }) {
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const pack = build(question.trim() || undefined);
  if (!pack) return null;
  const copy = async () => toast(t((await copyText(build(question.trim() || undefined).text)) ? "deskAskCopied" : "deskAskNotCopied", lang));
  return (
    <section data-testid="desk-ask" className="flex flex-col gap-2 rounded-tile border border-[#C9A86A] bg-[#E8D3A5] px-4 py-3 shadow-lip">
      <button type="button" aria-expanded={open} onClick={() => setOpen((was) => !was)} className="flex min-h-11 items-center justify-between gap-3 text-left">
        <span className="flex flex-col">
          <span className="font-mono text-fine font-extrabold uppercase tracking-[0.12em]">{t("deskAskForm", lang)}</span>
          <span className="font-display text-read font-bold">{t("deskAsk", lang)}</span>
        </span>
        <span aria-hidden="true" className="font-mono text-note font-bold">
          {open ? "−" : "+"}
        </span>
      </button>
      {open && (
        <div className="flex flex-col gap-2">
          <p className="font-mono text-note font-bold">{t(contents, lang)}</p>
          <label className="flex flex-col gap-1 text-note font-extrabold">
            {t("deskAskQuestion", lang)}
            <textarea className="field selectable min-h-20 font-mono" placeholder={pack.question} value={question} onChange={(event) => setQuestion(event.target.value)} />
          </label>
          <button type="button" onClick={copy} className="btn btn-primary mb-1 h-11 self-start px-4 text-read">
            {t("deskAskCopy", lang)}
          </button>
        </div>
      )}
    </section>
  );
}
