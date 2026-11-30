import { useEffect, useMemo, useRef } from "react";
import { tapPlaced, usePlaced } from "@/lib/placed";

// What an optional layer is given to run an errand in a walkable scene (Ministry Permits milestone 5, step 0;
// docs/design/reconciliation.md C3): the town's (`town.overlay`) or a district's (`district.overlay`) errands
// object, as the map hands `world.overlay` its own (src/routes/world.jsx). One object per scene; later steps add to
// it at the end (3.8's `stage(spot)`, milestone 6's `talk` and `endTalk`).
//
//   whereIs(spot, nudge?)          { x, z, face, look } for a story place, or null
//   walkTo(spot, { nudge }?)       walks there; a promise of true on arrival (false if there is no such spot, or
//                                  the walk was overtaken by another)
//   sitAt(spot, { nudge }?)        the same, then sits down facing it; the next walk stands the citizen up
//   holdUp(on)                     a seated citizen stands where they are to hold something up, and sits back down
//   frame(spot, "bank" | "catch" | "photo", { lift }?)  turns the camera for the layer; frame(null) gives the view back
//                                  ("catch" with lift: the citizen high in the picture, over a panel)
//   photo(spot)                    frame(spot, "photo")
//   capture(aspect?, { centerY }?)  a promise of the picture as it is now (a JPEG Blob, or null), centred on centerY
//   screenOf(x, z, y?)             where a point is on screen
//   boundsOf(id)                   a placed thing's, a spot's subject's, or a person's box on screen (a person's says
//                                  whether they face the camera); whereIs and frame take a person's key too
//   here()                         where the citizen stands now
//   clear(on)                      the scene's own top bar and thumb dock away (true) or back (false), for a viewfinder
//   talk(personKey, { shot }?)     milestone 6: walks up to a townsperson and takes the conversation's two-shot; a
//                                  promise of true once there. Again for the same person changes the shot ("two" or
//                                  "reverse"); calm mode keeps the two-shot. The person waits until endTalk()
//   endTalk()                      the walk camera as it was, and the person back to their day
//   stage { frame, sails, sailsAt, actor, night }   a custom in the scene's own 3D (Ministry Permits 3.10)
//
// The route also gets `handlers` to pass its viewport (the engine's "reached" and "placed"), and the things placed
// in its place are handed to the engine whenever they change. `ready`: the engine is up.
export function useSceneErrands({ engineRef, place, ready, onClear = null, onMoment = null }) {
  const placed = usePlaced(place);
  useEffect(() => {
    if (ready) engineRef.current?.setPlaced?.(placed);
  }, [engineRef, placed, ready]);

  // The walk under way: its spot and the promise's resolve.
  const walking = useRef(null);
  const settle = (value) => {
    const walk = walking.current;
    walking.current = null;
    walk?.resolve(value);
  };
  useEffect(() => () => settle(false), []);

  const handlers = useMemo(
    () => ({
      reached: (spot) => {
        if (walking.current?.spot === spot) settle(true);
      },
      placed: (id, source) => tapPlaced(source, id),
    }),
    []
  );

  const errands = useMemo(() => {
    const engine = () => engineRef.current;
    // `until`: the "reached" id that ends the walk (the spot's own, unless given).
    const go = (method, spot, options, until = spot) => {
      settle(false);
      const started = engine()?.[method]?.(spot, options);
      if (!started) return Promise.resolve(false);
      return new Promise((resolve) => {
        walking.current = { spot: until, resolve };
      });
    };
    return {
      whereIs: (spot, nudge = 0) => engine()?.whereIs?.(spot, nudge) || null,
      walkTo: (spot, options) => go("walkToSpot", spot, options),
      sitAt: (spot, options) => go("sitAt", spot, options),
      // A seated citizen stands to hold something up (true), and sits back down (false).
      holdUp: (on) => Boolean(engine()?.holdUp?.(Boolean(on))),
      frame: (spot, mode, options) => Boolean(engine()?.frameSpot?.(spot, mode || null, options)),
      photo: (spot) => Boolean(engine()?.frameSpot?.(spot, "photo")),
      capture: (aspect, options) => engine()?.capture?.(aspect, options) || Promise.resolve(null),
      screenOf: (x, z, y) => engine()?.screenOf?.(x, z, y) || null,
      boundsOf: (id) => engine()?.boundsOf?.(id) || null,
      // Clear the scene's own controls away while a layer frames a picture (the viewfinder), and back.
      clear: (on) => onClear?.(Boolean(on)),
      // A cinematic moment holds the screen (docs/cinema.md): its HUD, signs and stick step back until moment(false).
      // Separate from clear, so a layer's framing and a moment never undo each other.
      moment: (on) => onMoment?.(Boolean(on)),
      // Where the citizen stands now, { x, z }, or null (postcards open the viewfinder on the nearest view).
      here: () => {
        const citizen = engine()?.getState?.().citizen;
        return citizen ? { x: citizen.x, z: citizen.z } : null;
      },
      talk: (personKey, options) => go("talkWith", personKey, options, `talk:${personKey}`),
      endTalk: () => {
        settle(false);
        return Boolean(engine()?.endTalk?.());
      },
      // A companion at the citizen's heels (Ministry Permits step 3.5), drawing only; null for none.
      follower: (spec) => engine()?.setFollower?.(spec),
      // A cinematic shot over the camera (docs/cinema.md; src/game/camera-shot.js): settles true when it ends, false
      // when it is stopped or the engine has none. stopShot(true) jumps to its end (a skip); pose() is where the camera
      // is now ({ eye, look }).
      shot: (spec) => engine()?.playShot?.(spec) || Promise.resolve(false),
      stopShot: (toEnd = false) => Boolean(engine()?.stopShot?.(toEnd)),
      pose: () => engine()?.cameraPose?.() || null,
      // A custom played in the scene's own 3D (Ministry Permits 3.10; the district's, a no-op where the scene has
      // none): the camera set exactly or given back (null), the landmark's sails turned or let go (null) and where
      // they are, a creature moved or sent home (null; undefined only asks), the night borrowed or given back.
      stage: {
        frame: (frame) => Boolean(engine()?.setStageFrame?.(frame)),
        sails: (radians) => Boolean(engine()?.setLandmarkSpin?.(radians)),
        sailsAt: () => engine()?.landmarkSpinPart?.() || null,
        actor: (id, to) => engine()?.moveActor?.(id, to) || null,
        night: (on) => Boolean(engine()?.setNight?.(on)),
      },
    };
  }, [engineRef, onClear, onMoment]);

  return { errands, handlers };
}
