import { createContext, createElement, useContext, useLayoutEffect, useReducer } from "react";

// One gold key at a time in the Ministry's fold at the Post Office (mobile review R6, the owner, 2026-11-20). Each piece
// of the pile that has a main action asks for the gold with `useLeadKey(id, order, wants)`; the one first on the pile
// (the lowest `order`, the pile's own order in src/rpg/mount.js) gets it and the rest draw their key white. Outside a
// fold (no provider) every piece leads, as before.

const LeadContext = createContext(null);

// A store of the pieces asking, and who leads: { claim, release, leader, subscribe }.
export function createLead() {
  const claims = new Map(); // id -> order
  const listeners = new Set();
  let leader = null;
  const settle = () => {
    let best = null;
    for (const [id, order] of claims) if (!best || order < best.order || (order === best.order && id < best.id)) best = { id, order };
    const next = best ? best.id : null;
    if (next === leader) return;
    leader = next;
    for (const listener of listeners) listener();
  };
  return {
    claim(id, order) {
      claims.set(id, order);
      settle();
    },
    release(id) {
      if (!claims.delete(id)) return;
      settle();
    },
    leader: () => leader,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function LeadProvider({ store, children }) {
  return createElement(LeadContext.Provider, { value: store }, children);
}

// Listens to the store from a layout effect and draws again at once, so a change of leader (a piece claiming as it
// mounts) is drawn before the screen is painted: never a frame of two gold keys, or none.
function useLeader(store) {
  const [, redraw] = useReducer((n) => n + 1, 0);
  useLayoutEffect(() => {
    if (!store) return undefined;
    const stop = store.subscribe(redraw);
    redraw();
    return stop;
  }, [store]);
  return store ? store.leader() : null;
}

// Whether this piece's main key is the gold one: true outside a fold, and in one while it is first on the pile to want it.
export function useLeadKey(id, order, wants = true) {
  const store = useContext(LeadContext);
  useLayoutEffect(() => {
    if (!store) return undefined;
    if (wants) store.claim(id, order);
    else store.release(id);
    return () => store.release(id);
  }, [store, id, order, wants]);
  const leader = useLeader(store);
  return !store || leader === id;
}

// Whether any piece in the fold wants the gold (the fold then takes it from golf's own key).
export function useAnyLead(store) {
  return useLeader(store) !== null;
}
