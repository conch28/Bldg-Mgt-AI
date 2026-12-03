// Photorealistic opening for /idesia: a short flight over the real Dasmariñas area on
// Google Photorealistic 3D Tiles, ending above Idesia, before the page hands over to
// our own stylised 3D village. Only runs when a Google Maps key is configured; any
// load error just skips straight to the village.

import * as THREE from "three";
import { createGoogleTiles, type GoogleTiles } from "@/components/city/googleTiles";
import { daylight, type Weather } from "./sky";

/** Idesia Dasmariñas Phase 1, San Agustin I (OpenStreetMap). Geoid ≈ 46 m here (EGM96). */
export const IDESIA_GEO = { lat: 14.3058, lon: 120.9474, geoid: 46 };
export const FLY_SECS = 15;

export type Flyover = { start(): void; progress(): number; dispose(): void };

// Scene axes: x east, y up, z south, metres from Idesia. Starts high over Manila Bay
// (north-west), sweeps down over Cavite and ends just above the village.
const PATH: [number, number, number][] = [[-9000, 9000, -26000], [-4200, 4200, -11000], [-1500, 1500, -3400], [-380, 560, -900], [-60, 300, -330]];
const LOOK: [number, number, number][] = [[-1500, 0, -9000], [0, 0, -1500], [0, 0, -200], [0, 0, 0], [0, 0, 0]];

function skyColor(h: number, w: Weather) {
  const d = daylight(h), dusk = h > 16.5 && h < 19 ? 1 - Math.abs(h - 17.9) / 1.2 : 0;
  const c = new THREE.Color("#0b1530").lerp(new THREE.Color("#8fc3ea"), d);
  if (dusk > 0) c.lerp(new THREE.Color("#e7a06a"), Math.min(0.7, dusk));
  if (w === "rain" || w === "storm") c.lerp(new THREE.Color(d > 0.3 ? "#7d8792" : "#141a22"), w === "storm" ? 0.75 : 0.55);
  else if (w === "cloudy") c.lerp(new THREE.Color("#aab4bd"), 0.3 * d);
  return c;
}

export function createFlyover(opts: { host: HTMLElement; key: string; hour: number; weather: Weather; onError: (msg: string) => void }): Flyover {
  const { host, key, hour, weather, onError } = opts;
  const mobile = window.matchMedia("(max-width: 760px)").matches;
  const renderer = new THREE.WebGLRenderer({ antialias: !mobile, logarithmicDepthBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, mobile ? 1.5 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const bg = skyColor(hour, weather);
  scene.background = bg;
  scene.fog = new THREE.Fog(bg, weather === "rain" || weather === "storm" ? 6000 : 18000, weather === "rain" || weather === "storm" ? 26000 : 70000);
  const camera = new THREE.PerspectiveCamera(50, 1, 2, 400000);

  const curve = new THREE.CatmullRomCurve3(PATH.map((p) => new THREE.Vector3(...p)), false, "centripetal");
  const look = LOOK.map((p) => new THREE.Vector3(...p));
  const at = new THREE.Vector3();
  function place(u: number) {
    u = Math.max(0, Math.min(1, u));
    const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2; // ease in-out
    camera.position.copy(curve.getPoint(e));
    const f = e * (look.length - 1), i = Math.min(look.length - 2, Math.floor(f));
    at.copy(look[i]).lerp(look[i + 1], f - i);
    camera.lookAt(at);
  }
  place(0);

  let tiles: GoogleTiles | null = null;
  try {
    tiles = createGoogleTiles({ key, lon0: IDESIA_GEO.lon, lat0: IDESIA_GEO.lat, geoid: IDESIA_GEO.geoid, camera, renderer, mobile, onError });
    scene.add(tiles.group);
    const d = daylight(hour);
    tiles.setShade((0.24 + 0.76 * d) * (weather === "storm" ? 0.7 : weather === "rain" ? 0.8 : 1));
  } catch (e) { onError(String(e)); }

  function resize() {
    const w = host.clientWidth || 1, h = host.clientHeight || 1;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  resize();
  const ro = new ResizeObserver(resize); ro.observe(host);

  let t0 = 0, raf = 0, u = 0, disposed = false;
  const loop = (now: number) => {
    if (disposed) return;
    if (t0) { u = Math.max(0, Math.min(1, (now - t0) / (FLY_SECS * 1000))); place(u); }
    tiles?.update();
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  return {
    start() { if (!t0) t0 = performance.now(); },
    progress() { return u; },
    dispose() {
      disposed = true; cancelAnimationFrame(raf); ro.disconnect();
      tiles?.dispose(); renderer.dispose(); renderer.forceContextLoss?.(); renderer.domElement.remove();
    },
  };
}
