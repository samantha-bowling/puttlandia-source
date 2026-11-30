import { toast } from "sonner";
import { MINISTRY_OPENS_ON, ministryHeld, ministryPreviewKey, resolveFlags } from "@/lib/flags";
import { t, tf } from "@/lib/i18n";
import { formatDate } from "@/lib/clock";
import { DeskSection, Pill, copyText } from "./parts";

const ON = "bg-tint-mint";
const OFF = "bg-tint-sand";

// What players get from this build, read the way the game reads it with nothing in the address: so a preview in this
// browser never shows here as switched on.
// `now`: today, for the release day (MINISTRY_OPENS_ON): from then both are on for everyone.
export function switchesFor(env, now = Date.now()) {
  const flags = resolveFlags({ search: "", env, now });
  return [
    { id: "ads", state: flags.ads.enabled ? `deskSwitch_${flags.ads.provider}` : "deskSwitch_off", on: flags.ads.enabled, setting: "VITE_ADS" },
    { id: "ministry", state: flags.ministry.enabled ? "deskSwitch_on" : "deskSwitch_off", on: flags.ministry.enabled, setting: "VITE_MINISTRY" },
    { id: "conversations", state: flags.ministry.conversations ? "deskSwitch_on" : "deskSwitch_off", on: flags.ministry.conversations, setting: "VITE_CONVERSATIONS" },
  ];
}

// Switches, who can open the desk, and whether the desk's own tables are live. Nothing here changes the game: a switch
// is a build setting and an admin is given in the Base44 dashboard, both on purpose and never from a page.
export default function Settings({ marksLive, lang }) {
  const env = import.meta.env || {};
  const key = ministryPreviewKey(env);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const copyTester = () => {
    copyText(`${origin}/?ministry=${key}`);
    toast(t("deskTesterCopied", lang));
  };
  return (
    <div className="flex flex-col gap-9">
      <DeskSection id="switches" title={t("deskSwitches", lang)} sub={t("deskSwitchesSub", lang)}>
        <ul className="grid gap-3 lg:grid-cols-3">
          {switchesFor(env).map((row) => (
            <li key={row.id} data-testid={`desk-switch-${row.id}`} data-on={row.on ? "yes" : "no"} className="surface flex flex-col gap-2 p-4">
              <span className="flex items-center justify-between gap-2">
                <span className="text-read font-extrabold">{t(`deskSwitchName_${row.id}`, lang)}</span>
                <Pill tint={row.on ? ON : OFF}>{t(row.state, lang)}</Pill>
              </span>
              <span className="text-note font-bold leading-snug">{t(`deskSwitchWhat_${row.id}`, lang)}</span>
              <span className="text-xs font-bold text-dim">{tf("deskSwitchSetting", lang, { setting: row.setting })}</span>
              {(row.id === "ministry" || row.id === "conversations") && !row.on && (
                <span data-testid={`desk-opens-${row.id}`} className="text-note font-extrabold leading-snug">
                  {tf(ministryHeld(env) ? "deskSwitchHeld" : "deskSwitchOpens", lang, { date: formatDate(new Date(`${MINISTRY_OPENS_ON}T00:00:00Z`), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }) })}
                </span>
              )}
              {row.id === "ads" && !row.on && (
                <a href="/?ads=house" target="_blank" rel="noreferrer" className="btn btn-secondary mb-1 h-11 self-start px-4 text-read">
                  {t("deskPreviewAds", lang)}
                </a>
              )}
              {row.id === "ministry" && !row.on && key && (
                <button type="button" onClick={copyTester} className="btn btn-secondary mb-1 h-11 self-start px-4 text-read">
                  {t("deskCopyTester", lang)}
                </button>
              )}
            </li>
          ))}
        </ul>
      </DeskSection>
      <div className="grid gap-6 lg:grid-cols-2">
        <DeskSection id="admins" title={t("deskAdmins", lang)} sub={t("deskAdminsSub", lang)}>
          <p className="surface p-4 text-read font-bold leading-snug">{t("deskAdminsHow", lang)}</p>
        </DeskSection>
        <DeskSection id="tables" title={t("deskTables", lang)} sub={t("deskTablesSub", lang)}>
          <ul className="surface flex flex-col gap-2 p-4">
            {[
              ["TerrainCandidate", true],
              ["DeskMark", marksLive],
            ].map(([name, live]) => (
              <li key={name} data-testid={`desk-table-${name}`} className="flex items-center justify-between gap-2 text-read font-extrabold">
                <span>{name}</span>
                <Pill tint={live ? ON : "bg-tint-butter"}>{t(live ? "deskTableLive" : "deskTableMissing", lang)}</Pill>
              </li>
            ))}
          </ul>
        </DeskSection>
      </div>
    </div>
  );
}
