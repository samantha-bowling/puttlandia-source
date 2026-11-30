// The owner's desk: Story, the Volume tab (milestone 6, step 6.12; docs/design/m6-companions-conversations-desk.md
// 4.2). PURE. Twice a year a volume is made: its beats are docs/volumes/, its milestones (written, read through,
// played) and its tentpole date are the owner's marks here. Until milestone 7 reports a volume's chapters through the
// layer-filled slot `surveyor.story`, this tab shows the volume's dates and milestones from DeskMark alone.
//
// A mark is a DeskMark of kind "story" (key `volume:<id>`, status "production" or "done", data { tentpole, done:
// { <milestone>: "YYYY-MM-DD" } }). The Lines tab (question 5) was dropped by the owner, 2026-11-22.
// Nothing here changes the game: a volume reaches players only as code.

import { dayKey } from "@/lib/clock";
import { findMark } from "@/lib/desk";

// The volumes in the plan (docs/volumes/), in order. `doc` is where its beats are.
export const VOLUMES = Object.freeze([
  { id: "volume-one", title: "deskVolume_volume-one", doc: "docs/volumes/volume-one.md" },
  { id: "volume-two", title: "deskVolume_volume-two", doc: "docs/volumes/volume-two.md" },
]);

export const VOLUME_MILESTONES = Object.freeze(["beats", "written", "read", "played"]);
const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

// A volume's state from its mark: { id, title, doc, tentpole, done: { milestone: day }, next, finished }.
export function volumeState(volume, marks) {
  const data = findMark(marks, "story", `volume:${volume.id}`)?.data || {};
  const done = {};
  for (const milestone of VOLUME_MILESTONES) if (DAY.test(String(data.done?.[milestone] || ""))) done[milestone] = data.done[milestone];
  const next = VOLUME_MILESTONES.find((milestone) => !done[milestone]) || null;
  return { ...volume, tentpole: DAY.test(String(data.tentpole || "")) ? data.tentpole : "", done, next, finished: !next };
}

// Every volume's state, and the one in production (the first not finished), or null.
export function volumesReport(marks, volumes = VOLUMES) {
  const states = volumes.map((volume) => volumeState(volume, marks));
  return { volumes: states, current: states.find((state) => !state.finished) || null };
}

// The mark's next data after the owner sets a tentpole date or marks a milestone done (or undone).
export function withVolumeChange(state, change, now = new Date()) {
  const done = { ...state.done };
  if (change.milestone && VOLUME_MILESTONES.includes(change.milestone)) {
    if (done[change.milestone]) delete done[change.milestone];
    else done[change.milestone] = dayKey(now.getTime());
  }
  const tentpole = change.tentpole === undefined ? state.tentpole : DAY.test(String(change.tentpole)) ? change.tentpole : "";
  return { tentpole, done };
}

// The checklist's volume step (DESK_STEPS 8): waiting while a volume is in production with its tentpole within two
// months, done once its next milestone is read through, else not this month.
export function storyFacts(marks, now = new Date(), volumes = VOLUMES) {
  const { current } = volumesReport(marks, volumes);
  if (!current?.tentpole) return { volume: null };
  const days = (Date.parse(`${current.tentpole}T00:00:00Z`) - now.getTime()) / 86400000;
  return { volume: { id: current.id, next: current.next, soon: days <= 62 } };
}
