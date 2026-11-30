// The golf beta: the stamp under the tagline on the main menu and its card (src/components/game/BetaCard.jsx), and
// guests' letters (src/lib/guest-letters.js). It ends by itself at midnight Pacific time at the start of 1 December 2026
// (owner, 2026-11-16): the stamp goes, and a letter needs a sign-in. By date rather than by a switch, because from the
// downgrade on 5 December nothing outside a Builder month can change this file (planning doc feedback-loop, section 5).
export const BETA_ENDS = Date.parse("2026-12-01T08:00:00Z");
export const inBeta = (now = Date.now()) => now < BETA_ENDS;

// The stamp came off early, on 30 November 2026, before the contest submission (owner). Guests' letters still close
// with the beta at midnight Pacific going into 1 December, as the beta card promised. Settings' Send feedback row stays.
export const STAMP_SHOWN = false;
export const showBetaStamp = (now = Date.now()) => STAMP_SHOWN && inBeta(now);
