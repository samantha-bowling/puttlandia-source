// Which version of the hole rules (generator, robot and physics together) makes the holes, kept apart from
// the generator so that any screen can name the version without loading the generator itself.
//
// Bump GENERATOR_VERSION when a change alters which hole a seed produces or how it plays. Before launch that is
// all it takes. From launch on, holes of a released version must never change (docs/generator-review.md).
export const GENERATOR_VERSION = 4;

// The first version players were given. A challenge link or a saved row that names no version was made by
// this one or by preview builds before it (which nobody needs to replay).
export const LAUNCH_VERSION = 3;

// The version a challenge link asks for: its `v`, or the launch version when it names none. Only the current
// version can be built today; when a second exists, this is where an old link finds its own
// (docs/generator-review.md, Phase 1).
export function versionForLink(value) {
  const asked = Number(value);
  return Number.isInteger(asked) && asked >= LAUNCH_VERSION && asked <= GENERATOR_VERSION ? asked : LAUNCH_VERSION;
}
