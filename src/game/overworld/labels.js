// Part of the world map's engine (src/game/overworld.js), which wires the parts together. three.js is
// injected, never imported (cdn.js says why).
//
// Where each sign goes on screen: Puttington, every open province, every hole, every toll gate and the
// Legation, projected through the camera each frame and handed to the wrapper (the `labels` event), which pins
// a DOM button to each. A sign for something lost in the fog is hidden too: on a phone, a far flag is clutter.
// A pin of the RPG's own would be one more `project` call here.
import { ROAD_Y } from "../overworld-ground";
import { GREEN_K, S } from "./constants";

export function createLabels({ THREE, camera, scene, emit, view, zoom, world, ground, border }) {
  const projected = new THREE.Vector3();
  const labels = [];
  function project(id, x, y, z, show = true) {
    const { width, height } = view();
    const fogged = Math.hypot(x - camera.position.x, z - camera.position.z) > scene.fog.far * 0.85;
    projected.set(x, y, z).project(camera);
    const visible = show && !fogged && projected.z > -1 && projected.z < 1 && Math.abs(projected.x) < 1.1 && projected.y > -1.1 && projected.y < 1.1;
    labels.push({ id, x: (projected.x * 0.5 + 0.5) * width, y: (-projected.y * 0.5 + 0.5) * height, visible });
  }
  function update() {
    labels.length = 0;
    const map = world();
    const hub = map.hub;
    const near = zoom();
    project(`hub:${hub.id}`, hub.x, 13 * S, hub.z);
    for (const province of map.provinces) {
      if (province.state === "locked") continue;
      // The province's name floats over its place; from far off, lower, so the names do not pile up.
      // Close in, the place speaks for itself: its name would only sit on top of it.
      project(`province:${province.id}`, province.x, (near > 2.4 ? 6 : 17) * S, province.z, near > 0.85);
      for (const poi of province.pois || []) project(`poi:${poi.id}`, poi.x, ROAD_Y + 5.6 * GREEN_K, poi.z);
    }
    for (const gate of ground().gates) project(`lock:${gate.id}`, gate.x, 5.2, gate.z);
    const spots = border();
    if (spots) project("border:legation", spots.legation.x, 13 * S, spots.legation.z);
    emit("labels", labels);
  }
  return { update };
}
