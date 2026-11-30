// Sizes for putting by touch, shared by the hole engine and the page that draws the cancel ring (kept apart
// from the engine so the page can use them without loading the engine).
// How far a drag goes for full power.
export const MAX_DRAG_PX = 150;
// Letting go this close to where the finger went down cancels the putt: a fingertip's width, shown as a ring.
export const CANCEL_PX = 30;
