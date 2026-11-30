import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { BUDGET, meshCount } from "@/lib/province-builder/validate";
import { t, tf } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { Panel } from "@/components/game/builder/parts";

// What the checks found (src/lib/province-builder/validate.js), errors first; each is ringed on the plan.
export default function ChecksPanel({ scene, problems, lang }) {
  const errors = problems.filter((p) => p.level === "error").length;
  const warnings = problems.length - errors;
  return (
    <Panel title={t("builderChecks", lang)} subtitle={tf("builderBudget", lang, { meshes: meshCount(scene), phone: BUDGET.phone })}>
      {problems.length === 0 ? (
        <p data-testid="builder-clear" className="flex items-center gap-2 rounded-tile bg-tint-mint px-3 py-2.5 text-sm font-bold">
          <CircleCheck aria-hidden="true" size={18} strokeWidth={2.6} />
          {t("builderAllClear", lang)}
        </p>
      ) : (
        <>
          <p className="text-note font-extrabold">{tf("builderCounts", lang, { errors, warnings })}</p>
          <ul data-testid="builder-problems" className="flex max-h-72 flex-col gap-1.5 overflow-y-auto">
            {problems.map((problem, i) => {
              const Icon = problem.level === "error" ? CircleAlert : TriangleAlert;
              return (
                <li key={i} className={cn("flex items-start gap-2 rounded-tile px-3 py-2 text-note font-bold", problem.level === "error" ? "bg-tint-blush" : "bg-tint-butter")}>
                  <Icon aria-hidden="true" size={16} strokeWidth={2.6} className="mt-0.5 shrink-0" />
                  {tf(`builderProblem_${problem.code}`, lang, problem.vars)}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Panel>
  );
}