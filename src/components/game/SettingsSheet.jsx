import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, Mail } from "lucide-react";
import PassportStatus from "@/components/game/PassportStatus";
import { Sheet, SwitchRow } from "@/components/game/ui";
import { useDeviceReducedMotion } from "@/design/hooks";
import { LANGUAGES, t, tf } from "@/lib/i18n";
import { level, setMusic, useSettings, updateSetting } from "@/lib/settings";
import { Slot } from "@/lib/slots";
import { cn } from "@/lib/utils";
import { canVibrate } from "@/lib/haptics";
import { writesAccount } from "@/lib/data-mode";
import * as Dialog from "@radix-ui/react-dialog";
import { DeskCloseKey, useWideScreen } from "@/design/desk";
import { usePageStopped } from "@/lib/player-store";
import { leaveSettingsFor } from "@/lib/settings-return";
import { radioKeys, radioTab } from "@/design/radio";

// Puttington's views, as Settings offers them (src/game/town/camera.js TOWN_VIEWS).
const TOWN_VIEW_ROWS = [
  ["overhead", "townViewOverhead"],
  ["street", "townViewStreet"],
  ["eye", "townViewEye"],
];

// Everything adjustable, in one sheet, reachable from the main menu. Changes apply and save immediately.
// `onGo(building)`, where the screen has one, walks the player to a building in Puttington (for an optional layer).
export default function SettingsSheet({ open, onOpenChange, onGo }) {
  // A page opened from here goes back here, with Settings open again (src/lib/settings-return.js).
  const leaveFor = (page) => {
    leaveSettingsFor(page);
    onOpenChange(false);
  };
  const settings = useSettings();
  const lang = settings.lang;
  // Only where the phone can buzz (not iPhone Safari, not a computer): a switch that does nothing is worse
  // than none. Worked out after mounting, so the server and first client render agree.
  const [vibrates, setVibrates] = useState(false);
  useEffect(() => setVibrates(canVibrate()), []);
  // The device's reduced-motion setting stills the 3D whatever this switch says, so it shows that rather than doing nothing.
  const deviceCalm = useDeviceReducedMotion();
  const wide = useWideScreen();
  // While the reload notice is up, no other dialog opens (as every sheet does).
  const frozen = usePageStopped();
  const row = (key, label, hint) => (
    <SwitchRow label={t(label, lang)} hint={hint ? t(hint, lang) : undefined} checked={settings[key]} onChange={(value) => (key === "music" ? setMusic(value) : updateSetting(key, value))} compact />
  );

  // How loud one part plays (owner, 2026-11-16), under its switch while it is on: apart from the device's own volume.
  const slider = (key, label) => {
    const value = Math.round(level(settings[key]) * 100);
    return (
      <label className="surface flex min-h-11 items-center gap-3 px-4 py-1">
        <span className="sr-only">{tf("setLevelOf", lang, { name: t(label, lang) })}</span>
        <span aria-hidden="true" className="w-10 shrink-0 text-xs font-extrabold text-dim">
          {t("setLevel", lang)}
        </span>
        <input
          type="range"
          min={0}
          max={100}
          step={5}
          value={value}
          aria-valuetext={`${value}%`}
          onChange={(event) => updateSetting(key, Number(event.target.value) / 100)}
          className="h-11 min-w-0 flex-1 cursor-pointer accent-turf-dark"
        />
        <span aria-hidden="true" className="w-10 shrink-0 text-right text-xs font-extrabold">
          {value}%
        </span>
      </label>
    );
  };

  const account = (
    <>
      <PassportStatus />
      {/* The Account: where the passport is kept, its papers, and deleting it (src/routes/account.jsx). */}
      <Link to="/account" onClick={() => leaveFor("/account")} data-testid="settings-account" className="surface flex min-h-12 items-center justify-between gap-3 px-4 text-base font-extrabold">
        {t("accountSettings", lang)}
        <ChevronRight aria-hidden="true" size={18} strokeWidth={2.6} />
      </Link>
      {/* Feedback, during the beta and after: a letter to the Ministry, written at the Post Office (?letter=1). A letter
          needs the database, so with the account switched off there is nowhere for it to go. */}
      {writesAccount() && (
        <Link to="/town" search={{ letter: 1 }} onClick={() => onOpenChange(false)} data-testid="settings-feedback" className="flex min-h-16 items-center gap-3 rounded-tile bg-tint-sky px-3.5 py-2.5 shadow-lip">
          <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-tile bg-white">
            <Mail size={22} strokeWidth={2.6} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="font-display text-lg font-semibold">{t("setFeedback", lang)}</span>
            <span className="text-note font-bold text-dim">{t("setFeedbackSub", lang)}</span>
          </span>
          <ChevronRight aria-hidden="true" size={20} strokeWidth={2.8} />
        </Link>
      )}
      {/* How often the game changes (owner, 2026-11-16: quarterly updates, told to players where they look for feedback). */}
      <p data-testid="settings-schedule" className="px-1.5 text-note font-bold leading-snug text-dim">
        {t("updateScheduleSettings", lang)}
      </p>
    </>
  );
  const choices = (
    <>
      <section className="flex flex-col gap-1.5">
        <h2 className="eyebrow">{t("groupSound", lang)}</h2>
        {row("sound", "setSound")}
        {settings.sound && slider("effectsLevel", "setSound")}
        {/* Voices are sound effects too: their switch and level show while the effects are on. */}
        {settings.sound && row("voices", "setVoices", "setVoicesSub")}
        {settings.sound && settings.voices && slider("voicesLevel", "setVoices")}
        {row("music", "setMusic")}
        {settings.music && slider("musicLevel", "setMusic")}
        {row("nature", "setNature", "setNatureSub")}
        {settings.nature && slider("natureLevel", "setNature")}
      </section>

      <section className="flex flex-col gap-1.5">
        <h2 className="eyebrow">{t("groupPutting", lang)}</h2>
        {vibrates && row("vibration", "setVibration", "setVibrationSub")}
        {row("oneTap", "setOneTap", "setOneTapSub")}
      </section>

      <section className="flex flex-col gap-1.5">
        <h2 className="eyebrow">{t("groupSeeing", lang)}</h2>
        {deviceCalm ? <SwitchRow label={t("setCalm", lang)} hint={t("setCalmDevice", lang)} checked locked /> : row("calmCamera", "setCalm", "setCalmSub")}
        {row("highContrast", "setContrast")}
        {row("shapeLabels", "setShapes", "setShapesSub")}
      </section>

      <section className="flex flex-col gap-1.5">
        <h2 className="eyebrow" id="puttlandia-graphics">
          {t("setGraphics", lang)}
        </h2>
        <div className="surface flex flex-col gap-1 p-1.5">
          <div role="radiogroup" aria-labelledby="puttlandia-graphics" className="grid grid-cols-3 gap-1.5">
            {[
              ["auto", "setGraphicsAuto"],
              ["smooth", "setGraphicsSmooth"],
              ["detailed", "setGraphicsDetailed"],
            ].map(([value, label]) => {
              const checked = (settings.graphics || "auto") === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  onClick={() => updateSetting("graphics", value)}
                  className={cn("h-11 rounded-xl text-read font-extrabold transition-colors", checked ? "bg-turf-dark text-white" : "bg-tint-sand text-ink")}
                >
                  {t(label, lang)}
                </button>
              );
            })}
          </div>
          <p className="px-2 pb-0.5 text-xs font-bold text-dim">{t("setGraphicsSub", lang)}</p>
        </div>
      </section>

      {/* How Puttington is seen (src/game/town/camera.js; the view key in town changes it too). */}
      <section className="flex flex-col gap-1.5">
        <h2 className="eyebrow" id="puttlandia-town-view">
          {t("setTownView", lang)}
        </h2>
        <div className="surface flex flex-col gap-1 p-1.5">
          <div
            role="radiogroup"
            aria-labelledby="puttlandia-town-view"
            className="grid grid-cols-3 gap-1.5"
            onKeyDown={(event) => radioKeys(event, TOWN_VIEW_ROWS.length, TOWN_VIEW_ROWS.findIndex(([value]) => value === (settings.townView || "overhead")), (i) => updateSetting("townView", TOWN_VIEW_ROWS[i][0]))}
          >
            {TOWN_VIEW_ROWS.map(([value, label], i) => {
              const checked = (settings.townView || "overhead") === value;
              return (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={checked}
                  tabIndex={radioTab(i, TOWN_VIEW_ROWS.findIndex(([v]) => v === (settings.townView || "overhead")), TOWN_VIEW_ROWS.length)}
                  onClick={() => updateSetting("townView", value)}
                  className={cn("min-h-11 rounded-xl px-1 text-read font-extrabold leading-tight transition-colors", checked ? "bg-turf-dark text-white" : "bg-tint-sand text-ink")}
                >
                  {t(label, lang)}
                </button>
              );
            })}
          </div>
          <p className="px-2 pb-0.5 text-xs font-bold text-dim">{t("setTownViewSub", lang)}</p>
        </div>
      </section>

      <section className="flex flex-col gap-1.5">
        <h2 className="eyebrow" id="puttlandia-language">
          {t("setLanguage", lang)}
        </h2>
        <div role="radiogroup" aria-labelledby="puttlandia-language" className="surface grid grid-cols-2 gap-1.5 p-1.5">
          {LANGUAGES.map((language) => {
            const checked = lang === language.code;
            return (
              <button
                key={language.code}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => updateSetting("lang", language.code)}
                className={cn("min-h-11 rounded-xl px-2 text-read font-extrabold leading-tight transition-colors", checked ? "bg-turf-dark text-white" : "bg-tint-sand text-ink")}
              >
                {language.label}
              </button>
            );
          })}
        </div>
      </section>
    </>
  );
  const ministry = (
    <>
      {/* An optional layer's own switch (slot "settings.ministry"): empty unless one fills it. */}
      <Slot name="settings.ministry" onClose={() => onOpenChange(false)} onGo={onGo} lang={lang} />
    </>
  );
  const smallPrint = (
    <>
      <section aria-labelledby="settings-small-print" className="flex flex-col gap-2">
        <h2 id="settings-small-print" className="eyebrow">
          {t("setSmallPrint", lang)}
        </h2>
        {[
          ["/handbook", "setHandbook"],
          ["/terms", "setTerms"],
          ["/privacy", "setPrivacy"],
          ["/credits", "setCredits"],
        ].map(([to, label]) => (
          <Link key={to} to={to} onClick={() => leaveFor(to)} className="surface flex min-h-12 items-center justify-between gap-3 px-4 text-base font-extrabold">
            {t(label, lang)}
            <ChevronRight aria-hidden="true" size={18} strokeWidth={2.6} />
          </Link>
        ))}
      </section>
    </>
  );

  // On a computer (C17; chosen on the canvas, the owner, 2026-11-16): two columns, so it all shows without scrolling:
  // who you are, the account, feedback, the Ministry and the small print on the left; the choices on the right.
  if (wide) {
    return (
      <Dialog.Root open={open && !frozen} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-scrim animate-fade-in bg-scrim" />
          <Dialog.Content
            data-testid="settings-desk"
            aria-describedby={undefined}
            className="fixed inset-0 z-dialog m-auto flex h-fit max-h-[94vh] w-[min(940px,94vw)] animate-pop-in flex-col gap-3.5 overflow-y-auto rounded-sheet bg-paper px-7 pb-7 pt-6 text-ink shadow-sheet focus:outline-none"
          >
            <div className="flex items-center justify-between gap-4">
              <Dialog.Title className="font-display text-page font-bold leading-tight">{t("settingsTitle", lang)}</Dialog.Title>
              <DeskCloseKey lang={lang} />
            </div>
            <div className="grid grid-cols-2 items-start gap-7">
              <div className="flex flex-col gap-2.5">
                {account}
                {ministry}
                {smallPrint}
              </div>
              <div className="flex flex-col gap-2.5">{choices}</div>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    );
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("settingsTitle", lang)} lang={lang} className="gap-2.5 pt-4">
      {account}
      {choices}
      {ministry}
      {smallPrint}
    </Sheet>
  );
}