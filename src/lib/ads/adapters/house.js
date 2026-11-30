// The house adapter: Puttlandia's own art in an ad slot. It is what shows when ads are in preview, when the
// provider has nothing to serve, and whenever a provider fails. It never leaves the page and never tracks.

export function createHouseAdapter({ label = "Advertisement", line = "Your ad here. Eventually." } = {}) {
  return {
    id: "house",
    ready: () => Promise.resolve(true),
    mount(el, slot, size) {
      el.textContent = "";
      el.style.width = `${size[0]}px`;
      el.style.height = `${size[1]}px`;
      const tag = el.ownerDocument.createElement("span");
      tag.className = "ad-house-label";
      tag.textContent = label;
      const body = el.ownerDocument.createElement("span");
      body.className = "ad-house-line";
      body.textContent = line;
      el.append(tag, body);
      return { slotId: slot.id };
    },
    unmount(el) {
      el.textContent = "";
    },
  };
}
