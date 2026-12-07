import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { codeCanvas, appCanvas, contactCanvas } from './desk.js';

/* ════════════════════════════════════════════════════════════
   KI-04: a small world of the places my software runs.
   Each project is its client's place: the margarine plant, the farm,
   the bakery, the taska, the kampung kitchen, the cafe. The camera
   flies between them; each place has a screen showing the system.
   Low-poly, built from primitives in code.
   ════════════════════════════════════════════════════════════ */

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };

const TAGS = {
  shield: 'FACTORY · Work', die: 'OFFICE · Stack', ant: 'MONUMENT · Awards', led: 'TOWER · Status',
  header: 'CAMPUS · Education', sw: 'HALL · Workshop', usb: 'POST · Contact',
};

function labelCanvas(text, sub) {
  const c = document.createElement('canvas'); c.width = 640; c.height = 150; const g = c.getContext('2d');
  g.fillStyle = 'rgba(11,12,10,0.86)'; g.fillRect(0, 0, 640, 150);
  g.fillStyle = '#ff5a1f'; g.fillRect(0, 0, 8, 150);
  g.fillStyle = '#ece8df'; g.font = '800 54px Archivo, sans-serif'; g.fillText(text, 30, 70);
  g.fillStyle = '#9a968d'; g.font = '500 28px "IBM Plex Mono", monospace'; g.fillText(sub, 30, 118);
  return c;
}
function stripeCanvas(a, b) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(i * 32, 0, 32, 64); }
  return c;
}

export async function startWorld({ CALLOUTS, REDUCE }) {
  const cvs = document.getElementById('scene');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cvs, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { document.documentElement.classList.add('no-webgl'); return; }
  try { await Promise.all([document.fonts.load('600 34px "IBM Plex Mono"'), document.fonts.load('800 96px "Archivo"')]); } catch (e) { /* fallback */ }

  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const aniso = renderer.capabilities.getMaxAnisotropy();

  const SKY = 0x0d1118;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(SKY); scene.fog = new THREE.Fog(SKY, 60, 130);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 300);
  const loader = new THREE.TextureLoader();
  const ctex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };

  // flat-shaded low-poly materials, cached by colour
  const matCache = {};
  const mat = (c, o = {}) => (matCache[c + JSON.stringify(o)] ||= new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, metalness: 0, flatShading: true, ...o }));
  const glow = (c, i = 1.6) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, flatShading: true });
  const winMat = glow(0xffc477, 1.4);
  function add(parent, geo, m, x, y, z, ry = 0) {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
  }
  const box = (p, w, h, d, c, x, y, z, ry) => add(p, new THREE.BoxGeometry(w, h, d), typeof c === 'number' ? mat(c) : c, x, y + h / 2, z, ry);
  const cyl = (p, r, h, c, x, y, z, seg = 12) => add(p, new THREE.CylinderGeometry(r, r, h, seg), typeof c === 'number' ? mat(c) : c, x, y + h / 2, z);
  // a triangular roof along x
  function roof(p, w, h, d, c, x, y, z) {
    const g = new THREE.CylinderGeometry(1, 1, w, 3); g.rotateZ(Math.PI / 2); g.rotateX(-Math.PI / 2);
    const o = add(p, g, mat(c), x, y + h / 3, z); o.scale.set(1, h / 1.5, d / 1.73); return o;
  }
  // a row of lit windows on the +z face of a box
  function windows(p, w, h, x, y, z, cols, rows) {
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      if ((i * 7 + j * 3) % 5 === 0) continue;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w / cols * 0.55, h / rows * 0.5), winMat);
      m.position.set(x - w / 2 + (i + 0.5) * (w / cols), y + (j + 0.5) * (h / rows), z + 0.01); p.add(m);
    }
  }
  const anchors = {};
  const anchor = (id, x, y, z) => { const a = new THREE.Object3D(); a.position.set(x, y, z); scene.add(a); anchors[id] = a; };
  function label(text, sub, x, y, z) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctex(labelCanvas(text, sub)), depthWrite: false, transparent: true }));
    s.scale.set(6.4, 1.5, 1); s.position.set(x, y, z); scene.add(s); return s;
  }

  /* ── island, sea, roads ─────────────────── */
  const island = new THREE.Mesh(new THREE.CylinderGeometry(34, 37, 2.4, 40), mat(0x3b5a2c));
  island.position.y = -1.2; island.receiveShadow = true; scene.add(island);
  const beach = new THREE.Mesh(new THREE.CylinderGeometry(37.5, 39, 0.6, 40), mat(0xc9b58a)); beach.position.y = -1.9; scene.add(beach);
  const sea = new THREE.Mesh(new THREE.CircleGeometry(160, 48), new THREE.MeshStandardMaterial({ color: 0x0f2232, roughness: 0.25, metalness: 0.3 }));
  sea.rotation.x = -Math.PI / 2; sea.position.y = -1.7; scene.add(sea);

  const P = {   // where every place sits
    lamsoon: new THREE.Vector3(-13, 0, -5), farm: new THREE.Vector3(14, 0, -10), bakery: new THREE.Vector3(13, 0, 5),
    taska: new THREE.Vector3(1, 0, 13), dapur: new THREE.Vector3(-13, 0, 13), cafe: new THREE.Vector3(23, 0, 16),
    hub: new THREE.Vector3(1, 0, -2), campus: new THREE.Vector3(1, 0, -20),
  };
  const roadMat = mat(0x2a2b2c);
  function road(a, b) {
    const len = a.distanceTo(b), m = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, len), roadMat);
    m.position.copy(a).lerp(b, 0.5).setY(0.03); m.lookAt(b.x, 0.03, b.z); m.receiveShadow = true; scene.add(m);
    for (let i = 1; i < len / 2; i++) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.8), mat(0xd8d2c4)); d.position.copy(a).lerp(b, (i * 2) / len).setY(0.035); d.lookAt(b.x, 0.035, b.z); scene.add(d); }
  }
  for (const k of ['lamsoon', 'farm', 'bakery', 'taska', 'dapur', 'campus']) road(P.hub, P[k]);
  road(P.bakery, P.cafe);

  /* ── screens: a billboard at every place ── */
  const screens = {};
  function billboard(name, keys, w, h, x, z, ry, postH = 1.0) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g);
    for (const px of [-w / 2 + 0.25, w / 2 - 0.25]) cyl(g, 0.1, postH + 0.2, 0x2b2c2a, px, 0, -0.1, 8);
    add(g, new RoundedBoxGeometry(w + 0.36, h + 0.36, 0.22, 2, 0.06), mat(0x141513), 0, postH + h / 2, -0.1);
    const m = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); mesh.position.set(0, postH + h / 2, 0.02); g.add(mesh);
    screens[name] = { mesh, mat: m, aspect: w / h, keys, ki: 0, key: '', b: 0.5, t: 0 };
    return mesh;
  }

  /* ── LAM SOON: margarine plant ──────────── */
  const ls = new THREE.Group(); ls.position.copy(P.lamsoon); scene.add(ls);
  box(ls, 10, 3.6, 5.5, 0xd9d5c9, 0, 0, 0);                                  // production hall
  for (let i = 0; i < 4; i++) {                                                // sawtooth roof
    const g = new THREE.BoxGeometry(2.5, 0.12, 5.5); const r = add(ls, g, mat(0x8c939b), -3.75 + i * 2.5, 4.15, 0); r.rotation.z = 0.35;
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 0.8), glow(0xffd9a0, 0.6)); gl.rotation.y = Math.PI / 2; gl.position.set(-2.62 + i * 2.5, 4.2, 0); ls.add(gl);
  }
  windows(ls, 10, 1.4, 0, 1.2, 2.75, 10, 1);
  box(ls, 3.0, 2.6, 0.1, 0x3a3d41, -2.5, 0, 2.76);                             // loading door
  for (let i = 0; i < 3; i++) { cyl(ls, 1.25, 4.6, 0xc7cbd0, -3.5 + i * 3, 0, -4.8, 16); add(ls, new THREE.ConeGeometry(1.3, 0.7, 16), mat(0xaeb2b7), -3.5 + i * 3, 4.95, -4.8); }
  cyl(ls, 0.45, 7.5, 0x9a4b32, 4.2, 0, -3.0, 10);                               // chimney
  const smoke = [];
  for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: 0xbdbab3, transparent: true, opacity: 0.6, flatShading: true })); s.userData.o = i / 8; ls.add(s); smoke.push(s); }
  // warehouse + pallets + container truck
  box(ls, 6.5, 2.8, 4.2, 0xbfc3c7, 8.8, 0, 1.0);
  roof(ls, 6.5, 1.0, 4.2, 0x6f777f, 8.8, 2.8, 1.0);
  box(ls, 2.2, 2.0, 0.1, 0x3a3d41, 8.2, 0, 3.12);
  for (let i = 0; i < 6; i++) { box(ls, 0.9, 0.12, 0.9, 0x8a6a3e, 6.4 + (i % 3) * 1.05, 0, 4.4 + Math.floor(i / 3) * 1.05); box(ls, 0.8, 0.6 + (i % 2) * 0.35, 0.8, 0xc9a46a, 6.4 + (i % 3) * 1.05, 0.12, 4.4 + Math.floor(i / 3) * 1.05); }
  box(ls, 5.0, 2.2, 1.9, 0x2f5d8a, 12.6, 0.5, 5.2, Math.PI / 2 * 0.0); box(ls, 1.5, 1.7, 1.9, 0xe0dcd2, 15.9, 0.5, 5.2);
  for (const x of [11, 14, 15.9]) { const w = add(ls, new THREE.CylinderGeometry(0.4, 0.4, 0.3, 10), mat(0x161616), x, 0.4, 6.2); w.rotation.x = Math.PI / 2; }
  // office block + guardhouse
  box(ls, 4.2, 5.4, 3.4, 0xe8e4da, -7.8, 0, 6.2);
  windows(ls, 4.2, 5.0, -7.8, 0.3, 7.9, 4, 4);
  box(ls, 1.6, 1.3, 1.4, 0xe8e4da, 1.5, 0, 9.0); box(ls, 1.9, 0.15, 1.7, 0x9a4b32, 1.5, 1.3, 9.0);
  const boom = box(ls, 3.0, 0.1, 0.1, 0xff5a1f, 3.5, 0.9, 9.3);
  anchor('shield', P.lamsoon.x - 1, 5.0, P.lamsoon.z); anchor('die', P.lamsoon.x - 7.8, 5.8, P.lamsoon.z + 6.2);
  label('LAM SOON', 'PASIR GUDANG · 5 SYSTEMS', P.lamsoon.x, 10.5, P.lamsoon.z - 2);
  const bOEE = billboard('oee', ['oee-tv', 'oee-gm', 'oee-tab'], 4.8, 2.7, P.lamsoon.x - 1.0, P.lamsoon.z + 4.6, 0.15, 0.5);
  const bWMS = billboard('wms', ['wms-phone', 'wms-dash'], 1.5, 3.1, P.lamsoon.x + 5.4, P.lamsoon.z + 5.2, -0.1, 0.4);
  const bA3 = billboard('a3', ['a3'], 3.6, 2.1, P.lamsoon.x - 11.5, P.lamsoon.z + 7.0, 0.5, 0.6);
  const bRoom = billboard('room', ['room'], 3.6, 2.1, P.lamsoon.x - 4.6, P.lamsoon.z + 9.3, -0.25, 0.3);
  const bAPEX = billboard('apex', ['apex-phone', 'apex-queue'], 1.5, 3.1, P.lamsoon.x + 0.0, P.lamsoon.z + 10.6, 0.25, 0.3);

  /* ── AgroEzuran: smart farm ─────────────── */
  const fm = new THREE.Group(); fm.position.copy(P.farm); scene.add(fm);
  for (let i = 0; i < 7; i++) {
    box(fm, 0.9, 0.18, 8, 0x4a3524, -4 + i * 1.3, 0, 0);
    for (let j = 0; j < 7; j++) add(fm, new THREE.ConeGeometry(0.32, 0.7, 5), mat(j % 3 ? 0x5f9a3a : 0x7fb04a), -4 + i * 1.3, 0.55, -3.3 + j * 1.1);
  }
  box(fm, 3.4, 2.4, 3, 0x9b2f24, 6.0, 0, -2.5); roof(fm, 3.4, 1.3, 3.2, 0x5a1d17, 6.0, 2.4, -2.5);
  cyl(fm, 0.9, 1.6, 0x6d8ea8, 6.2, 1.4, 2.0, 12); for (const [x, z] of [[5.6, 1.4], [6.8, 1.4], [5.6, 2.6], [6.8, 2.6]]) cyl(fm, 0.06, 1.4, 0x3a3a3a, x, 0, z, 6);
  // the field node: pole, ESP32 box, solar panel, sensor LED
  cyl(fm, 0.07, 2.6, 0x8d9094, 3.2, 0, 3.6, 6);
  box(fm, 0.5, 0.4, 0.3, 0xe6e2d8, 3.2, 1.6, 3.75);
  const solar = add(fm, new THREE.BoxGeometry(1.2, 0.05, 0.8), mat(0x1c2c4a, { roughness: 0.3, metalness: 0.5 }), 3.2, 2.65, 3.6); solar.rotation.x = -0.5;
  const nodeLed = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 6), glow(0x3aa0ff, 3)); nodeLed.position.set(3.2, 1.9, 3.92); fm.add(nodeLed);
  // sprinkler spray: a ring that pulses when the pump is on
  const sprayMat = new THREE.MeshBasicMaterial({ color: 0x9fd3ff, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const spray = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.5, 32), sprayMat); spray.rotation.x = -Math.PI / 2; spray.position.set(-0.1, 0.5, 0); fm.add(spray);
  anchor('sw', P.farm.x + 3.2, 3.0, P.farm.z + 3.6);
  label('AGROEZURAN', 'SMART FARM · ESP32', P.farm.x, 6.5, P.farm.z);
  const bAgro = billboard('agro', ['agro-phone'], 1.5, 3.1, P.farm.x + 0.5, P.farm.z + 5.5, -0.35, 0.4);

  /* ── ROTEE: bakery ─────────────────────── */
  const bk = new THREE.Group(); bk.position.copy(P.bakery); scene.add(bk);
  box(bk, 5, 3.2, 3.5, 0xf0dfc0, 0, 0, 0); roof(bk, 5.2, 1.4, 3.8, 0x8a4b2a, 0, 3.2, 0);
  const awn = add(bk, new THREE.BoxGeometry(5.0, 0.08, 1.4), new THREE.MeshStandardMaterial({ map: ctex(stripeCanvas('#c46a1c', '#f3e9d8')), flatShading: true }), 0, 2.4, 2.35); awn.rotation.x = 0.35;
  windows(bk, 4.0, 1.5, 0, 0.6, 1.75, 2, 1);
  add(bk, new THREE.TorusGeometry(0.4, 0.15, 6, 12, Math.PI), mat(0xc98b3f), 0, 4.9, 0);
  label('ROTEE', 'BAKERY · FEFO STOCK', P.bakery.x, 6.6, P.bakery.z);
  const bRotee = billboard('rotee', ['rotee-tab'], 3.6, 2.25, P.bakery.x + 4.0, P.bakery.z + 3.0, -0.5, 0.5);

  /* ── Taska Zurah: childcare ─────────────── */
  const tk = new THREE.Group(); tk.position.copy(P.taska); scene.add(tk);
  box(tk, 5.5, 2.8, 3.5, 0xf4c95d, 0, 0, 0); roof(tk, 5.7, 1.3, 3.8, 0x6b3fa0, 0, 2.8, 0);
  windows(tk, 5.0, 1.4, 0, 0.7, 1.75, 4, 1);
  box(tk, 0.5, 1.6, 0.5, 0xe24a3a, 4.2, 0, 1.0); const slide = add(tk, new THREE.BoxGeometry(0.6, 0.08, 2.4), mat(0x3aa0ff), 4.2, 0.85, 2.1); slide.rotation.x = 0.6;
  for (const x of [-4.5, -3.0]) { cyl(tk, 0.06, 2, 0xd8d2c4, x, 0, 2.5, 6); }
  box(tk, 1.7, 0.08, 0.08, 0xd8d2c4, -3.75, 2.0, 2.5); box(tk, 0.5, 0.06, 0.3, 0xe24a3a, -3.75, 0.6, 2.5);
  for (let i = 0; i < 9; i++) box(tk, 0.08, 0.7, 0.08, 0xffffff, -4.4 + i * 1.1, 0, 4.2);
  box(tk, 0.3, 1.1, 0.2, 0x2a2b27, 0.9, 0, 4.3);                                  // NFC reader post at the gate
  const gateLed = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.08, 0.05), glow(0x28c840, 0.2)); gateLed.position.set(0.9, 1.0, 4.42); tk.add(gateLed);
  label('TASKA ZURAH', 'NFC CHECK-IN', P.taska.x, 6.0, P.taska.z);
  const bTaska = billboard('taska', ['taska-phone'], 1.5, 3.1, P.taska.x - 2.6, P.taska.z + 5.4, 0.2, 0.4);

  /* ── Dapur Kayu Mak: kampung kitchen ────── */
  const dp = new THREE.Group(); dp.position.copy(P.dapur); scene.add(dp);
  for (const [x, z] of [[-2, -1.4], [2, -1.4], [-2, 1.4], [2, 1.4], [0, -1.4], [0, 1.4]]) cyl(dp, 0.12, 1.2, 0x5a3a22, x, 0, z, 6);
  box(dp, 4.6, 2.4, 3.2, 0x8b5a33, 0, 1.2, 0); roof(dp, 5.2, 1.8, 4.0, 0x9aa0a6, 0, 3.6, 0);
  windows(dp, 4.0, 1.2, 0, 1.8, 1.61, 3, 1);
  box(dp, 1.2, 0.1, 1.0, 0x6d4529, 0, 0.4, 2.2);
  const dSmoke = [];
  cyl(dp, 0.2, 1.2, 0x6e6e6e, 1.6, 4.0, -0.8, 6);
  for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.IcosahedronGeometry(0.3, 0), new THREE.MeshStandardMaterial({ color: 0xcfcac0, transparent: true, opacity: 0.5, flatShading: true })); s.userData.o = i / 5; dp.add(s); dSmoke.push(s); }
  label('DAPUR KAYU MAK', 'ORDERS · DUITNOW QR', P.dapur.x, 7.4, P.dapur.z);
  const bDapur = billboard('dapur', ['dapur-phone', 'dapur-admin'], 1.5, 3.1, P.dapur.x + 3.6, P.dapur.z + 3.6, -0.3, 0.4);

  /* ── Halfday Cafe ───────────────────────── */
  const cf = new THREE.Group(); cf.position.copy(P.cafe); scene.add(cf);
  box(cf, 4.6, 2.6, 3.2, 0x2a2b2a, 0, 0, 0); box(cf, 4.8, 0.3, 3.4, 0xe8e4da, 0, 2.6, 0);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(4.0, 1.9), glow(0xffcf8a, 0.9)); glass.position.set(0, 1.15, 1.61); cf.add(glass);
  for (const [x, z] of [[-1.6, 3.2], [1.6, 3.2]]) {
    cyl(cf, 0.05, 1.8, 0xd8d2c4, x, 0, z, 6); add(cf, new THREE.ConeGeometry(1.1, 0.5, 8), mat(0xff5a1f), x, 1.9, z);
    cyl(cf, 0.5, 0.06, 0xe8e4da, x, 0.75, z, 12);
  }
  label('HALFDAY CAFE', 'POS · LIVE ORDER QUEUE', P.cafe.x, 5.4, P.cafe.z);
  const bCafe = billboard('cafe', ['cafe-pos'], 3.6, 2.25, P.cafe.x - 4.4, P.cafe.z + 2.4, 0.4, 0.5);

  /* ── town hub: trophy monument, radio tower, post box; campus beyond ── */
  const hub = new THREE.Group(); hub.position.copy(P.hub); scene.add(hub);
  cyl(hub, 3.0, 0.15, 0xb9b3a6, 0, 0, 0, 20);
  box(hub, 1.2, 1.2, 1.2, 0x2a2b2a, 0, 0.15, 0);
  const cupPts = [[0, 0], [0.12, 0], [0.12, 0.5], [0.18, 0.6], [0.55, 0.9], [0.62, 1.5], [0.6, 1.55]].map(([x, y]) => new THREE.Vector2(x, y));
  const cup = add(hub, new THREE.LatheGeometry(cupPts, 16), new THREE.MeshStandardMaterial({ color: 0xd4a548, roughness: 0.25, metalness: 1, side: THREE.DoubleSide }), 0, 1.35, 0);
  anchor('ant', P.hub.x, 3.2, P.hub.z);
  // radio tower with a blinking beacon
  const tw = new THREE.Group(); tw.position.set(P.hub.x - 6, 0, P.hub.z - 5); scene.add(tw);
  for (let i = 0; i < 4; i++) { const a = add(tw, new THREE.CylinderGeometry(0.05, 0.12, 9, 5), mat(0xc0392b), Math.cos(i * Math.PI / 2) * 0.5, 4.5, Math.sin(i * Math.PI / 2) * 0.5); a.rotation.set(Math.sin(i * Math.PI / 2) * 0.05, 0, -Math.cos(i * Math.PI / 2) * 0.05); }
  const beaconMat = glow(0xff5a1f, 4);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), beaconMat); beacon.position.y = 9.2; tw.add(beacon);
  anchor('led', P.hub.x - 6, 9.6, P.hub.z - 5);
  box(hub, 0.6, 1.2, 0.5, 0xc0392b, 3.6, 0, 1.6); box(hub, 0.7, 0.15, 0.6, 0xc0392b, 3.6, 1.2, 1.6);
  anchor('usb', P.hub.x + 3.6, 1.6, P.hub.z + 1.6);
  const bContact = billboard('contact', ['contact'], 1.5, 3.1, P.hub.x + 4.6, P.hub.z + 3.0, -0.45, 0.4);
  // UTHM campus
  const cp = new THREE.Group(); cp.position.copy(P.campus); scene.add(cp);
  box(cp, 9, 4.2, 4, 0xd9d0bf, 0, 0, 0); windows(cp, 9, 3.8, 0, 0.2, 2.0, 8, 3);
  box(cp, 2.4, 6.4, 2.4, 0xcfc5b2, 0, 0, 0.9); add(cp, new THREE.ConeGeometry(1.8, 1.6, 4), mat(0x24406b), 0, 7.2, 0.9, Math.PI / 4);
  for (const x of [-7, 7]) { box(cp, 4, 3.2, 3.5, 0xd9d0bf, x, 0, 1.0); windows(cp, 4, 2.8, x, 0.2, 2.76, 3, 2); }
  anchor('header', P.campus.x, 8.4, P.campus.z + 1);
  label('UTHM', 'B.CS SOFTWARE ENGINEERING', P.campus.x, 10.4, P.campus.z);

  /* ── trees ──────────────────────────────── */
  {
    let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const N = 150, cones = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 2.4, 6), mat(0x2f5a2a), N), trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.18, 0.8, 5), mat(0x5a3a22), N);
    const o = new THREE.Object3D(); let n = 0, tries = 0;
    const clear = Object.values(P).map((p) => [p, 9]);
    while (n < N && tries < 4000) {
      tries++;
      const a = rnd() * Math.PI * 2, r = 6 + rnd() * 27, x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (clear.some(([p, d]) => Math.hypot(p.x - x, p.z - z) < d)) continue;
      if (Math.abs(x - P.hub.x) < 1.6 || Math.abs(z - P.hub.z) < 1.6) continue; // keep the cross roads clear
      const s = 0.6 + rnd() * 0.7;
      o.position.set(x, 0.4 * s, z); o.scale.setScalar(s); o.updateMatrix(); trunks.setMatrixAt(n, o.matrix);
      o.position.set(x, (0.8 + 1.2) * s, z); o.rotation.y = rnd() * 3; o.updateMatrix(); cones.setMatrixAt(n, o.matrix); o.rotation.y = 0;
      n++;
    }
    cones.count = trunks.count = n; cones.castShadow = trunks.castShadow = true; scene.add(cones, trunks);
  }

  /* ── a delivery van on the loop road ───── */
  const loop = new THREE.CatmullRomCurve3([P.hub, P.lamsoon.clone().add(new THREE.Vector3(6, 0, 0)), P.dapur.clone().add(new THREE.Vector3(4, 0, -3)), P.taska.clone().add(new THREE.Vector3(0, 0, -4)), P.bakery.clone().add(new THREE.Vector3(-4, 0, 0)), P.farm.clone().add(new THREE.Vector3(-6, 0, 3))].map((v) => v.clone().setY(0.1)), true);
  const van = new THREE.Group(); scene.add(van);
  box(van, 1.0, 0.9, 2.0, 0xe8e4da, 0, 0.25, 0); box(van, 0.95, 0.6, 0.6, 0x1c2c4a, 0, 0.5, 0.75);
  { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.3), glow(0xff5a1f, 0.8)); s.position.set(0.51, 0.75, -0.2); s.rotation.y = Math.PI / 2; van.add(s); }

  /* ── lights: golden hour ────────────────── */
  const sun = new THREE.DirectionalLight(0xffb57a, 3.4); sun.position.set(-40, 34, 26);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -42, right: 42, top: 42, bottom: -42, near: 1, far: 140 }); sun.shadow.bias = -0.0006;
  scene.add(sun);
  scene.add(new THREE.HemisphereLight(0x7f95c4, 0x2a2216, 1.15));

  /* ── screen content ────────────────────── */
  const TEX = {};
  function img(k, src, crop) { const t = loader.load(src, () => fitAll()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; TEX[k] = { t, crop }; }
  function cnv(k, cv) { TEX[k] = { t: ctex(cv) }; }
  function fit(e, aspect) {
    const im = e.t.image; if (!im || !im.width) return;
    const W = im.width, H = im.height; let [x, y, w, h] = e.crop || [0, 0, W, H];
    if (w / h > aspect) { const nw = h * aspect; x += (w - nw) / 2; w = nw; } else { h = w / aspect; }
    e.t.repeat.set(w / W, h / H); e.t.offset.set(x / W, 1 - (y + h) / H);
  }
  // a texture can sit on several billboards with different shapes: give each its own clone
  const clones = {};
  function texFor(key, aspect) {
    const id = key + '@' + aspect.toFixed(2);
    if (!clones[id]) { const base = TEX[key]; const t = base.t.clone(); clones[id] = { t, crop: base.crop, base }; }
    const c = clones[id]; c.t.image = c.base.t.image; fit(c, aspect); if (c.t.image && c.t.image.width) c.t.needsUpdate = true; return c.t;
  }
  function fitAll() { for (const s of Object.values(screens)) if (s.key) s.mat.map = texFor(s.key, s.aspect); }
  const W = 'assets/work/';
  img('oee-tv', W + 'lamsoon-oee/01.webp'); img('oee-gm', W + 'lamsoon-oee/02.webp'); img('oee-tab', W + 'lamsoon-oee/03.webp');
  img('wms-phone', W + 'lamsoon-wms/01.webp', [48, 44, 314, 684]); img('wms-dash', W + 'lamsoon-wms/04.webp');
  img('a3', W + 'lamsoon-a3/01.webp'); img('room', W + 'lamsoon-room/01.webp');
  img('apex-phone', W + 'lamsoon-apex/01.webp', [48, 44, 322, 698]); img('apex-queue', W + 'lamsoon-apex/02.webp');
  cnv('code', codeCanvas()); cnv('contact', contactCanvas());
  cnv('agro-phone', appCanvas(600, 1280, { app: 'AgroEzuran', sub: 'FIELD NODE 01 · LIVE', accent: '#2f7d3a', listTitle: 'Today',
    stats: [['Soil', '41.8%'], ['Rain', '72%', 1], ['Pump', 'HOLD'], ['Leaf', 'Blight', 1]],
    rows: [['Leaf scan · blight', '94%', 1], ['Irrigation skipped', 'RAIN'], ['Soil dry · bed 3', '35%', 1], ['Pump ran 6 min', '07:10']] }));
  cnv('dapur-phone', appCanvas(600, 1280, { app: 'Dapur Kayu Mak', sub: 'ORDER #1042', accent: '#7a4a2a', listTitle: 'Your order',
    stats: [['Total', 'RM 38'], ['Pay', 'PAID', 1]],
    rows: [['Nasi lemak ayam ×2', 'RM 22'], ['Kuih lapis ×6', 'RM 9'], ['Teh tarik ×2', 'RM 7'], ['DuitNow QR', 'PAID', 1]] }));
  cnv('dapur-admin', appCanvas(600, 1280, { app: 'Dapur Kayu Mak', sub: 'KITCHEN ORDERS', accent: '#7a4a2a', listTitle: 'Incoming',
    stats: [['Today', '42'], ['QR paid', '100%', 1]],
    rows: [['#1042 · Nasi lemak ×2', 'PAID', 1], ['#1041 · Mee goreng ×3', 'COOKING'], ['#1040 · Teh tarik ×4', 'DONE']] }));
  cnv('rotee-tab', appCanvas(1600, 1000, { app: 'ROTEE', sub: 'FEFO · FIRST EXPIRED, FIRST OUT', accent: '#c46a1c', listTitle: 'Sell next',
    stats: [['Batches', '24'], ['Expiring today', '3', 1], ['Waste cut', '40%']],
    rows: [['B-0412 · Croissant', 'MARK DOWN · 9h', 1], ['B-0415 · Sourdough', 'SELL FIRST · 21h'], ['B-0418 · Bun', 'SELL FIRST · 30h']] }));
  cnv('taska-phone', appCanvas(600, 1280, { app: 'Taska Zurah', sub: 'PARENT APP', accent: '#6b3fa0', listTitle: 'Aisyah today',
    stats: [['In', '08:02', 1], ['Out', '—']],
    rows: [['Checked in by NFC', '08:02', 1], ['Breakfast', 'DONE'], ['Nap', '13:00'], ['Pickup expected', '17:30']] }));
  cnv('cafe-pos', appCanvas(1600, 1000, { app: 'Halfday Cafe', sub: 'POINT OF SALE', accent: '#1f1f1f', listTitle: 'Order #208',
    stats: [['Items', '3'], ['Total', 'RM 27.50', 1], ['Table', '4']],
    rows: [['Iced latte', 'RM 11.00'], ['Croffle', 'RM 9.50'], ['Americano', 'RM 7.00'], ['Sent to kitchen', 'LIVE', 1]] }));
  function showKey(s, key) { s.key = key; s.mat.map = texFor(key, s.aspect); s.mat.needsUpdate = true; s.flash = 1; }
  for (const s of Object.values(screens)) showKey(s, s.keys[0]);

  /* ════════════════════════════════════════
     SCROLL CHOREOGRAPHY: fly from place to place
     ════════════════════════════════════════ */
  const v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion();
  scene.updateMatrixWorld(true);
  // stand in front of a billboard, a little to one side so the place behind shows too
  function view(mesh, dist, yaw = 0, pitch = 0.3, shift = [0, 0, 0]) {
    mesh.getWorldPosition(v); mesh.getWorldQuaternion(q);
    n.set(0, 0, 1).applyQuaternion(q).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw); n.y += pitch; n.normalize();
    const t = [v.x + shift[0], v.y + shift[1], v.z + shift[2]];
    return { c: [t[0] + n.x * dist, t[1] + n.y * dist, t[2] + n.z * dist], t };
  }
  const base = { pow: 1, ox: 0.2, lb: 0, focus: '' };
  const S = {
    hero:    { ...base, c: [34, 30, 46], t: [-2, 0, -2], pow: 0.8 },
    build:   { ...base, c: [-4, 44, 38], t: [-2, 0, -4], lb: 1, ox: -0.1 },
    xp:      { ...base, c: [2, 15, 16], t: [-12, 2, -4] },
    u1a:     { ...base, ...view(bOEE, 9, 0.35, 0.35, [-1, 0.5, -2]), focus: 'oee' },
    u1b:     { ...base, ...view(bWMS, 7.5, -0.5, 0.35, [1.5, 0.5, -2]), focus: 'wms' },
    u1c:     { ...base, ...view(bA3, 8, 0.4, 0.35, [1, 1, -1.5]), focus: 'a3' },
    u1d:     { ...base, ...view(bRoom, 8, -0.4, 0.35, [-1, 1, -1.5]), focus: 'room' },
    u1e:     { ...base, ...view(bAPEX, 7.5, 0.45, 0.3, [0, 0.5, -1.5]), focus: 'apex' },
    probe:   { ...base, ...view(bAgro, 11, -0.3, 0.5, [-1.5, 0, -4]), focus: 'agro' },
    oled:    { ...base, ...view(bDapur, 10, 0.3, 0.45, [-2, 1, -3]), focus: 'dapur' },
    xtal:    { ...base, ...view(bRotee, 10, 0.3, 0.45, [-2, 0.5, -2]), focus: 'rotee' },
    nfc:     { ...base, ...view(bTaska, 10, -0.4, 0.45, [2, 0.5, -3]), focus: 'taska' },
    printer: { ...base, ...view(bCafe, 10, 0.25, 0.45, [2, 0.5, -1.5]), focus: 'cafe' },
    record:  { ...base, c: [2, 80, 22], t: [2, 0, -1], ox: 0 },
    contact: { ...base, ...view(bContact, 16, -0.1, 0.6, [-3, 0, -3]), focus: 'contact', ox: 0.3 },
  };
  let mobile = false;
  const stateFor = (name) => {
    const s = S[name] || S.hero; if (!mobile) return s;
    return { ...s, c: s.c.map((x, i) => s.t[i] + (x - s.t[i]) * 1.5), ox: 0 };
  };
  const secs = [...document.querySelectorAll('[data-state]')];
  let tops = [];
  const measure = () => { tops = secs.map((s) => s.getBoundingClientRect().top + scrollY); };
  const NUM = ['pow', 'ox', 'lb'];
  // the camera arcs up between places, so the flight reads as a flight
  const blend = (a, b, t) => {
    const o = { c: a.c.map((x, i) => lerp(x, b.c[i], t)), t: a.t.map((x, i) => lerp(x, b.t[i], t)) };
    const far = Math.hypot(a.t[0] - b.t[0], a.t[2] - b.t[2]);
    o.c[1] += Math.sin(t * Math.PI) * Math.min(14, far * 0.45);
    for (const k of NUM) o[k] = lerp(a[k], b[k], t);
    return o;
  };
  function targetAt(y) {
    const vh = innerHeight;
    for (let i = 0; i < secs.length - 1; i++) {
      const s = tops[i + 1] - vh, e = tops[i + 1], A = stateFor(secs[i].dataset.state);
      if (y < s) return blend(A, A, 0);
      if (y < e) return blend(A, stateFor(secs[i + 1].dataset.state), smooth((y - s) / (e - s)));
    }
    const L = stateFor(secs[secs.length - 1].dataset.state); return blend(L, L, 0);
  }
  function activeAt(y) {
    const mid = y + innerHeight * 0.55; let k = 0;
    for (let i = 0; i < secs.length; i++) if (tops[i] <= mid) k = i;
    return S[secs[k].dataset.state] || S.hero;
  }

  /* ── callouts ───────────────────────────── */
  const coWrap = document.getElementById('callouts');
  const SVGNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('class', 'co-svg'); coWrap.appendChild(svg);
  const coEls = CALLOUTS.filter((c) => anchors[c.id]).map((c) => {
    const el = document.createElement('div'); el.className = 'co';
    el.innerHTML = `<div class="co-box"><span class="mono">${TAGS[c.id] || c.tag}</span><span>${c.text}</span></div>`; coWrap.appendChild(el);
    const line = document.createElementNS(SVGNS, 'polyline'); svg.appendChild(line);
    const dot = document.createElementNS(SVGNS, 'circle'); dot.setAttribute('r', '5'); svg.appendChild(dot);
    return { el, a: anchors[c.id], line, dot, ax: 0, ay: 0, sy: -1, bh: 0 };
  });
  const v3 = new THREE.Vector3();

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.5, 0.88);
  composer.addPass(bloom); composer.addPass(new OutputPass());

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; }, { passive: true });
  function resize() {
    const w = innerWidth, h = innerHeight; mobile = w < 860;
    renderer.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2);
    camera.aspect = w / h; camera.fov = mobile ? 44 : 32; camera.updateProjectionMatrix(); measure();
  }
  addEventListener('resize', resize); addEventListener('load', measure); resize();

  const clock = new THREE.Clock(), look = new THREE.Vector3();
  const cur = targetAt(scrollY);
  let vanU = 0;

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime, motion = REDUCE ? 0 : 1;
    const tgt = targetAt(scrollY), k = REDUCE ? 1 : 1 - Math.exp(-dt * 3.2);
    for (let i = 0; i < 3; i++) { cur.c[i] = lerp(cur.c[i], tgt.c[i], k); cur.t[i] = lerp(cur.t[i], tgt.t[i], k); }
    for (const key of NUM) cur[key] = lerp(cur[key], tgt[key], k);
    const act = activeAt(scrollY);

    // billboards: the one in focus is bright and cycles its screens; the rest dim
    for (const [name, s] of Object.entries(screens)) {
      const on = act.focus === name, goal = act.focus ? (on ? 1 : 0.35) : 0.75;
      s.b = lerp(s.b, goal, 1 - Math.exp(-dt * 4));
      s.flash = Math.max(0, (s.flash || 0) - dt * 3);
      s.mat.color.setScalar(smooth(cur.pow) * s.b * 0.85 * (1 - s.flash * 0.6));
      if (on && s.keys.length > 1 && !REDUCE) { s.t += dt; if (s.t > 4) { s.t = 0; s.ki = (s.ki + 1) % s.keys.length; showKey(s, s.keys[s.ki]); } }
    }

    // life: smoke, beacon, field node, sprinkler, taska gate, boom gate, van
    smoke.forEach((s) => { const p = (t * 0.12 + s.userData.o) % 1; s.position.set(4.2 + p * 1.5, 7.6 + p * 4, -3.0 + p * 0.5); s.scale.setScalar(0.5 + p * 1.6); s.material.opacity = 0.55 * (1 - p); });
    dSmoke.forEach((s) => { const p = (t * 0.15 + s.userData.o) % 1; s.position.set(1.6 + p * 0.6, 5.3 + p * 2.4, -0.8); s.scale.setScalar(0.5 + p * 1.4); s.material.opacity = 0.45 * (1 - p); });
    beaconMat.emissiveIntensity = (REDUCE || Math.floor(t * 1.1) % 2 === 0) ? 5 : 0.4;
    nodeLed.material.emissiveIntensity = (REDUCE || Math.floor(t * 2) % 2) ? 3 : 0.3;
    const sp = (t * 0.6) % 1; spray.scale.setScalar(1 + sp * 8); sprayMat.opacity = act.focus === 'agro' && !REDUCE ? 0.5 * (1 - sp) : 0;
    gateLed.material.emissiveIntensity = act.focus === 'taska' && Math.floor(t * 1.5) % 2 ? 3 : 0.2;
    boom.rotation.z = act.focus === 'apex' || act.focus === 'wms' ? Math.min(1.2, Math.abs(Math.sin(t * 0.6)) * 2) * motion : 0;
    vanU = (vanU + dt * 0.012 * motion) % 1;
    const vp = loop.getPointAt(vanU), vn = loop.getPointAt((vanU + 0.002) % 1);
    van.position.copy(vp); van.lookAt(vn.x, vp.y, vn.z);

    // camera
    mouse.sx = lerp(mouse.sx, mouse.x, 0.05); mouse.sy = lerp(mouse.sy, mouse.y, 0.05);
    const par = mobile ? 0 : 1.2 * motion;
    camera.position.set(cur.c[0] + mouse.sx * par, cur.c[1] - mouse.sy * par * 0.6, cur.c[2]);
    look.set(cur.t[0], cur.t[1], cur.t[2]); camera.lookAt(look);
    const w = innerWidth, h = innerHeight;
    if (Math.abs(cur.ox) > 0.002) camera.setViewOffset(w, h, -cur.ox * w, 0, w, h); else camera.clearViewOffset();

    if (!mobile) {
      scene.updateMatrixWorld();
      const vis = smooth((cur.lb - 0.55) / 0.4); coWrap.style.opacity = vis.toFixed(3);
      if (vis > 0.001) {
        const gut = Math.min(56, Math.max(16, w * 0.04)), colX = w - gut - 300;
        coEls.forEach((it) => { it.a.getWorldPosition(v3); v3.project(camera); it.ax = (v3.x * 0.5 + 0.5) * w; it.ay = (-v3.y * 0.5 + 0.5) * h; it.bh = it.el.offsetHeight; });
        const order = [...coEls].sort((a, b) => a.ay - b.ay), gap = 14;
        let below = order.reduce((s, it) => s + it.bh + gap, 0), yPrev = 84;
        order.forEach((it) => {
          below -= it.bh + gap;
          let y = Math.max(yPrev, it.ay - it.bh / 2); y = Math.min(y, h - 24 - it.bh - below);
          it.sy = it.sy < 0 ? y : lerp(it.sy, y, 0.25); yPrev = it.sy + it.bh + gap;
          const my = it.sy + it.bh / 2;
          it.el.style.transform = `translate(${colX.toFixed(1)}px, ${it.sy.toFixed(1)}px)`;
          it.line.setAttribute('points', `${it.ax.toFixed(1)},${it.ay.toFixed(1)} ${(colX - 36).toFixed(1)},${my.toFixed(1)} ${colX.toFixed(1)},${my.toFixed(1)}`);
          it.dot.setAttribute('cx', it.ax.toFixed(1)); it.dot.setAttribute('cy', it.ay.toFixed(1));
        });
      }
    }
    composer.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
