import { AD_SLOTS } from "@/lib/ads/slots";
import { placeBillboards } from "@/lib/ads/placement";
import { ROAD_HALF_WIDTH, WATER } from "./overworld-ground";

// The lanes wind (ground.roads, each a list of points), but a sign wants a straight run to be seen from: split
// each lane into runs that keep within a few degrees of the way they set off, as { from, to, ax, az, bx, bz }.
export function straightRuns(roads, tolerance = 0.14) {
  const runs = [];
  for (const road of roads || []) {
    const pts = road.points || [];
    let start = 0;
    let k = 0;
    const close = (end) => {
      if (end > start) runs.push({ from: `${road.id}#${k}`, to: `${road.id}#${k + 1}`, ax: pts[start].x, az: pts[start].z, bx: pts[end].x, bz: pts[end].z });
      k += 1;
      start = end;
    };
    for (let i = 1; i < pts.length; i += 1) {
      const heading = Math.atan2(pts[i].z - pts[start].z, pts[i].x - pts[start].x);
      const first = Math.atan2(pts[start + 1].z - pts[start].z, pts[start + 1].x - pts[start].x);
      const turn = Math.abs(Math.atan2(Math.sin(heading - first), Math.cos(heading - first)));
      if (turn > tolerance) close(i - 1);
    }
    close(pts.length - 1);
  }
  return runs;
}

// Roadside ad signs for the world map. Built only when the ads flag is on, so with ads off the world has no
// sign meshes at all. Each sign is a plain board with a house-art face; when the page can show a live ad, the
// UI pins a DOM element over the face (see src/lib/ads/pin.js). This module only builds the boards and reports
// where their faces are on screen each frame.
//
// Not yet handled: a hill or tree standing between camera and sign. The pin hides by facing, distance and
// frustum only. See docs/ads.md, "Open items".

// Where the signs stand on this map: on the lanes' straight runs, on dry land, clear of every lane (a winding
// lane can come back past a sign) and of anything standing there.
export function signSpots(ground) {
  return placeBillboards(straightRuns(ground.roads), (x, z) => ground.heightAt(x, z), {
    isDry: (x, z) => ground.heightAt(x, z) > WATER + 0.6 && ground.distRoad(x, z) > ROAD_HALF_WIDTH + 3 && !ground.blockedAt(x, z, 2),
  });
}

export function createBillboards({ THREE, ground, palette }) {
  const group = new THREE.Group();
  group.name = "ad-signs";
  const spots = signSpots(ground);
  const board = new THREE.MeshStandardMaterial({ color: palette.cream, roughness: 0.9 });
  const post = new THREE.MeshStandardMaterial({ color: palette.ink, roughness: 0.9 });
  const trim = new THREE.MeshStandardMaterial({ color: palette.gold, roughness: 0.8 });
  const items = [];

  for (const spot of spots) {
    const slot = AD_SLOTS[spot.slot];
    const [fw, fh] = slot.face;
    const clearance = 2.2;
    const centreY = spot.y + clearance + fh / 2;
    const sign = new THREE.Group();
    sign.position.set(spot.x, 0, spot.z);
    sign.rotation.y = spot.yaw;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(fw + 0.6, fh + 0.6, 0.35), trim);
    frame.position.set(0, centreY, 0);
    const face = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 0.4), board);
    face.position.set(0, centreY, 0);
    sign.add(frame, face);
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.35, centreY - spot.y, 0.35), post);
      leg.position.set(side * (fw / 2 - 0.5), spot.y + (centreY - spot.y) / 2, -0.1);
      sign.add(leg);
    }
    for (const mesh of sign.children) mesh.castShadow = true;
    group.add(sign);
    items.push({ spot, slot, centre: new THREE.Vector3(spot.x, centreY, spot.z), normal: new THREE.Vector3(spot.normal[0], 0, spot.normal[1]), half: [fw / 2, fh / 2], yaw: spot.yaw });
  }

  const tmp = new THREE.Vector3();
  const toCamera = new THREE.Vector3();
  const right = new THREE.Vector3();
  const report = [];

  // Projects each face and reports { id, slot, x, y, w, h, facing, distance, inView } in pixels.
  function update(camera, viewW, viewH) {
    report.length = 0;
    const toScreen = (v) => {
      tmp.copy(v).project(camera);
      return { x: (tmp.x * 0.5 + 0.5) * viewW, y: (-tmp.y * 0.5 + 0.5) * viewH, z: tmp.z };
    };
    for (const item of items) {
      toCamera.copy(camera.position).sub(item.centre);
      const distance = toCamera.length();
      const facing = distance > 0 ? toCamera.dot(item.normal) / distance : 0;
      // The face's own right-hand axis, so width and height are measured on the face and not on the screen.
      right.set(Math.cos(item.yaw), 0, -Math.sin(item.yaw));
      const centre = toScreen(item.centre);
      const east = toScreen(tmp.copy(item.centre).addScaledVector(right, item.half[0]));
      const west = toScreen(tmp.copy(item.centre).addScaledVector(right, -item.half[0]));
      const top = toScreen(tmp.copy(item.centre).add(new THREE.Vector3(0, item.half[1], 0)));
      const bottom = toScreen(tmp.copy(item.centre).add(new THREE.Vector3(0, -item.half[1], 0)));
      const inView = centre.z > -1 && centre.z < 1 && centre.x > -viewW * 0.1 && centre.x < viewW * 1.1 && centre.y > -viewH * 0.1 && centre.y < viewH * 1.1;
      report.push({
        id: item.spot.id,
        slot: item.slot.id,
        x: centre.x,
        y: centre.y,
        w: Math.hypot(east.x - west.x, east.y - west.y),
        h: Math.hypot(top.x - bottom.x, top.y - bottom.y),
        facing,
        distance,
        inView,
      });
    }
    return report;
  }

  function dispose() {
    group.traverse((node) => node.geometry?.dispose());
    board.dispose();
    post.dispose();
    trim.dispose();
  }

  return { group, spots, update, dispose, count: items.length };
}
