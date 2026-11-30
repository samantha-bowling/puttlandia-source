import { useEffect, useMemo, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { t, tf } from "@/lib/i18n";
import { lakeProvinceName } from "@/game/district-waters";
import { tapPlaced, usePlaced } from "@/lib/placed";
import { useWideScreen } from "@/design/desk";
import { championOfPlaced } from "@/rpg/champion-people";
import { thingsIn } from "@/rpg/things-here";
import { speakerName } from "@/rpg/ui/Scene";

// "Things here" (milestone 5 final review, M5F-04 and B-01; the owner's mockups, canvas row "Keyboard and screen
// readers into the 3D world"): a key the keyboard or a screen reader finds first in a scene, hidden from everyone
// else until it has the focus. It lists what can be tapped in the place, nearest first; focusing a row rings the
// thing in the world, and choosing it does what a finger's tap does.

const waterName = (water, lang) => {
  const [place, spot] = water.split(":");
  const key = `fishWater_${place}_${spot}`;
  const said = t(key, lang);
  if (said !== key) return said;
  // A generated province's lake (src/game/district-waters.js) has no string of its own: it is named for its province.
  const province = spot === "lake" ? lakeProvinceName(place) : null;
  return province ? tf("fishWaterGeneratedLake", lang, { name: province }) : spot;
};
const wordsOf = (lang) => ({
  gnome: (id) => t(`gnomeName_${id}`, lang),
  water: (water) => waterName(water, lang),
  person: (key) => speakerName(key, lang),
  champion: (id) => {
    const champion = championOfPlaced(id);
    return champion ? t(champion.name, lang) : id;
  },
});

// The ring on the thing a focused row names, kept on it as the camera moves. aria-hidden: the row says it all.
export function ThingRing({ errands, target }) {
  const [box, setBox] = useState(null);
  useEffect(() => {
    if (!target) {
      setBox(null);
      return undefined;
    }
    let frame = 0;
    const tick = () => {
      const b = errands?.boundsOf?.(target);
      setBox(b && b.inView !== false && Number.isFinite(b.x) ? b : null);
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [errands, target]);
  if (!box) return null;
  const r = Math.max(22, Math.max(box.width || 0, box.height || 0) / 2 + 10);
  const cx = box.x + (box.width || 0) / 2;
  const cy = box.y + (box.height || 0) / 2;
  return (
    <div
      aria-hidden="true"
      data-testid="things-ring"
      className="pointer-events-none fixed z-dialog rounded-full border-[3px] border-[#2E7DF6]"
      style={{ left: cx - r, top: cy - r, width: r * 2, height: r * 2, boxShadow: "0 0 0 4px rgba(255,255,255,0.85), 0 0 18px rgba(46,125,246,0.7)" }}
    />
  );
}

const Kbd = ({ children }) => (
  <kbd className="inline-flex h-6 min-w-[22px] items-center justify-center rounded-md border-[1.5px] border-[#CFC7AE] bg-white px-1.5 font-mono text-fine font-bold text-ink shadow-[0_2px_0_#CFC7AE]">{children}</kbd>
);

// The list itself, shared by the town, the districts and the garden: `rows` [{ key, label, act }], `onPick(row)`.
export function ThingsSheet({ title, eyebrow, rows, onPick, onClose, onFocusRow, testid = "things-here", lang }) {
  const wide = useWideScreen();
  const first = useRef(null);
  return (
    <Dialog.Root open onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Content
          data-testid={testid}
          aria-describedby={undefined}
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            first.current?.focus();
          }}
          onCloseAutoFocus={() => onFocusRow(null)}
          className={
            wide
              ? "fixed left-6 top-[84px] z-dialog flex max-h-[calc(100dvh-120px)] w-[360px] flex-col gap-2.5 rounded-sheet bg-paper p-4 text-ink shadow-[0_16px_40px_-12px_rgba(0,0,0,0.5)] outline-none"
              : "fixed inset-x-0 bottom-0 z-dialog mx-auto flex max-h-[52dvh] max-w-[460px] flex-col gap-2.5 rounded-t-3xl bg-paper px-3.5 pb-[max(1.2rem,env(safe-area-inset-bottom))] pt-4 text-ink shadow-[0_-6px_20px_rgba(31,27,77,0.2)] outline-none"
          }
        >
          <div className="flex items-start justify-between gap-3 px-1">
            <div className="flex flex-col">
              <span className="font-mono text-fine font-bold uppercase tracking-[0.1em] text-[#B3214F]">{eyebrow}</span>
              <Dialog.Title className="m-0 font-display text-head font-bold leading-tight">{title}</Dialog.Title>
            </div>
            <Dialog.Close className="btn btn-icon h-11 w-11 flex-none" aria-label={t("close", lang)}>
              <X aria-hidden="true" size={20} strokeWidth={3} />
            </Dialog.Close>
          </div>
          {rows.length ? (
            <ul className="-mx-1 m-0 flex min-h-0 list-none flex-col gap-2 overflow-y-auto overscroll-contain px-1 pb-1 pt-0.5">
              {rows.map((row, i) => (
                <li key={row.key}>
                  <button
                    ref={i === 0 ? first : undefined}
                    type="button"
                    data-testid="things-row"
                    onFocus={() => onFocusRow(row.key)}
                    onMouseEnter={() => onFocusRow(row.key)}
                    onClick={() => onPick(row)}
                    aria-label={[row.label, row.note, row.act].filter(Boolean).join(". ")}
                    className="flex min-h-14 w-full items-center gap-3 rounded-2xl bg-white px-3 py-2 text-left shadow-lip outline-none focus-visible:ring-[3px] focus-visible:ring-[#2E7DF6]"
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <b className="text-read leading-tight">{row.label}</b>
                      {row.note && <span className="text-note font-bold text-dim">{row.note}</span>}
                    </span>
                    <span className="whitespace-nowrap text-note font-extrabold text-turf-dark">{row.act}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="m-0 px-1 text-read font-bold text-dim">{t("thingsNone", lang)}</p>
          )}
          {wide && (
            <div aria-hidden="true" className="flex flex-wrap items-center gap-x-3.5 gap-y-2 px-1 text-note font-bold text-dim">
              <span className="inline-flex items-center gap-1.5">
                <Kbd>Tab</Kbd> {t("thingsHintNext", lang)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Kbd>Enter</Kbd> {t("thingsHintDo", lang)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Kbd>Esc</Kbd> {t("thingsHintClose", lang)}
              </span>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

// The key, hidden until focused, that opens the list. `count` is said with it.
export function ThingsKey({ count, onOpen, lang, testid = "things-key" }) {
  return (
    <button
      type="button"
      data-testid={testid}
      onClick={onOpen}
      className="sr-only rounded-full bg-paper font-display text-read font-semibold text-ink shadow-lip ring-[3px] ring-[#2E7DF6] focus:not-sr-only focus:fixed focus:left-1/2 focus:top-[max(1rem,env(safe-area-inset-top))] focus:z-dialog focus:flex focus:h-12 focus:-translate-x-1/2 focus:items-center focus:gap-2 focus:px-[18px] focus:whitespace-nowrap"
    >
      {tf("thingsKeyCount", lang, { n: count })}
    </button>
  );
}

// In a walkable scene (the slots "town.skip" and "district.skip"): the things layers have placed in `place`.
export function SceneThings({ errands, place, lang }) {
  const placed = usePlaced(place);
  const [open, setOpen] = useState(false);
  const [target, setTarget] = useState(null);
  const rows = useMemo(() => {
    if (!open) return thingsIn(placed, place, { of: wordsOf(lang) });
    const here = errands?.here?.() || null;
    return thingsIn(placed, place, { here, at: (entry) => errands?.whereIs?.(entry.spot, entry.nudge) || null, of: wordsOf(lang) });
  }, [placed, place, open, errands, lang]).map((row) => {
    const box = open ? errands?.boundsOf?.(row.key) : null;
    return { ...row, label: tf(row.name, lang, row.args || {}), act: t(row.act, lang), note: box && box.inView === false ? t("thingsOutOfView", lang) : "" };
  });
  if (!rows.length) return null;
  const pick = (row) => {
    setOpen(false);
    setTarget(null);
    // After the list has closed and handed the focus back, the layer's own sheet takes it.
    setTimeout(() => tapPlaced(row.source, row.id), 0);
  };
  return (
    <>
      <ThingsKey count={rows.length} onOpen={() => setOpen(true)} lang={lang} />
      {open && <ThingsSheet title={t("thingsTitle", lang)} eyebrow={t("thingsEyebrow", lang)} rows={rows} onPick={pick} onClose={() => setOpen(false)} onFocusRow={setTarget} lang={lang} />}
      {open && <ThingRing errands={errands} target={target} />}
    </>
  );
}

export const TownThings = ({ errands, lang }) => <SceneThings errands={errands} place="puttington" lang={lang} />;
export const DistrictThings = ({ errands, district, lang }) => (district ? <SceneThings errands={errands} place={district.id} lang={lang} /> : null);
