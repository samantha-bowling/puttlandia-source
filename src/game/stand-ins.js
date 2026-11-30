// Understudies for buildings, drawn from primitives: shown until a building's Polyfork model arrives, and kept
// if the CDN cannot be reached. Shared by Puttington (src/game/town/models.js) and the walkable districts
// (src/game/district/models.js). three.js is injected, never imported (cdn.js says why).
//
// `kit` is the scene's kit ({ standard, mesh }); `palette` needs `ink` and `cream`.
// `spec`: { w, h, d, wall, roof, shape: "tower" | "kiosk" | "shop" }, the building's real size in metres.
export function buildingStandIn(THREE, kit, palette, { w, h, d, wall, roof, shape }) {
  const { standard, mesh } = kit;
  const g = new THREE.Group();
  const wallMat = standard(wall);
  const roofMat = standard(roof);
  const dark = standard(palette.ink);
  if (shape === "tower") {
    const body = mesh(new THREE.BoxGeometry(w, h * 0.74, d), wallMat, { receive: true });
    body.position.y = h * 0.37;
    const cap = mesh(new THREE.ConeGeometry(w * 0.78, h * 0.26, 4), roofMat);
    cap.rotation.y = Math.PI / 4;
    cap.position.y = h * 0.87;
    const face = mesh(new THREE.CylinderGeometry(w * 0.3, w * 0.3, 0.12, 20), standard(palette.cream), { cast: false });
    face.rotation.x = Math.PI / 2;
    face.position.set(0, h * 0.56, d / 2 + 0.04);
    const hand = mesh(new THREE.BoxGeometry(0.12, w * 0.24, 0.06), dark, { cast: false });
    hand.position.set(0, h * 0.56 + w * 0.1, d / 2 + 0.12);
    g.add(body, cap, face, hand);
  } else if (shape === "kiosk") {
    const body = mesh(new THREE.BoxGeometry(w, h * 0.78, d), wallMat, { receive: true });
    body.position.y = h * 0.39;
    const top = mesh(new THREE.BoxGeometry(w + 0.7, h * 0.14, d + 0.9), roofMat);
    top.position.set(0, h * 0.85, 0.2);
    const hatch = mesh(new THREE.BoxGeometry(w * 0.7, h * 0.34, 0.1), dark, { cast: false });
    hatch.position.set(0, h * 0.48, d / 2 + 0.02);
    const shelf = mesh(new THREE.BoxGeometry(w * 0.8, 0.1, 0.5), standard(palette.cream));
    shelf.position.set(0, h * 0.3, d / 2 + 0.25);
    g.add(body, top, hatch, shelf);
  } else {
    const body = mesh(new THREE.BoxGeometry(w, h * 0.64, d), wallMat, { receive: true });
    body.position.y = h * 0.32;
    const top = mesh(new THREE.ConeGeometry(1, 1, 4), roofMat);
    top.rotation.y = Math.PI / 4;
    top.scale.set((w / Math.SQRT2) * 1.08, h * 0.36, (d / Math.SQRT2) * 1.08);
    top.position.y = h * 0.82;
    const awning = mesh(new THREE.BoxGeometry(w * 0.82, 0.16, 1), roofMat);
    awning.position.set(0, h * 0.56, d / 2 + 0.5);
    g.add(body, top, awning);
  }
  // A door, so the front is plainly the front. (A kiosk has its hatch.)
  if (shape !== "kiosk") {
    const door = mesh(new THREE.BoxGeometry(1.15, 2.05, 0.1), dark, { cast: false });
    door.position.set(0, 1.025, d / 2 + 0.03);
    g.add(door);
  }
  return g;
}