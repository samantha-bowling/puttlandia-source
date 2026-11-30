import { useCallback, useEffect, useRef, useState } from "react";
import { loadThree } from "@/game/polyfork";

// Starting a 3D engine, the same way on every 3D screen (Puttington, the districts, the map, the hole): three.js and
// the engine's module load side by side, each ticking off its step on the loading curtain; the engine is made; and
// it is disposed when the screen goes or anything it was made from changes. A failure shows EngineError, whose key
// tries again. Each screen keeps its own engine set-up: only the start and the end are shared.
//
// Two hooks, so each screen's other effects keep their order: useEngineState where the screen's state is declared,
// useEngineStart where its start-up effect was.

export function useEngineState() {
  const [status, setStatus] = useState("loading"); // loading | ready | error
  const [attempt, setAttempt] = useState(0);
  const [steps, setSteps] = useState({ three: false, engine: false });
  const [assets, setAssets] = useState(null);
  const localEngine = useRef(null);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { status, steps, assets, attempt, retry, localEngine, set: { setStatus, setSteps, setAssets } };
}

// options: mountRef, the element the canvas goes in; engineRef, the screen's parent's handle (optional); onStatus,
// told each status; load, the engine's module (a dynamic import); create({ THREE, module, container, live }), which
// makes the engine and hands it to live.made at once (live.cancelled, and live.setAssets for the curtain's count of models); failure, what goes to the
// console if it cannot start; skip, true while there is nothing to start. deps: what restarts the engine.
export function useEngineStart(state, { mountRef, engineRef, onStatus, load, create, failure, skip = false }, deps) {
  const { attempt, localEngine, set } = state;
  useEffect(() => {
    const container = mountRef.current;
    if (!container || skip) return undefined;

    let cancelled = false;
    let engine = null;
    const report = (next) => {
      set.setStatus(next);
      onStatus?.(next);
    };
    report("loading");
    set.setSteps({ three: false, engine: false });
    set.setAssets(null);
    const mark = (name) => {
      if (!cancelled) set.setSteps((current) => ({ ...current, [name]: true }));
    };
    const live = {
      get cancelled() {
        return cancelled;
      },
      setAssets: (progress) => {
        if (!cancelled) set.setAssets(progress);
      },
      // create calls this the moment its engine exists, so it is disposed even if the set-up after it throws.
      made: (made) => {
        engine = made;
      },
    };

    Promise.all([
      loadThree().then((THREE) => {
        mark("three");
        return THREE;
      }),
      load().then((module) => {
        mark("engine");
        return module;
      }),
    ])
      .then(([THREE, module]) => {
        if (cancelled) return;
        engine = create({ THREE, module, container, live }) || engine;
        localEngine.current = engine;
        if (engineRef) engineRef.current = engine;
        report("ready");
      })
      .catch((err) => {
        console.error(failure, err);
        if (!cancelled) report("error");
      });

    return () => {
      cancelled = true;
      if (engine) engine.dispose();
      if (localEngine.current === engine) localEngine.current = null;
      if (engineRef && engineRef.current === engine) engineRef.current = null;
    };
    // The caller's deps say what restarts the engine; mountRef, load and create are read as they are on each start.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, attempt, engineRef, skip]);
}
