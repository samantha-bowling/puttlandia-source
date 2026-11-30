import { CheckCircle2, TriangleAlert } from "lucide-react";
import { lineProblems } from "@/dialogue/voice";
import { MARK_STATUSES } from "@/lib/desk";
import { formatDate, monthStart } from "@/lib/clock";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";

// "2027-02" as "February 2027" (or "1 February 2027" with `day`).
export function monthLabel(month, day = false) {
  return formatDate(monthStart(month), { ...(day ? { day: "numeric" } : {}), month: "long", year: "numeric" });
}

export function Pill({ tint, children }) {
  return <span className={cn("shrink-0 rounded-full px-2.5 py-0.5 text-xs font-extrabold", tint)}>{children}</span>;
}

export function DeskSection({ id, title, sub, action, children }) {
  return (
    <section id={`desk-${id}`} data-testid={`desk-${id}`} className="flex scroll-mt-4 flex-col gap-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col gap-0.5">
          <h2 className="font-display text-key font-bold leading-tight">{title}</h2>
          {sub && <p className="text-note font-bold text-dim">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function voiceMessage(problem, lang) {
  if (problem.rule === "blocked") return tf("deskVoiceBlocked", lang, { words: problem.words.join(", ") });
  if (problem.rule === "length") return tf("deskVoiceLength", lang, { length: problem.length, max: problem.max });
  return t("deskVoiceEmoji", lang);
}

// A line the owner writes, checked as it is typed by the rules the tests use (src/dialogue/voice.js). Every written
// line on the desk goes through this, so the story's hero lines and the ballot's options get it for nothing.
export function VoiceField({ label, value, onChange, placeholder, max, lang, testId }) {
  const problems = lineProblems(value, { max });
  return (
    <label className="flex flex-col gap-1 text-note font-extrabold">
      {label}
      <input data-testid={testId} className="field selectable" placeholder={placeholder} value={value} aria-invalid={problems.length > 0} onChange={(event) => onChange(event.target.value)} />
      {value &&
        (problems.length ? (
          <span role="status" className="flex items-center gap-1.5 text-xs font-extrabold text-pop-deep">
            <TriangleAlert aria-hidden="true" size={14} strokeWidth={2.8} />
            {problems.map((problem) => voiceMessage(problem, lang)).join(" ")}
          </span>
        ) : (
          <span className="flex items-center gap-1.5 text-xs font-bold text-dim">
            <CheckCircle2 aria-hidden="true" size={14} strokeWidth={2.8} />
            {t("deskVoiceFine", lang)}
          </span>
        ))}
    </label>
  );
}

// Copies `text`; the promise says whether it worked (callers that do not need to know may ignore it).
export function copyText(text) {
  if (typeof navigator === "undefined" || !navigator.clipboard) return Promise.resolve(false);
  return navigator.clipboard.writeText(text).then(
    () => true,
    () => false
  );
}

// Read, fixed or noted, on a letter or a hole's feedback.
export function Marks({ current, disabled, onMark, lang }) {
  return (
    <div className="flex shrink-0 gap-1" role="group">
      {MARK_STATUSES.map((status) => (
        <button key={status} type="button" disabled={disabled} aria-pressed={current === status} onClick={() => onMark(status)} className={cn("h-11 rounded-tile px-2.5 text-note font-extrabold", current === status ? "bg-ink text-paper" : "bg-tint-dune text-ink")}>
          {t(`deskMark_${status}`, lang)}
        </button>
      ))}
    </div>
  );
}
