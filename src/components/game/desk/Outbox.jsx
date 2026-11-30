import { toast } from "sonner";
import { EmptyState } from "@/components/game/ui";
import { t, tf } from "@/lib/i18n";
import { DeskSection, Pill, copyText, monthLabel } from "./parts";

// The month's one message, built as the owner goes, and whether each decision has reached the game.
export default function Outbox({ message, decisions, sent, onCopied, lang }) {
  const past = Object.entries(sent).sort(([a], [b]) => (a < b ? 1 : -1));
  return (
    <DeskSection id="outbox" title={t("deskOutboxMessage", lang)} sub={t("deskOutboxSub", lang)}>
      {message ? (
        <>
          <pre data-testid="outbox-message" className="selectable surface max-h-[420px] overflow-auto whitespace-pre-wrap break-words p-3.5 font-mono text-fine leading-relaxed">
            {message}
          </pre>
          <button
            type="button"
            onClick={() => {
              copyText(message);
              onCopied();
              toast(t("deskCopied", lang));
            }}
            className="btn btn-primary mb-1.5 self-start px-6"
          >
            {t("deskCopyMessage", lang)}
          </button>
        </>
      ) : (
        <EmptyState>{t("deskOutboxEmpty", lang)}</EmptyState>
      )}
      {decisions.length > 0 && (
        <>
          <h3 className="mt-1 font-display text-lg font-bold">{t("deskDecisions", lang)}</h3>
          <ul className="flex flex-col gap-2">
            {decisions.map((decision) => (
              <li key={decision.id} data-testid="outbox-decision" data-landed={decision.landed} className="surface flex items-center justify-between gap-3 px-3.5 py-2.5">
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-read font-extrabold">{decision.label}</span>
                  <span className="text-xs font-bold text-dim">{[decision.heading, decision.month].filter(Boolean).join(" · ")}</span>
                </span>
                <Pill tint={decision.landed ? "bg-tint-mint" : "bg-tint-butter"}>{t(decision.landed ? "deskLanded" : "deskNotLanded", lang)}</Pill>
              </li>
            ))}
          </ul>
        </>
      )}
      {past.length > 0 && (
        <details>
          <summary className="min-h-11 cursor-pointer py-2 font-display text-lg font-bold">{t("deskPastMessages", lang)}</summary>
          <ul className="flex flex-col gap-2">
            {past.map(([month, data]) => (
              <li key={month} className="surface flex flex-col gap-1.5 p-3.5">
                <span className="text-note font-extrabold">{tf("deskSentOn", lang, { month: monthLabel(month), day: data.on || "" })}</span>
                <pre className="selectable max-h-48 overflow-auto whitespace-pre-wrap break-words font-mono text-fine">{data.text}</pre>
              </li>
            ))}
          </ul>
        </details>
      )}
    </DeskSection>
  );
}
