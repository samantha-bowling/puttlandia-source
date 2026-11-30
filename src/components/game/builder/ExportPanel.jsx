import { useRef } from "react";
import { Download, Upload } from "lucide-react";
import { toast } from "sonner";
import { exportLayout, importLayout } from "@/lib/province-builder/format";
import { t } from "@/lib/i18n";
import { Panel } from "@/components/game/builder/parts";

// The portable file: download the layout, or read one back in. Both happen on this device; nothing is sent.
export default function ExportPanel({ layout, onImport, lang }) {
  const fileRef = useRef(null);
  const download = () => {
    const url = URL.createObjectURL(new Blob([exportLayout(layout)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `${layout.id}.layout.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const read = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const result = importLayout(await file.text());
    if (result.error) {
      toast(t("builderImportError", lang));
      return;
    }
    onImport(result.layout);
    toast(t("builderImported", lang));
  };
  return (
    <Panel title={t("builderExport", lang)} subtitle={t("builderExportSub", lang)}>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={download} data-testid="builder-download" className="btn btn-secondary mb-1 h-12 gap-1.5 px-3 text-read">
          <Download aria-hidden="true" size={17} strokeWidth={2.6} />
          {t("builderDownload", lang)}
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} className="btn btn-secondary mb-1 h-12 gap-1.5 px-3 text-read">
          <Upload aria-hidden="true" size={17} strokeWidth={2.6} />
          {t("builderImport", lang)}
        </button>
      </div>
      <input ref={fileRef} type="file" accept="application/json,.json" onChange={read} className="hidden" />
    </Panel>
  );
}