import { useEffect, useRef, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { DeskScreen, useWideScreen } from "@/design/desk";
import { Modal, Screen, ScreenHeader } from "@/components/game/ui";
import { PapersLine, Papers } from "@/components/game/passport/Account";
import PassportStatus from "@/components/game/PassportStatus";
import HomeScreenCard from "@/components/game/passport/HomeScreenCard";
import { writesAccount } from "@/lib/data-mode";
import { t, tf } from "@/lib/i18n";
import { getLostBalls } from "@/lib/lost-balls";
import { renderName } from "@/lib/names";
import { RESTORE_HASH, buildPassport, passportFileName, passportFromLinkCode, passportToLinkCode, readPassport } from "@/lib/passport-file";
import { closeMySignIn, deleteMyData, dismissGuestProgress, importGuestProgress, restoreBlocked, restorePassport, signOut, usePuttlandiaSession } from "@/lib/player-session";
import { getSave } from "@/lib/player-store";
import { useInstallOffer } from "@/lib/install";
import { getWorldProgress } from "@/lib/world-store";

// The player's account, on its own screen (docs/rpg-design.md, R1): where the passport is kept and how to sign in, the
// papers (a copy to keep, a copy to restore, a link to another device), the home screen, and closing a sign-in or
// deleting the data. The passport itself is the record (who they are, what they have earned and wear); this is the
// keeping of it. Reached from the passport's Account key and from Settings. Everything here works for a guest.

// What this screen says for each answer of `restorePassport` and `restoreBlocked` (src/lib/player-session.js).
// A page left behind, or stopped for a newer build, says so with its own notice.
const RESTORE_SAYS = { restored: "papersRestored", "signed-in": "papersRestoreSignedIn", "has-progress": "papersRestoreHasProgress", refused: "papersRestoreRefused" };


export const Route = createFileRoute("/account")({
  head: () => ({ meta: [{ title: "Account: Puttlandia" }] }),
  component: AccountScreen,
});

function AccountScreen() {
  const { account, signedIn, isLoadingAuth, navigateToLogin, logout, lang } = usePuttlandiaSession();

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmClose, setConfirmClose] = useState(false);
  const [warnUnsaved, setWarnUnsaved] = useState(false);
  const [busy, setBusy] = useState("");
  const fileRef = useRef(null);

  // Days played on this device, for offering the home screen to a player who has come back.
  const [daysPlayed, setDaysPlayed] = useState(0);
  useEffect(() => setDaysPlayed(getSave().days.length), []);
  const home = useInstallOffer(daysPlayed);

  // A passport from outside, by link or by file, is offered before it is taken: the player sees the name on it and the
  // day it says it was saved (both the sender's to choose), and says yes. If this device cannot take one as things
  // stand (someone is signed in, or its own passport has been played on: `restoreBlocked` in
  // src/lib/player-session.js), that is said with no offer; a link opened before the page knows who is signed in is
  // offered, and the answer comes when Restore is pressed.
  const [incoming, setIncoming] = useState(null);
  const offer = (passport) => {
    const blocked = restoreBlocked();
    if (blocked && blocked !== "wait") {
      if (RESTORE_SAYS[blocked]) toast(t(RESTORE_SAYS[blocked], lang));
      return;
    }
    setIncoming(passport);
  };
  useEffect(() => {
    const match = window.location.hash.match(RESTORE_HASH);
    if (!match) return;
    history.replaceState(null, "", window.location.pathname);
    passportFromLinkCode(match[1]).then((passport) => (passport ? offer(passport) : toast(t("papersRestoreBad", lang))));
  }, [lang]);

  const currentPassport = () => buildPassport({ save: getSave(), world: getWorldProgress(), balls: getLostBalls().total });

  const download = () => {
    const blob = new Blob([JSON.stringify(currentPassport())], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = passportFileName();
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast(t("papersSavedCopy", lang));
  };

  const copyLink = async () => {
    const code = await passportToLinkCode(currentPassport());
    if (!code) {
      toast(t("papersLinkTooLong", lang));
      return;
    }
    const url = `${window.location.origin}/account#restore=${code}`;
    if (navigator.clipboard) navigator.clipboard.writeText(url).catch(() => {});
    toast(t("papersLinkCopied", lang));
  };

  // The rules are `restorePassport` (src/lib/player-session.js). A file from a newer build, or a page another tab has
  // left behind: nothing is taken in, and the reload notice says why.
  const restore = (passport) => {
    const outcome = restorePassport(passport);
    // Not yet known who is signed in: the offer stays up, to be tried again in a moment.
    if (outcome === "wait") {
      toast(t("papersRestoreWait", lang));
      return;
    }
    setIncoming(null);
    if (RESTORE_SAYS[outcome]) toast(t(RESTORE_SAYS[outcome], lang));
  };

  const readFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const passport = file.size < 1_000_000 ? readPassport(await file.text()) : null;
    if (passport) offer(passport);
    else toast(t("papersRestoreBad", lang));
  };

  const leave = async (force = false) => {
    setBusy("signout");
    const { unsaved } = await signOut(logout, { force });
    setWarnUnsaved(unsaved);
    setBusy("");
  };

  const closeSignIn = async () => {
    setBusy("close");
    try {
      await closeMySignIn(logout);
      setConfirmClose(false);
      toast(t("papersClosed", lang));
    } catch (err) {
      console.error("[puttlandia] Could not file the request to close the sign-in", err);
      toast(t("papersCloseError", lang));
    } finally {
      setBusy("");
    }
  };

  const erase = async () => {
    setBusy("delete");
    try {
      await deleteMyData(logout);
      setConfirmDelete(false);
      toast(t("papersDeleted", lang));
    } catch (err) {
      console.error("[puttlandia] Could not delete the player's data", err);
      toast(t("papersDeleteError", lang));
    } finally {
      setBusy("");
    }
  };

  const showSignIn = writesAccount() && !signedIn && !isLoadingAuth;
  const wide = useWideScreen();
  const Shell = wide ? DeskScreen : Screen;

  return (
    <Shell width={920}>
      <ScreenHeader title={t("accountTitle", lang)} lang={lang} />

      {wide ? (
        // On a computer, two columns: where the passport stands and how to keep it on the left, the papers on the right.
        <div className="grid grid-cols-2 items-start gap-14">
          <div className="flex flex-col gap-5">
            <PassportStatus />

            <PapersLine
              account={account}
              signedIn={signedIn}
              onSignIn={showSignIn ? () => navigateToLogin() : null}
              onImportGuest={async () => {
                toast(t((await importGuestProgress()) ? "papersGuestImported" : "papersGuestImportFailed", lang));
              }}
              onDismissGuest={dismissGuestProgress}
              lang={lang}
            />

            {home.offer && <HomeScreenCard offer={home.offer} lang={lang} onInstall={home.install} onDismiss={home.dismiss} />}
          </div>
          <div className="flex flex-col gap-5">
            <Papers
              onDownload={download}
              fileRef={fileRef}
              onFile={readFile}
              onCopyLink={copyLink}
              signedIn={signedIn}
              closable={signedIn && writesAccount() && account.role !== "admin"}
              busy={busy}
              onSignOut={() => leave()}
              onDelete={() => setConfirmDelete(true)}
              onClose={() => setConfirmClose(true)}
              lang={lang}
            />
          </div>
        </div>
      ) : (
        <>
          <PassportStatus />

          <PapersLine
            account={account}
            signedIn={signedIn}
            onSignIn={showSignIn ? () => navigateToLogin() : null}
            onImportGuest={async () => {
              toast(t((await importGuestProgress()) ? "papersGuestImported" : "papersGuestImportFailed", lang));
            }}
            onDismissGuest={dismissGuestProgress}
            lang={lang}
          />

          {home.offer && <HomeScreenCard offer={home.offer} lang={lang} onInstall={home.install} onDismiss={home.dismiss} />}
          <Papers
            onDownload={download}
            fileRef={fileRef}
            onFile={readFile}
            onCopyLink={copyLink}
            signedIn={signedIn}
            closable={signedIn && writesAccount() && account.role !== "admin"}
            busy={busy}
            onSignOut={() => leave()}
            onDelete={() => setConfirmDelete(true)}
            onClose={() => setConfirmClose(true)}
            lang={lang}
          />
        </>
      )}

      <Modal open={Boolean(incoming)} onOpenChange={(open) => !open && setIncoming(null)} title={t("papersIncomingTitle", lang)} compact>
        {incoming && (
          <div className="flex flex-col gap-3">
            <p className="text-sm font-bold text-dim">
              {tf("papersIncomingSub", lang, { name: renderName(incoming.save.name) || t("passportGuestName", lang), date: incoming.savedAt.slice(0, 10) })}
            </p>
            <button type="button" data-autofocus onClick={() => restore(incoming)} className="btn btn-primary mb-1.5">
              {t("papersIncomingYes", lang)}
            </button>
            <button type="button" onClick={() => setIncoming(null)} className="btn btn-quiet">
              {t("papersIncomingNo", lang)}
            </button>
          </div>
        )}
      </Modal>

      <Modal open={warnUnsaved} onOpenChange={setWarnUnsaved} title={t("papersSignOutWarnTitle", lang)} subtitle={t("papersSignOutWarnSub", lang)} compact>
        <button type="button" data-autofocus onClick={() => setWarnUnsaved(false)} className="btn btn-primary mb-1">
          {t("papersSignOutStay", lang)}
        </button>
        <button type="button" disabled={busy !== ""} onClick={() => leave(true)} className="btn btn-secondary mb-1">
          {t("papersSignOutAnyway", lang)}
        </button>
      </Modal>

      <Modal open={confirmClose} onOpenChange={setConfirmClose} title={t("papersCloseTitle", lang)} subtitle={t("papersCloseSub", lang)} compact>
        <button type="button" disabled={busy === "close"} onClick={closeSignIn} className="btn mb-1 bg-pop text-ink shadow-lip">
          {t("papersClose", lang)}
        </button>
        <button type="button" data-autofocus onClick={() => setConfirmClose(false)} className="btn btn-secondary mb-1">
          {t("papersCloseNo", lang)}
        </button>
      </Modal>

      <Modal open={confirmDelete} onOpenChange={setConfirmDelete} title={t("papersDeleteTitle", lang)} subtitle={t(signedIn ? "papersDeleteSubAccount" : "papersDeleteSubGuest", lang)} compact>
        <button type="button" disabled={busy === "delete"} onClick={erase} className="btn mb-1 bg-pop text-ink shadow-lip">
          {t("papersDeleteYes", lang)}
        </button>
        <button type="button" data-autofocus onClick={() => setConfirmDelete(false)} className="btn btn-secondary mb-1">
          {t("papersDeleteNo", lang)}
        </button>
      </Modal>
    </Shell>
  );
}
