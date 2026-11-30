import { useCallback, useEffect, useState } from "react";
import { FolderOpen, Save, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { allProvinceDrafts, createProvinceDraft, deleteProvinceDraft, updateProvinceDraft } from "@/lib/player-data";
import { draftFields, layoutOfDraft } from "@/lib/province-drafts";
import { t, tf } from "@/lib/i18n";
import { Panel } from "@/components/game/builder/parts";
import { Spinner } from "@/components/game/ui";

const when = (iso) => new Date(iso).toLocaleString("en-GB", { timeZone: "UTC", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// The owner's drafts: save this layout (over the one being edited, or as a new one), open or delete one.
export default function DraftsPanel({ layout, errors, draftId, onDraftId, onOpen, lang }) {
  const [drafts, setDrafts] = useState(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const load = useCallback(async () => {
    try {
      setDrafts(await allProvinceDrafts());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const save = async (asNew) => {
    setSaving(true);
    try {
      const fields = draftFields(layout, errors);
      const row = draftId && !asNew ? await updateProvinceDraft(draftId, fields) : await createProvinceDraft(fields);
      onDraftId(row.id);
      toast(t("builderSaved", lang));
      await load();
    } catch {
      toast(t("builderDraftError", lang));
    } finally {
      setSaving(false);
    }
  };
  const remove = async (row) => {
    await deleteProvinceDraft(row.id);
    if (row.id === draftId) onDraftId(null);
    toast(t("builderDeleted", lang));
    await load();
  };

  return (
    <Panel title={t("builderDrafts", lang)} subtitle={draftId ? t("builderEditing", lang) : t("builderDraftsSub", lang)}>
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={saving} onClick={() => save(false)} data-testid="builder-save" className="btn btn-primary mb-1.5 h-12 gap-1.5 rounded-control px-3 text-speech shadow-lip-gold-sm">
          <Save aria-hidden="true" size={17} strokeWidth={2.6} />
          {t(saving ? "builderSaving" : "builderSaveDraft", lang)}
        </button>
        <button type="button" disabled={saving || !draftId} onClick={() => save(true)} className="btn btn-secondary mb-1 h-12 px-3 text-read">
          {t("builderSaveNew", lang)}
        </button>
      </div>
      {failed && <p className="text-note font-bold text-pop-deep">{t("builderDraftsError", lang)}</p>}
      {!drafts && !failed && <Spinner label={t("loading", lang)} />}
      {drafts?.length === 0 && <p className="text-note font-bold text-dim">{t("builderNoDrafts", lang)}</p>}
      <ul className="flex flex-col gap-2">
        {(drafts || []).map((row) => (
          <li key={row.id} className="flex items-center gap-2 rounded-tile bg-tint-sand px-3 py-2">
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-read font-bold">{row.name}</p>
              <p className="text-fine font-bold text-dim">{tf("builderDraftLine", lang, { date: when(row.updated_date || row.created_date), n: row.errors || 0 })}</p>
            </div>
            <button type="button" aria-label={t("builderOpenDraft", lang)} onClick={() => layoutOfDraft(row) && onOpen(layoutOfDraft(row), row.id)} className="btn h-11 w-10 shrink-0 rounded-full bg-white">
              <FolderOpen aria-hidden="true" size={17} strokeWidth={2.6} />
            </button>
            <button type="button" aria-label={t("builderDeleteDraft", lang)} onClick={() => remove(row)} className="btn h-11 w-10 shrink-0 rounded-full bg-white text-pop-deep">
              <Trash2 aria-hidden="true" size={17} strokeWidth={2.6} />
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}