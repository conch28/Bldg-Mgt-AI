/**
 * Living sky for the Idesia 3D village: sun and moon on their arcs, sky colour by hour, stars,
 * drifting clouds, rain and typhoon rain with lightning, puddles, glowing windows and streetlights
 * at night, lit pool and clubhouse, a guard patrol cart, a garbage truck and a few cars moving on
 * the streets. Pure three.js, no textures to download.
 */
import * as THREE from "three";
import type { House } from "@/lib/idesia";

export type Weather = "clear" | "cloudy" | "rain" | "storm";
export type SkyState = { hour: number; weather: Weather };

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

// Sky colours (top, horizon) through the day.
const KEYS: [number, number, number][] = [
  [0, 0x050b1a, 0x0d1a33], [4.8, 0x0a1430, 0x1c2a4a], [5.8, 0x3b4f8a, 0xf2a37a], [7, 0x5fa3e0, 0xcfe6f5],
  [12, 0x3f8fdc, 0xd6ecfa], [16.5, 0x5a9bdc, 0xe6eef2], [17.8, 0x4a5f9e, 0xf4a06b], [18.6, 0x22305e, 0xb86a6a],
  [19.4, 0x0a1430, 0x1c2a4a], [24, 0x050b1a, 0x0d1a33],
];
function skyAt(h: number) {
  let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
  const [h0, t0, b0] = KEYS[i], [h1, t1, b1] = KEYS[i + 1];
  const k = clamp01((h - h0) / Math.max(0.001, h1 - h0));
  return { top: new THREE.Color(t0).lerp(new THREE.Color(t1), k), bottom: new THREE.Color(b0).lerp(new THREE.Color(b1), k) };
}
/** 0 at night, 1 at full day, with dawn and dusk ramps (Manila: sunrise ~6:00, sunset ~17:30 in December). */
export function daylight(h: number) { return h < 5.5 || h > 18.5 ? 0 : h < 6.8 ? clamp01((h - 5.5) / 1.3) : h > 17.2 ? clamp01((18.5 - h) / 1.3) : 1; }

export function createSky(scene: THREE.Scene, opts: {
  houses: House[]; hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight; motion: boolean;
  lampSpots: [number, number][]; routes: { guard: [number, number][]; truck: [number, number][]; cars: [number, number][][] };
  glow: { pool: THREE.Material[]; club: THREE.Material[] };
}) {
  const { houses, hemi, sun } = opts;
  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => { disposables.push(x); return x; };

  // --- Sky dome (vertex-coloured sphere seen from inside) ---
  const domeGeo = keep(new THREE.SphereGeometry(400, 32, 16));
  const domeCols = new Float32Array(domeGeo.attributes.position.count * 3);
  domeGeo.setAttribute("color", new THREE.BufferAttribute(domeCols, 3));
  const dome = new THREE.Mesh(domeGeo, keep(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false })));
  scene.add(dome);
  const paintDome = (top: THREE.Color, bottom: THREE.Color) => {
    const p = domeGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const k = clamp01(p.getY(i) / 400 * 1.6 + 0.05);
      const c = bottom.clone().lerp(top, Math.pow(k, 0.7));
      domeCols[i * 3] = c.r; domeCols[i * 3 + 1] = c.g; domeCols[i * 3 + 2] = c.b;
    }
    (domeGeo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  };
  scene.fog = new THREE.Fog(0xcfe6f5, 160, 380);

  // --- Stars ---
  const starPos = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    const th = Math.random() * Math.PI * 2, ph = Math.random() * Math.PI * 0.45;
    starPos.set([Math.cos(th) * Math.sin(ph) * 380, Math.cos(ph) * 380, Math.sin(th) * Math.sin(ph) * 380], i * 3);
  }
  const starGeo = keep(new THREE.BufferGeometry()); starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
  const starMat = keep(new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  scene.add(new THREE.Points(starGeo, starMat));

  // --- Sun and moon discs ---
  const sunDisc = new THREE.Mesh(keep(new THREE.SphereGeometry(9, 20, 14)), keep(new THREE.MeshBasicMaterial({ color: 0xfff1c4, fog: false })));
  const moonDisc = new THREE.Mesh(keep(new THREE.SphereGeometry(6, 20, 14)), keep(new THREE.MeshBasicMaterial({ color: 0xe8eefc, fog: false })));
  scene.add(sunDisc, moonDisc);

  // --- Clouds: clusters of soft spheres ---
  const cloudMat = keep(new THREE.MeshLambertMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, fog: false }));
  const puff = keep(new THREE.SphereGeometry(1, 12, 8));
  const clouds: THREE.Group[] = [];
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group();
    for (let j = 0; j < 5; j++) { const m = new THREE.Mesh(puff, cloudMat); m.scale.set(6 + Math.random() * 5, 3 + Math.random() * 2, 5 + Math.random() * 4); m.position.set(j * 6 - 12, Math.random() * 2, Math.random() * 5 - 2.5); g.add(m); }
    g.position.set(-150 + Math.random() * 300, 55 + Math.random() * 20, -110 + Math.random() * 180);
    g.userData.speed = 1.5 + Math.random() * 2;
    scene.add(g); clouds.push(g);
  }

  // --- Rain ---
  const N = 5000;
  const rainPos = new Float32Array(N * 6);
  const drops = Array.from({ length: N }, () => ({ x: -90 + Math.random() * 190, y: Math.random() * 70, z: -60 + Math.random() * 120, v: 55 + Math.random() * 25 }));
  const rainGeo = keep(new THREE.BufferGeometry()); rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
  const rainMat = keep(new THREE.LineBasicMaterial({ color: 0xaecbe6, transparent: true, opacity: 0.55 }));
  const rain = new THREE.LineSegments(rainGeo, rainMat); rain.frustumCulled = false; rain.visible = false; scene.add(rain);

  // --- Puddles on the avenue and Phase 2 streets (flood-prone in the demo) ---
  const puddleMat = keep(new THREE.MeshPhongMaterial({ color: 0x6f8fb0, transparent: true, opacity: 0, shininess: 120, specular: 0xffffff }));
  const puddleGeo = keep(new THREE.CircleGeometry(1, 20));
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(puddleGeo, puddleMat); m.rotation.x = -Math.PI / 2;
    const onAve = i < 22; m.position.set(onAve ? -55 + Math.random() * 120 : -48 + Math.random() * 60, 0.05, onAve ? -1.8 + Math.random() * 3.6 : (i % 2 ? 10 : 22) + (Math.random() - 0.5));
    m.scale.set(1 + Math.random() * 2.2, 0.6 + Math.random() * 1.2, 1); scene.add(m);
  }
  // Flood-risk zone (low part of Phase 2), shows in heavy rain.
  const floodMat = keep(new THREE.MeshBasicMaterial({ color: 0x2f7fd8, transparent: true, opacity: 0, depthWrite: false }));
  const flood = new THREE.Mesh(keep(new THREE.PlaneGeometry(36, 18)), floodMat); flood.rotation.x = -Math.PI / 2; flood.position.set(-33, 0.08, 16); scene.add(flood);

  // --- Windows (glow at night in lived-in homes) ---
  const lived = houses.map((h, i) => ({ h, i })).filter(({ h }) => h.occ === "OWNER" || h.occ === "RENTED");
  const winGeo = keep(new THREE.PlaneGeometry(1, 1));
  const winMat = keep(new THREE.MeshBasicMaterial({ color: 0x2b3a4a, side: THREE.DoubleSide }));
  const wins = new THREE.InstancedMesh(winGeo, winMat, lived.length * 2);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), p = new THREE.Vector3();
  const lightOn: number[] = []; // per-window random switch-off hour, so lights go out one by one late at night
  lived.forEach(({ h }, k) => {
    q.setFromAxisAngle(up, h.rot);
    const face = h.d / 2 + 0.03; const dir = h.rot === 0 ? 1 : -1;
    for (let f = 0; f < 2; f++) {
      s.set(h.w * 0.45, 0.42, 1); p.set(h.x, 0.6 + f * 1.0, h.z + dir * face); m4.compose(p, q, s); wins.setMatrixAt(k * 2 + f, m4);
      wins.setColorAt(k * 2 + f, new THREE.Color(0xffffff));
      lightOn.push(21.5 + Math.random() * 3.5);
    }
  });
  scene.add(wins);
  const warm = new THREE.Color(0xffc56b), dim = new THREE.Color(0x2b3a4a);

  // --- Streetlights: poles + lamp heads + soft glow sprites ---
  const glowTex = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!; const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, "rgba(255,220,150,1)"); gr.addColorStop(0.35, "rgba(255,190,100,.45)"); gr.addColorStop(1, "rgba(255,180,80,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); return keep(t); })();
  const poleMat = keep(new THREE.MeshLambertMaterial({ color: 0x55606b }));
  const headMat = keep(new THREE.MeshBasicMaterial({ color: 0x777777 }));
  const poleGeo = keep(new THREE.CylinderGeometry(0.08, 0.1, 3.4, 6)), headGeo = keep(new THREE.SphereGeometry(0.28, 8, 6));
  const glowMat = keep(new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  const poolGlowMat = keep(new THREE.SpriteMaterial({ map: glowTex, color: 0x5fe6ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  for (const [x, z] of opts.lampSpots) {
    const pole = new THREE.Mesh(poleGeo, poleMat); pole.position.set(x, 1.7, z); scene.add(pole);
    const head = new THREE.Mesh(headGeo, headMat); head.position.set(x, 3.45, z); scene.add(head);
    const g = new THREE.Sprite(glowMat); g.scale.set(5, 5, 1); g.position.set(x, 3.3, z); scene.add(g);
    const pool = new THREE.Sprite(glowMat); pool.scale.set(4, 4, 1); pool.position.set(x, 0.12, z); pool.material = glowMat; scene.add(pool);
  }
  const poolGlow = new THREE.Sprite(poolGlowMat); poolGlow.scale.set(14, 9, 1); poolGlow.position.set(22, 0.6, 12); scene.add(poolGlow);

  // --- Vehicles ---
  type Mover = { obj: THREE.Group; path: THREE.CatmullRomCurve3; speed: number; t: number; beacon?: THREE.Mesh; lights: THREE.Mesh[] };
  const movers: Mover[] = [];
  const lightMat = keep(new THREE.MeshBasicMaterial({ color: 0xfff3c0 }));
  const vehicle = (color: number, len: number, h: number, w: number) => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(keep(new THREE.BoxGeometry(len, h, w)), keep(new THREE.MeshLambertMaterial({ color }))); body.position.y = h / 2 + 0.15; g.add(body);
    const cab = new THREE.Mesh(keep(new THREE.BoxGeometry(len * 0.45, h * 0.6, w * 0.9)), keep(new THREE.MeshLambertMaterial({ color: 0x2c3e50 }))); cab.position.set(len * 0.12, h + 0.15 + h * 0.3, 0); g.add(cab);
    const lights: THREE.Mesh[] = [];
    for (const dz of [-w * 0.3, w * 0.3]) { const l = new THREE.Mesh(keep(new THREE.SphereGeometry(0.13, 6, 4)), lightMat); l.position.set(len / 2 + 0.02, h * 0.45 + 0.15, dz); g.add(l); lights.push(l); }
    scene.add(g); return { g, lights };
  };
  const addMover = (pts: [number, number][], color: number, size: [number, number, number], speed: number, beacon = false) => {
    if (pts.length < 2) return;
    const path = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, "catmullrom", 0.05);
    const { g, lights } = vehicle(color, ...size);
    const m: Mover = { obj: g, path, speed: speed / path.getLength(), t: Math.random(), lights };
    if (beacon) { const b = new THREE.Mesh(keep(new THREE.SphereGeometry(0.22, 8, 6)), keep(new THREE.MeshBasicMaterial({ color: 0x3399ff }))); b.position.set(0, size[1] + 1.0, 0); g.add(b); m.beacon = b; }
    movers.push(m);
  };
  addMover(opts.routes.guard, 0xf4f4f4, [1.6, 0.8, 1.0], 5, true);
  addMover(opts.routes.truck, 0x2f8a4e, [3.2, 1.4, 1.4], 4);
  opts.routes.cars.forEach((r, i) => addMover(r, [0xc0392b, 0x2980b9, 0xbdc3c7, 0xf1c40f][i % 4], [1.8, 0.6, 1.0], 9 + i * 2));
  const tan = new THREE.Vector3();

  // --- State and per-frame update ---
  let state: SkyState = { hour: 10, weather: "clear" };
  let flash = 0;
  const set = (st: SkyState) => {
    state = st;
    const h = st.hour, d = daylight(h);
    const wet = st.weather === "rain" || st.weather === "storm", grey = st.weather !== "clear";
    const { top, bottom } = skyAt(h);
    if (grey) { const g = new THREE.Color(d > 0 ? 0x8a96a3 : 0x141a24); top.lerp(g, wet ? 0.75 : 0.45); bottom.lerp(g, wet ? 0.7 : 0.35); }
    paintDome(top, bottom);
    (scene.fog as THREE.Fog).color.copy(bottom); (scene.fog as THREE.Fog).near = wet ? 60 : 160; (scene.fog as THREE.Fog).far = wet ? (st.weather === "storm" ? 170 : 240) : 380;
    // Sun path: rises east (+x), sets west; moon opposite.
    const a = ((h - 6) / 12) * Math.PI;
    sunDisc.position.set(Math.cos(a) * 300, Math.sin(a) * 220, -120); sunDisc.visible = d > 0 && !wet;
    moonDisc.position.set(-Math.cos(a) * 300, -Math.sin(a) * 220 + 20, -140); moonDisc.visible = d < 0.6 && !wet;
    sun.position.set(Math.cos(a) * 60, Math.max(8, Math.sin(a) * 80), 30);
    sun.color.set(h < 7.5 || h > 16.5 ? 0xffc08a : 0xffffff);
    sun.intensity = lerp(0.12, grey ? 0.6 : 1.35, d);
    hemi.intensity = lerp(0.32, grey ? 0.95 : 1.15, d);
    hemi.color.set(d > 0.2 ? 0xffffff : 0x8ea4d8);
    starMat.opacity = wet || st.weather === "cloudy" ? 0 : 1 - d;
    cloudMat.color.set(wet ? 0x6b7480 : d > 0 ? 0xffffff : 0x39445a); cloudMat.opacity = st.weather === "clear" ? 0.55 : 0.92;
    clouds.forEach((c, i) => { c.visible = st.weather !== "clear" || i % 3 === 0; c.scale.setScalar(wet ? 1.6 : 1); c.position.y = wet ? 42 + (i % 4) * 3 : 55 + (i % 5) * 4; });
    rain.visible = wet; rainMat.opacity = st.weather === "storm" ? 0.7 : 0.5;
    puddleMat.opacity = wet ? 0.55 : 0;
    floodMat.opacity = st.weather === "storm" ? 0.28 : 0;
    const night = 1 - d;
    glowMat.opacity = night * 0.95; poolGlowMat.opacity = night * 0.8;
    headMat.color.set(night > 0.3 ? 0xffe2a8 : 0x777777);
    for (const m of opts.glow.pool) (m as THREE.MeshLambertMaterial).emissive?.set(night > 0.3 ? 0x1f9fcf : 0x000000);
    for (const m of opts.glow.club) (m as THREE.MeshLambertMaterial).emissive?.set(night > 0.3 ? 0x5a4520 : 0x000000);
    for (const mv of movers) mv.lights.forEach((l) => (l.visible = night > 0.3 || wet));
    // windows: lit at night until each home's bedtime; on in daytime storms too
    const hh = h < 5 ? h + 24 : h;
    for (let i = 0; i < lightOn.length; i++) {
      const on = (night > 0.25 && hh < lightOn[i] + (lightOn[i] > 24 ? 0 : 0)) || (wet && d > 0 && i % 3 === 0);
      wins.setColorAt(i, on ? warm : dim);
    }
    if (wins.instanceColor) wins.instanceColor.needsUpdate = true;
  };
  set(state);

  const update = (dt: number, t: number) => {
    // clouds drift with the wind (faster in a storm)
    const wind = state.weather === "storm" ? 4 : 1;
    for (const c of clouds) { c.position.x += c.userData.speed * dt * wind; if (c.position.x > 170) c.position.x = -170; }
    if (rain.visible && opts.motion) {
      const slant = state.weather === "storm" ? 0.45 : 0.08, len = state.weather === "storm" ? 2.2 : 1.4;
      const n = state.weather === "storm" ? N : Math.floor(N * 0.55);
      for (let i = 0; i < N; i++) {
        const dr = drops[i];
        if (i < n) { dr.y -= dr.v * dt; dr.x += dr.v * slant * dt; if (dr.y < 0) { dr.y = 60 + Math.random() * 10; dr.x = -90 + Math.random() * 190; } if (dr.x > 100) dr.x -= 190; }
        const y = i < n ? dr.y : -50;
        rainPos.set([dr.x, y, dr.z, dr.x - slant * len, y + len, dr.z], i * 6);
      }
      (rainGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    } else if (rain.visible) {
      for (let i = 0; i < N; i++) { const dr = drops[i]; rainPos.set([dr.x, dr.y, dr.z, dr.x, dr.y + 1.4, dr.z], i * 6); }
      (rainGeo.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
    // lightning in a storm
    if (state.weather === "storm" && opts.motion) {
      if (flash <= 0 && Math.random() < dt * 0.25) flash = 0.35;
      if (flash > 0) { flash -= dt; hemi.intensity = 2.4 * (flash > 0.2 || flash < 0.08 ? 1 : 0.2); if (flash <= 0) set(state); }
    }
    // vehicles
    for (const mv of movers) {
      if (opts.motion) mv.t = (mv.t + mv.speed * dt * (state.weather === "storm" ? 0.5 : 1)) % 1;
      mv.path.getPointAt(mv.t, mv.obj.position); mv.path.getTangentAt(mv.t, tan);
      mv.obj.rotation.y = Math.atan2(-tan.z, tan.x);
      if (mv.beacon) (mv.beacon.material as THREE.MeshBasicMaterial).color.set(Math.floor(t * 3) % 2 ? 0x3399ff : 0xff3344);
    }
  };

  return {
    set, update, get: () => state,
    dispose() { disposables.forEach((d) => d.dispose()); },
  };
}
