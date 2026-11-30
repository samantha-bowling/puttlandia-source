import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { RefreshCw } from "lucide-react";
import { t } from "@/lib/i18n";
import { usePageStopped } from "@/lib/player-store";
import { useSettings } from "@/lib/settings";

// This page must be loaded again before play goes on (src/lib/player-store.js, `usePageStopped`). Either a save from a
// newer build of the game was found, so this page has stopped saving; or another tab changed whose passport this device
// holds (signed out, or in as someone else), so this page no longer knows who is playing. It cannot be put away, and it
// sits above every other dialog (`z-alert`): playing on would look like progress and be lost, or land in someone
// else's passport. An alert dialog, so a screen reader reads the reason with the title.
export default function NewerSaveNotice() {
  const stopped = usePageStopped();
  const { lang } = useSettings();
  if (!stopped) return null;
  const elsewhere = stopped === "elsewhere";
  return (
    <AlertDialog.Root open>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-alert animate-fade-in bg-scrim" />
        <AlertDialog.Content
          onEscapeKeyDown={(event) => event.preventDefault()}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            event.currentTarget.querySelector("[data-autofocus]")?.focus();
          }}
          className="fixed inset-0 z-alert flex items-center justify-center overflow-y-auto p-4 focus:outline-none"
        >
          <div className="flex w-full max-w-sm animate-pop-in flex-col gap-4 rounded-sheet bg-paper px-5 pb-6 pt-7">
            <div className="flex flex-col items-center gap-1 text-center">
              <span aria-hidden="true" className="mb-1.5 flex h-12 w-12 items-center justify-center rounded-control bg-tint-butter">
                <RefreshCw size={24} strokeWidth={2.3} />
              </span>
              <AlertDialog.Title className="font-display text-title font-bold leading-tight">{t(elsewhere ? "outOfDateTitle" : "newerSaveTitle", lang)}</AlertDialog.Title>
              <AlertDialog.Description className="text-note font-bold text-dim">{t(elsewhere ? "outOfDateBody" : "newerSaveBody", lang)}</AlertDialog.Description>
            </div>
            <AlertDialog.Action asChild>
              <button type="button" data-autofocus onClick={() => window.location.reload()} className="btn btn-primary mb-1.5">
                {t("newerSaveReload", lang)}
              </button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
