import { Link } from "@tanstack/react-router";
import { EmptyState } from "@/components/game/ui";
import { ORDER_NUMBERS, ORDER_SCREENS, orderProblems, orderTooLong, workOrder } from "@/lib/feedback";
import { t, tf } from "@/lib/i18n";
import { TRANSLATIONS } from "@/lib/strings";
import { cn } from "@/lib/utils";
import { DeskSection, Pill } from "./parts";

// The Outbox's work orders (planning doc feedback-loop, section 5): one change, one message for Base44's agent, from a
// fixed template. The owner picks the theme and the class and writes what changes; the desk writes the rest, and will
// not write an order while anything is wrong with it.

const CLASSES = ["words", "numbers", "screen"];

function Field({ label, value, onChange, testId, max, wide }) {
  return (
    <label className={cn("flex min-w-0 flex-col gap-1 text-note font-extrabold", wide && "sm:col-span-2")}>
      {label}
      <input data-testid={testId} className="field selectable" value={value || ""} maxLength={max} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function Composer({ desk, themes }) {
  const { lang, orderDraft: draft, setOrderDraft } = desk;
  const theme = themes.find((row) => row.key === draft.theme) || null;
  const patch = (next) => setOrderDraft({ ...draft, ...next });
  const id = desk.orderId;
  const letters = desk.said?.letters;
  const problems = id ? orderProblems({ id, day: desk.today, theme, draft, letters }) : ["id"];
  if (!problems.length && orderTooLong({ id, day: desk.today, theme, draft, letters })) problems.push("order-long");
  const order = problems.length ? null : workOrder({ id, day: desk.today, theme, draft, letters });
  const current = draft.cls === "words" && Object.hasOwn(TRANSLATIONS.en, draft.key || "") ? TRANSLATIONS.en[draft.key] : null;
  return (
    <article data-testid="feedback-composer" className="flex flex-col gap-3 rounded-card bg-tint-sand p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-name font-bold">{tf("feedbackWriting", lang, { id: id || "" })}</h3>
        <button type="button" onClick={() => setOrderDraft(null)} className="btn btn-secondary mb-1 h-11 px-4 text-read">
          {t("feedbackDiscard", lang)}
        </button>
      </div>
      <label className="flex flex-col gap-1 text-note font-extrabold">
        {t("feedbackOrderTheme", lang)}
        <select className="field" value={draft.theme || ""} onChange={(event) => patch({ theme: event.target.value })}>
          <option value="">{t("feedbackPickTheme", lang)}</option>
          {themes.map((row) => (
            <option key={row.key} value={row.key}>
              {`${row.title || t(`letterKind_${row.kind}`, lang)} (${row.score})`}
            </option>
          ))}
        </select>
      </label>
      <fieldset className="flex flex-col gap-1">
        <legend className="pb-1 text-note font-extrabold">{t("feedbackClass", lang)}</legend>
        <div className="flex flex-wrap gap-1.5" role="group">
          {CLASSES.map((cls) => {
            const closed = cls === "numbers" && !ORDER_NUMBERS.length;
            return (
              <button key={cls} type="button" disabled={closed} aria-pressed={draft.cls === cls} onClick={() => patch({ cls })} className={cn("h-11 rounded-tile px-3.5 text-note font-extrabold disabled:text-dim", draft.cls === cls ? "bg-ink text-paper" : "bg-white text-ink")}>
                {t(closed ? "feedbackClassNumbersClosed" : `feedbackClass_${cls}`, lang)}
              </button>
            );
          })}
          <button type="button" disabled className="h-11 rounded-tile bg-white px-3.5 text-note font-extrabold text-dim">
            {t("feedbackClassEngine", lang)}
          </button>
        </div>
        <p className="text-xs font-bold text-dim">{t(`feedbackClassSub_${draft.cls}`, lang)}</p>
      </fieldset>
      <div className="grid gap-3 sm:grid-cols-2">
        {draft.cls === "words" && (
          <>
            <Field label={t("feedbackKey", lang)} value={draft.key} onChange={(key) => patch({ key: key.trim() })} testId="feedback-key" max={80} />
            <p className="self-end text-note font-bold text-dim [overflow-wrap:anywhere]">{current !== null ? tf("feedbackKeyNow", lang, { text: current }) : t("feedbackKeyFind", lang)}</p>
            <Field label={t("feedbackNewWords", lang)} value={draft.text} onChange={(text) => patch({ text })} testId="feedback-words" max={300} wide />
          </>
        )}
        {draft.cls === "numbers" && (
          <>
            <label className="flex flex-col gap-1 text-note font-extrabold">
              {t("feedbackNumber", lang)}
              <select className="field" value={draft.number || ""} onChange={(event) => patch({ number: event.target.value })}>
                <option value="">{t("feedbackPickNumber", lang)}</option>
                {ORDER_NUMBERS.map((row) => (
                  <option key={row.id} value={row.id}>{`${row.id} (${row.min} to ${row.max})`}</option>
                ))}
              </select>
            </label>
            <Field label={t("feedbackNewNumber", lang)} value={draft.value} onChange={(value) => patch({ value })} max={4} />
          </>
        )}
        {draft.cls === "screen" && (
          <>
            <label className="flex flex-col gap-1 text-note font-extrabold sm:col-span-2">
              {t("feedbackScreen", lang)}
              <select data-testid="feedback-screen" className="field" value={draft.screen || ""} onChange={(event) => patch({ screen: event.target.value })}>
                <option value="">{t("feedbackPickScreen", lang)}</option>
                {ORDER_SCREENS.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.file.replace("src/components/game/", "")}
                  </option>
                ))}
              </select>
            </label>
            <Field label={t("feedbackSentence", lang)} value={draft.change} onChange={(change) => patch({ change })} testId="feedback-change" max={240} wide />
          </>
        )}
        <Field label={t("feedbackGazette", lang)} value={draft.gazette} onChange={(gazette) => patch({ gazette })} testId="feedback-gazette" max={130} wide />
      </div>
      {problems.length > 0 && (
        <ul role="status" data-testid="feedback-problems" className="flex flex-col gap-1 text-xs font-extrabold text-pop-deep">
          {problems.map((problem) => (
            <li key={problem}>{t(`feedbackProblem_${problem}`, lang)}</li>
          ))}
        </ul>
      )}
      {order && (
        <>
          <h4 className="text-note font-extrabold">{t("feedbackAgentGets", lang)}</h4>
          <pre data-testid="feedback-order" className="selectable surface max-h-[420px] overflow-auto whitespace-pre-wrap break-words p-3.5 font-mono text-fine leading-relaxed">
            {order.text}
          </pre>
        </>
      )}
      <button type="button" disabled={!order || !desk.data.marksLive || Boolean(desk.busy)} onClick={() => desk.keepOrder(order)} data-testid="feedback-keep-order" className="btn btn-primary mb-1.5 self-start px-6">
        {tf("feedbackKeepOrder", lang, { id: id || "" })}
      </button>
      <p className="text-xs font-bold text-dim">{t("feedbackKeepThenCopy", lang)}</p>
    </article>
  );
}

export default function WorkOrders({ desk }) {
  const { lang, feedback, orders } = desk;
  if (!feedback) return null;
  const themes = feedback.themes.filter((theme) => theme.orderable && (theme.tray === "fix_now" || theme.tray === "this_month"));
  return (
    <DeskSection id="work-orders" title={t("feedbackOrders", lang)} sub={t("feedbackOrdersSub", lang)}>
      {desk.orderDraft ? (
        <Composer desk={desk} themes={themes} />
      ) : themes.length ? (
        <button type="button" onClick={() => desk.setOrderDraft({ theme: themes[0].key, cls: "words" })} className="btn btn-primary mb-1.5 self-start px-6">
          {t("feedbackNewOrder", lang)}
        </button>
      ) : (
        <EmptyState>
          {t("feedbackNoOrderable", lang)}{" "}
          <Link to="/surveyor" search={{ area: "players", tab: "themes" }} className="underline">
            {t("feedbackGoThemes", lang)}
          </Link>
        </EmptyState>
      )}
      {orders.length > 0 && (
        <ul className="flex flex-col gap-2">
          {orders.map((order) => (
            <li key={order.id} data-testid="feedback-order-row" data-landed={order.landed} className="surface flex items-center justify-between gap-3 px-3.5 py-2.5">
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-read font-extrabold">{order.id}</span>
                <span className="text-xs font-bold text-dim">{[t(`feedbackClass_${order.cls}`, lang), tf("feedbackCopiedOn", lang, { day: order.day }), t(order.sentAt ? "feedbackSent" : "feedbackNotSent", lang)].join(" · ")}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                {!order.landed && order.text && (
                  <button type="button" onClick={() => desk.copyOrder(order)} data-testid="feedback-copy-order" className={cn("btn mb-1 h-11 px-3 text-note", order.sentAt ? "btn-secondary" : "btn-primary")}>
                    {t(order.sentAt ? "feedbackCopyAgain" : "feedbackCopyOrder", lang)}
                  </button>
                )}
                <Pill tint={order.landed ? "bg-tint-mint" : "bg-tint-butter"}>{t(order.landed ? "deskLanded" : "deskNotLanded", lang)}</Pill>
              </span>
            </li>
          ))}
        </ul>
      )}
    </DeskSection>
  );
}
