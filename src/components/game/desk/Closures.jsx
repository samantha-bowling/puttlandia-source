import { toast } from "sonner";
import { EmptyState } from "@/components/game/ui";
import { t, tf } from "@/lib/i18n";
import { DeskSection, copyText } from "./parts";

// Players asking to have their sign-in removed. Only Base44's dashboard can remove one, so this is the owner's list of
// who to go and remove. It has a tab of its own in Players, so with nobody waiting it says so.
export default function Closures({ requests, marksLive, busy, onFinish, onDismiss, lang }) {
  return (
    <DeskSection id="closures" title={t("deskClosures", lang)} sub={t("deskClosuresSub", lang)}>
      {!requests.length && <EmptyState>{t("deskClosuresNone", lang)}</EmptyState>}
      <ul className="flex flex-col gap-2">
        {requests.map((request) => (
          <li key={request.id} data-testid="desk-closure" className="surface flex flex-col gap-2 px-3.5 py-3">
            <p className="selectable text-read font-extrabold [overflow-wrap:anywhere]">{request.email || t("deskClosureNoEmail", lang)}</p>
            <p className="selectable text-note font-bold text-dim [overflow-wrap:anywhere]">
              {tf("deskClosureAsked", lang, { day: request.day })} · {tf("deskClosureId", lang, { id: request.userId })}
            </p>
            {request.played && <p className="rounded-tile bg-tint-butter px-3 py-2 text-note font-extrabold">{t("deskClosurePlayed", lang)}</p>}
            <div className="flex flex-wrap gap-2">
              {request.email && (
                <button
                  type="button"
                  onClick={() => {
                    copyText(request.email);
                    toast(t("deskClosureCopied", lang));
                  }}
                  className="btn btn-secondary mb-1 h-11 px-4 text-read"
                >
                  {t("deskClosureCopy", lang)}
                </button>
              )}
              {request.played ? (
                <button type="button" disabled={!marksLive} onClick={() => onDismiss(request.id)} className="btn btn-secondary mb-1 h-11 px-4 text-read">
                  {t("deskClosureDismiss", lang)}
                </button>
              ) : (
                <button type="button" disabled={busy === request.id} onClick={() => onFinish(request.id)} className="btn btn-primary mb-1 h-11 px-4 text-read">
                  {t("deskClosureDone", lang)}
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </DeskSection>
  );
}
