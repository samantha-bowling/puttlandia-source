// The thumbstick (owner, 2026-11-24; src/game/walk-input.js): a ring where the thumb went down and a knob pushed the
// way to walk. Puttington shows it at street level and through the eyes; the districts and the garden whenever the
// citizen can walk. At rest, a fainter ring at the lower left says where it is; it goes while the stick is held. Neither takes a
// touch (the canvas under them does) and neither is read out: the keys and taps do the same.
export function WalkStick({ stickRef, restRef, resting }) {
  return (
    <>
      <div ref={restRef} aria-hidden="true" data-testid="walk-stick-rest" hidden={!resting} className="pointer-events-none absolute left-[22%] top-[74%] z-pin -translate-x-1/2 -translate-y-1/2">
        <div className="h-[104px] w-[104px] rounded-full border-2 border-paper/70 bg-paper/15">
          <div className="absolute left-1/2 top-1/2 h-11 w-11 -translate-x-1/2 -translate-y-1/2 rounded-full border border-ink/25 bg-paper/50" />
        </div>
      </div>
      <div ref={stickRef} aria-hidden="true" data-testid="walk-stick" hidden className="pointer-events-none absolute left-0 top-0 z-pin">
        <div className="relative h-[104px] w-[104px] rounded-full border-2 border-paper/90 bg-paper/25">
          <div data-knob="" className="absolute left-1/2 top-1/2 -ml-[22px] -mt-[22px] h-11 w-11 rounded-full border border-ink/40 bg-paper/95" />
        </div>
      </div>
    </>
  );
}

export function paintStick(el, rest, state) {
  if (!el) return;
  if (!state?.active) {
    el.hidden = true;
    if (rest) rest.style.visibility = "";
    return;
  }
  el.hidden = false;
  if (rest) rest.style.visibility = "hidden";
  el.style.transform = `translate(${state.x - state.r}px, ${state.y - state.r}px)`;
  const knob = el.querySelector("[data-knob]");
  if (knob) knob.style.transform = `translate(${state.dx}px, ${state.dy}px)`;
}
