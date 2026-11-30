// Topics from an optional layer: things a layer would like a person to bring up in a conversation
// (src/dialogue/conversation.js). A shared service, like src/dialogue/offers.js: the layer hands over a source that
// gives its topics for a person when asked, and the conversation sheet adds them to the town's own. With no layer,
// there are none.
//
//   setTopicSource("ministry", (personKey, context) => [{ id, kind, ask, lines, replies }])
//   layerTopics(personKey, context)   every layer's topics for that person now, in the order the sources were set
//
// A source is asked when a conversation opens, so its topics are for the day and the progress as they are then. The
// conversation cleans what it is given (unknown kinds, empty lines and malformed replies are dropped), so a source
// cannot break a conversation; a source that throws is skipped.

const sources = new Map();

export function setTopicSource(source, give) {
  if (typeof give === "function") sources.set(source, give);
  else sources.delete(source);
  return () => {
    if (sources.get(source) === give) sources.delete(source);
  };
}

export function layerTopics(personKey, context = {}) {
  const out = [];
  for (const [source, give] of sources) {
    try {
      for (const topic of give(personKey, context) || []) if (topic && typeof topic === "object" && topic.id) out.push({ ...topic, source });
    } catch (error) {
      if (typeof console !== "undefined") console.error(`Topics from "${source}" could not be read`, error);
    }
  }
  return out;
}
