import { t, tf } from "@/lib/i18n";
import { personName } from "@/rpg/quests/index";
import { CUSTOM_GREETER, chapterBegun } from "@/rpg/customs/chapter";

// Where a custom starts, before its chapter has reached it (owner, 2026-11-17): a line pointing the player back to
// the chapter's greeter, where the key would be. Never a locked door.
const LINE = Object.freeze({ "fondant-hills": "customNotYet_fondant", "windmill-canton": "customNotYet_canton", "lunar-dairy": "customNotYet_dairy" });
// Once the chapter is begun: the day has further to go first, and the Docket says what (milestone 4's review, M4-04).
const BEGUN = Object.freeze({ "fondant-hills": "customNotYetBegun_fondant", "windmill-canton": "customNotYetBegun_canton", "lunar-dairy": "customNotYetBegun_dairy" });

export function CustomNotYet({ province, quests, lang, testid }) {
  const who = CUSTOM_GREETER[province];
  if (!who || !LINE[province]) return null;
  const begun = chapterBegun(quests, province);
  return (
    <p data-testid={testid} className="m-0 rounded-tile bg-paper px-4 py-3 text-read font-bold leading-snug text-ink shadow-lip">
      {begun ? t(BEGUN[province], lang) : tf(LINE[province], lang, { name: personName(who, lang) })}
    </p>
  );
}
