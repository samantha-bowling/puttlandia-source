// The one invitation to sign in: a line on the result sheet, for a guest, once a day, after three holes, and
// only when accounts are on. It is judged when a round ends and never while a hole is being played.
export const NUDGE_MIN_HOLES = 3;

export function shouldNudge({ hasResult, signedIn, accountsOn, holesPlayed, lastDay, today }) {
  return Boolean(hasResult) && !signedIn && Boolean(accountsOn) && holesPlayed >= NUDGE_MIN_HOLES && lastDay !== today;
}