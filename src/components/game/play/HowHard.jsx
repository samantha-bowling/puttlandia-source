import { t } from "@/lib/i18n";

// How hard the hole felt: three answers, one tap. On the result sheet after a surprising round, and in the
// pause menu whenever the player wants to say.
export default function HowHard({ value, onAnswer, lang }) {
  return (
    <div data-testid="hole-feedback" className="flex flex-col gap-1.5 rounded-card bg-tint-sand p-3">
      <span id="feedback-hard" className="text-note font-extrabold">
        {t("feedbackHard", lang)}
      </span>
      <div role="group" aria-labelledby="feedback-hard" className="grid grid-cols-3 gap-2">
        {[
          ["too_easy", "feedbackEasy"],
          ["about_right", "feedbackRight"],
          ["too_hard", "feedbackTooHard"],
        ].map(([answerValue, label]) => (
          <button
            key={answerValue}
            type="button"
            aria-pressed={value === answerValue}
            onClick={() => onAnswer(answerValue)}
            className={`btn mb-1 h-11 whitespace-normal rounded-tile px-1 text-read font-semibold leading-tight roomy:whitespace-nowrap ${
              value === answerValue ? "bg-tint-mint shadow-lip-mint" : "bg-white shadow-lip"
            }`}
          >
            {t(label, lang)}
          </button>
        ))}
      </div>
    </div>
  );
}
