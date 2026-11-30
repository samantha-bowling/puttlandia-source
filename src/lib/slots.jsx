import { Component as ReactComponent, useSyncExternalStore } from "react";

// Slots: named places on the game's screens that an optional layer can fill, so a shared screen can show a layer's
// pieces without ever importing the layer (docs/rpg-milestones.md, milestone 2). A slot nobody fills draws nothing,
// and during the server render and the first client render every slot is empty, so hydration matches.
//
//   fillSlot(name, { id, order, Component })   a layer puts something in a slot; returns the function that takes it out
//   <Slot name="town.docket" {...props} />      a screen draws whatever fills it, in order, passing its props
//   useSlot(name)                              the items, for a screen that lays them out itself

const slots = new Map();
const listeners = new Set();
const EMPTY = Object.freeze([]);

function notify() {
  for (const listener of [...listeners]) listener();
}

export function fillSlot(name, item) {
  if (!name || !item?.id || typeof item.Component !== "function") throw new Error("fillSlot needs a slot name and an item with an id and a Component");
  const items = (slots.get(name) || []).filter((other) => other.id !== item.id);
  const next = Object.freeze([...items, Object.freeze({ order: 0, ...item })].sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1)));
  slots.set(name, next);
  notify();
  return () => {
    const now = slots.get(name) || EMPTY;
    const left = now.filter((other) => other.id !== item.id);
    if (left.length === now.length) return;
    if (left.length) slots.set(name, Object.freeze(left));
    else slots.delete(name);
    notify();
  };
}

export function slotItems(name) {
  return slots.get(name) || EMPTY;
}

function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSlot(name) {
  return useSyncExternalStore(
    subscribe,
    () => slotItems(name),
    () => EMPTY,
  );
}

// Each piece on its own: one that throws while drawing draws nothing, and the screen it sits on goes on (a layer's bug
// must never take golf's screens down; review, 2026-11-13).
export class SlotGuard extends ReactComponent {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error) {
    console.warn(`[slots] ${this.props.label} could not be drawn`, error);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function Slot({ name, ...props }) {
  const items = useSlot(name);
  if (!items.length) return null;
  return items.map(({ id, Component }) => (
    <SlotGuard key={id} label={`${name}/${id}`}>
      <Component {...props} />
    </SlotGuard>
  ));
}

// Tests only: empty every slot.
export function clearSlotsForTests() {
  slots.clear();
  notify();
}
