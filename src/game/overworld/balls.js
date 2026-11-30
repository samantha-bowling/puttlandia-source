// Part of the world map's engine (src/game/overworld.js), which wires the parts together. three.js is
// injected, never imported (cdn.js says why).
import { BUZZ, buzz } from "@/lib/haptics";
import { ROAD_Y } from "../overworld-ground";

export function createBalls({ THREE, scene, palette, reducedMotion, initial, ground, car, elapsed, paused, emit }) {
  // Lost balls ------------------------------------------------------------------------------------
  // Golf balls lying about the map: drive through one to collect it. Where they lie comes from the ground,
  // afresh each day; which have been found is the player's (src/lib/lost-balls.js) and is handed in.
  const ballGroup = new THREE.Group();
  scene.add(ballGroup);
  let ballsDay = initial?.day || null;
  const ballsFound = new Set(initial?.found || []);
  let balls = []; // { id, golden, x, y, z, index, found }
  let ballMeshes = null; // { white, gold, halo }
  const pops = []; // rings that widen and fade where a ball was picked up
  const popGeometry = new THREE.RingGeometry(0.7, 1, 24);
  const ballMatrix = new THREE.Matrix4();
  const noSpin = new THREE.Quaternion();
  const flat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  const ballAt = new THREE.Vector3();
  const ballSize = new THREE.Vector3();

  function buildBalls() {
    for (const child of [...ballGroup.children]) {
      ballGroup.remove(child);
      child.dispose?.();
    }
    balls = [];
    ballMeshes = null;
    if (!ballsDay) return;
    const spots = ground().ballSpots(ballsDay);
    if (!spots.length) return;
    const sphere = new THREE.IcosahedronGeometry(1, 1);
    const ring = new THREE.RingGeometry(0.72, 1, 20);
    const white = new THREE.InstancedMesh(sphere, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.5, flatShading: true }), spots.length);
    const gold = new THREE.InstancedMesh(sphere, new THREE.MeshStandardMaterial({ color: palette.gold, roughness: 0.35, emissive: "#8a5a00", emissiveIntensity: 0.5, flatShading: true }), spots.length);
    const halo = new THREE.InstancedMesh(ring, new THREE.MeshBasicMaterial({ color: palette.gold, transparent: true, opacity: 0.75, side: THREE.DoubleSide, depthWrite: false }), spots.length);
    for (const m of [white, gold, halo]) {
      m.frustumCulled = false;
      m.castShadow = m !== halo;
      ballGroup.add(m);
    }
    ballMeshes = { white, gold, halo };
    balls = spots.map((spot, index) => ({ ...spot, index, y: Math.max(ground().heightAt(spot.x, spot.z), ROAD_Y), found: ballsFound.has(spot.id) }));
    updateBalls(true);
  }

  // Each ball bobs over a gold ring on the ground; a found one is shrunk to nothing.
  function updateBalls(force = false) {
    if (!ballMeshes) return;
    if (reducedMotion && !force) return;
    const { white, gold, halo } = ballMeshes;
    for (const ball of balls) {
      const shown = ball.found ? 0 : 1;
      const bob = reducedMotion ? 0 : Math.sin(elapsed() * 2.2 + ball.index * 1.7) * 0.22;
      const radius = (ball.golden ? 1.1 : 0.8) * shown;
      ballAt.set(ball.x, ball.y + 1.7 + bob, ball.z);
      ballMatrix.compose(ballAt, noSpin, ballSize.setScalar(ball.golden ? 0 : radius));
      white.setMatrixAt(ball.index, ballMatrix);
      ballMatrix.compose(ballAt, noSpin, ballSize.setScalar(ball.golden ? radius : 0));
      gold.setMatrixAt(ball.index, ballMatrix);
      ballAt.set(ball.x, ball.y + 0.12, ball.z);
      ballMatrix.compose(ballAt, flat, ballSize.setScalar((ball.golden ? 2.4 : 1.7) * shown * (1 + bob * 0.3)));
      halo.setMatrixAt(ball.index, ballMatrix);
    }
    white.instanceMatrix.needsUpdate = true;
    gold.instanceMatrix.needsUpdate = true;
    halo.instanceMatrix.needsUpdate = true;
  }

  function collectBalls() {
    if (!balls.length) return;
    const reach = car.radius + 1.5;
    for (const ball of balls) {
      if (ball.found || Math.abs(ball.x - car.x) > reach || Math.abs(ball.z - car.z) > reach) continue;
      if (Math.hypot(ball.x - car.x, ball.z - car.z) > reach) continue;
      ball.found = true;
      ballsFound.add(ball.id);
      if (!reducedMotion) {
        const pop = new THREE.Mesh(popGeometry, new THREE.MeshBasicMaterial({ color: ball.golden ? palette.gold : "#ffffff", transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }));
        pop.rotation.x = -Math.PI / 2;
        pop.position.set(ball.x, ball.y + 0.3, ball.z);
        scene.add(pop);
        pops.push({ mesh: pop, age: 0 });
      } else updateBalls(true);
      if (!paused()) buzz(ball.golden ? BUZZ.golden : BUZZ.ball);
      emit("ball", { id: ball.id, golden: ball.golden, left: balls.filter((other) => !other.found).length, total: balls.length });
    }
  }

  function updatePops(dt) {
    for (let i = pops.length - 1; i >= 0; i--) {
      const pop = pops[i];
      pop.age += dt;
      const t = pop.age / 0.45;
      pop.mesh.scale.setScalar(1 + t * 4);
      pop.mesh.material.opacity = Math.max(0, 0.9 * (1 - t));
      if (t >= 1) {
        scene.remove(pop.mesh);
        pop.mesh.material.dispose();
        pops.splice(i, 1);
      }
    }
  }

  // The day's balls and the ones already found, from the player's own record.
  function setBalls(next) {
    const day = next?.day || null;
    const found = next?.found || [];
    const sameDay = day === ballsDay;
    ballsDay = day;
    for (const id of found) ballsFound.add(id);
    if (!sameDay) {
      ballsFound.clear();
      for (const id of found) ballsFound.add(id);
      buildBalls();
      return;
    }
    let changed = false;
    for (const ball of balls) {
      if (!ball.found && ballsFound.has(ball.id)) {
        ball.found = true;
        changed = true;
      }
    }
    if (changed) updateBalls(true);
  }

  return {
    build: buildBalls,
    update: updateBalls,
    collect: collectBalls,
    updatePops,
    set: setBalls,
    // Whether a pop is still widening (the frame loop keeps drawing while one is).
    popping: () => pops.length > 0,
    state: () => ({ day: ballsDay, total: balls.length, left: balls.filter((ball) => !ball.found).length, next: balls.find((ball) => !ball.found) || null }),
    dispose() {
      popGeometry.dispose();
    },
  };
}
