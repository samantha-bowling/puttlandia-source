// Which kind of input the player is using: "pointer" (touch, mouse, pen) or "keyboard". Written onto <html>
// as `data-input`, so the focus ring (src/index.css) shows for keyboard players and stays away for everyone
// else. Without it, a dialog that opens after a tap and puts focus on its gold button (`focusMainAction` in
// src/components/game/ui.jsx) draws a ring round that button, which reads as a broken button on a phone.
let installed = false;

export function installInputModality() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const root = document.documentElement;
  const set = (kind) => {
    if (root.dataset.input !== kind) root.dataset.input = kind;
  };
  // Until the first key is pressed, assume a finger or a mouse: most players never touch a keyboard.
  if (!root.dataset.input) set("pointer");
  window.addEventListener("pointerdown", () => set("pointer"), { capture: true, passive: true });
  window.addEventListener(
    "keydown",
    (event) => {
      // Modifier keys alone (a screenshot shortcut, say) are not keyboard navigation.
      if (!["Shift", "Control", "Alt", "Meta"].includes(event.key)) set("keyboard");
    },
    { capture: true }
  );
}
