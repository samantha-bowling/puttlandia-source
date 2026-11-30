import { CheckCircle2, TriangleAlert } from "lucide-react";
import { t, tf } from "@/lib/i18n";
import { volumeReport } from "@/rpg/compendium/report";

// The desk's Volume tab, the layer's part (docs/design/m7-compendium.md 5.6; slot `surveyor.story`): for each volume
// the desk plans, whether it is in the form yet and every check it still fails, in plain sentences. A report to read,
// never a power: drawn only after the desk's admin check (src/lib/desk-slots.js), and it changes nothing.
export default function VolumeReport({ volumes = [], lang }) {
  return (
    <section data-testid="volume-report" aria-label={t("deskVolumeReport", lang)} className="flex flex-col gap-2">
      <h3 className="font-display text-head font-bold">{t("deskVolumeReport", lang)}</h3>
      <ul className="flex flex-col gap-2">
        {volumes.map((volume) => {
          const report = volumeReport(volume.id);
          return (
            <li key={volume.id} className="surface flex flex-col gap-1 px-4 py-3">
              <span className="text-read font-extrabold">{t(volume.title, lang)}</span>
              {!report.inForm ? (
                <span className="text-note font-bold text-dim">{t("deskVolumeNotInForm", lang)}</span>
              ) : report.problems.length === 0 ? (
                <span className="flex items-center gap-1.5 text-note font-extrabold">
                  <CheckCircle2 aria-hidden="true" size={16} strokeWidth={2.6} />
                  {report.opens ? tf("deskVolumeAllPassOpens", lang, { day: report.opens }) : t("deskVolumeAllPass", lang)}
                </span>
              ) : (
                <ul className="flex flex-col gap-0.5">
                  {report.problems.map((p, i) => (
                    <li key={i} className="flex items-start gap-1.5 text-note font-bold text-pop-deep">
                      <TriangleAlert aria-hidden="true" size={14} strokeWidth={2.8} className="mt-0.5 shrink-0" />
                      <span>
                        {p.check}: {p.text}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
