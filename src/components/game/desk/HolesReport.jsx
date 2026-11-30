import { toast } from "sonner";
import { EmptyState } from "@/components/game/ui";
import { t, tf } from "@/lib/i18n";
import { DeskSection, copyText } from "./parts";

const COLUMNS = ["surveyorColLayout", "surveyorColPlays", "surveyorColFinish", "surveyorColOver", "surveyorColRobot", "surveyorColStrokes", "surveyorColFelt", "surveyorColReplay"];

// How the holes are playing: the report, as it was in the surveyor's office.
export default function HolesReport({ report, lang }) {
  return (
    <DeskSection id="holes" title={t("deskHolesReport", lang)} sub={tf("surveyorReportSub", lang, { plays: report.plays, feedback: report.feedback })}>
      {report.rows.length > 0 && (
        <button
          type="button"
          onClick={() => {
            // The whole report as text, to paste into a conversation about tuning the robot.
            copyText(JSON.stringify(report, null, 1));
            toast(t("surveyorReportCopied", lang));
          }}
          className="btn btn-secondary mb-1 h-11 self-start px-4 text-read"
        >
          {t("surveyorCopyReport", lang)}
        </button>
      )}
      {report.rows.length === 0 ? (
        <EmptyState>{t("surveyorReportEmpty", lang)}</EmptyState>
      ) : (
        <div className="surface overflow-x-auto p-2">
          <table className="w-full min-w-[520px] text-left text-note">
            <thead>
              <tr className="text-xs font-extrabold text-dim">
                {COLUMNS.map((key) => (
                  <th key={key} scope="col" className="whitespace-nowrap px-2 py-1.5">
                    {t(key, lang)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="font-bold">
              {report.rows.map((row) => (
                <tr key={row.layout} className="border-t border-lip">
                  <th scope="row" className="px-2 py-1.5 font-extrabold">
                    {row.layout}
                  </th>
                  <td className="px-2 py-1.5">{row.plays}</td>
                  <td className="px-2 py-1.5">{row.finishRate === null ? "–" : `${row.finishRate}%`}</td>
                  <td className="px-2 py-1.5">{row.avgOverPar === null ? "–" : row.avgOverPar > 0 ? `+${row.avgOverPar}` : row.avgOverPar}</td>
                  <td className="px-2 py-1.5">{row.robotAverage ?? "–"}</td>
                  <td className="px-2 py-1.5">{row.avgStrokes ?? "–"}</td>
                  <td className="whitespace-nowrap px-2 py-1.5">
                    {row.tooEasy} / {row.aboutRight} / {row.tooHard}
                  </td>
                  <td className="whitespace-nowrap px-2 py-1.5">
                    {row.replayYes} / {row.replayNo}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </DeskSection>
  );
}
