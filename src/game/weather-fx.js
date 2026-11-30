// The weather, drawn: what falls, what floats and what hangs in the sky, for any of the game's scenes (the
// town, the world map, the key art behind the menu). three.js is injected, never imported, like every engine.
// What the weather IS comes from src/weather/weather.js (pure); this only draws a day's `look`.
//
// Cheap on purpose: one draw call for everything that falls (rain streaks as line segments, snow, bubbles and
// leaves as points), a few for a rainbow. Phones get fewer, low-end phones fewer still. With reduced motion
// nothing falls or floats: the sky, the light, the fog and the rainbow still change.
//
// createWeatherFx({ THREE, scene, look, coarsePointer, lowEnd, reducedMotion, size, height }) returns
//   { update(dt, centre), setStrength(0..1), dispose() }
// `size` is the width of the box things fall in, `height` its height; `centre` ({ x, z }) is where the box
// sits (usually the camera's target), and `setStrength` fades it (the world map, outside the weather system).
import { canvasTexture } from "./scene-kit";

function ringTexture(THREE) {
  if (typeof document === "undefined") return null;
  return canvasTexture(THREE, 64, 64, (ctx) => {
    ctx.strokeStyle = "rgba(255,255,255,0.95)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(32, 32, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(200,225,255,0.25)";
    ctx.fill();
  });
}

function dotTexture(THREE, soft) {
  if (typeof document === "undefined") return null;
  return canvasTexture(THREE, 32, 32, (ctx) => {
    const grad = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(soft ? 0.5 : 0.8, "rgba(255,255,255,0.9)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 32, 32);
  });
}

const LEAF_COLOURS = ["#E07B24", "#C05A3C", "#D4A017", "#B5532F", "#E3A72F"];

// `seasonLeaves`: the harvest's own few leaves drifting down in a place that follows the year, on a day with nothing
// else falling (src/game/seasons.js fallingLeaves; owner 2026-11-28). Sparser than the Leaf Parade, and like
// everything here, never under reduced motion. One points cloud: one draw call.
export function createWeatherFx({ THREE, scene, look, coarsePointer = false, lowEnd = false, reducedMotion = false, size = 60, height = 30, seasonLeaves = false }) {
  const disposables = [];
  const group = new THREE.Group();
  group.name = "weather";
  scene.add(group);
  const budget = lowEnd ? 0.25 : coarsePointer ? 0.45 : 1;
  let strength = 1;
  let mover = null;

  const rand = (() => {
    let a = 1234567;
    return () => {
      a = (a * 1103515245 + 12345) & 0x7fffffff;
      return a / 0x7fffffff;
    };
  })();

  // RAIN: short streaks that fall fast and slant a little with the wind.
  if (!reducedMotion && look.fall === "rain") {
    const count = Math.round(1600 * look.amount * budget);
    const positions = new Float32Array(count * 6);
    const lengths = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      const x = (rand() - 0.5) * size;
      const y = rand() * height;
      const z = (rand() - 0.5) * size;
      lengths[i] = 0.5 + rand() * 0.5;
      positions.set([x, y, z, x, y - lengths[i], z], i * 6);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const material = new THREE.LineBasicMaterial({ color: "#E6EEF6", transparent: true, opacity: 0.55, depthWrite: false });
    const lines = new THREE.LineSegments(geometry, material);
    lines.frustumCulled = false;
    group.add(lines);
    disposables.push(geometry, material);
    const slant = 2 + look.wind * 4;
    mover = (dt) => {
      const p = geometry.attributes.position.array;
      const fall = 22 * dt;
      for (let i = 0; i < count; i += 1) {
        const o = i * 6;
        p[o + 1] -= fall;
        p[o + 4] -= fall;
        p[o] += slant * dt * 0.2;
        p[o + 3] += slant * dt * 0.2;
        if (p[o + 4] < 0) {
          const x = (rand() - 0.5) * size;
          const z = (rand() - 0.5) * size;
          p[o] = x;
          p[o + 2] = z;
          p[o + 1] = height;
          p[o + 3] = x + 0.05 * slant;
          p[o + 5] = z;
          p[o + 4] = height - lengths[i];
        }
      }
      geometry.attributes.position.needsUpdate = true;
    };
  }

  // SNOW, BUBBLES, LEAVES: points that drift.
  const drifting = !reducedMotion && (look.fall === "snow" || look.bubbles || look.leaves || seasonLeaves);
  if (drifting) {
    const kind = look.fall === "snow" ? "snow" : look.bubbles ? "bubbles" : "leaves";
    const gentle = kind === "leaves" && !look.leaves;
    const count = Math.round((kind === "snow" ? 1100 * look.amount : kind === "bubbles" ? 90 : look.leaves ? 220 : 60) * budget);
    const positions = new Float32Array(count * 3);
    const speeds = new Float32Array(count);
    const colours = new Float32Array(count * 3);
    const colour = new THREE.Color();
    for (let i = 0; i < count; i += 1) {
      positions.set([(rand() - 0.5) * size, rand() * height, (rand() - 0.5) * size], i * 3);
      speeds[i] = 0.6 + rand() * 0.8;
      colour.set(kind === "leaves" ? LEAF_COLOURS[i % LEAF_COLOURS.length] : "#FFFFFF");
      colours.set([colour.r, colour.g, colour.b], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    const texture = kind === "bubbles" ? ringTexture(THREE) : dotTexture(THREE, kind === "snow");
    const material = new THREE.PointsMaterial({
      size: kind === "bubbles" ? 1.3 : kind === "leaves" ? 0.7 : 0.45,
      map: texture,
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      opacity: kind === "bubbles" ? 0.85 : 0.95,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    group.add(points);
    disposables.push(geometry, material);
    if (texture) disposables.push(texture);
    let time = 0;
    mover = (dt) => {
      time += dt;
      const p = geometry.attributes.position.array;
      for (let i = 0; i < count; i += 1) {
        const o = i * 3;
        const s = speeds[i];
        if (kind === "snow") {
          p[o + 1] -= 1.6 * s * dt;
          p[o] += Math.sin(time * 0.8 + i) * 0.3 * dt;
        } else if (kind === "bubbles") {
          // Bubbles rise from low down and drift with the breeze.
          p[o + 1] += 0.9 * s * dt;
          p[o] += (0.8 + Math.sin(time + i) * 0.4) * dt;
          p[o + 2] += Math.cos(time * 0.7 + i) * 0.3 * dt;
        } else if (gentle) {
          // The harvest's leaves: down slowly, swaying side to side, a little way with the breeze; one that lands
          // lies a while before another starts from the top.
          if (p[o + 1] > 0.1) {
            p[o + 1] = Math.max(0.1, p[o + 1] - 0.55 * s * dt);
            p[o] += (Math.sin(time * 1.3 + i) * 0.6 + 0.15) * dt;
            p[o + 2] += Math.cos(time * 0.9 + i * 1.7) * 0.35 * dt;
          } else if (rand() < 0.004) {
            p[o] = (rand() - 0.5) * size;
            p[o + 1] = height * (0.55 + rand() * 0.45);
            p[o + 2] = (rand() - 0.5) * size;
          }
          continue;
        } else {
          // Leaves go round, all the same way, tumbling a little.
          const angle = Math.atan2(p[o + 2], p[o]) + 0.25 * s * dt;
          const r = Math.hypot(p[o], p[o + 2]);
          p[o] = Math.cos(angle) * r;
          p[o + 2] = Math.sin(angle) * r;
          p[o + 1] = Math.max(0.1, p[o + 1] - 0.5 * s * dt + Math.sin(time * 2 + i) * 0.4 * dt);
        }
        const gone = kind === "bubbles" ? p[o + 1] > height * 0.6 || Math.abs(p[o]) > size / 2 : p[o + 1] <= 0.12 && kind === "snow";
        if (gone) {
          p[o] = (rand() - 0.5) * size * (kind === "bubbles" ? 0.15 : 1);
          p[o + 1] = kind === "bubbles" ? 0.5 + rand() : height;
          p[o + 2] = (rand() - 0.5) * size * (kind === "bubbles" ? 0.15 : 1);
        }
        if (kind === "leaves" && p[o + 1] <= 0.1 && rand() < 0.01) p[o + 1] = height * 0.4 * rand() + 1;
      }
      geometry.attributes.position.needsUpdate = true;
    };
  }

  // RAINBOW: six bands in the sky, far off, unaffected by fog. Placed by `placeRainbow`.
  let rainbow = null;
  if (look.rainbow) {
    rainbow = new THREE.Group();
    const bands = ["#E86A5A", "#F0A04B", "#F2D54A", "#6CC07A", "#5B8DEF", "#8E6CC9"];
    bands.forEach((hex, i) => {
      const geometry = new THREE.TorusGeometry(1 - i * 0.045, 0.024, 6, 64, Math.PI);
      const material = new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: 0.55, fog: false, depthWrite: false });
      rainbow.add(new THREE.Mesh(geometry, material));
      disposables.push(geometry, material);
    });
    rainbow.renderOrder = -1;
    scene.add(rainbow);
  }

  return {
    // How many things are falling or floating (for tests and the perf readout).
    particles: group.children.reduce((n, child) => n + (child.geometry?.attributes.position.count || 0), 0),
    // Advance whatever falls or floats, and keep the box over `centre` ({ x, z }).
    update(dt, centre) {
      if (centre) group.position.set(centre.x, 0, centre.z);
      if (mover && strength > 0) mover(Math.min(dt, 0.05));
    },
    // Fade the falling and floating (the world map, at the edge of the weather system).
    setStrength(value) {
      strength = Math.max(0, Math.min(1, value));
      group.visible = strength > 0.02;
      group.traverse((node) => {
        if (node.material && "opacity" in node.material) node.material.opacity = (node.isLineSegments ? 0.55 : 0.9) * strength;
      });
    },
    // Where the rainbow stands: its middle at (x, z) on the ground, `radius` across, facing `yaw`.
    placeRainbow(x, z, radius, yaw) {
      if (!rainbow) return;
      rainbow.position.set(x, 0, z);
      rainbow.scale.setScalar(radius);
      rainbow.rotation.y = yaw;
    },
    dispose() {
      scene.remove(group);
      if (rainbow) scene.remove(rainbow);
      for (const item of disposables) item.dispose?.();
    },
  };
}

// How a day's look changes a scene's own sky and light, for an engine to apply: { top, horizon, fog,
// fogScale, sun, fill }. A fair day keeps the scene's own colours (`fair: true`).
export function sceneTint(look) {
  return { fair: look.kind === "fair" || look.kind === "breezy", top: look.top, horizon: look.horizon, fog: look.fog, fogScale: look.fogScale, sun: look.sun, fill: look.fill };
}
