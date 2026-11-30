import { useMemo } from "react";
import { dayKey } from "@/lib/clock";
import { t } from "@/lib/i18n";
import { useSettings } from "@/lib/settings";
import { useMinistryState } from "@/rpg/store";
import { welcomeDue } from "@/rpg/welcome-residents";

// "New in town" over a newcomer's speech bubble (the slot "speech.mark"), the week they arrive, for a player who has
// filed Volume One and not yet welcomed them (src/rpg/welcome-residents.js). Their conversation opens with the welcome.
// It sits to the left of the bubble's corner, clear of the favour's pinned note (which sits to the right).
export function WelcomeMark({ person }) {
  const { lang } = useSettings();
  const state = useMinistryState();
  const today = dayKey();
  const due = useMemo(() => Boolean(person) && welcomeDue(state, person, today), [state, person, today]);
  if (!due) return null;
  return (
    <span data-testid="welcome-mark" role="note" className="relative block h-0 w-0">
      <span className="absolute -top-9 right-1 whitespace-nowrap rounded-full bg-pop-deep px-2.5 py-1 text-note font-extrabold text-white shadow-lip">{t("cmpWelcomeMark", lang)}</span>
    </span>
  );
}
