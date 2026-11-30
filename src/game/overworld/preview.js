// Part of the world map's engine (src/game/overworld.js), which wires the parts together. three.js is
// injected, never imported (cdn.js says why).
//
// A walkable district in miniature on the map, round its province's landmark pond, so the province reads from
// the road as the place the player can walk (docs/province-lookdev.md). It is drawn from the district's own
// data (`district.preview`): its buildings from their understudies, its follies from
// src/game/seaside-follies.js. All primitives, nothing loaded, so it is there whatever the CDN is doing.
import { previewPlacements } from "../district-layout";
import { buildFolly, flamingoFloat } from "../seaside-follies";
import { buildingStandIn } from "../stand-ins";

// The miniature for one landmark (`mark` from the ground's landmarks), or null when its province has no
// district preview. Returns { group, pieces: [{ x, z, r }] } in world metres, for the car to go round.
export function buildPreview({ THREE, palette, standard, mesh, district, mark, heightAt, waterY, kerbY }) {
  const preview = district?.preview;
  if (!preview || !mark.pond) return null;
  const kit = { standard, mesh };
  const group = new THREE.Group();
  // The pond takes the lagoon's colour.
  const lagoon = mesh(new THREE.CircleGeometry(mark.pond - 0.2, 32), standard(preview.lagoon, { flatShading: false, roughness: 0.35, transparent: true, opacity: 0.85 }), { cast: false });
  lagoon.rotation.x = -Math.PI / 2;
  lagoon.position.set(mark.x, waterY + 0.03, mark.z);
  group.add(lagoon);
  const cos = Math.cos(mark.yaw);
  const sin = Math.sin(mark.yaw);
  const pieces = [];
  for (const place of previewPlacements(district, mark.pond)) {
    // Into the world: turned with the landmark, as three.js turns its holder.
    const x = mark.x + place.x * cos + place.z * sin;
    const z = mark.z - place.x * sin + place.z * cos;
    const object = place.building
      ? buildingStandIn(THREE, kit, palette, scaledStandIn(place.building.standIn, preview.scale))
      : buildFolly(THREE, kit, place.piece);
    if (!object) continue;
    object.position.set(x, Math.max(heightAt(x, z), kerbY), z);
    object.rotation.y = Math.atan2(mark.x - x, mark.z - z); // its front to the pond
    group.add(object);
    pieces.push({ x, z, r: place.r });
  }
  return { group, pieces };
}

// With no CDN, the landmark of a province whose preview names one is the district's own folly.
export function previewLandmarkStandIn({ THREE, standard, mesh, district, height }) {
  if (district?.preview?.landmarkStandIn !== "flamingo-float") return null;
  return flamingoFloat(THREE, { standard, mesh }, { scale: height / 3.6, pink: district.look?.flamingo });
}

function scaledStandIn(spec, k) {
  return { ...spec, w: spec.w * k, h: spec.h * k, d: spec.d * k };
}