// The Inspector: the Ministry's one moment a week in conversation (docs/rpg-design.md 19.6 Officialdom,
// docs/design/m6-companions-conversations-desk.md 2.5, reconciliation C13). PURE.
//
// Inspector Fold, of the Office of Tidiness, audits the player's permits. In a conversation it is a topic anyone may
// raise ("Inspector Fold was in, asking after your permits"): they read his three questions from the form he left, in
// his voice. It cannot be failed. Going along (warm, curious) or waving him off (wry) both end with a commendation
// stamp; the worst he says is "Noted." A person's manner lands with them as any reply does (proper people like going
// along, mischief people like waving him off): the conversation reports it, Regard reads it.
//
// At most one Ministry moment a week. A Fold interlude (milestone 4's `fold-*` quests) open now, or finished this
// week, IS that week's moment (C13), so no audit is offered. Nor is one without a permit: no permit, no audit.
import { weekOf } from "@/lib/game-data/calendar";
import { hasStory } from "@/lib/ledger";

export const INSPECTOR_KIND = "inspector";
// The quests that are Fold's own interludes (docs/design/m4-volume-one.md 6).
export const INTERLUDE_PREFIX = "fold-";

// The week a day falls in, as "YYYY-Www" (Monday to Sunday, UTC; src/lib/game-data/calendar.js).
export function weekKey(day) {
  const { year, week } = weekOf(new Date(`${day}T12:00:00Z`));
  return `${year}-W${String(week).padStart(2, "0")}`;
}

// The story mark an audit leaves for its week. It is read only for its own week, so it gives way once the story list
// is full (STORY_GIVES_WAY, src/lib/ledger.js): the oldest audits go first.
export function auditMark(day) {
  return `inspector:${weekKey(day)}`;
}

// Whether this week's Ministry moment has been had: an audit this week, or one of Fold's interludes open now or
// finished this week.
export function ministryMomentThisWeek({ ledger, quests = {}, day }) {
  if (hasStory(ledger, auditMark(day))) return true;
  const week = weekKey(day);
  for (const [id, entry] of Object.entries(quests || {})) {
    if (!id.startsWith(INTERLUDE_PREFIX) || !entry) continue;
    if (!entry.done && !entry.aside && entry.at) return true;
    if (entry.done && /^\d{4}-\d{2}-\d{2}$/.test(entry.done) && weekKey(entry.done) === week) return true;
  }
  return false;
}

// The permits the player holds, from the layer's record (`permits`, step 3.3): the ids issued to them.
export function permitsHeld(permits) {
  const issued = permits && typeof permits === "object" ? permits.issued : null;
  if (!issued || typeof issued !== "object") return [];
  return Object.keys(issued).filter((id) => /^[a-z0-9-]{1,40}$/.test(id)).sort();
}

const q = (n) => `inspector:q${n}`;

// The audit as three chained topics for the conversation engine, or [] when none is due. `person` is whoever the
// player is talking to; anyone may raise it (it is the Ministry's, never cheeky, and the person only reads the form).
export function inspectorTopics({ person, ledger, quests, permits, day }) {
  if (!person || !day) return [];
  if (!permitsHeld(permits).length) return [];
  if (ministryMomentThisWeek({ ledger, quests, day })) return [];
  const mark = auditMark(day);
  const reply = (n, manner, next) => ({ id: manner, manner, line: { key: `convInspectorQ${n}_${manner}` }, ...(next ? { next } : {}) });
  return [
    {
      id: "inspector:form",
      kind: INSPECTOR_KIND,
      ask: { key: "convAskInspector" },
      lines: [{ key: "convInspectorTopic" }, { key: "convInspectorQ1" }],
      replies: ["warm", "curious", "wry"].map((m) => reply(1, m, q(2))),
    },
    {
      id: q(2),
      kind: INSPECTOR_KIND,
      after: "inspector:form",
      ask: { key: "convAskInspector" },
      lines: [{ key: "convInspectorQ2" }],
      replies: ["warm", "curious", "wry"].map((m) => reply(2, m, q(3))),
    },
    {
      id: q(3),
      kind: INSPECTOR_KIND,
      after: q(2),
      ask: { key: "convAskInspector" },
      lines: [{ key: "convInspectorQ3" }],
      replies: [
        { ...reply(3, "warm"), then: [{ key: "convInspectorCommended" }], mark },
        { ...reply(3, "curious"), then: [{ key: "convInspectorCommended" }], mark },
        { ...reply(3, "wry"), then: [{ key: "convInspectorNoted" }], mark },
      ],
    },
  ];
}
