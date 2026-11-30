// A walkable district in 3D: a province you walk round on foot, drawn with three.js and dressed with Polyfork
// models (docs/province-continuity.md, step 3b). Pink-Beak Atoll is the first.
//
// Like Puttington's engine (town.js) this is framework-free. React (src/components/game/DistrictViewport.jsx)
// mounts it, passes a citizen, and listens for events; everything inside the viewport is drawn here. three.js
// is INJECTED, for the reason given in cdn.js.
//
// What is where comes from the district's data (src/game/districts/<province>.js) and the arithmetic in
// src/game/district-layout.js. Who stands about, and what they say, is the people registry's
// (src/people/registry.js, districtPeople). Units are metres and models keep their real size: the citizen is
// a person and walks.
//
// Every model has an understudy built from primitives, shown until the model arrives and kept if the CDN
// cannot be reached.
import { TIERS, readSessionTier, startTier } from "@/lib/graphics-tier";
import { BUZZ, buzz } from "@/lib/haptics";
import { districtPeople } from "@/people/registry";
import { districtTiesOn } from "@/people/world-web";
import { dayKey } from "@/lib/clock";
import { createSeededRng, hashString } from "./rng";
import { createWeatherFx, sceneTint } from "./weather-fx";
import { fallingLeaves, placeSeason } from "./seasons";
import { CHAT, WALKER_SPEED, createWalkerPlan, districtStops, relationsFrom, shouldChat, walkOf as walkOfResident } from "./district-walkers";
import { SKATE_BOOST, glide, iceAt } from "./district-ice";
import { buildingFootprint, districtAssetIds, districtObstacles, districtRoute, doorPoint, gateOn, gateSpawn, insideDistrict, resolveDistrictTap, standable } from "./district-layout";
import { nearestAhead, steerFrame } from "./steer";
import { padInUse } from "./gamepad";
import { createDistrictCamera } from "./district/camera";
import { buildDistrictFollies } from "./district/follies";
import { buildDistrictGround } from "./district/ground";
import { createDistrictModels, yawFor } from "./district/models";
import { createFigures } from "./figures";
import { createModelFitter } from "./fit-model";
import { createRenderer } from "./scene-kit";
import { TOWN } from "./town-layout";
import { createKit, townPalette } from "./town/kit";
import { createMerger } from "./town/merge";
import { createWalkInput } from "./walk-input";
import { createPlacedScene, projectBox } from "./placed-scene";
import { setCropWatcher } from "./crop-dress";
import { capturePicture, speakingPoint, TALK_LENS } from "./framing";
import { districtPlacedPoint, districtSpotPoint, districtSpotSubject } from "./district/spots";
import { createFollower } from "./follower";

const TAU = Math.PI * 2;
const WALK_SPEED = 3.4; // metres a second, as in Puttington
// The thumbstick pushed past its ring, or Shift or a controller's X, jogs this much faster.
const STICK_JOG = 1.8;

// `gate`: the side the player came in by ("north" | "east" | "south" | "west"); they start just inside it.
// Without one, the east gate, where the road from Puttington comes in.
// `weather`: the day's weather (src/weather/weather.js weatherOn), the one system over the whole nation. A
// district takes it as Puttington does: the sky, the light and the fog, what falls or floats, puddles or snow on
// the ground, a rainbow, and fewer people out (and less roaming) in the wet and the heat.
export function createDistrictEngine({ THREE, container, district, gate = null, accessibility = {}, quality = "auto", handlers = {}, weather = null }) {
  const emit = (name, ...args) => {
    const fn = handlers[name];
    if (fn) fn(...args);
  };
  const reducedMotion = Boolean(accessibility.reducedMotion);
  const highContrast = Boolean(accessibility.highContrast);
  // An inland district stands in its own country (`look.surround`) instead of the sea.
  const inland = district.setting === "inland";
  const base = townPalette(highContrast);
  const palette = {
    ...base,
    ...(district.look?.sky && !highContrast ? { sky: district.look.sky } : {}),
    sand: highContrast ? "#ffffff" : district.ground,
    lagoon: district.lagoon.colour,
    sea: inland ? (highContrast ? "#e2e8f0" : district.look?.surround || "#A3CC78") : "#4FB8D8",
    wetSand: highContrast ? "#0f172a" : district.look?.wet || "#D8BD7E",
    path: highContrast ? "#e2e8f0" : district.look?.path || "#F4E6BE",
    shallows: highContrast ? "#7dd3fc" : district.look?.shallows || "#A6EDE3",
    foam: district.look?.foam || "#FFFFFF",
    benchBlue: "#5B8DEF",
    blush: "#FFD0DB",
  };
  const obstacles = districtObstacles(district);
  let disposed = false;
  let paused = false;
  let rafId = 0;
  let elapsed = 0;
  let lastFrame = 0;

  // ---------------------------------------------------------------------------------------------
  // Renderer, scene, camera
  // ---------------------------------------------------------------------------------------------
  const coarsePointer = typeof window.matchMedia === "function" && window.matchMedia("(pointer: coarse)").matches;
  const tier = TIERS[startTier({ setting: quality, coarsePointer, sessionTier: typeof window !== "undefined" ? readSessionTier(window.sessionStorage) : null })];
  const lowEnd = tier.id === "light";
  const display = createRenderer(THREE, { antialias: tier.antialias, pixelRatio: tier.pixelRatio, shadows: !lowEnd, testid: "three-district-viewport" });
  // A companion at a parked car's window is clipped to it (src/game/companion-ride.js); nothing else is clipped.
  display.renderer.localClippingEnabled = true;
  const { renderer, canvas } = display;
  canvas.tabIndex = 0;
  canvas.setAttribute("role", "application");
  canvas.style.cssText = "display:block;width:100%;height:100%;touch-action:none;outline-offset:-4px;cursor:pointer;";
  container.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1, 0.1, 400);
  const kit = createKit(THREE);
  const follower = createFollower({ THREE, scene, kit, reducedMotion, isDisposed: () => disposed });
  const { decal, disposeTree } = kit;
  const weatherLook = weather?.look || null;
  const tint = weatherLook && !highContrast ? sceneTint(weatherLook) : null;
  const { sun, skyTexture } = buildDistrictGround({ THREE, scene, kit, palette, district, highContrast, coarsePointer, tint, weather: weatherLook, season: placeSeason(district.id, weather?.season) });
  const weatherFx = weatherLook ? createWeatherFx({ THREE, scene, look: weatherLook, coarsePointer, lowEnd, reducedMotion, size: Math.max(60, district.half * 2), height: 26, seasonLeaves: fallingLeaves(district.id, weather?.season, weatherLook) }) : null;
  // The rainbow stands far off beyond the north shore, where the camera looks.
  weatherFx?.placeRainbow(0, -(district.half + 70), 80, 0);

  // ---------------------------------------------------------------------------------------------
  // Polyfork models: see district/models.js
  // ---------------------------------------------------------------------------------------------
  const tickers = [];
  const fitModel = createModelFitter(THREE, tickers);
  // The follies: drawn from primitives, never merged, the floats bobbing on the lagoon.
  tickers.push(buildDistrictFollies({ THREE, scene, kit, district, coarsePointer, reducedMotion }));
  const models = createDistrictModels({ THREE, scene, kit, palette, district, season: weather?.season || null, coarsePointer, reducedMotion, fitModel, emit, isDisposed: () => disposed, onSettled: () => !disposed && merger.mergeStatic() });
  const { assetProgress, buildingSlots, propSlots } = models;
  // The day's light, kept while a stage borrows the night (setNight).
  let night = null;
  tickers.push(models.tickLandmark);
  const merger = createMerger({ scene, tickers, coarsePointer, disposeTree, isDisposed: () => disposed, buildingSlots, propSlots });
  const { makeFigure } = createFigures({ THREE, kit, palette, reducedMotion, fitModel, emit, isDisposed: () => disposed });

  // ---------------------------------------------------------------------------------------------
  // The citizen
  // ---------------------------------------------------------------------------------------------
  const entrance = (gate && gateOn(district, gate)) || gateOn(district, "east") || district.gates[0];
  const position = { ...gateSpawn(district, entrance) };
  let facing = Math.atan2(-position.x, -position.z); // looking into the district
  let citizen = null;
  let hiddenForPhoto = false;
  // Photo mode (docs/cinema.md, moment 7): taps, keys and the stick walk nobody; drag, pinch and wheel still turn and zoom.
  let walkHeld = false;
  let route = [];
  let pendingBuilding = null;
  let pendingSpot = null; // { id, sit, at }: a layer's walk to a story place
  // The player's own walk to the landmark (a tap on it: "plaque"; the best-view marker: "view"), told as "landmark" there.
  let pendingLandmark = null;
  let seated = null; // the spot id the citizen is sitting at
  let moving = false;
  let hasWalked = false;

  function setCitizen(spec) {
    if (!spec) return;
    if (citizen && citizen.spec.id === spec.id) return citizen.setWear(spec.wear);
    if (citizen) citizen.dispose();
    citizen = makeFigure(spec);
    citizen.root.position.set(position.x, 0, position.z);
    citizen.root.rotation.y = facing;
    citizen.root.visible = !hiddenForPhoto;
    scene.add(citizen.root);
  }

  const tapMark = decal(new THREE.RingGeometry(0.32, 0.46, 24), palette.ink, 0.02, { opacity: 0.6, order: 4 });
  tapMark.visible = false;
  scene.add(tapMark);
  let tapFade = 0;

  function stopWalking() {
    route = [];
    pendingBuilding = null;
    pendingSpot = null;
    pendingLandmark = null;
    if (moving) {
      moving = false;
      emit("moving", false);
    }
    if (citizen) citizen.speed = 0;
  }

  function walkTo(point, buildingId = null) {
    if (!citizen) return;
    const target = resolveDistrictTap(district, point, obstacles);
    pendingBuilding = buildingId;
    pendingSpot = null;
    pendingLandmark = null;
    // Walking off ends a conversation (a layer's own walk up to one does not).
    if (!startingTalk) endTalkNow();
    standUp();
    route = districtRoute(district, position, target, obstacles);
    if (!hasWalked) {
      hasWalked = true;
      emit("walked");
    }
  }

  const buildingById = (id) => district.buildings.find((b) => b.id === id) || null;
  function arrive(id) {
    buzz(BUZZ.arrive);
    // A business opens; any other building is at least a door, and a door may have a sign on it (the route decides,
    // src/lib/district-touches.js). A home is just somewhere to walk to.
    if (buildingById(id)?.label) emit("arrive", id);
    else emit("door", id);
  }
  function walkToBuilding(id) {
    const building = buildingById(id);
    if (!building || !citizen) return;
    const door = doorPoint(district, building);
    if (Math.hypot(door.x - position.x, door.z - position.z) < 0.55) {
      stopWalking();
      arrive(id);
      return;
    }
    walkTo(door, id);
  }

  // ---------------------------------------------------------------------------------------------
  // A layer's errands (Ministry Permits milestone 5, step 0): the district's story places
  // (src/game/district/spots.js), walking to one ("reached" when there), sitting down at one, placed things.
  // ---------------------------------------------------------------------------------------------
  function standUp() {
    if (!seated) return;
    seated = null;
    if (citizen) citizen.act(null);
  }
  function walkToSpot(spotId, { nudge = 0, sit = false } = {}) {
    const at = districtSpotPoint(district, spotId, nudge);
    if (!at || !citizen) return false;
    walkTo(at);
    pendingSpot = { id: spotId, sit: Boolean(sit), at };
    return true;
  }
  // A conversation (Ministry Permits milestone 6, step 6.1), as in Puttington (src/game/town.js): walk to speaking
  // distance, both turn, the two-shot (src/game/framing.js, "talk"). The person stays put until endTalk().
  let talkPartner = null; // { entry, shot }
  let pendingTalk = null;
  let startingTalk = false;
  function talkPerson(entry) {
    return { x: entry.figure.root.position.x, z: entry.figure.root.position.z, h: 0 };
  }
  function talkFrame() {
    const { entry, shot } = talkPartner;
    cam.setFrame({ kind: "talk", person: talkPerson(entry), citizen: { x: position.x, z: position.z }, shot: reducedMotion ? "two" : shot, far: !entry.figure.upgraded });
  }
  function talkWith(key, { shot = "two" } = {}) {
    const entry = people.find((p) => p.key === key);
    if (!entry || !citizen) return false;
    if (talkPartner?.entry === entry) {
      talkPartner.shot = shot === "reverse" ? "reverse" : "two";
      pendingTalk = key;
      return true;
    }
    endTalkNow();
    if (entry.chat) endChat(entry);
    entry.route.length = 0;
    entry.hold = true;
    talkPartner = { entry, shot: shot === "reverse" ? "reverse" : "two" };
    startingTalk = true;
    walkTo(speakingPoint(talkPerson(entry), position, TALK_LENS.speaking));
    startingTalk = false;
    pendingTalk = key;
    return true;
  }
  function reachTalk() {
    if (!pendingTalk || route.length || slide || !citizen || !talkPartner) return;
    const key = pendingTalk;
    pendingTalk = null;
    const person = talkPerson(talkPartner.entry);
    facing = Math.atan2(person.x - position.x, person.z - position.z);
    citizen.root.rotation.y = facing;
    talkFrame();
    emit("reached", `talk:${key}`);
  }
  function endTalkNow() {
    if (!talkPartner) return false;
    talkPartner.entry.hold = false;
    talkPartner.entry.wait = 1.5;
    talkPartner = null;
    pendingTalk = null;
    cam.setFrame(null);
    return true;
  }
  function reachSpot() {
    if (!pendingSpot || route.length || slide || !citizen) return;
    const { id, sit, at } = pendingSpot;
    pendingSpot = null;
    facing = at.face;
    citizen.root.rotation.y = facing;
    if (sit) {
      seated = id;
      citizen.act("Sitting");
    }
    buzz(BUZZ.arrive);
    emit("reached", id);
    if (id === "landmark" && pendingLandmark) {
      const why = pendingLandmark;
      pendingLandmark = null;
      // A layer has framed the view meanwhile (a custom's stage, the postcards' viewfinder): the screen is the layer's.
      if (!cam.framing()) emit("landmark", why);
    }
  }
  // Walks the citizen to the landmark, for its plaque ("plaque") or its best view ("view"); "landmark" once there.
  function walkToLandmark(why = "plaque") {
    if (!district.landmark || !walkToSpot("landmark")) return false;
    pendingLandmark = why;
    return true;
  }

  // Skating (src/game/district-ice.js): faster on the ice, and still sliding a moment after the route ends.
  let slide = null;
  let steering = false;
  function updateCitizen(dt) {
    if (!citizen) return;
    const before = { x: position.x, z: position.z };
    const onIce = !!iceAt(district, position);
    let budget = WALK_SPEED * (onIce ? SKATE_BOOST : 1) * dt;
    let stepped = false;
    // Walking by a held way (keys; src/game/steer.js): taking hold drops any walk under way, as a tap would. On the ice
    // the way they were going carries them on when they let go, as at the end of a route.
    const hold = cam.framing() || walkHeld ? null : input.steer();
    const holding = Boolean(hold && (hold.side || hold.forward));
    if (holding) {
      if (!steering) {
        steering = true;
        route = [];
        pendingBuilding = null;
        pendingSpot = null;
        pendingLandmark = null;
        if (!startingTalk) endTalkNow();
        standUp();
        if (!hasWalked) {
          hasWalked = true;
          emit("walked");
        }
      }
      const step = steerFrame({ hold, kind: "screen", heading: cam.view.base + cam.view.goalYaw, facing, from: position, dt, speed: (budget / Math.max(dt, 1e-6)) * (hold.jog ? STICK_JOG : 1), canStand: (p) => standable(district, p, obstacles), escape: (p) => insideDistrict(district, p), reducedMotion });
      position.x = step.x;
      position.z = step.z;
      facing = step.facing;
      stepped = step.moved > 1e-4;
      budget = 0;
      slide = null;
    } else steering = false;
    if (route.length) slide = null;
    while (route.length && budget > 0) {
      const next = route[0];
      const dx = next.x - position.x;
      const dz = next.z - position.z;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d <= budget) {
        position.x = next.x;
        position.z = next.z;
        budget -= d;
        route.shift();
      } else {
        position.x += (dx / d) * budget;
        position.z += (dz / d) * budget;
        budget = 0;
      }
      if (d > 1e-4) {
        let diff = Math.atan2(dx, dz) - facing;
        while (diff > Math.PI) diff -= TAU;
        while (diff < -Math.PI) diff += TAU;
        facing += reducedMotion ? diff : diff * Math.min(1, dt * 12);
      }
      stepped = true;
    }
    // On the ice, the way they were going carries them on once the route runs out (never into a door's arrival).
    if (stepped && onIce && !route.length && !pendingBuilding && dt > 0) slide = { x: (position.x - before.x) / dt, z: (position.z - before.z) / dt };
    else if (!stepped && slide) {
      const next = glide(district, position, slide, dt, obstacles);
      position.x = next.position.x;
      position.z = next.position.z;
      slide = next.velocity;
    }
    if (stepped !== moving) {
      moving = stepped;
      emit("moving", moving);
    }
    citizen.speed = stepped ? WALK_SPEED : 0;
    citizen.root.position.set(position.x, 0, position.z);
    citizen.root.rotation.y = facing;
    // A skater's sway, side to side, while they are on the ice and going.
    citizen.root.rotation.z = !reducedMotion && onIce && (stepped || slide) ? Math.sin(elapsed * 5) * 0.1 : 0;
    if (!route.length && pendingBuilding) {
      const id = pendingBuilding;
      pendingBuilding = null;
      const building = buildingById(id);
      // Turn to the door before the Ministry's paperwork appears.
      if (building) facing = Math.atan2(building.x - position.x, building.z - position.z);
      citizen.root.rotation.y = facing;
      citizen.speed = 0;
      if (moving) {
        moving = false;
        emit("moving", false);
      }
      arrive(id);
    }
  }

  // ---------------------------------------------------------------------------------------------
  // The locals, going about their day (src/game/district-walkers.js): keepers potter by their business, the
  // rest do the rounds. Two who get on (the social web's warm track) stop and chat when they meet; rivals
  // never linger together. Tap one and they say something; they stop and turn to the player while they do.
  // With motion calmed, everyone stands at their spot, as before.
  // ---------------------------------------------------------------------------------------------
  const today = dayKey();
  const relations = relationsFrom(districtTiesOn(district.id, today));
  // People walk round the scenery, not round each other's usual spots.
  const walkObstacles = districtObstacles({ ...district, residents: [] });
  const stops = districtStops(district, walkObstacles);
  const residentsById = new Map(district.residents.map((resident) => [resident.id, resident]));
  // In the wet some roamers stay in (the same share as Puttington's walkers, `look.out`), the same ones all day.
  const staysIn = (person) => {
    const resident = residentsById.get(person.resident);
    if (!weatherLook || weatherLook.out >= 1 || !resident || walkOfResident(resident) !== "roam") return false;
    return (hashString(`${person.key}|${weather.day}`) % 100) / 100 >= weatherLook.out;
  };
  const people = districtPeople(district).filter((person) => !staysIn(person)).map((person, i) => {
    const figure = makeFigure({ id: person.id, params: person.params });
    const home = yawFor(person.ry);
    figure.root.position.set(person.x, 0, person.z);
    figure.root.rotation.y = home;
    scene.add(figure.root);
    const plan = createWalkerPlan({ district, resident: residentsById.get(person.resident), personKey: person.key, day: today, stops, obstacles: walkObstacles, relations, roams: weatherLook?.roams ?? 1 });
    // Everyone starts at their spot, and sets off at a different moment.
    return { key: person.key, figure, home, talk: 0, plan, route: [], wait: 0.5 + ((i * 1.7) % 4), chat: null };
  });
  let talking = null;
  const recentChats = new Map();
  // How long people stay on after a chat: seeded, so a day plays the same on a device (and in the tests).
  const afterChat = createSeededRng(`${district.id}|${today}|chat`);
  let chatKeys = "";
  const positionOf = (key) => {
    const entry = people.find((p) => p.key === key);
    return entry ? entry.figure.root.position : null;
  };
  const keys = people.map((p) => p.key);

  function turnTowards(root, want, dt, rate) {
    let diff = want - root.rotation.y;
    while (diff > Math.PI) diff -= TAU;
    while (diff < -Math.PI) diff += TAU;
    root.rotation.y += reducedMotion ? diff : diff * Math.min(1, dt * rate);
  }
  function startChat(a, b) {
    const chat = { seconds: CHAT.seconds, turn: CHAT.turn, speaking: true };
    a.chat = { ...chat, with: b };
    b.chat = { ...chat, with: a, speaking: false };
    a.route.length = 0;
    b.route.length = 0;
    recentChats.set(a.key < b.key ? `${a.key}|${b.key}` : `${b.key}|${a.key}`, elapsed);
  }
  function endChat(entry) {
    const other = entry.chat?.with;
    entry.chat = null;
    entry.wait = 0.8 + afterChat() * 1.5;
    if (other?.chat?.with === entry) {
      other.chat = null;
      other.wait = 1.5 + afterChat() * 2;
    }
  }
  // Whoever has just arrived somewhere looks round: a friend near enough to chat with, or a rival to leave.
  function lookRound(entry) {
    const me = entry.figure.root.position;
    for (const other of people) {
      if (other === entry) continue;
      const there = other.figure.root.position;
      const a = { key: entry.key, x: me.x, z: me.z, busy: entry.talk > 0 || Boolean(entry.chat) || Boolean(entry.hold) };
      const b = { key: other.key, x: there.x, z: there.z, busy: other.talk > 0 || Boolean(other.chat) || other.route.length > 0 || Boolean(other.hold) };
      if (shouldChat(a, b, { relations, recent: recentChats, now: elapsed })) {
        startChat(entry, other);
        return;
      }
      if (relations.cold.has(`${entry.key}|${other.key}`) && Math.hypot(me.x - there.x, me.z - there.z) < CHAT.reach + 1) entry.wait = Math.min(entry.wait, 1.2);
    }
  }
  function updateWalker(entry, dt) {
    const p = entry.figure.root.position;
    if (entry.route.length) {
      let budget = WALKER_SPEED * dt;
      while (entry.route.length && budget > 0) {
        const next = entry.route[0];
        const dx = next.x - p.x;
        const dz = next.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d <= budget) {
          p.x = next.x;
          p.z = next.z;
          budget -= d;
          entry.route.shift();
        } else {
          p.x += (dx / d) * budget;
          p.z += (dz / d) * budget;
          budget = 0;
        }
        if (d > 1e-3) turnTowards(entry.figure.root, Math.atan2(dx, dz), dt, 8);
      }
      entry.figure.speed = WALKER_SPEED;
      if (!entry.route.length) {
        entry.figure.speed = 0;
        entry.wait = entry.plan.linger();
        lookRound(entry);
      }
      return;
    }
    entry.figure.speed = 0;
    entry.wait -= dt;
    if (entry.wait > 0) return;
    const goal = entry.plan.next(positionOf, keys);
    if (!goal) {
      entry.wait = entry.plan.linger();
      return;
    }
    let route = [];
    try {
      route = districtRoute(district, { x: p.x, z: p.z }, goal, walkObstacles) || [];
    } catch {
      // No way there from here just now (someone boxed in by the furniture): stay a while, then try elsewhere.
      route = [];
    }
    if (route.length && route.every((leg) => Number.isFinite(leg?.x) && Number.isFinite(leg?.z))) entry.route = route;
    else entry.wait = entry.plan.linger();
  }
  function updatePeople(dt) {
    for (const entry of people) {
      if (entry.talk > 0) {
        entry.talk -= dt;
        if (entry.talk <= 0 && talking === entry) {
          talking = null;
          emit("talk", null);
        }
      }
      const root = entry.figure.root;
      const p = root.position;
      if (entry.talk > 0 || entry.hold) {
        entry.figure.speed = 0;
        turnTowards(root, Math.atan2(position.x - p.x, position.z - p.z), dt, 5);
      } else if (entry.chat) {
        entry.figure.speed = 0;
        const there = entry.chat.with.figure.root.position;
        turnTowards(root, Math.atan2(there.x - p.x, there.z - p.z), dt, 5);
        entry.chat.seconds -= dt;
        entry.chat.turn -= dt;
        if (entry.chat.turn <= 0) {
          entry.chat.turn += CHAT.turn;
          entry.chat.speaking = !entry.chat.speaking;
        }
        if (entry.chat.seconds <= 0) endChat(entry);
      } else if (!reducedMotion) updateWalker(entry, dt);
      else turnTowards(root, entry.home, dt, 5);
      entry.figure.update(dt);
    }
    // Who is chatting now, for the bubbles over them (one React update when it changes, none per frame).
    const chatting = people.filter((entry) => entry.chat).map((entry) => entry.key).join(",");
    if (chatting !== chatKeys) {
      chatKeys = chatting;
      emit("chats", chatting ? chatting.split(",") : []);
    }
  }
  function startTalk(entry) {
    if (talking && talking !== entry) talking.talk = 0;
    // Tapped mid-chat or mid-walk: they stop to answer, and pick up their day after.
    if (entry.chat) endChat(entry);
    entry.route.length = 0;
    talking = entry;
    entry.talk = TOWN.talk.seconds;
    emit("talk", entry.key);
  }

  // ---------------------------------------------------------------------------------------------
  // Camera, signs and taps
  // ---------------------------------------------------------------------------------------------
  const cam = createDistrictCamera({ THREE, container, renderer, camera, scene, sun, reducedMotion, emit, getPosition: () => position, fogScale: tint?.fogScale ?? 1 });
  const placedScene = createPlacedScene({ THREE, scene, kit, fitModel, tickers, reducedMotion, makeFigure, isDisposed: () => disposed, resolve: (entry) => districtPlacedPoint(district, entry.spot, entry.nudge, { bank: Boolean(entry.params?.bank), hands: Boolean(entry.params?.hands) }) });
  const subjectBox = new THREE.Box3();
  // A person (a keeper at work, for a postcard): where they stand, and their box on screen with whether they face the
  // camera (for Picture-Perfect, m5 3.3).
  const personBox = new THREE.Box3();
  const personCorner = new THREE.Vector3();
  function personPoint(key) {
    const entry = people.find((p) => p.key === key);
    if (!entry) return null;
    const at = entry.figure.root.position;
    return { x: at.x, z: at.z, face: entry.figure.root.rotation.y, look: { x: at.x, z: at.z } };
  }
  function personBounds(key, width, height) {
    const entry = people.find((p) => p.key === key);
    if (!entry) return null;
    personBox.setFromObject(entry.figure.root);
    if (personBox.isEmpty()) return null;
    const out = projectBox(personBox, camera, width, height, personCorner);
    const root = entry.figure.root;
    const ry = root.rotation.y;
    out.facing = Math.sin(ry) * (camera.position.x - root.position.x) + Math.cos(ry) * (camera.position.z - root.position.z) > 0;
    return out;
  }

  // A spot's subject's box on screen: a column as wide as its ground and about as tall.
  function subjectBounds(subject, width, height) {
    const r = Math.max(0.6, Math.min(subject.r, 6));
    subjectBox.min.set(subject.x - r, 0, subject.z - r);
    subjectBox.max.set(subject.x + r, subject.water ? 0.4 : Math.max(2.5, r * 1.6), subject.z + r);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let behind = 0;
    for (let i = 0; i < 8; i++) {
      projected.set(i & 1 ? subjectBox.max.x : subjectBox.min.x, i & 2 ? subjectBox.max.y : subjectBox.min.y, i & 4 ? subjectBox.max.z : subjectBox.min.z).project(camera);
      if (projected.z > 1) behind++;
      const sx = (projected.x * 0.5 + 0.5) * width;
      const sy = (-projected.y * 0.5 + 0.5) * height;
      minX = Math.min(minX, sx);
      maxX = Math.max(maxX, sx);
      minY = Math.min(minY, sy);
      maxY = Math.max(maxY, sy);
    }
    return { x: minX, y: minY, width: maxX - minX, height: maxY - minY, inView: behind === 0 && maxX > 0 && minX < width && maxY > 0 && minY < height };
  }
  const projected = new THREE.Vector3();
  const from = new THREE.Vector3();
  const labels = [];
  const viewAt = district.landmark ? districtSpotPoint(district, "landmark") : null;
  function project(id, x, y, z) {
    projected.set(x, y, z).project(camera);
    const visible = projected.z > -1 && projected.z < 1 && Math.abs(projected.x) < 2.4 && projected.y > -1.05 && projected.y < 1.05;
    const { width, height } = cam.size();
    labels.push({ id, x: (projected.x * 0.5 + 0.5) * width, y: (-projected.y * 0.5 + 0.5) * height, visible, depth: camera.position.distanceTo(from.set(x, y, z)) });
  }
  function updateLabels() {
    labels.length = 0;
    for (const [id, entry] of buildingSlots) {
      if (!entry.building.label) continue;
      // Over the front of the building, not its roof: the lifeguard's tower is tall.
      const front = buildingFootprint(entry.building)[0];
      const door = doorPoint(district, entry.building);
      project(`building:${id}`, (front.x + door.x) / 2, Math.min(entry.height, 3.3) + 0.5, (front.z + door.z) / 2);
      // A layer's stage (3.10) is a scene of its own: no building names over it.
      if (cam.framing()?.kind === "stage") labels[labels.length - 1].visible = false;
    }
    // The best-view marker, at the landmark's story place (the route shows it only where the district has one).
    if (viewAt) {
      project("view", viewAt.x, 1.4, viewAt.z);
      // Under any framing (a layer's stage or viewfinder, a conversation, photo mode) the view is somebody's already.
      if (cam.framing()) labels[labels.length - 1].visible = false;
    }
    if (talking) {
      const at = talking.figure.root.position;
      project("talk", at.x, 2.25, at.z);
    }
    // A chatting pair's little bubble, over whichever of them is talking just now.
    for (const entry of people) {
      if (!entry.chat || entry === talking) continue;
      const at = entry.figure.root.position;
      project(`chat:${entry.key}`, at.x, 2.15, at.z);
      if (!entry.chat.speaking) labels[labels.length - 1].visible = false;
    }
    emit("labels", labels);
  }

  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const groundHit = new THREE.Vector3();
  function personAt(clientX, clientY, rect) {
    let best = null;
    let bestDistance = TOWN.talk.reach;
    for (const entry of people) {
      const at = entry.figure.root.position;
      projected.set(at.x, 1.0, at.z).project(camera);
      if (projected.z > 1) continue;
      const sx = (projected.x * 0.5 + 0.5) * rect.width + rect.left;
      const sy = (-projected.y * 0.5 + 0.5) * rect.height + rect.top;
      const d = Math.hypot(sx - clientX, (sy - clientY) * 0.5);
      if (d < bestDistance) {
        bestDistance = d;
        best = entry;
      }
    }
    return best;
  }
  function tapAt(clientX, clientY) {
    // Photo mode holds the citizen where they are (holdWalk): a tap walks nowhere.
    if (walkHeld) return;
    const rect = canvas.getBoundingClientRect();
    pointer.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    // A tap on something a layer placed: the layer hears it. While a layer frames the view, a tap does nothing else.
    const thing = placedScene.pick(raycaster);
    if (thing) {
      emit("placed", thing.id, thing.source);
      return;
    }
    if (cam.framing()) return;
    const person = personAt(clientX, clientY, rect);
    if (person) {
      startTalk(person);
      return;
    }
    const hits = raycaster.intersectObjects([...buildingSlots.values()].map((entry) => entry.slot), true);
    if (hits.length) {
      let node = hits[0].object;
      while (node && !node.userData.buildingId) node = node.parent;
      if (node) {
        walkToBuilding(node.userData.buildingId);
        return;
      }
    }
    // The landmark: walk up to it and read its plaque.
    const landmark = models.landmarkSlot();
    if (landmark && raycaster.intersectObject(landmark, true).length && walkToLandmark("plaque")) return;
    if (!raycaster.ray.intersectPlane(groundPlane, groundHit)) return;
    const target = resolveDistrictTap(district, { x: groundHit.x, z: groundHit.z }, obstacles);
    tapMark.position.set(target.x, 0.02, target.z);
    tapMark.material.opacity = 0.6;
    tapMark.visible = true;
    tapFade = 0.7;
    walkTo(target);
  }
  // A controller's A: the nearest person or door just in front, as in Puttington (town.js actAhead).
  function thingAhead() {
    if (!citizen || cam.framing()) return null;
    const things = [];
    for (const entry of people) {
      if (!entry.figure.root.visible) continue;
      things.push({ x: entry.figure.root.position.x, z: entry.figure.root.position.z, reach: 3.2, person: entry });
    }
    for (const building of district.buildings) things.push({ ...doorPoint(district, building), reach: 4.5, weight: 0.75, building: building.id });
    return nearestAhead(position, facing, things);
  }
  function actAhead() {
    const best = thingAhead();
    if (!best) return;
    if (best.building) walkToBuilding(best.building);
    else startTalk(best.person);
  }
  // Which sign A would go in at, told as it changes while a controller is in use (as in town.js noteAhead).
  let aheadSign = null;
  let aheadClock = 0;
  function noteAhead(dt) {
    aheadClock -= dt;
    if (aheadClock > 0) return;
    aheadClock = 0.2;
    const best = padInUse() && !paused ? thingAhead() : null;
    const sign = best?.building ? `building:${best.building}` : null;
    if (sign === aheadSign) return;
    aheadSign = sign;
    emit("ahead", sign);
  }
  const input = createWalkInput({
    canvas,
    cam,
    emit,
    isPaused: () => paused,
    isActive: () => true,
    onTap: tapAt,
    onAct: () => (walkHeld ? undefined : actAhead()),
    // The thumbstick, on a touch screen, whenever the citizen can walk (owner, 2026-11-24).
    stickHere: () => !cam.framing() && !walkHeld,
  });

  const resizeObserver = typeof ResizeObserver === "function" ? new ResizeObserver(cam.resize) : null;
  if (resizeObserver) resizeObserver.observe(container);
  else window.addEventListener("resize", cam.resize);

  // ---------------------------------------------------------------------------------------------
  // The loop
  // ---------------------------------------------------------------------------------------------
  function frame(now) {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - lastFrame) / 1000 || 0);
    lastFrame = now;
    // A controller is read every frame, paused or not, so a button held to close a dialog is not taken as pressed
    // again the moment the scene comes back.
    input.update(dt);
    noteAhead(dt);
    if (!paused) {
      elapsed += dt;
      updateCitizen(dt);
      reachSpot();
      reachTalk();
      if (citizen) citizen.update(dt);
      follower.update(dt, { x: position.x, z: position.z, facing, visible: Boolean(citizen && citizen.root.visible), beside: Boolean(seated) });
      placedScene.update(dt, elapsed, position);
      updatePeople(dt);
      setCropWatcher(position);
      for (const tick of tickers) tick(elapsed, dt);
      if (weatherFx) weatherFx.update(dt, weatherLook.fall ? { x: position.x, z: position.z } : { x: 0, z: 0 });
      if (tapMark.visible) {
        tapFade -= dt;
        tapMark.material.opacity = Math.max(0, tapFade / 0.7) * 0.6;
        if (tapFade <= 0) tapMark.visible = false;
      }
    }
    cam.update(dt);
    updateLabels();
    renderer.render(scene, camera);
  }

  const lookDir = new THREE.Vector3();
  cam.resize();
  lastFrame = performance.now();
  rafId = requestAnimationFrame(frame);
  emit("assets", { ...assetProgress });

  return {
    canvas,
    three: { scene, camera, renderer },
    // The cinematic moments (docs/cinema.md), as in Puttington: a shot over the camera (src/game/camera-shot.js),
    // settling true when it ends; stopShot(true) jumps to its end (a skip). cameraPose() is where the camera is now.
    playShot: (spec) => cam.playShot(spec),
    stopShot: (toEnd = false) => Boolean(cam.stopShot(toEnd)),
    cameraPose() {
      camera.getWorldDirection(lookDir);
      const p = camera.position;
      return { eye: { x: p.x, y: p.y, z: p.z }, look: { x: p.x + lookDir.x * 10, y: p.y + lookDir.y * 10, z: p.z + lookDir.z * 10 } };
    },
    // Photo mode holds the citizen where they stand (true); false lets them walk again.
    holdWalk(on) {
      walkHeld = Boolean(on);
      if (walkHeld) route = [];
      // A walk to the landmark of the player's own (its plaque, its best view) ends where they stand: nothing is told
      // on the next tick from the wrong place. A layer's walk is the layer's to settle.
      if (walkHeld && pendingLandmark) {
        pendingLandmark = null;
        pendingSpot = null;
      }
    },
    // Photo mode's "Hide me": the citizen (and their companion, which follows the citizen's visibility) out of the
    // picture, or back.
    hideCitizen(on) {
      hiddenForPhoto = Boolean(on);
      if (citizen) citizen.root.visible = !hiddenForPhoto;
    },
    setCitizen,
    walkTo,
    walkToBuilding,
    // The player's walk to the landmark: "plaque" (a tap on it) or "view" (the best-view marker); "landmark" once there.
    walkToLandmark,
    // Make a local say their line, by key ("local:pink-beak-atoll:swimmer").
    talkTo(key) {
      const entry = people.find((p) => p.key === key);
      if (entry) startTalk(entry);
    },
    recenterCamera: cam.recenter,
    turnCamera: (radians) => cam.turn(Number(radians) || 0),
    zoomCamera: (factor) => cam.zoom(Number(factor) || 1),
    setPaused(value) {
      paused = Boolean(value);
      if (paused) input.reset();
    },
    // A layer's errands (Ministry Permits milestone 5, step 0). Spots are the district's story places
    // (spotsFor in src/lib/story-places.js).
    // The things layers have placed here (src/lib/placed.js, `place` this province); a tap on one is "placed".
    setPlaced: (list) => placedScene.set(list),
    // Where a spot is: { x, z, face, look }, or null.
    whereIs: (spotId, nudge = 0) => districtSpotPoint(district, spotId, nudge) || personPoint(spotId),
    // Walk to a spot; "reached" with its id on arrival. False when there is no such spot.
    walkToSpot: (spotId, options) => walkToSpot(spotId, options),
    // Walk to a spot and sit down there, facing it; the next walk stands the citizen up.
    sitAt: (spotId, options = {}) => walkToSpot(spotId, { ...options, sit: true }),
    // A seated citizen stands up where they are to hold something up (a fish for its photograph), and sits back
    // down after (false). Nothing while not seated.
    holdUp(on) {
      if (!seated || !citizen) return false;
      citizen.act(on ? null : "Sitting");
      return true;
    },
    // Turn the camera for a layer: "bank", "catch", "photo" or null, as in town (src/game/framing.js). `whole`: a photo frame back
    // far enough for the landmark's height too, not only its ground (the best-view marker, owner 2026-11-28: the oak's
    // crown was cut off by the ground-sized frame).
    frameSpot(spotId, kind, { whole = false, lift = false, close = false } = {}) {
      const at = kind ? districtSpotPoint(district, spotId) || personPoint(spotId) : null;
      if (!at) {
        cam.setFrame(null);
        return false;
      }
      if (kind === "bank" || kind === "catch") cam.setFrame({ kind, from: { x: at.x, z: at.z }, look: at.look, lift, close });
      else {
        // Back far enough for all of it: a spot's subject by its ground and height, a person at their own size.
        const subject = districtSpotSubject(district, spotId);
        const ground = subject ? Math.max(subject.r, subject.r * 1.2 + 1) : 0.7;
        const size = whole && spotId === "landmark" && district.landmark ? district.landmark.size || [] : [];
        // Its biggest side, the plinth under it counted: a spreading crown is as much to frame as a tall spire.
        const tall = size.length ? (Math.max(size[0] || 0, (size[1] || 0) + (district.landmark.pedestal?.h || 0), size[2] || 0)) * 0.75 : 0;
        cam.setFrame({ kind, around: at.look, r: Math.max(ground, tall) });
      }
      return Boolean(cam.framing());
    },
    // The picture as it is now (a JPEG Blob, or null), for src/lib/postcard.js.
    capture: (aspect, options) => capturePicture({ renderer, scene, camera, canvas }, aspect, options),
    // Where a point is on screen, in the view's pixels: { x, y, visible }.
    screenOf(x, z, y = 1) {
      projected.set(x, y, z).project(camera);
      const { width, height } = cam.size();
      return { x: (projected.x * 0.5 + 0.5) * width, y: (-projected.y * 0.5 + 0.5) * height, visible: projected.z > -1 && projected.z < 1 && Math.abs(projected.x) <= 1 && Math.abs(projected.y) <= 1 };
    },
    // A placed thing's box on screen ("source:id" or its id), or a spot's subject's: { x, y, width, height, inView }.
    boundsOf(id) {
      const { width, height } = cam.size();
      const own = placedScene.boundsOf(id, camera, width, height);
      if (own) return own;
      const subject = districtSpotSubject(district, id);
      return subject ? subjectBounds(subject, width, height) : personBounds(id, width, height);
    },
    // A conversation (Ministry Permits milestone 6), as in Puttington: walk up to someone by key and take the
    // two-shot; "reached" with `talk:<key>` once there; again for the same person changes the shot.
    talkWith: (key, options) => talkWith(key, options),
    // The conversation is over: the camera goes back to the walk view, and the person to their day.
    endTalk: () => endTalkNow(),
    getState: () => ({
      district: district.id,
      citizen: citizen ? { id: citizen.spec.id, upgraded: citizen.upgraded, x: position.x, z: position.z } : null,
      moving,
      pendingBuilding,
      routeLegs: route.length,
      people: people.map((entry) => ({ key: entry.key, upgraded: entry.figure.upgraded, x: entry.figure.root.position.x, z: entry.figure.root.position.z, walk: entry.plan.mode, moving: entry.route.length > 0, chatting: entry.chat ? entry.chat.with.key : null })),
      talking: talking ? talking.key : null,
      weather: weather ? { kind: weather.kind, event: weather.event || null, out: people.length } : null,
      camera: { yaw: cam.wrapAngle(cam.view.goalYaw), zoom: cam.view.goalZoom, tilt: cam.view.goalTilt, away: cam.view.away },
      assets: { ...assetProgress },
      assetIds: districtAssetIds(district).length,
      renderer: "three.js r" + THREE.REVISION,
      drawCalls: renderer.info.render.calls,
      merged: merger.count(),
      triangles: renderer.info.render.triangles,
      placed: placedScene.state(),
      seated,
      frame: cam.framing()?.kind || null,
    }),
    dispose() {
      if (disposed) return;
      disposed = true;
      cancelAnimationFrame(rafId);
      placedScene.dispose();
      if (resizeObserver) resizeObserver.disconnect();
      else window.removeEventListener("resize", cam.resize);
      input.dispose();
      if (citizen) citizen.gone = true;
      for (const entry of people) entry.figure.gone = true;
      weatherFx?.dispose();
      disposeTree(scene);
      skyTexture.dispose();
      display.release();
      follower.dispose();
    },
    // A companion at the citizen's heels (an optional layer's, Ministry Permits step 3.5): drawing only; null for none.
    setFollower: (spec) => follower.set(spec),
    // --- A layer's stage (Ministry Permits 3.10): a custom played in the district's own 3D ---
    // The camera set exactly ({ pos: { x, y, z }, look: { x, y, z } }), or null for the usual view.
    setStageFrame(frame) {
      cam.setFrame(frame ? { kind: "stage", pos: frame.pos, look: frame.look } : null);
      return Boolean(cam.framing());
    },
    // The landmark's spinning part (a windmill's sails) turned to `radians` past where it was when the stage took it,
    // or null for its own speed again; and where that part is ({ x, y, z, reach, face }, or null before it is in).
    setLandmarkSpin: (radians) => models.setLandmarkSpin(radians),
    landmarkSpinPart: () => models.landmarkSpinPart(),
    // A creature (the district's `creatures`, e.g. Lunar Dairy's cows) moved to { x, z, face (radians), lift
    // (metres) }, or home again (null); undefined only asks. Returns where it stands ({ x, z, face, home }), or null.
    moveActor(id, to) {
      const slot = models.creatureSlot(id);
      if (!slot) return null;
      if (!slot.userData.home) slot.userData.home = { x: slot.position.x, y: slot.position.y, z: slot.position.z, face: slot.rotation.y };
      const home = slot.userData.home;
      if (to === null) {
        slot.position.set(home.x, home.y, home.z);
        slot.rotation.y = home.face;
      } else if (to && Number.isFinite(to.x) && Number.isFinite(to.z)) {
        slot.position.set(to.x, home.y + (Number.isFinite(to.lift) ? Math.max(0, Math.min(3, to.lift)) : 0), to.z);
        if (Number.isFinite(to.face)) slot.rotation.y = to.face;
      }
      return { x: slot.position.x, z: slot.position.z, face: slot.rotation.y, home: { x: home.x, z: home.z, face: home.face } };
    },
    // The night borrowed for a custom (the Dairy's song): a dark sky, low silver light; false gives the day back.
    setNight(on) {
      const hemi = scene.children.find((child) => child.isHemisphereLight);
      if (on && !night) {
        night = { background: scene.background, fog: scene.fog?.color.clone(), sun: sun.intensity, sunColor: sun.color.clone(), hemi: hemi?.intensity, hemiColor: hemi?.color.clone() };
        scene.background = new THREE.Color("#221E52");
        scene.fog?.color.set("#2A2560");
        sun.intensity = night.sun * 0.32;
        sun.color.set("#C9D4FF");
        if (hemi) {
          hemi.intensity = night.hemi * 0.42;
          hemi.color.set("#9AA6E8");
        }
      } else if (!on && night) {
        scene.background = night.background;
        if (night.fog) scene.fog?.color.copy(night.fog);
        sun.intensity = night.sun;
        sun.color.copy(night.sunColor);
        if (hemi && night.hemiColor) {
          hemi.intensity = night.hemi;
          hemi.color.copy(night.hemiColor);
        }
        night = null;
      }
      return Boolean(night);
    },
  };
}