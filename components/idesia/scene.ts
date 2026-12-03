/**
 * Three.js scene for the Idesia demo: a village of two-storey homes on blocks either side of
 * Idesia Avenue, with the clubhouse, pools, courts, pond, gate and Sakura Bridge. Homes are
 * instanced (one draw call for walls, one for roofs) so hundreds of houses stay smooth on phones.
 * The layout is a simplified sketch, not the real subdivision plan. Loaded on demand.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { House, Amenity } from "@/lib/idesia";
import { createSky, type SkyState } from "./sky";
export type { SkyState, Weather } from "./sky";

export type IdesiaPaint = { color: string; pulse?: boolean; roof?: boolean }[];
export type IdesiaScene = {
  paint: (p: IdesiaPaint) => void; select: (i: number | null) => void; setTheme: (dark: boolean) => void;
  setLabels: (names: string[]) => void; reset: () => void; dispose: () => void;
  setSky: (s: SkyState) => void; flyTo: (pos: [number, number, number], target: [number, number, number], secs?: number) => void; setAutoRotate: (on: boolean) => void;
};

function label(text: string, scale = 1) {
  const c = document.createElement("canvas");
  const g = c.getContext("2d")!;
  const font = "600 28px 'Plus Jakarta Sans', 'Hiragino Sans', 'Noto Sans JP', system-ui, sans-serif";
  g.font = font;
  const w = Math.ceil(g.measureText(text).width) + 44;
  c.width = w; c.height = 64;
  g.fillStyle = "rgba(12,38,62,.84)"; g.beginPath(); g.roundRect(4, 8, w - 8, 48, 24); g.fill();
  g.fillStyle = "#fff"; g.font = font; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, w / 2, 33);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  sp.scale.set((w / 64) * 3.6 * scale, 3.6 * scale, 1); sp.renderOrder = 20;
  return sp;
}

export function createIdesiaScene(opts: { host: HTMLElement; houses: House[]; amenities: Amenity[]; names: string[]; dark: boolean; motion: boolean; onPick: (i: number | null) => void; onAmenity: (id: string) => void }): IdesiaScene {
  const { host, houses } = opts;
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(host.clientWidth, host.clientHeight);
  host.appendChild(renderer.domElement);
  renderer.domElement.style.touchAction = "none";

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, host.clientWidth / host.clientHeight, 0.5, 900);
  const HOME = new THREE.Vector3(8, 38, 86);
  const TARGET = new THREE.Vector3(6, 2, -6);
  camera.position.copy(HOME);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(TARGET);
  controls.enableDamping = true; controls.maxPolarAngle = Math.PI * 0.46; controls.minDistance = 18; controls.maxDistance = 220;
  controls.autoRotate = opts.motion; controls.autoRotateSpeed = 0.35;
  controls.addEventListener("start", () => { controls.autoRotate = false; });

  const hemi = new THREE.HemisphereLight(0xffffff, 0x7f8f7a, 1.15); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.35); sun.position.set(40, 80, 30); scene.add(sun);

  // Ground and roads
  const groundMat = new THREE.MeshLambertMaterial({ color: 0xcfe3bf });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 140), groundMat); ground.rotation.x = -Math.PI / 2; ground.position.x = 10; scene.add(ground);
  const roadMat = new THREE.MeshLambertMaterial({ color: 0x9aa3ad });
  const road = (x: number, z: number, w: number, d: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), roadMat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.02, z); scene.add(m); };
  road(8, 0, 136, 5.5); // Idesia Avenue
  for (const z of [-34, -22, -10, 10, 22]) { road(-33, z, 36, 2.6); road(z < 0 ? 5 : 3, z, z < 0 ? 32 : 28, 2.6); }
  for (const z of [-30, -18]) road(40, z, 26, 2.6);
  road(-13, -5, 2.6, 70); road(24, -21, 2.6, 38);
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  for (let x = -55; x < 72; x += 6) { const l = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.18), lineMat); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.03, 0); scene.add(l); }
  // Creek under Sakura Bridge
  const creek = new THREE.Mesh(new THREE.PlaneGeometry(7, 140), new THREE.MeshLambertMaterial({ color: 0x6fa8d6 })); creek.rotation.x = -Math.PI / 2; creek.position.set(70, 0.015, 0); scene.add(creek);

  // Avenue trees (sakura pink along the avenue, green elsewhere)
  const pink = new THREE.MeshLambertMaterial({ color: 0xf2a7c3 }), green = new THREE.MeshLambertMaterial({ color: 0x4f8f4a });
  const trunk = new THREE.MeshLambertMaterial({ color: 0x7a5a3a });
  const treeGeo = new THREE.SphereGeometry(1.1, 8, 6), trunkGeo = new THREE.CylinderGeometry(0.15, 0.2, 1.2, 6);
  for (let x = -54; x < 66; x += 5) for (const z of [-3.6, 3.6]) {
    const tr = new THREE.Mesh(trunkGeo, trunk); tr.position.set(x, 0.6, z); scene.add(tr);
    const t = new THREE.Mesh(treeGeo, (x / 5) % 2 ? pink : green); t.position.set(x, 1.7, z); scene.add(t);
  }

  // Homes: instanced walls + roofs
  const n = houses.length;
  const wallGeo = new THREE.BoxGeometry(1, 1, 1); wallGeo.translate(0, 0.5, 0);
  const roofGeo = new THREE.CylinderGeometry(0.62, 0.62, 1, 3, 1); roofGeo.rotateZ(Math.PI / 2); roofGeo.rotateX(Math.PI / 2); roofGeo.rotateY(Math.PI / 2);
  const wallMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const roofMat = new THREE.MeshLambertMaterial({ color: 0x8c4a3a });
  const walls = new THREE.InstancedMesh(wallGeo, wallMat, n);
  const roofs = new THREE.InstancedMesh(roofGeo, roofMat, n);
  const roofBase: THREE.Color[] = [];
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  houses.forEach((h, i) => {
    q.setFromAxisAngle(up, h.rot);
    const unbuilt = h.occ === "BUILDING";
    s.set(h.w * 0.94, unbuilt ? 0.35 : h.h, h.d); p.set(h.x, 0, h.z); m4.compose(p, q, s); walls.setMatrixAt(i, m4);
    s.set(h.w * 0.98, unbuilt ? 0.001 : 1.1, h.d * 1.08); p.set(h.x, unbuilt ? -5 : h.h + 0.32, h.z); m4.compose(p, q, s); roofs.setMatrixAt(i, m4);
    walls.setColorAt(i, new THREE.Color(0xe9edf1));
    roofBase.push(new THREE.Color(h.model === "ARIA" ? 0x9b5a44 : h.model === "TALIA" ? 0x6b7f8f : h.model === "FUJI" ? 0x40536b : 0x8c4a3a));
    roofs.setColorAt(i, roofBase[i]);
  });
  walls.instanceMatrix.needsUpdate = true; roofs.instanceMatrix.needsUpdate = true;
  scene.add(walls, roofs);
  // little yards: a tidy darker lawn per row
  const yardMat = new THREE.MeshLambertMaterial({ color: 0xb8d6a6 });
  for (const [x0, z0, w] of [[-50, -34, 34], [-50, -22, 34], [-50, -10, 34], [-10, -34, 30], [-10, -22, 30], [-10, -10, 30], [-50, 10, 34], [-50, 22, 34], [-10, 10, 26], [-10, 22, 26], [28, -30, 24], [28, -18, 24]] as const) {
    for (const side of [-1, 1]) { const y = new THREE.Mesh(new THREE.PlaneGeometry(w, 4.4), yardMat); y.rotation.x = -Math.PI / 2; y.position.set(x0 + w / 2, 0.01, z0 + side * 3.6); scene.add(y); }
  }

  // Amenities
  const poolMats: THREE.Material[] = [], clubMats: THREE.Material[] = [];
  const amen = new Map<string, THREE.Object3D>();
  const box = (w: number, h: number, d: number, color: number, opacity = 1) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color, transparent: opacity < 1, opacity }));
  const flat = (w: number, d: number, color: number, y = 0.05) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ color })); m.rotation.x = -Math.PI / 2; m.position.y = y; return m; };
  for (const a of opts.amenities) {
    const g = new THREE.Group(); g.position.set(a.x, 0, a.z); g.userData.amenity = a.id;
    if (a.kind === "clubhouse") { const b = box(a.w, 3.2, a.d, 0xf4efe6); b.position.y = 1.6; g.add(b); clubMats.push(b.material as THREE.Material); const r = box(a.w + 0.8, 0.3, a.d + 0.8, 0x40536b); r.position.y = 3.35; g.add(r); }
    else if (a.kind === "pool") { g.add(flat(a.w + 1.2, a.d + 1.2, 0xe8e2d4, 0.04)); const w = flat(a.w, a.d, 0x3fa9d8, 0.07); g.add(w); poolMats.push(w.material as THREE.Material); }
    else if (a.kind === "court" || a.kind === "badminton") { g.add(flat(a.w, a.d, a.kind === "court" ? 0xc8643c : 0x3f8f6b)); if (a.kind === "badminton") { const r = box(a.w + 0.4, 0.15, a.d + 0.4, 0xdfe6ea, 0.7); r.position.y = 3; g.add(r); } }
    else if (a.kind === "pond") { g.add(flat(a.w, a.d, 0x5fa3cf, 0.05)); const path = new THREE.Mesh(new THREE.RingGeometry(5, 5.6, 40), new THREE.MeshLambertMaterial({ color: 0xd8c9a8 })); path.rotation.x = -Math.PI / 2; path.position.y = 0.04; g.add(path); }
    else if (a.kind === "gate") { for (const dz of [-2.6, 2.6]) { const p2 = box(1.2, 3, 1.2, 0xe8e2d4); p2.position.set(0, 1.5, dz); g.add(p2); } const arch = box(1.2, 0.8, 6.4, 0x40536b); arch.position.y = 3.3; g.add(arch); const gh = box(2.4, 2.2, 2.4, 0xf4efe6); gh.position.set(2.5, 1.1, -5); g.add(gh); }
    else if (a.kind === "commercial") { for (let i = 0; i < 3; i++) { const b = box(3.4, 2.6 + i * 0.6, a.d, 0xdfe3ea); b.position.set(-a.w / 2 + 2 + i * 4, (2.6 + i * 0.6) / 2, 0); g.add(b); } }
    else if (a.kind === "bridge") { const b = box(a.w + 2, 0.5, a.d + 2.5, 0xd7cfc4); b.position.y = 0.5; g.add(b); for (const dz of [-2.4, 2.4]) { const rail = box(a.w + 2, 0.5, 0.2, 0xe7a1bc); rail.position.set(0, 1, dz); g.add(rail); } }
    else if (a.kind === "water") { const t = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 6, 16), new THREE.MeshLambertMaterial({ color: 0xbfd2e2 })); t.position.y = 3; g.add(t); }
    else if (a.kind === "cinema") { g.add(flat(a.w, a.d, 0x9cc88a)); const sc = box(a.w * 0.8, 2.4, 0.15, 0xf8f8f8); sc.position.set(0, 1.6, -a.d / 2); g.add(sc); }
    else { const b = box(a.w, 1.8, a.d, a.kind === "mrf" ? 0x9aa58c : 0xe6e1d6); b.position.y = 0.9; g.add(b); }
    scene.add(g); amen.set(a.id, g);
  }
  // Living sky, lights, rain and moving vehicles (components/idesia/sky.ts)
  const lampSpots: [number, number][] = [];
  for (let x = -56; x < 66; x += 10) lampSpots.push([x, -3.4]);
  for (const z of [-34, -22, -10, 10, 22]) for (const x of [-46, -32, -18, -6, 8]) lampSpots.push([x, z + 1.2]);
  for (const z of [-30, -18]) for (const x of [32, 44]) lampSpots.push([x, z + 1.2]);
  const sky = createSky(scene, { houses, hemi, sun, motion: opts.motion, lampSpots, glow: { pool: poolMats, club: clubMats },
    routes: {
      guard: [[-58, 1.2], [-13, 1.2], [-13, 22], [-48, 22], [-48, 10.6], [-13, 10.6], [-13, -34], [16, -34], [16, -22], [-13, -22], [-13, 1.2], [60, 1.2], [60, -1.2], [-58, -1.2]],
      truck: [[-50, -10], [-17, -10], [-17, -22], [-50, -22], [-50, -34], [-17, -34], [-13, -40], [20, -34], [20, -10], [-10, -10], [-13, -2], [-58, -1.4]],
      cars: [[[-62, -1.3], [68, -1.3], [68, 1.3], [-62, 1.3]], [[66, 1.3], [-60, 1.3], [-60, -1.3], [66, -1.3]], [[24, -1.3], [24, -38], [52, -30], [52, -18], [26, -18], [24, -1.3]]],
    } });

  let labels: THREE.Sprite[] = [];
  const labelAt: [string, number, number, number, number][] = [["gate", -60, 6, 0, 1], ["club", 22, 6, 2, 1], ["pond", 48, 4, 6, 0.9], ["comm", 56, 6, 24, 0.9], ["bridge", 70, 4, 0, 0.9], ["water", 60, 8, -10, 0.8]];
  const setLabels = (names: string[]) => {
    for (const l of labels) { scene.remove(l); l.material.map?.dispose(); l.material.dispose(); }
    labels = [];
    const ph = [[names[0], -15, -40], [names[1], -15, 30], [names[2], 40, -38], [names[3], -40, -4.4]];
    for (const [text, x, z] of ph) { const l = label(String(text), 1.1); l.position.set(Number(x), 6, Number(z)); scene.add(l); labels.push(l); }
    for (const [id, x, y, z, sc] of labelAt) { const a = opts.amenities.find((v) => v.id === id); if (!a) continue; const l = label(names[4 + labelAt.findIndex((r) => r[0] === id)] ?? "", sc); l.position.set(x, y, z); scene.add(l); labels.push(l); }
  };
  setLabels(opts.names);

  // Selection marker: a floating pin above the chosen home
  const pin = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.6, 16), new THREE.MeshLambertMaterial({ color: 0xd6336c, emissive: 0x401020 })); cone.rotation.x = Math.PI; pin.add(cone);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 12), cone.material); ball.position.y = 1; pin.add(ball);
  pin.visible = false; scene.add(pin);

  let base: THREE.Color[] = houses.map(() => new THREE.Color(0xe9edf1));
  let roofNow: THREE.Color[] = roofBase.map((c) => c.clone());
  let pulses: number[] = [];
  const ray = new THREE.Raycaster(); const ptr = new THREE.Vector2();
  let down = { x: 0, y: 0 };
  const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
  const onUp = (e: PointerEvent) => {
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) return;
    const r = renderer.domElement.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects([walls, roofs, ...amen.values()], true)[0];
    if (!hit) { opts.onPick(null); return; }
    if (hit.object === walls || hit.object === roofs) { opts.onPick(hit.instanceId ?? null); return; }
    let o: THREE.Object3D | null = hit.object; while (o && !o.userData.amenity) o = o.parent;
    if (o) opts.onAmenity(o.userData.amenity as string);
  };
  renderer.domElement.addEventListener("pointerdown", onDown);
  renderer.domElement.addEventListener("pointerup", onUp);

  // The world follows the live sky (sky.ts), not the page's light/dark theme, so this is kept only for the API.
  const setTheme = (_dark: boolean) => { void _dark; };

  const ro = new ResizeObserver(() => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); });
  ro.observe(host);
  let raf = 0; const t0 = performance.now(); let last = t0;
  let fly: { from: THREE.Vector3; to: THREE.Vector3; tf: THREE.Vector3; tt: THREE.Vector3; start: number; dur: number } | null = null;
  const tmp = new THREE.Color(), hot = new THREE.Color(0xff2a2a);
  const loop = () => {
    raf = requestAnimationFrame(loop);
    const now = performance.now(); const t = (now - t0) / 1000; const dt = Math.min(0.05, (now - last) / 1000); last = now;
    sky.update(dt, t);
    if (fly) {
      const k = Math.min(1, (now - fly.start) / fly.dur); const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(fly.from, fly.to, e); controls.target.lerpVectors(fly.tf, fly.tt, e);
      if (k >= 1) fly = null;
    }
    if (pulses.length) {
      const k = opts.motion ? 0.5 + 0.5 * Math.sin(t * 4) : 1;
      for (const i of pulses) { tmp.copy(base[i]).lerp(hot, 0.55 * k); walls.setColorAt(i, tmp); tmp.copy(roofNow[i]).lerp(hot, 0.6 * k); roofs.setColorAt(i, tmp); }
      if (walls.instanceColor) walls.instanceColor.needsUpdate = true;
      if (roofs.instanceColor) roofs.instanceColor.needsUpdate = true;
    }
    if (pin.visible) pin.position.y = pin.userData.y + (opts.motion ? Math.sin(t * 3) * 0.4 : 0);
    controls.update(); renderer.render(scene, camera);
  };
  loop();

  return {
    paint(list) {
      base = list.map((c) => new THREE.Color(c.color));
      pulses = [];
      // Roofs carry the lens colour too (that's what you see from above); neutral homes keep their real roof colour.
      roofNow = list.map((c, i) => (c.roof ? base[i].clone().multiplyScalar(0.82) : roofBase[i].clone()));
      list.forEach((c, i) => { walls.setColorAt(i, base[i]); roofs.setColorAt(i, roofNow[i]); if (c.pulse) pulses.push(i); });
      if (walls.instanceColor) walls.instanceColor.needsUpdate = true;
      if (roofs.instanceColor) roofs.instanceColor.needsUpdate = true;
    },
    select(i) {
      const h = i == null ? null : houses[i];
      pin.visible = !!h;
      if (h) { pin.userData.y = h.h + 3.6; pin.position.set(h.x, h.h + 3.6, h.z); }
    },
    setTheme, setLabels,
    reset() { fly = null; camera.position.copy(HOME); controls.target.copy(TARGET); },
    setSky: (st) => sky.set(st),
    setAutoRotate(on) { controls.autoRotate = on && opts.motion; },
    flyTo(pos, target, secs = 2.5) {
      const to = new THREE.Vector3(...pos), tt = new THREE.Vector3(...target);
      if (!opts.motion) { camera.position.copy(to); controls.target.copy(tt); return; }
      fly = { from: camera.position.clone(), to, tf: controls.target.clone(), tt, start: performance.now(), dur: secs * 1000 };
    },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect();
      renderer.domElement.removeEventListener("pointerdown", onDown); renderer.domElement.removeEventListener("pointerup", onUp);
      controls.dispose();
      scene.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; if (Array.isArray(mat)) mat.forEach((x) => x.dispose()); else mat?.dispose(); });
      sky.dispose(); renderer.dispose(); renderer.domElement.remove();
    },
  };
}
