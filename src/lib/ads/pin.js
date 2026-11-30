// Scaled pin: the ad is a real DOM element, scaled and moved so it sits on the projected face of a 3D sign.
// The engine reports raw geometry each frame; this decides whether and where to show the ad. Pure, so it is tested.
//
// report: { x, y }          screen centre of the sign face, in pixels
//         { w, h }          the face's projected width and height, in pixels
//         { facing }        cosine between the sign's normal and the direction to the camera (1 = square on)
//         { distance }      world distance from camera to sign
//         { inView }        centre inside the frustum

export const PIN_LIMITS = Object.freeze({
  minFacing: 0.62, // roughly within 50 degrees of square on
  minScale: 0.28, // smaller than this is unreadable; show the house art on the sign mesh instead
  maxScale: 1.4, // larger than this and the creative would look soft
  maxDistance: 150,
});

// Largest scale at which a creative of `size` fits inside a face of `w` x `h` (contain-fit, never distorted).
export function containScale(size, w, h) {
  const [cw, ch] = size;
  if (!(cw > 0) || !(ch > 0) || !(w > 0) || !(h > 0)) return 0;
  return Math.min(w / cw, h / ch);
}

// Returns { visible:false } or { visible:true, left, top, scale } where left/top are the element's top-left
// corner (the element is laid out at its natural size with transform-origin 0 0).
export function pinAd(report, size, limits = PIN_LIMITS) {
  const hidden = { visible: false, left: 0, top: 0, scale: 0 };
  if (!report || !report.inView) return hidden;
  if (!(report.facing >= limits.minFacing)) return hidden;
  if (!(report.distance <= limits.maxDistance)) return hidden;
  const scale = containScale(size, report.w, report.h);
  if (!(scale >= limits.minScale) || scale > limits.maxScale) return hidden;
  const width = size[0] * scale;
  const height = size[1] * scale;
  return { visible: true, left: report.x - width / 2, top: report.y - height / 2, scale };
}
