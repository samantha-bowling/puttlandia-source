// A row of choices drawn as buttons with role="radio" inside a role="radiogroup": one Tab stop for the group, with
// the arrow keys moving the choice, as a radio group is expected to behave (docs/milestones-review.md, K5).
//
//   <div role="radiogroup" onKeyDown={(event) => radioKeys(event, count, selected, choose)}>
//     <button role="radio" tabIndex={radioTab(i, selected, count)} ... />
//
// Right and Down go to the next choice, Left and Up to the one before, wrapping round; Home and End to the first
// and last. Moving the choice also moves focus, so the choice a screen reader reads is the one now chosen.

const STEPS = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

// Where a key moves the choice to, or null for a key the group does not use.
export function radioTarget(key, count, selected) {
  if (count <= 0) return null;
  const from = selected >= 0 && selected < count ? selected : 0;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  const step = STEPS[key];
  if (!step) return null;
  return (from + step + count) % count;
}

export function radioKeys(event, count, selected, choose) {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (!event.target?.closest?.('[role="radio"]')) return;
  const next = radioTarget(event.key, count, selected);
  if (next === null) return;
  event.preventDefault();
  choose(next);
  event.currentTarget.querySelectorAll('[role="radio"]')[next]?.focus();
}

// The one choice in the group that Tab reaches: the chosen one, or the first if none is.
export function radioTab(index, selected, count) {
  const chosen = selected >= 0 && (count === undefined || selected < count) ? selected : 0;
  return index === chosen ? 0 : -1;
}
