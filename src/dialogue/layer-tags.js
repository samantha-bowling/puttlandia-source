// Tags an optional layer may add to the day's chatter (src/dialogue/engine.js chatterTags): Ministry Permits turns on
// `story:volume-one` once its prologue is done, so the four residents' hint lines join their rotation
// (docs/founding-casts.md, "Lines marked (hint)"). Only the story tags the game knows are taken; a source that throws
// is skipped.
export const STORY_TAGS = Object.freeze(["story:volume-one"]);

const sources = new Map();

export function setTagSource(source, give) {
  if (typeof give === "function") sources.set(source, give);
  else sources.delete(source);
  return () => {
    if (sources.get(source) === give) sources.delete(source);
  };
}

export function layerTags() {
  const out = new Set();
  for (const give of sources.values()) {
    try {
      for (const tag of give() || []) if (STORY_TAGS.includes(tag)) out.add(tag);
    } catch {
      // A layer's mistake never stops a townsperson talking.
    }
  }
  return [...out];
}
