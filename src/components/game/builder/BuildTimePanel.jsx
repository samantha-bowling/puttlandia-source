import { Copy, SquareTerminal } from "lucide-react";
import { toast } from "sonner";
import { t } from "@/lib/i18n";
import { Panel } from "@/components/game/builder/parts";
import { seedCommand } from "@/lib/province-builder/format";

// The build-time mode: the same layout, scene, checks and plan, run in the repository (qa/province-builder.qa.js).
export default function BuildTimePanel({ layout, lang }) {
  const command = `LAYOUT=qa/layouts/${layout.id}.layout.json npm run province:build`;
  const bySeed = seedCommand(layout.seed);
  const copy = async (text) => {
    await navigator.clipboard?.writeText(text);
    toast(t("builderCopied", lang));
  };
  return (
    <Panel title={t("builderBuildTime", lang)} subtitle={t("builderBuildTimeSub", lang)}>
      <ol className="flex list-decimal flex-col gap-1 pl-5 text-note font-bold">
        <li>{t("builderBuildStep1", lang)}</li>
        <li>{t("builderBuildStep2", lang)}</li>
        <li>{t("builderBuildStep3", lang)}</li>
      </ol>
      {[command, bySeed].map((line) => (
        <div key={line} className="flex items-center gap-2 rounded-tile bg-ink px-3 py-2 text-paper">
          <SquareTerminal aria-hidden="true" size={16} strokeWidth={2.4} className="shrink-0 opacity-70" />
          <code className="selectable min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-fine">{line}</code>
          <button type="button" onClick={() => copy(line)} aria-label={t("builderCopy", lang)} className="btn h-11 w-9 shrink-0 rounded-full bg-paper/15 text-paper">
            <Copy aria-hidden="true" size={15} strokeWidth={2.6} />
          </button>
        </div>
      ))}
    </Panel>
  );
}