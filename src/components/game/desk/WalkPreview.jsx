import { useMemo, useRef, useState } from "react";
import { ChevronLeft } from "lucide-react";
import DistrictViewport from "@/components/game/DistrictViewport";
import { citizenById } from "@/game/citizens";
import { districtPeople } from "@/people/registry";
import { speak } from "@/dialogue/engine";
import { t } from "@/lib/i18n";

// Walking a province that is not in the game yet, over the desk: there is no address for it until its line is in
// the code. Nothing here is remembered, and what the residents say is not filed as heard.
export default function WalkPreview({ district, name, accessibility, lang, onClose }) {
  const engineRef = useRef(null);
  const [bubble, setBubble] = useState(null);
  const people = useMemo(() => new Map(districtPeople(district).map((person) => [person.key, person])), [district]);
  const handlers = useMemo(
    () => ({
      arrive: () => {},
      talk: (key) => {
        const person = key && people.get(key);
        const said = person ? speak({ person, tags: new Set(), translate: (k) => t(k, lang) }) : null;
        setBubble(said ? { name: said.name, line: said.text, person: person.key } : null);
      },
    }),
    [people, lang]
  );
  return (
    <div className="fixed inset-0 z-dialog overflow-hidden bg-sky">
      <DistrictViewport district={district} citizen={citizenById("villager-40255c")} bubble={bubble} placeName={name} accessibility={accessibility} lang={lang} handlers={handlers} engineRef={engineRef} insets={{ top: 96, bottom: 24 }} className="absolute inset-0" />
      <button type="button" onClick={onClose} className="btn btn-secondary absolute left-4 top-4 z-hud h-12 gap-1.5 px-4 text-speech">
        <ChevronLeft aria-hidden="true" size={20} strokeWidth={2.8} />
        {t("deskWalkBack", lang)}
      </button>
    </div>
  );
}
