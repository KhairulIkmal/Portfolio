import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { startDesk } from './desk.js';
import { startLab } from './lab.js';
import { startWorld } from './world.js';

/* ════════════════════════════════════════════════════════════
   KI-01 — a circuit board that is also a résumé.
   Everything is built from primitives in code: no 3D model files.
   ════════════════════════════════════════════════════════════ */

const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

const COL = {
  bg: 0x0b0c0a,
  mask: 0x10150f,     // black-green solder mask
  mask2: 0x161c15,
  gold: 0xd4a548,
  copper: 0x8a5a2b,
  metal: 0xcfd1d4,
  plastic: 0x141414,
  signal: 0xff5a1f,
};

/* Résumé facts pinned to the desk (dtag) or, in the old PCB scenes, to board parts (tag). */
const CALLOUTS = [
  { id: 'shield', dtag: 'LAPTOP · Work', tag: 'U1 · Main processor', text: 'Software Engineer Trainee, Lam Soon Edible Oils. Systems for 3 departments, 100+ users.' },
  { id: 'die',    dtag: 'LAPTOP · Stack', tag: 'U1 · Core',           text: 'Flutter, Next.js, TypeScript, SQL Server, Supabase / PostgreSQL.' },
  { id: 'ant',    dtag: 'TROPHY · Awards', tag: 'ANT1 · Range',        text: 'Gold, RISE 2026 · Gold, DINS 2025 · Top 20, PutraHack 2026.' },
  { id: 'led',    dtag: 'LAMP · Status', tag: 'D1 · Status',         text: 'Interning until Jan 2027. Looking for a role in software, from mobile and full-stack to IoT and AI.' },
  { id: 'header', dtag: 'BOOKS · Education', tag: 'J1 · Education',      text: 'B.CS Software Engineering, UTHM, CGPA 3.72. Matriculation CGPA 3.98.' },
  { id: 'sw',     dtag: 'ESP32 · Workshop', tag: 'SW1 · Input',         text: 'Facilitator + treasurer, TechUp IoT workshop. 30+ participants.' },
  { id: 'usb',    dtag: 'PHONE · Contact', tag: 'USB1 · Port',         text: 'ikmal03411@gmail.com · willing to relocate' },
];

/* ── small helpers ─────────────────────────────────────────── */
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ── boot sequence ─────────────────────────────────────────── */
function boot() {
  const el = document.getElementById('boot');
  const log = document.getElementById('bootLog');
  if (!el) return;
  if (REDUCE) { el.remove(); return; }
  const lines = [
    'KI-01 bootloader <b>v2026.11</b>',
    '› firmware ............ <b>ok</b>',
    '› mounting /projects (3) ... <b>ok</b>',
    '› signal .............. <b>live</b>',
  ];
  lines.forEach((l, i) => setTimeout(() => {
    const p = document.createElement('p');
    p.innerHTML = l;
    log.appendChild(p);
  }, 140 + i * 210));
  setTimeout(() => el.classList.add('off'), 1250);
  setTimeout(() => el.remove(), 1900);
}

/* ── page bits that don't need WebGL ───────────────────────── */
function pageBits() {
  const clock = document.getElementById('clock');
  const tick = () => {
    try {
      const t = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date());
      clock.textContent = `Johor ${t} MYT`;
    } catch (e) { /* ignore */ }
  };
  tick(); setInterval(tick, 30000);

  // Hero role: types out, holds, erases, next — a nod to the old site.
  const roleEl = document.getElementById('heroRole');
  const ROLES = ['IoT Developer', 'Full-Stack Developer', 'Mobile Developer', 'Problem Solver'];
  if (roleEl && !REDUCE) {
    let r = 0, n = ROLES[0].length, dir = 0;
    const step = () => {
      const word = ROLES[r];
      if (dir === 0) { dir = -1; return setTimeout(step, 2200); }
      n += dir;
      roleEl.textContent = word.slice(0, Math.max(0, n));
      if (dir < 0 && n <= 0) { r = (r + 1) % ROLES.length; dir = 1; }
      else if (dir > 0 && n >= ROLES[r].length) { dir = 0; }
      setTimeout(step, dir < 0 ? 35 : 70);
    };
    setTimeout(step, 1800);
  }

  const copy = document.getElementById('copyMail');
  copy?.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText('ikmal03411@gmail.com'); copy.textContent = 'Copied ✓'; }
    catch (e) { copy.textContent = 'ikmal03411@gmail.com'; }
    setTimeout(() => { copy.textContent = 'Copy address'; }, 1800);
  });

  // List version of the callouts for phones / no-WebGL.
  const list = document.getElementById('buildList');
  const desk = !['pcb', 'lab', 'world'].includes(new URLSearchParams(location.search).get('scene'));
  list.innerHTML = CALLOUTS.map((c) => `<li><span class="mono">${desk ? c.dtag : c.tag}</span>${c.text}</li>`).join('');
}

/* ════════════════════════════════════════════════════════════
   TEXTURES (drawn on canvas)
   ════════════════════════════════════════════════════════════ */
const BW = 7, BD = 4.4; // board width (x) and depth (z)

function boardTexture() {
  const W = 2048, H = Math.round(W * BD / BW);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const px = (x) => (x + BW / 2) / BW * W;
  const pz = (z) => (z + BD / 2) / BD * H;
  const rnd = mulberry32(11);

  // decorative copper traces, 0° / 45° / 90° only, like a real layout
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < 90; i++) {
    let x = -3.2 + rnd() * 6.4, z = -1.95 + rnd() * 3.9;
    g.strokeStyle = `rgba(150,100,50,${0.35 + rnd() * 0.3})`;
    g.lineWidth = rnd() < 0.2 ? 7 : 3.5;
    g.beginPath(); g.moveTo(px(x), pz(z));
    const segs = 2 + Math.floor(rnd() * 3);
    for (let k = 0; k < segs; k++) {
      const len = 0.25 + rnd() * 0.9;
      const d = Math.floor(rnd() * 4);
      if (d === 0) x += len;
      else if (d === 1) x -= len;
      else { const s = rnd() < 0.5 ? -1 : 1; x += len * 0.6 * (d === 2 ? 1 : -1); z += s * len * 0.6; }
      x = Math.max(-3.3, Math.min(3.3, x)); z = Math.max(-2.0, Math.min(2.0, z));
      g.lineTo(px(x), pz(z));
    }
    g.stroke();
    // via
    g.fillStyle = '#c99a3f'; g.beginPath(); g.arc(px(x), pz(z), 8, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#0c100b'; g.beginPath(); g.arc(px(x), pz(z), 3.5, 0, Math.PI * 2); g.fill();
  }

  // silkscreen outline
  g.strokeStyle = 'rgba(233,228,214,0.8)'; g.lineWidth = 3;
  g.strokeRect(px(-3.4), pz(-2.1), px(3.4) - px(-3.4), pz(2.1) - pz(-2.1));

  // mounting holes
  for (const [x, z] of [[-3.15, -1.85], [3.15, -1.85], [-3.15, 1.85], [3.15, 1.85]]) {
    g.fillStyle = '#d4a548'; g.beginPath(); g.arc(px(x), pz(z), 30, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#050605'; g.beginPath(); g.arc(px(x), pz(z), 17, 0, Math.PI * 2); g.fill();
  }

  // labels
  g.fillStyle = 'rgba(233,228,214,0.9)';
  g.font = '600 34px "IBM Plex Mono", monospace';
  g.fillText('KI-01  REV 2026.11', px(-2.9), pz(2.02));
  g.font = '500 24px "IBM Plex Mono", monospace';
  g.fillText('DESIGNED IN JOHOR, MY', px(0.9), pz(-1.92));
  g.fillText('U1', px(-2.75), pz(-1.3));
  g.fillText('NFC1', px(0.88), pz(-1.78));
  g.fillText('DSP1', px(0.95), pz(1.72));
  g.fillText('P1', px(3.0), pz(-0.25));
  g.fillText('PRN1', px(2.05), pz(-1.92));
  g.fillText('D1', px(-0.2), pz(-1.6));
  g.fillText('J1', px(-0.7), pz(1.7));
  g.fillText('SW1', px(-3.25), pz(-1.0));

  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function moduleTexture() {
  const W = 512, H = Math.round(512 * 2.3 / 1.8);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  // meander antenna in the top strip
  g.strokeStyle = '#d4a548'; g.lineWidth = 10; g.lineJoin = 'miter';
  g.beginPath();
  let x = 40, y = 40; g.moveTo(x, y + 90);
  for (let i = 0; i < 7; i++) {
    g.lineTo(x, y); x += 30; g.lineTo(x, y); g.lineTo(x, y + 90); x += 30; g.lineTo(x, y + 90);
  }
  g.stroke();
  g.fillStyle = 'rgba(233,228,214,0.85)';
  g.font = '500 22px "IBM Plex Mono", monospace';
  g.fillText('ANT1', 440, 60);
  // castellated pads along both edges
  g.fillStyle = '#d4a548';
  for (let i = 0; i < 14; i++) { g.fillRect(0, 200 + i * 30, 16, 16); g.fillRect(W - 16, 200 + i * 30, 16, 16); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

function shieldTexture() {
  const W = 512, H = Math.round(512 * 1.55 / 1.6);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.fillStyle = 'rgba(30,30,30,0.78)';
  g.font = '800 96px "Archivo", sans-serif';
  g.fillText('KI-32', 40, 140);
  g.font = '500 26px "IBM Plex Mono", monospace';
  g.fillText('SOFTWARE ENGINEER', 42, 200);
  g.fillText('B.CS · UTHM · 3.72', 42, 244);
  g.font = '500 20px "IBM Plex Mono", monospace';
  g.fillText('FULL-STACK / MOBILE / IOT', 42, 400);
  g.fillText('LOT 2026.11', 42, 432);
  g.beginPath(); g.arc(440, 400, 26, 0, Math.PI * 2); g.lineWidth = 3; g.strokeStyle = 'rgba(30,30,30,0.7)'; g.stroke();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return tex;
}

function oledCanvas() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 300;
  return cv;
}
const ORDERS = [
  ['2× KEREPEK PISANG', '1× REMPEYEK', 'RM 38.00'],
  ['1× GIFT PACK RAYA', '2× REMPEYEK', 'RM 64.00'],
  ['5× KEREPEK PISANG', '3× REMPEYEK', 'RM 112.00'],
];
function receiptCanvas() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 398;
  const g = cv.getContext('2d');
  g.fillStyle = '#f2eee4'; g.fillRect(0, 0, 256, 398);
  g.fillStyle = '#1b1b1b'; g.textAlign = 'center';
  g.font = '700 22px "IBM Plex Mono", monospace'; g.fillText('HALFDAY CAFE', 128, 40);
  g.font = '500 14px "IBM Plex Mono", monospace'; g.fillText('TABLE 04 · ORDER #118', 128, 64);
  g.textAlign = 'left';
  const dash = (y) => { g.fillText('- - - - - - - - - - - - - -', 18, y); };
  dash(88);
  g.font = '500 15px "IBM Plex Mono", monospace';
  [['2x ICED LATTE', '18.00'], ['1x CROISSANT', '7.50'], ['1x NASI LEMAK', '9.90']].forEach(([a, b], i) => {
    g.fillText(a, 18, 118 + i * 28); g.textAlign = 'right'; g.fillText(b, 238, 118 + i * 28); g.textAlign = 'left';
  });
  g.font = '500 14px "IBM Plex Mono", monospace'; dash(200);
  g.font = '700 18px "IBM Plex Mono", monospace'; g.fillText('TOTAL', 18, 232); g.textAlign = 'right'; g.fillText('RM 35.40', 238, 232);
  g.textAlign = 'center'; g.font = '500 14px "IBM Plex Mono", monospace';
  g.fillText('SENT TO KITCHEN QUEUE', 128, 282);
  g.fillStyle = '#ff5a1f'; g.fillRect(70, 300, 116, 4);
  g.fillStyle = '#1b1b1b'; g.fillText('THANK YOU', 128, 340);
  for (let x = 30; x < 226; x += 5) g.fillRect(x, 356, (x * 7) % 3 + 1, 24);
  return cv;
}

// A child's NFC card for the Taska tap animation.
function nfcCardCanvas() {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 322;
  const g = cv.getContext('2d');
  g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, 512, 322);
  g.fillStyle = '#ff5a1f'; g.fillRect(0, 0, 512, 56);
  g.fillStyle = '#111'; g.font = '700 26px "IBM Plex Mono", monospace'; g.fillText('TASKA ATTENDANCE', 24, 38);
  g.fillStyle = '#1b1b1b'; g.font = '500 22px "IBM Plex Mono", monospace'; g.fillText('STUDENT CARD', 24, 110);
  g.font = '700 54px "Archivo", sans-serif'; g.fillText('ID 0412', 24, 186);
  g.font = '500 18px "IBM Plex Mono", monospace'; g.fillStyle = '#6e6a61'; g.fillText('TAP TO CHECK IN / OUT', 24, 286);
  // contactless symbol
  g.strokeStyle = '#1b1b1b'; g.lineWidth = 7; g.lineCap = 'round';
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(380, 170, 30 + i * 26, -0.6, 0.6); g.stroke(); }
  return cv;
}

// A leaf with a diseased patch, for the ESP32-CAM detection animation.
function leafCanvas() {
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 384;
  const g = cv.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 256, 384); grd.addColorStop(0, '#5f9a3a'); grd.addColorStop(1, '#2f6b2a');
  g.fillStyle = grd; g.fillRect(0, 0, 256, 384);
  g.strokeStyle = 'rgba(210,235,170,.55)'; g.lineWidth = 4;
  g.beginPath(); g.moveTo(128, 384); g.lineTo(128, 10); g.stroke();
  g.lineWidth = 2;
  for (let y = 320; y > 50; y -= 42) {
    g.beginPath(); g.moveTo(128, y); g.quadraticCurveTo(170, y - 20, 230, y - 55); g.stroke();
    g.beginPath(); g.moveTo(128, y); g.quadraticCurveTo(86, y - 20, 26, y - 55); g.stroke();
  }
  // blight lesions: brown spots with yellow halos
  for (const [x, y, r] of [[160, 150, 22], [182, 128, 12], [146, 176, 10], [170, 188, 8]]) {
    g.fillStyle = 'rgba(226,196,70,.75)'; g.beginPath(); g.arc(x, y, r + 7, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#5a3a1c'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  return cv;
}

function drawOLED(cv, n, phase) {
  const g = cv.getContext('2d');
  g.fillStyle = '#020403'; g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#f3e7cf';
  g.font = '600 26px "IBM Plex Mono", monospace';
  g.fillText('DAPUR KAYU MAK', 24, 44);
  g.fillText(`#${String(41 + n).padStart(3, '0')}`, 400, 44);
  g.fillRect(24, 58, 464, 2);
  g.font = '500 30px "IBM Plex Mono", monospace';
  const o = ORDERS[n % ORDERS.length];
  g.fillText(o[0], 24, 112); g.fillText(o[1], 24, 152);
  g.font = '500 22px "IBM Plex Mono", monospace';
  g.fillStyle = '#9c9482'; g.fillText(`${o[2]} · DUITNOW QR`, 24, 196);
  // progress bar
  g.strokeStyle = '#f3e7cf'; g.lineWidth = 2; g.strokeRect(24, 228, 464, 30);
  g.fillStyle = phase >= 1 ? '#ff5a1f' : '#f3e7cf';
  g.fillRect(28, 232, 456 * Math.min(1, phase), 22);
  g.fillStyle = '#020403'; g.font = '600 18px "IBM Plex Mono", monospace';
  if (phase >= 1) g.fillText('DIBAYAR', 36, 250);
}

/* ════════════════════════════════════════════════════════════
   SCENE
   ════════════════════════════════════════════════════════════ */
async function start() {
  const canvas = document.getElementById('scene');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    document.documentElement.classList.add('no-webgl');
    return;
  }

  try { await Promise.all([document.fonts.load('600 34px "IBM Plex Mono"'), document.fonts.load('800 96px "Archivo"')]); } catch (e) { /* draw with fallback */ }

  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(COL.bg);
  scene.fog = new THREE.Fog(COL.bg, 16, 34);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);

  // lights
  const key = new THREE.DirectionalLight(0xfff3e0, 1.1); key.position.set(5, 9, 6); scene.add(key);
  const rim = new THREE.PointLight(COL.signal, 7, 16, 2); rim.position.set(-6, 3, -5); scene.add(rim);
  scene.add(new THREE.AmbientLight(0xffffff, 0.15));

  // ground glow: a faint grid far below to give depth
  const grid = new THREE.GridHelper(60, 60, 0x2a2b26, 0x1a1b18);
  grid.position.y = -2.2; scene.add(grid);

  /* ── materials ─────────────────────────── */
  const M = {
    mask: new THREE.MeshStandardMaterial({ color: COL.mask, roughness: 0.55, metalness: 0.15 }),
    mask2: new THREE.MeshStandardMaterial({ color: COL.mask2, roughness: 0.5, metalness: 0.15 }),
    gold: new THREE.MeshStandardMaterial({ color: COL.gold, roughness: 0.28, metalness: 1 }),
    metal: new THREE.MeshStandardMaterial({ color: 0xa9abae, roughness: 0.42, metalness: 1 }),
    plastic: new THREE.MeshStandardMaterial({ color: COL.plastic, roughness: 0.7, metalness: 0 }),
    die: new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.25, metalness: 0.4 }),
    cap: new THREE.MeshStandardMaterial({ color: 0xa98457, roughness: 0.6 }),
    res: new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.5 }),
  };

  const board = new THREE.Group(); scene.add(board);
  const parts = [];      // { obj, base, lift, slide, delay, tilt }
  const anchors = {};    // id -> Object3D for callouts
  const addPart = (obj, lift, opts = {}) => {
    board.add(obj);
    parts.push({ obj, base: obj.position.clone(), baseRot: obj.rotation.clone(), lift, slide: opts.slide || null, delay: opts.delay ?? 0, tilt: opts.tilt ?? 0 });
    return obj;
  };
  const anchor = (id, parent, x, y, z) => { const a = new THREE.Object3D(); a.position.set(x, y, z); parent.add(a); anchors[id] = a; };

  /* ── PCB ───────────────────────────────── */
  const pcb = new THREE.Group();
  const pcbMesh = new THREE.Mesh(new RoundedBoxGeometry(BW, 0.16, BD, 4, 0.08), M.mask);
  pcb.add(pcbMesh);
  const silk = new THREE.Mesh(new THREE.PlaneGeometry(BW, BD), new THREE.MeshStandardMaterial({ map: boardTexture(), transparent: true, roughness: 0.6, metalness: 0.2 }));
  silk.rotation.x = -Math.PI / 2; silk.position.y = 0.081; pcb.add(silk);
  addPart(pcb, 0);

  /* ── signal buses (glowing traces with travelling pulses) ── */
  const traceMat = (phase) => new THREE.ShaderMaterial({
    uniforms: {
      uP: { value: 0 }, uI: { value: 0.6 },
      uBase: { value: new THREE.Color(0x6b4420) },
      uHot: { value: new THREE.Color(COL.signal) },
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform float uP; uniform float uI; uniform vec3 uBase; uniform vec3 uHot; varying vec2 vUv;
      void main(){
        float d = uP - vUv.x;
        float head = exp(-pow(d * 16.0, 2.0));
        float tail = d > 0.0 ? exp(-d * 6.0) * 0.45 : 0.0;
        vec3 c = uBase + uHot * (head * 6.0 + tail * 1.4) * uI;
        gl_FragColor = vec4(c, 1.0);
      }`,
    userData: { phase },
  });
  const buses = [[], [], []];
  function bus(k, z0, xb, z1, xe) {
    for (let i = -1; i <= 1; i++) {
      const dz = i * 0.085;
      const sx = z1 < z0 ? dz : -dz;
      const pts = [
        new THREE.Vector3(-0.78, 0.09, z0 + dz),
        new THREE.Vector3(xb + sx, 0.09, z0 + dz),
        new THREE.Vector3(xb + sx + Math.abs(z1 - z0), 0.09, z1 + dz),
        new THREE.Vector3(xe, 0.09, z1 + dz),
      ];
      const path = new THREE.CurvePath();
      for (let p = 0; p < pts.length - 1; p++) if (pts[p].distanceTo(pts[p + 1]) > 1e-4) path.add(new THREE.LineCurve3(pts[p], pts[p + 1]));
      const mat = traceMat((i + 1) * 0.05);
      const mesh = new THREE.Mesh(new THREE.TubeGeometry(path, 80, 0.016, 5, false), mat);
      mesh.scale.y = 0.4;
      pcb.add(mesh);
      buses[k].push(mat);
    }
  }
  bus(0, -0.45, -0.1, -0.95, 0.88);  // → NFC1
  bus(1, 0.0, 0.5, 0.0, 3.35);       // → P1 soil probe
  bus(2, 0.45, -0.1, 0.95, 0.92);    // → DSP1 OLED

  /* ── U1: main module, shield, die ───────── */
  const modX = -1.7;
  const modBase = new THREE.Group();
  const mb = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 2.3), M.mask2); modBase.add(mb);
  const mTop = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 2.3), new THREE.MeshStandardMaterial({ map: moduleTexture(), transparent: true, roughness: 0.5, metalness: 0.3 }));
  mTop.rotation.x = -Math.PI / 2; mTop.position.y = 0.041; modBase.add(mTop);
  modBase.position.set(modX, 0.12, 0);
  anchor('ant', modBase, -0.5, 0.06, -0.92);
  addPart(modBase, 0.55, { delay: 0.05 });

  const die = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.07, 0.72), M.die);
  die.position.set(modX, 0.2, 0.3);
  // tiny gold bond pads around the die
  const padGeo = new THREE.BoxGeometry(0.05, 0.02, 0.05);
  const pads = new THREE.InstancedMesh(padGeo, M.gold, 40);
  const tmp = new THREE.Object3D(); let pi = 0;
  for (let s = 0; s < 4; s++) for (let j = 0; j < 10; j++) {
    const t = -0.3 + j * 0.0667;
    const [x, z] = [[t, -0.33], [t, 0.33], [-0.33, t], [0.33, t]][s];
    tmp.position.set(x, 0.04, z); tmp.updateMatrix(); pads.setMatrixAt(pi++, tmp.matrix);
  }
  die.add(pads);
  anchor('die', die, 0.36, 0.05, 0);
  addPart(die, 1.25, { delay: 0.1, tilt: 0.12 });

  const shield = new THREE.Group();
  const sh = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.22, 1.55, 3, 0.03), M.metal); shield.add(sh);
  const shTop = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.55), new THREE.MeshStandardMaterial({ map: shieldTexture(), transparent: true, roughness: 0.45, metalness: 0.6 }));
  shTop.rotation.x = -Math.PI / 2; shTop.position.y = 0.111; shield.add(shTop);
  shield.position.set(modX, 0.27, 0.3);
  anchor('shield', shield, 0.8, 0.11, -0.3);
  addPart(shield, 2.5, { delay: 0.15, tilt: -0.18 });

  /* ── J1: pin header ─────────────────────── */
  const header = new THREE.Group();
  const hb = new THREE.Mesh(new THREE.BoxGeometry(3.75, 0.24, 0.26), M.plastic); header.add(hb);
  const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.62, 0.06), M.gold, 15);
  for (let i = 0; i < 15; i++) { tmp.position.set(-1.75 + i * 0.25, 0.12, 0); tmp.updateMatrix(); pins.setMatrixAt(i, tmp.matrix); }
  header.add(pins);
  header.position.set(1.35, 0.2, 1.95);
  anchor('header', header, 1.9, 0.4, 0);
  addPart(header, 0.95, { delay: 0.2 });

  /* ── USB-C ──────────────────────────────── */
  const usb = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.24, 0.85, 3, 0.1), M.metal);
  usb.position.set(-3.28, 0.2, 1.25);
  anchor('usb', usb, -0.31, 0, 0);
  addPart(usb, 0.75, { delay: 0.12, slide: new THREE.Vector3(-0.6, 0, 0) });

  /* ── D1: status LED ─────────────────────── */
  const ledMat = new THREE.MeshStandardMaterial({ color: COL.signal, emissive: COL.signal, emissiveIntensity: 3, roughness: 0.3 });
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.14), ledMat);
  led.position.set(-0.35, 0.13, -1.8);
  const ledLight = new THREE.PointLight(COL.signal, 1.2, 2, 2); ledLight.position.y = 0.25; led.add(ledLight);
  anchor('led', led, -0.11, 0.05, 0);
  addPart(led, 1.6, { delay: 0.25 });

  /* ── SW1/SW2: tactile buttons ───────────── */
  for (const z of [-1.0, -0.3]) {
    const b = new THREE.Group();
    b.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.42), M.metal));
    const capM = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 20), M.plastic); capM.position.y = 0.11; b.add(capM);
    b.position.set(-3.0, 0.15, z);
    if (z === -1.0) anchor('sw', b, 0, 0.16, 0);
    addPart(b, 1.0, { delay: 0.18 });
  }

  /* ── X1: crystal oscillator — keeps time (ROTEE: expiry tracking) ── */
  const xtalMat = new THREE.MeshStandardMaterial({ color: COL.metal, roughness: 0.3, metalness: 1, emissive: COL.signal, emissiveIntensity: 0 });
  const xtal = new THREE.Group();
  xtal.add(new THREE.Mesh(new RoundedBoxGeometry(0.75, 0.3, 0.36, 4, 0.15), xtalMat));
  const xpad = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.04, 0.44), M.plastic); xpad.position.y = -0.15; xtal.add(xpad);
  xtal.position.set(-3.0, 0.26, 0.45);
  anchor('xtal', xtal, 0, 0.16, 0);
  addPart(xtal, 1.2, { delay: 0.15, tilt: 0.1 });

  /* ── SMD passives ───────────────────────── */
  const rnd = mulberry32(5);
  for (const [mat, n, lift] of [[M.cap, 26, 0.45], [M.res, 26, 0.7]]) {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 0.07, 0.09), mat, n);
    let c = 0, tries = 0;
    while (c < n && tries < 2000) {
      tries++;
      const x = -0.65 + rnd() * 1.4, z = -1.55 + rnd() * 3.1;
      // keep the bus corridors and the LED clear
      if (Math.abs(z) < 0.2 || Math.abs(z - 0.55) < 0.2 || Math.abs(z + 0.55) < 0.2) continue;
      if (z < -1.5) continue;
      tmp.position.set(x, 0.115, z); tmp.rotation.set(0, rnd() < 0.5 ? 0 : Math.PI / 2, 0); tmp.updateMatrix();
      im.setMatrixAt(c++, tmp.matrix);
    }
    im.count = c;
    const gp = new THREE.Group(); gp.add(im);
    addPart(gp, lift, { delay: 0.08 });
  }

  /* ── NFC1: coil module (Taska Zurah) ─────── */
  const coilMat = M.gold.clone();
  coilMat.emissive = new THREE.Color(COL.signal); coilMat.emissiveIntensity = 0;
  const nfc = new THREE.Group();
  const nb = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.06, 1.3), M.mask2); nfc.add(nb);
  {
    const pts = []; let w = 1.55, d = 1.1;
    for (let t = 0; t < 7; t++) {
      const hw = w / 2, hd = d / 2;
      pts.push(new THREE.Vector3(-hw, 0, -hd), new THREE.Vector3(hw, 0, -hd), new THREE.Vector3(hw, 0, hd), new THREE.Vector3(-hw + 0.07, 0, hd));
      w -= 0.14; d -= 0.14;
    }
    const path = new THREE.CurvePath();
    for (let i = 0; i < pts.length - 1; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    const coil = new THREE.Mesh(new THREE.TubeGeometry(path, 400, 0.018, 5, false), coilMat);
    coil.position.y = 0.04; coil.scale.y = 0.5; nfc.add(coil);
    const chip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.06, 0.28), M.die); chip.position.y = 0.06; nfc.add(chip);
    for (const [x, z] of [[-0.8, -0.58], [0.8, -0.58], [-0.8, 0.58], [0.8, 0.58]]) {
      const so = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.14, 10), M.gold); so.position.set(x, -0.08, z); nfc.add(so);
    }
  }
  // the student card that taps the coil, and the ripple it makes
  const tapCard = new THREE.Group();
  tapCard.add(new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.022, 0.54, 3, 0.01), new THREE.MeshStandardMaterial({ color: 0xe9e5dc, roughness: 0.6 })));
  const cardTex = new THREE.CanvasTexture(nfcCardCanvas()); cardTex.colorSpace = THREE.SRGBColorSpace; cardTex.anisotropy = 8;
  const cardFace = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.52), new THREE.MeshStandardMaterial({ map: cardTex, color: 0xcfcbc2, roughness: 0.55 }));
  cardFace.rotation.x = -Math.PI / 2; cardFace.position.y = 0.012; tapCard.add(cardFace);
  tapCard.visible = false; nfc.add(tapCard);
  const rippleMat = new THREE.MeshBasicMaterial({ color: COL.signal, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.34, 48), rippleMat);
  ripple.rotation.x = -Math.PI / 2; ripple.position.y = 0.09; nfc.add(ripple);
  anchor('nfcRead', nfc, -0.35, 0.1, -0.75);
  const TAPS = [['ID 0412', 'CHECKED IN', '08:02'], ['ID 0415', 'CHECKED IN', '08:05'], ['ID 0412', 'CHECKED OUT', '17:31']];
  let tapT = 0, tapN = 0, tapped = false;

  nfc.position.set(1.72, 0.2, -1.05);
  addPart(nfc, 1.4, { delay: 0.22, tilt: 0.1 });

  /* ── DSP1: OLED order screen (Halfday Cafe) ─ */
  const dsp = new THREE.Group();
  dsp.add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 1.05), M.mask2));
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.05, 0.8), M.die); glass.position.y = 0.05; dsp.add(glass);
  const oled = oledCanvas();
  const oledTex = new THREE.CanvasTexture(oled); oledTex.colorSpace = THREE.SRGBColorSpace;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.7), new THREE.MeshBasicMaterial({ map: oledTex, toneMapped: false, color: 0xbdbdbd }));
  screen.rotation.x = -Math.PI / 2; screen.position.y = 0.077; dsp.add(screen);
  dsp.position.set(1.72, 0.17, 1.05);
  addPart(dsp, 1.05, { delay: 0.2, tilt: -0.08 });

  /* ── P1: capacitive soil probe (AgroEzuran) ── */
  const probe = new THREE.Group();
  const conn = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.9), M.plastic); conn.position.set(3.32, 0.2, 0); board.add(conn);
  {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 1.0), M.mask2); base.position.set(3.95, 0.12, 0); probe.add(base);
    const ic = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.26), M.die); ic.position.set(3.8, 0.17, 0.22); probe.add(ic);
    // ESP32-CAM: small board + lens, for the plant-disease classifier
    const camB = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.06, 0.36), M.mask); camB.position.set(4.12, 0.18, -0.24); probe.add(camB);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.16, 24), M.plastic); lens.position.set(4.12, 0.29, -0.24); probe.add(lens);
    const glassL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.01, 24), new THREE.MeshStandardMaterial({ color: 0x1a2a3a, roughness: 0.05, metalness: 0.9 }));
    glassL.position.set(4.12, 0.375, -0.24); probe.add(glassL);
  }
  // leaf under inspection: scan cone from the lens, sweeping scan line, detection box
  const leafRig = new THREE.Group();
  leafRig.position.set(4.12, 0.38, -0.24);
  {
    const s = new THREE.Shape();
    s.moveTo(0, -0.5); s.bezierCurveTo(0.36, -0.3, 0.36, 0.25, 0, 0.55); s.bezierCurveTo(-0.36, 0.25, -0.36, -0.3, 0, -0.5);
    const lg = new THREE.ShapeGeometry(s, 24);
    const pos = lg.attributes.position, uv = lg.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 0.36) / 0.72, (pos.getY(i) + 0.5) / 1.05);
    const leafTex = new THREE.CanvasTexture(leafCanvas()); leafTex.colorSpace = THREE.SRGBColorSpace;
    var leaf = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ map: leafTex, roughness: 0.75, side: THREE.DoubleSide }));
    leaf.position.set(0, 1.05, 0); leaf.rotation.set(-0.75, 0.35, 0.1);
    leafRig.add(leaf);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.3, 8), new THREE.MeshStandardMaterial({ color: 0x3d5e2a }));
    stem.position.set(0, -0.62, 0); stem.rotation.x = 0.1; leaf.add(stem);
    // scan cone from lens up to the leaf
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.95, 4, 1, true), new THREE.MeshBasicMaterial({ color: COL.signal, transparent: true, opacity: 0.05, side: THREE.DoubleSide, depthWrite: false }));
    cone.rotation.x = Math.PI; cone.rotation.y = Math.PI / 4; cone.position.y = 0.5; leafRig.add(cone);
    const coneEdges = new THREE.LineSegments(new THREE.EdgesGeometry(cone.geometry), new THREE.LineBasicMaterial({ color: COL.signal, transparent: true, opacity: 0.45 }));
    coneEdges.rotation.copy(cone.rotation); coneEdges.position.copy(cone.position); leafRig.add(coneEdges);
  }
  // detection box around the lesions (leaf-local coords) and the scan line
  const boxMat = new THREE.LineBasicMaterial({ color: COL.signal, transparent: true, opacity: 0 });
  const bx = 0.13, by = 0.21, bw = 0.15, bh = 0.13;
  const detBox = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(bx - bw, by - bh, 0.01), new THREE.Vector3(bx + bw, by - bh, 0.01), new THREE.Vector3(bx + bw, by + bh, 0.01), new THREE.Vector3(bx - bw, by + bh, 0.01),
  ]), boxMat);
  leaf.add(detBox);
  const scanMat = new THREE.MeshBasicMaterial({ color: COL.signal, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  const scanLine = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.012), scanMat);
  scanLine.position.z = 0.012; leaf.add(scanLine);
  leafRig.scale.setScalar(0.001); leafRig.visible = false;
  probe.add(leafRig);
  const SCANS = [['BLIGHT', 94], ['LEAF SPOT', 89], ['BLIGHT', 97]];
  let scanT = 0, scanN = 0, scanDone = false;
  {
    for (const z of [-0.28, 0.28]) {
      const prong = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 0.26), M.mask2); prong.position.set(5.4, 0.12, z); probe.add(prong);
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0, 0.13, 0.3, 4), M.mask2);
      tip.rotation.z = -Math.PI / 2; tip.rotation.x = Math.PI / 4; tip.scale.set(1, 1, 0.3);
      tip.position.set(6.55, 0.12, z); probe.add(tip);
      const strip = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.01, 0.06), M.gold); strip.position.set(5.35, 0.155, z); probe.add(strip);
    }
  }
  anchor('probe', probe, 5.6, 0.2, -0.3);
  addPart(probe, 0.2, { delay: 0.2, slide: new THREE.Vector3(1.1, 0, 0) });

  /* ── PRN1: receipt printer (Halfday Cafe), on a ribbon cable off the back edge ── */
  const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.015, 0.78), new THREE.MeshStandardMaterial({ color: 0x4a4740, roughness: 0.7 }));
  ribbon.position.set(1.7, 0.1, -2.46); board.add(ribbon);
  const printer = new THREE.Group();
  printer.add(new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.5, 0.9, 4, 0.08), new THREE.MeshStandardMaterial({ color: 0x1d1e1c, roughness: 0.55, metalness: 0.1 })));
  const slot = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.02, 0.07), M.die); slot.position.set(0, 0.255, -0.2); printer.add(slot);
  const prLedMat = new THREE.MeshStandardMaterial({ color: COL.signal, emissive: COL.signal, emissiveIntensity: 1 });
  const prLed = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.09), prLedMat); prLed.position.set(0.52, 0.26, 0.28); printer.add(prLed);
  const rTex = new THREE.CanvasTexture(receiptCanvas()); rTex.colorSpace = THREE.SRGBColorSpace;
  const paperGeo = new THREE.PlaneGeometry(0.86, 1.34); paperGeo.translate(0, 0.67, 0);
  const paper = new THREE.Mesh(paperGeo, new THREE.MeshStandardMaterial({ map: rTex, color: 0x9d998f, roughness: 0.95, side: THREE.DoubleSide }));
  paper.position.set(0, 0.26, -0.2); paper.rotation.x = -0.28; printer.add(paper);
  printer.position.set(1.7, 0.2, -3.25);
  anchor('printer', printer, 0, 0.3, 0);
  addPart(printer, 0.6, { delay: 0.2, slide: new THREE.Vector3(0, 0, -0.5) });
  let printT = 0;


  /* ── post-processing ─────────────────────── */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0.45, 0.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  /* ════════════════════════════════════════
     SCROLL CHOREOGRAPHY
     Each section has a camera/board state. While the next section
     scrolls into view we blend toward its state.
     ════════════════════════════════════════ */
  let mobile = false;
  const STATE = {
    // f = focus per part: [NFC1, P1 probe, DSP1 screen, X1 crystal, PRN1 printer]
    hero:    { c: [4.0, 9.0, 13.5],  t: [-3.0, -0.2, 0.6],  ry: -0.42, ex: 0,    lb: 0, f: [0.6, 0.6, 0.6, 0.3, 0.6], spin: 0 },
    build:   { c: [10.9, 9.0, 9.1],  t: [0.8, 0.4, -1.5],  ry: 0.12,  ex: 1,    lb: 1, f: [0.3, 0.3, 0.3, 0.3, 0.3], spin: 0 },
    xp:      { c: [-3.8, 5.4, 5.5],  t: [-3.3, 0.0, 0.65], ry: 0,     ex: 0.3,  lb: 0, f: [1.2, 1.2, 1.2, 0.3, 0.3], spin: 0 },
    // inside U1: the camera dives onto the shield and orbits it, one angle per Lam Soon system
    u1a:     { c: [-2.9, 3.3, 3.5],  t: [-2.55, 0.25, 0.45], ry: 0,   ex: 0,    lb: 0, f: [0.2, 0.2, 0.2, 0.2, 0.2], spin: 0 },
    u1b:     { c: [-1.2, 3.0, 3.7],  t: [-2.45, 0.25, 0.55], ry: 0,   ex: 0,    lb: 0, f: [0.2, 0.2, 0.2, 0.2, 0.2], spin: 0 },
    u1c:     { c: [-3.6, 2.7, 2.6],  t: [-2.6, 0.25, 0.35],  ry: 0,   ex: 0,    lb: 0, f: [0.2, 0.2, 0.2, 0.2, 0.2], spin: 0 },
    u1d:     { c: [-1.6, 3.9, 2.9],  t: [-2.5, 0.25, 0.4],   ry: 0,   ex: 0,    lb: 0, f: [0.2, 0.2, 0.2, 0.2, 0.2], spin: 0 },
    u1e:     { c: [-2.7, 4.6, 3.3],  t: [-2.55, 0.25, 0.45], ry: 0,   ex: 0.15, lb: 0, f: [0.2, 0.2, 0.2, 0.2, 0.2], spin: 0 },
    probe:   { c: [2.6, 6.2, 6.2],   t: [3.1, 0.55, 0.0],   ry: 0,     ex: 0,    lb: 0, f: [0.2, 1.8, 0.2, 0.2, 0.2], spin: 0 },
    xtal:    { c: [-5.3, 5.0, 5.6],  t: [-4.8, 0.0, 0.7], ry: 0,     ex: 0,    lb: 0, f: [0.2, 0.2, 0.2, 1.8, 0.2], spin: 0 },
    nfc:     { c: [0.2, 4.1, 2.4],   t: [0.5, 0.35, -1.0],  ry: 0,     ex: 0,    lb: 0, f: [1.8, 0.2, 0.2, 0.2, 0.2], spin: 0 },
    printer: { c: [0.2, 3.0, 0.2],    t: [0.7, 0.7, -3.1],  ry: 0,     ex: 0,    lb: 0, f: [0.2, 0.2, 0.2, 0.2, 1.8], spin: 0 },
    oled:    { c: [-0.4, 5.6, 5.6],  t: [0.1, 0.0, 0.7],   ry: 0,     ex: 0,    lb: 0, f: [0.2, 0.2, 1.8, 0.2, 0.2], spin: 0 },
    record:  { c: [0.5, 15, 7],      t: [0.5, 0.0, 0.0],   ry: 0.0,   ex: 0.25, lb: 0, f: [0.5, 0.5, 0.5, 0.5, 0.5], spin: 0 },
    contact: { c: [0.0, 6.0, 9.5],   t: [1.0, -0.6, 0.0],  ry: 0,     ex: 0,    lb: 0, f: [1, 1, 1, 0.6, 1],       spin: 1 },
  };
  const STATE_M = {
    hero:  { c: [1.5, 12.5, 14], t: [0.8, -1.0, -5.6] },
    build: { c: [9, 12, 12],    t: [0.8, 0.9, 0.0] },
    xp:    { c: [-1.7, 7.0, 7.9],  t: [-1.7, 0.0, 1.9] },
    u1a:   { c: [-1.7, 4.3, 4.4],  t: [-1.7, 0.2, 1.45] },
    u1b:   { c: [-0.9, 4.1, 4.5],  t: [-1.6, 0.2, 1.5] },
    u1c:   { c: [-2.5, 4.0, 4.3],  t: [-1.8, 0.2, 1.45] },
    u1d:   { c: [-1.3, 4.6, 4.2],  t: [-1.7, 0.2, 1.4] },
    u1e:   { c: [-1.9, 5.0, 4.6],  t: [-1.7, 0.2, 1.5] },
    probe: { c: [5.0, 8.5, 8.3],   t: [5.0, 0.0, 1.8] },
    xtal:  { c: [-3.0, 5.6, 6.6],  t: [-3.0, 0.0, 1.9] },
    nfc:   { c: [1.72, 7.0, 6.5],  t: [1.72, 0.0, 0.55] },
    oled:  { c: [1.72, 7.0, 8.6],  t: [1.72, 0.0, 2.65] },
    printer: { c: [1.7, 6.2, 3.4], t: [1.7, 0.0, -1.6] },
    record:  { c: [0.5, 18, 8], t: [0.5, 0, 0] },
    contact: { c: [0.0, 9, 13], t: [1.0, -2.6, -2.0] },
  };
  const stateFor = (name) => (mobile ? { ...STATE[name], ...STATE_M[name] } : STATE[name]);

  const secs = [...document.querySelectorAll('[data-state]')];
  let tops = [];
  const measure = () => { tops = secs.map((s) => s.getBoundingClientRect().top + scrollY); };

  const blend = (a, b, t) => ({
    c: a.c.map((v, i) => lerp(v, b.c[i], t)),
    t: a.t.map((v, i) => lerp(v, b.t[i], t)),
    f: a.f.map((v, i) => lerp(v, b.f[i], t)),
    ry: lerp(a.ry, b.ry, t), ex: lerp(a.ex, b.ex, t), lb: lerp(a.lb, b.lb, t), spin: lerp(a.spin, b.spin, t),
  });
  function targetAt(y) {
    const vh = innerHeight;
    for (let i = 0; i < secs.length - 1; i++) {
      const s = tops[i + 1] - vh, e = tops[i + 1];
      if (y < s) return stateFor(secs[i].dataset.state);
      if (y < e) return blend(stateFor(secs[i].dataset.state), stateFor(secs[i + 1].dataset.state), smooth((y - s) / (e - s)));
    }
    return stateFor(secs[secs.length - 1].dataset.state);
  }

  // labels fade out once the build section is mostly scrolled past
  const cur = JSON.parse(JSON.stringify(stateFor('hero')));

  /* ── callouts ───────────────────────────── */
  const coWrap = document.getElementById('callouts');
  const SVGNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('class', 'co-svg');
  coWrap.appendChild(svg);
  const coEls = CALLOUTS.map((c) => {
    const el = document.createElement('div');
    el.className = 'co';
    el.innerHTML = `<div class="co-box"><span class="mono">${c.tag}</span><span>${c.text}</span></div>`;
    coWrap.appendChild(el);
    const line = document.createElementNS(SVGNS, 'polyline'); svg.appendChild(line);
    const dot = document.createElementNS(SVGNS, 'circle'); dot.setAttribute('r', '5'); svg.appendChild(dot);
    return { el, a: anchors[c.id], line, dot, ax: 0, ay: 0, sy: -1, bh: 0 };
  });
  const v3 = new THREE.Vector3();

  /* ── live readouts floating over project parts (simulated values, labelled as such) ── */
  const readouts = [];
  function makeReadout(anchorId, fi, title, rows, init, tick) {
    const el = document.createElement('div');
    el.className = 'readout';
    el.innerHTML = `<p class="mono">${title} <i class="led"></i></p><dl>${rows.map((r, i) => `<dt class="mono">${r}</dt><dd>${init[i]}</dd>`).join('')}</dl><p class="mono ro-note">Simulated</p>`;
    document.body.appendChild(el);
    const r = { el, anchorId, fi, dd: [...el.querySelectorAll('dd')], tick, t: 0 };
    readouts.push(r);
    return r;
  }

  // Taska: updated by the tap animation, not on a timer
  const nfcRO = makeReadout('nfcRead', 0, 'NFC1 · check-in', ['Card', 'Status', 'Parent'], ['ID 0412', 'WAITING', '—'], () => {});


  // AgroEzuran: irrigate only when the soil is dry AND rain isn't coming
  const farm = { soil: 41.8, rain: 30 };
  const probeRO = makeReadout('probe', 1, 'P1 · field node', ['Soil', 'Rain chance', 'Pump', 'Leaf scan'], ['41.8%', '30%', 'IDLE', 'SCANNING…'], (dd) => {
    farm.soil = Math.max(30, Math.min(60, farm.soil + (Math.random() - 0.62) * 1.4));
    farm.rain = Math.max(0, Math.min(95, Math.round(farm.rain + (Math.random() - 0.5) * 18)));
    let pump = 'IDLE';
    if (farm.soil < 38) pump = farm.rain >= 60 ? 'HOLD · RAIN' : 'ON';
    if (pump === 'ON') farm.soil += 2.2;
    dd[0].textContent = `${farm.soil.toFixed(1)}%`;
    dd[1].textContent = `${farm.rain}%`;
    dd[2].textContent = pump;
    dd[2].classList.toggle('sig', pump === 'ON');
  });

  // ROTEE: first-expired-first-out — the oldest batch goes out first
  const BATCHES = ['B-0412 · CROISSANT', 'B-0415 · SOURDOUGH', 'B-0418 · BUN', 'B-0421 · DANISH'];
  const bake = { i: 0, hrs: 30 };
  makeReadout('xtal', 3, 'X1 · FEFO queue', ['Next out', 'Expires in', 'Action'], ['B-0412', '30h', 'SELL FIRST'], (dd) => {
    bake.hrs -= 3;
    if (bake.hrs < 0) { bake.i = (bake.i + 1) % BATCHES.length; bake.hrs = 30; }
    const action = bake.hrs > 12 ? 'SELL FIRST' : bake.hrs > 3 ? 'MARK DOWN' : 'DONATE';
    dd[0].textContent = BATCHES[bake.i].split(' · ')[0];
    dd[1].textContent = `${bake.hrs}h`;
    dd[2].textContent = action;
    dd[2].classList.toggle('sig', action !== 'SELL FIRST');
  });

  /* ── input ──────────────────────────────── */
  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; }, { passive: true });

  function resize() {
    const w = innerWidth, h = innerHeight;
    mobile = w < 860;
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloom.resolution.set(w / 2, h / 2);
    camera.aspect = w / h;
    camera.fov = mobile ? 40 : 32;
    camera.updateProjectionMatrix();
    measure();
  }
  addEventListener('resize', resize);
  addEventListener('load', measure);
  resize();

  /* ── loop ───────────────────────────────── */
  const clock = new THREE.Clock();
  let oledN = 0, oledT = 0;
  const lookAt = new THREE.Vector3();

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    const tgt = targetAt(scrollY);
    const k = REDUCE ? 1 : 1 - Math.exp(-dt * 4.5);
    for (let i = 0; i < 3; i++) { cur.c[i] = lerp(cur.c[i], tgt.c[i], k); cur.t[i] = lerp(cur.t[i], tgt.t[i], k); }
    for (let i = 0; i < cur.f.length; i++) cur.f[i] = lerp(cur.f[i], tgt.f[i], k);
    cur.ry = lerp(cur.ry, tgt.ry, k); cur.ex = lerp(cur.ex, tgt.ex, k); cur.lb = lerp(cur.lb, tgt.lb, k); cur.spin = lerp(cur.spin, tgt.spin, k);

    mouse.sx = lerp(mouse.sx, mouse.x, 0.06); mouse.sy = lerp(mouse.sy, mouse.y, 0.06);
    const heroish = Math.max(0, 1 - scrollY / innerHeight);
    const motion = REDUCE ? 0 : 1;

    // board pose
    board.rotation.y = cur.ry + mouse.sx * 0.35 * heroish * motion + cur.spin * Math.sin(t * 0.25) * 0.25 * motion;
    board.rotation.x = mouse.sy * 0.12 * heroish * motion;
    board.position.y = Math.sin(t * 0.8) * 0.06 * motion;

    // explode
    for (const p of parts) {
      const e = smooth(cur.ex * 1.3 - p.delay);
      p.obj.position.copy(p.base);
      p.obj.position.y += p.lift * e;
      if (p.slide) p.obj.position.addScaledVector(p.slide, e);
      p.obj.rotation.set(p.baseRot.x + p.tilt * e, p.baseRot.y, p.baseRot.z + p.tilt * 0.5 * e);
    }

    // pulses
    buses.forEach((mats, bi) => mats.forEach((m, li) => {
      m.uniforms.uP.value = ((t * 0.42 + bi * 0.31 + li * 0.07) % 1.4) - 0.2;
      m.uniforms.uI.value = motion ? cur.f[bi] : 0.4;
    }));

    // LED blink
    const on = REDUCE || Math.floor(t * 1.1) % 2 === 0;
    ledMat.emissiveIntensity = on ? 4 : 0.5;
    ledLight.intensity = on ? 1.2 : 0.1;

    // OLED: a Dapur Kayu Mak order is paid by DuitNow QR, shows DIBAYAR, next order
    oledT += dt;
    const phase = oledT / 2.4;
    if (phase > 1.5) { oledT = 0; oledN++; }
    drawOLED(oled, oledN, REDUCE ? 1 : phase);
    oledTex.needsUpdate = true;

    // camera
    camera.position.set(cur.c[0], cur.c[1], cur.c[2]);
    lookAt.set(cur.t[0], cur.t[1], cur.t[2]);
    camera.lookAt(lookAt);

    // callouts
    if (!mobile) {
      const w = innerWidth, h = innerHeight;
      board.updateMatrixWorld();
      const vis = smooth((cur.lb - 0.55) / 0.4);
      coWrap.style.opacity = vis.toFixed(3);
      if (vis > 0.001) {
        const gut = Math.min(56, Math.max(16, w * 0.04));
        const colX = w - gut - 300;
        // project anchors, then stack the boxes in one column, ordered by anchor height
        coEls.forEach((it) => {
          it.a.getWorldPosition(v3); v3.project(camera);
          it.ax = (v3.x * 0.5 + 0.5) * w; it.ay = (-v3.y * 0.5 + 0.5) * h;
          it.bh = it.el.offsetHeight;
        });
        const order = [...coEls].sort((p, q) => p.ay - q.ay);
        const gap = 14;
        let below = order.reduce((s, it) => s + it.bh + gap, 0);
        let yPrev = 84;
        order.forEach((it) => {
          below -= it.bh + gap;
          let y = Math.max(yPrev, it.ay - it.bh / 2);
          y = Math.min(y, h - 24 - it.bh - below);   // leave room for the boxes still to come
          it.sy = it.sy < 0 ? y : lerp(it.sy, y, 0.25);
          yPrev = it.sy + it.bh + gap;
          const my = it.sy + it.bh / 2;
          it.el.style.transform = `translate(${colX.toFixed(1)}px, ${it.sy.toFixed(1)}px)`;
          it.line.setAttribute('points', `${it.ax.toFixed(1)},${it.ay.toFixed(1)} ${(colX - 36).toFixed(1)},${my.toFixed(1)} ${colX.toFixed(1)},${my.toFixed(1)}`);
          it.dot.setAttribute('cx', it.ax.toFixed(1)); it.dot.setAttribute('cy', it.ay.toFixed(1));
        });
      }
    }

    // crystal glows when ROTEE is in focus
    xtalMat.emissiveIntensity = Math.max(0, cur.f[3] - 0.4) * (0.5 + 0.35 * Math.sin(t * 3) * motion);

    // receipt printer: prints an order, holds, tears off, repeats
    printT += dt * (0.6 + Math.min(1, cur.f[4]) * 0.6);
    if (printT > 5) printT = 0;
    const pp = REDUCE ? 1 : smooth(printT / 3);
    paper.scale.y = Math.max(0.001, pp);
    rTex.repeat.set(1, Math.max(0.001, pp)); rTex.offset.set(0, 1 - pp);
    prLedMat.emissiveIntensity = (printT < 3 && !REDUCE) ? (Math.floor(t * 6) % 2 ? 3 : 0.4) : 1.2;

    // Taska: the card drops onto the coil, the coil flashes, the check-in is logged
    const nfcFocus = smooth((cur.f[0] - 0.9) / 0.6);
    tapCard.visible = nfcFocus > 0.01;
    if (tapCard.visible) {
      if (!REDUCE) tapT += dt;
      const c = tapT % 3.2;
      const down = c < 0.7 ? smooth(c / 0.7) : c < 1.6 ? 1 : c < 2.3 ? 1 - smooth((c - 1.6) / 0.7) : 0;
      tapCard.position.set(0.05, 0.12 + (1 - down) * 0.75, 0.05);
      tapCard.rotation.set((1 - down) * -0.35, 0.15, (1 - down) * 0.12);
      tapCard.scale.setScalar(Math.max(0.001, nfcFocus));
      const on = !REDUCE && c >= 0.7 && c < 1.6;
      if (on && !tapped) {
        tapped = true;
        const tp = TAPS[tapN++ % TAPS.length];
        nfcRO.dd[0].textContent = tp[0];
        nfcRO.dd[1].textContent = tp[1];
        nfcRO.dd[2].textContent = `NOTIFIED ${tp[2]}`;
        nfcRO.dd[1].classList.add('sig');
      }
      if (!on) tapped = false;
      const rp = on ? (c - 0.7) / 0.9 : 0;
      ripple.scale.setScalar(1 + rp * 2.2);
      rippleMat.opacity = on ? (1 - rp) * 0.9 : 0;
      coilMat.emissiveIntensity = on ? 1.6 * (1 - rp * 0.6) : 0;
    } else { coilMat.emissiveIntensity = 0; rippleMat.opacity = 0; }

    // AgroEzuran: the camera scans a leaf, then boxes the diseased patch
    const leafFocus = smooth((cur.f[1] - 0.9) / 0.6);
    leafRig.visible = leafFocus > 0.01;
    if (leafRig.visible) {
      leafRig.scale.setScalar(Math.max(0.001, leafFocus));
      leaf.position.y = 1.05 + Math.sin(t * 1.3) * 0.03 * motion;
      if (!REDUCE) scanT += dt;
      const c = scanT % 3.4;
      const sweeping = !REDUCE && c < 1.6;
      scanLine.visible = sweeping;
      scanLine.position.y = -0.48 + (c / 1.6) * 1.0;
      boxMat.opacity = sweeping ? 0 : 0.65 + 0.35 * Math.sin(t * 8) * motion;
      if (!sweeping && !scanDone) {
        scanDone = true;
        const sc = SCANS[scanN++ % SCANS.length];
        probeRO.dd[3].textContent = `${sc[0]} ${sc[1]}%`;
        probeRO.dd[3].classList.add('sig');
      }
      if (sweeping && scanDone) {
        scanDone = false;
        probeRO.dd[3].textContent = 'SCANNING…';
        probeRO.dd[3].classList.remove('sig');
      }
    }

    // floating readouts
    for (const r of readouts) {
      const vis = smooth((cur.f[r.fi] - 1.0) / 0.6);
      r.el.style.opacity = vis.toFixed(3);
      if (vis <= 0.001) continue;
      anchors[r.anchorId].getWorldPosition(v3); v3.project(camera);
      const x = (v3.x * 0.5 + 0.5) * innerWidth, y = (-v3.y * 0.5 + 0.5) * innerHeight;
      r.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, calc(-100% - 18px))`;
      r.t += dt;
      if (r.t > 1.5 && !REDUCE) { r.t = 0; r.tick(r.dd); }
    }

    composer.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

/* ════════════════════════════════════════════════════════════
   PAGE INTERACTIONS (no WebGL needed)
   ════════════════════════════════════════════════════════════ */
function onVisible(el, cb, threshold = 0.35) {
  if (!el) return;
  if (!('IntersectionObserver' in window)) { cb(); return; }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => { if (e.isIntersecting) { cb(); io.disconnect(); } });
  }, { threshold });
  io.observe(el);
}

// Experience: numbers count up the first time the card is seen.
function initCounters() {
  document.querySelectorAll('[data-count]').forEach((el) => {
    const target = Number(el.dataset.count);
    const suffix = el.dataset.suffix || '';
    if (REDUCE) return;
    el.textContent = '0' + suffix;
    onVisible(el, () => {
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min(1, (now - t0) / 900);
        el.textContent = String(Math.round(target * (1 - Math.pow(1 - p, 3)))) + suffix;
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, 0.6);
  });
}

// Experience: accessible tabs (click, arrow keys, Home/End).
function initTabs() {
  document.querySelectorAll('[data-tabs]').forEach((box) => {
    const tabs = [...box.querySelectorAll('[role="tab"]')];
    const select = (tab, focus) => {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute('aria-selected', String(on));
        t.tabIndex = on ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
      });
      if (focus) tab.focus();
    };
    tabs.forEach((t, i) => {
      t.addEventListener('click', () => select(t));
      t.addEventListener('keydown', (e) => {
        const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (k === undefined) return;
        e.preventDefault();
        select(tabs[(k + tabs.length) % tabs.length], true);
      });
    });
  });
}

// Archive: tap a chip to open it (hover opens it on desktop via CSS).
function initChips() {
  const chips = [...document.querySelectorAll('button.ic')];
  chips.forEach((c) => c.addEventListener('click', () => {
    const open = c.getAttribute('aria-expanded') !== 'true';
    chips.forEach((o) => o.setAttribute('aria-expanded', 'false'));
    c.setAttribute('aria-expanded', String(open));
  }));
}

// Journey: the line fills as you scroll, each dot lights when you pass it, and entries slide in once.
function initJourney() {
  const list = document.getElementById('journey');
  if (!list) return;
  const items = [...list.querySelectorAll('.jr-item')];
  if (!REDUCE) list.classList.add('anim');
  let raf = 0;
  const update = () => {
    raf = 0;
    const mark = innerHeight * 0.62;
    const r = list.getBoundingClientRect();
    list.style.setProperty('--p', Math.min(1, Math.max(0, (mark - r.top) / r.height)).toFixed(4));
    for (const it of items) {
      const top = it.getBoundingClientRect().top;
      it.classList.toggle('on', top < mark);
      if (top < innerHeight * 0.9) it.classList.add('seen');
    }
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(update); };
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick);
  update();
}

// Logbook: an oscilloscope trace that draws itself as you scroll.
function initLogLogos() {
  document.querySelectorAll('#logList li[data-logo]').forEach((li) => {
    const plate = document.createElement('span');
    plate.className = 'plate plate-xs';
    plate.setAttribute('aria-hidden', 'true');
    const img = document.createElement('img');
    img.src = li.dataset.logo; img.alt = '';
    if (li.dataset.crop === 'top') img.className = 'crop-top';
    plate.appendChild(img);
    li.children[1].prepend(plate);
  });
}

function initScope() {
  const list = document.getElementById('logList');
  const svg = document.getElementById('scopeSvg');
  const marksEl = document.getElementById('scopeMarks');
  const read = document.getElementById('scopeRead');
  if (!list || !svg || !marksEl || !read) return;

  const items = [...list.children].reverse().map((li) => {
    const strong = li.querySelector('strong').textContent.trim();
    return {
      year: li.children[0].textContent.trim(),
      title: strong.replace(/\.$/, ''),
      detail: li.children[1].textContent.replace(strong, '').trim(),
      kind: li.dataset.kind,
      short: li.dataset.short || li.dataset.kind,
      logo: li.dataset.logo || '',
      crop: li.dataset.crop || '',
    };
  });
  const HEIGHT = { Gold: 142, Experience: 122, Hackathon: 104, Leadership: 86, Education: 70, Community: 60 };
  const W = 1000, H = 220, BASE = 186;
  const xs = items.map((_, i) => 70 + i * (860 / (items.length - 1)));

  let d = `M0 ${BASE}`;
  xs.forEach((x, i) => {
    const h = HEIGHT[items[i].kind] || 70;
    const from = i ? xs[i - 1] + 30 : 0;
    for (let k = from + 10, s = 1; k < x - 30; k += 10, s = -s) d += ` L${k} ${BASE + s * 2.5}`;
    d += ` L${x - 30} ${BASE} L${x - 12} ${BASE + 9} L${x} ${BASE - h} L${x + 12} ${BASE + 13} L${x + 30} ${BASE}`;
  });
  for (let k = xs[xs.length - 1] + 40, s = 1; k < W; k += 10, s = -s) d += ` L${k} ${BASE + s * 2.5}`;
  d += ` L${W} ${BASE}`;

  const NS = 'http://www.w3.org/2000/svg';
  const ghost = document.createElementNS(NS, 'path'); ghost.setAttribute('d', d); ghost.setAttribute('class', 'ghost');
  const trace = document.createElementNS(NS, 'path'); trace.setAttribute('d', d); trace.setAttribute('class', 'trace');
  svg.append(ghost, trace);
  const len = trace.getTotalLength();
  trace.style.strokeDasharray = `${len}`;

  const head = document.createElement('div'); head.className = 'scope-head'; marksEl.appendChild(head);
  const marks = xs.map((x, i) => {
    const m = document.createElement('span');
    m.className = 'scope-mark';
    m.style.left = `${x / W * 100}%`;
    m.style.top = `${(BASE - (HEIGHT[items[i].kind] || 70)) / H * 100}%`;
    const lbl = document.createElement('span');
    lbl.className = 'scope-lbl';
    lbl.textContent = items[i].short;
    m.appendChild(lbl);
    marksEl.appendChild(m);
    // the year only where it changes, so the axis doesn't repeat "2026" four times
    if (!i || items[i - 1].year !== items[i].year) {
      const y = document.createElement('span'); y.className = 'scope-yr'; y.style.left = m.style.left; y.textContent = items[i].year;
      marksEl.appendChild(y);
    }
    return m;
  });

  const [rYear, rTitle, rDetail] = ['.scope-year', '.scope-title', '.scope-detail'].map((s) => read.querySelector(s));
  const rLogo = read.querySelector('.scope-logo');
  const rLogoImg = rLogo && rLogo.querySelector('img');
  let active = -1, hover = -1, shown = -2;
  function show(i) {
    if (i === shown) return;
    shown = i;
    marks.forEach((m, k) => m.classList.toggle('on', k === i));
    if (rLogo) { const it = items[i]; rLogo.hidden = !(it && it.logo); if (it && it.logo) { rLogoImg.src = it.logo; rLogoImg.className = it.crop === 'top' ? 'crop-top' : ''; } }
    if (i < 0) { rYear.textContent = 'Signal idle'; rTitle.textContent = 'Scroll to scan'; rDetail.textContent = 'Each spike is a milestone. Hover one to read it; gold awards spike highest.'; return; }
    const it = items[i];
    rYear.textContent = `${it.year} · ${it.kind}`;
    rTitle.textContent = it.title;
    rDetail.textContent = it.detail;
  }

  document.querySelector('.sheet')?.classList.add('has-scope');
  const screen = svg.parentElement;
  // anywhere on the screen snaps to the nearest spike, so nobody has to aim for a dot
  const nearest = (clientX) => {
    const r = screen.getBoundingClientRect();
    const x = (clientX - r.left) / r.width * W;
    let best = 0;
    xs.forEach((v, i) => { if (Math.abs(v - x) < Math.abs(xs[best] - x)) best = i; });
    return best;
  };
  screen.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') { hover = nearest(e.clientX); show(hover); } });
  screen.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { hover = -1; show(active); } });
  screen.addEventListener('click', (e) => { hover = nearest(e.clientX); show(hover); });
  function update() {
    const r = screen.getBoundingClientRect();
    const p = REDUCE ? 1 : clamp01((innerHeight * 0.9 - r.top) / (innerHeight * 0.55));
    trace.style.strokeDashoffset = `${len * (1 - p)}`;
    head.style.left = `${p * 100}%`;
    head.style.opacity = p > 0 && p < 1 ? '1' : '0';
    active = -1;
    xs.forEach((x, i) => { const lit = x / W <= p + 0.001; marks[i].classList.toggle('lit', lit); if (lit) active = i; });
    if (hover < 0) show(active);
  }
  addEventListener('scroll', update, { passive: true });
  addEventListener('resize', update);
  update();
}

// §06 Stack: every tool sits on a globe that spins, clustered by capability. Pick a project or a capability and
// the globe turns to face those tools, lights them and routes packets between them.
const DEVICON = 'https://cdn.jsdelivr.net/npm/devicon@2.16.0/icons/';
// [name, devicon path ('' = text badge), capabilities, projects, 'inv' for dark logos]
const TOOLS = [
  ['ESP32', 'assets/logos/tools/espressif.svg', 'iot', 'agro taska'],
  ['TensorFlow Lite', 'tensorflow/tensorflow-original', 'ml', 'agro'],
  ['MobileNetV2', '', 'ml', 'agro'],
  ['NFC', 'assets/logos/tools/nfc.svg', 'nfc', 'taska'],
  ['Roboflow', 'assets/logos/tools/roboflow.svg', 'cv', 'draft'],
  ['Object detection', '', 'cv', 'draft'],
  ['REST APIs', '', 'api', 'lamsoon agro'],
  ['Cloudflare Workers', 'cloudflareworkers/cloudflareworkers-original', 'fn', 'lamsoon dapur'],
  ['Cloud Functions', 'googlecloud/googlecloud-original', 'fn', ''],
  ['PostgreSQL', 'postgresql/postgresql-original', 'db', 'lamsoon dapur rotee'],
  ['Supabase', 'supabase/supabase-original', 'db', 'lamsoon dapur rotee'],
  ['MySQL', 'mysql/mysql-original', 'db', 'halfday'],
  ['SQL Server', 'microsoftsqlserver/microsoftsqlserver-original', 'db', 'lamsoon'],
  ['SSO · RBAC · MFA', '', 'auth', 'lamsoon'],
  ['Row-Level Security', '', 'auth', 'lamsoon'],
  ['Next.js', 'nextjs/nextjs-original', 'web', 'lamsoon dapur draft', 'inv'],
  ['React', 'react/react-original', 'web', 'lamsoon dapur rotee'],
  ['TypeScript', 'typescript/typescript-original', 'web', 'lamsoon dapur'],
  ['JavaScript', 'javascript/javascript-original', 'web', 'halfday'],
  ['PHP', 'php/php-original', 'web', 'halfday lamsoon'],
  ['HTML/CSS', 'html5/html5-original', 'web', 'halfday'],
  ['Tailwind CSS', 'tailwindcss/tailwindcss-original', 'web', 'dapur'],
  ['Firebase', 'firebase/firebase-original', 'rt', 'agro taska'],
  ['FCM push', '', 'rt', 'taska'],
  ['Flutter', 'flutter/flutter-original', 'mobile', 'lamsoon agro rotee taska'],
  ['Dart', 'dart/dart-original', 'mobile', 'lamsoon agro rotee taska'],
  ['JavaFX', '', '', 'taska'],
  ['Java', 'java/java-original', '', 'taska'],
  ['Vitest', 'vitest/vitest-original', 'test', 'lamsoon dapur'],
  ['Playwright', 'playwright/playwright-original', 'test', 'lamsoon dapur'],
  ['pgTAP', '', 'test', ''],
  ['Testing Library', 'assets/logos/tools/testinglibrary.svg', 'test', ''],
  ['Node.js', 'nodejs/nodejs-original', '', ''],
  ['Python', 'python/python-original', '', ''],
  ['C++', 'cplusplus/cplusplus-original', '', ''],
  ['Git', 'git/git-original', '', ''],
  ['GitHub', 'github/github-original', '', '', 'inv'],
  ['Docker', 'docker/docker-original', '', ''],
  ['OpenAI API', 'assets/logos/tools/openai.svg', '', ''],
];

function initGlobe() {
  const box = document.getElementById('globe');
  if (!box) return;
  const stage = box.querySelector('.globe-stage');
  const cv = stage.querySelector('canvas'), ctx = cv.getContext('2d');
  const rk = box.querySelector('.gr-k'), rt = box.querySelector('.gr-t'), rd = box.querySelector('.gr-d');
  const pBtns = [...box.querySelectorAll('button[data-p]')], cBtns = [...box.querySelectorAll('button[data-cap]')];
  const capName = Object.fromEntries(cBtns.map((b) => [b.dataset.cap, b.querySelector('span').textContent]));
  const projName = Object.fromEntries(pBtns.map((b) => [b.dataset.p, b.textContent]));
  const TAU = Math.PI * 2;
  const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
  const fib = (i, n) => { const phi = Math.acos(1 - 2 * (i + 0.5) / n), th = Math.PI * (1 + Math.sqrt(5)) * i; return [Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th)]; };

  // ---- tools: placed near their capability's centre, then relaxed so they spread evenly ----
  const groups = [...new Set(TOOLS.map((t) => t[2] || '-'))];
  const centres = groups.map((_, i) => fib(i, groups.length));
  const nodes = TOOLS.map(([name, icon, cap, p, flag], i) => {
    const el = document.createElement('span');
    el.className = 'gn' + (icon ? '' : ' gn-t');
    el.innerHTML = icon ? `<img src="${icon.startsWith('assets/') ? icon : DEVICON + icon + '.svg'}" alt="" draggable="false" decoding="async"${flag === 'inv' ? ' class="inv"' : ''}><i>${name}</i>` : `<b>${name}</b>`;
    el.setAttribute('aria-hidden', 'true');
    stage.appendChild(el);
    const g = groups.indexOf(cap || '-'), c = centres[g], j = fib(i, TOOLS.length);
    return { name, cap: cap ? cap.split(' ') : [], p: p ? p.split(' ') : [], el, g, free: !cap,
      v: norm([c[0] + j[0] * 0.3, c[1] + j[1] * 0.3, c[2] + j[2] * 0.3]), delay: (i * 0.618) % 1, face: null, back: null };
  });
  for (let it = 0; it < 120; it++) {
    nodes.forEach((a) => {
      let f = [0, 0, 0];
      nodes.forEach((b) => {
        if (a === b) return;
        const d = [a.v[0] - b.v[0], a.v[1] - b.v[1], a.v[2] - b.v[2]], d2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] + 1e-3;
        const k = 0.0045 / d2;
        f = [f[0] + d[0] * k, f[1] + d[1] * k, f[2] + d[2] * k];
      });
      if (!a.free) { const c = centres[a.g]; f = [f[0] + (c[0] - a.v[0]) * 0.03, f[1] + (c[1] - a.v[1]) * 0.03, f[2] + (c[2] - a.v[2]) * 0.03]; }
      a.v = norm([a.v[0] + f[0], a.v[1] + f[1], a.v[2] + f[2]]);
    });
  }

  // ---- view ----
  let rotX = 0.32, rotY = 0.6, vX = 0, vY = 0, tgt = null;
  let S = 600, R = 200, C = 300, dpr = 1;
  const BASE = REDUCE ? 0 : 0.0021;
  function rot(v) {
    const cy = Math.cos(rotY), sy = Math.sin(rotY), cx = Math.cos(rotX), sx = Math.sin(rotX);
    const x = v[0] * cy + v[2] * sy, z0 = -v[0] * sy + v[2] * cy;
    return [x, v[1] * cx - z0 * sx, v[1] * sx + z0 * cx];
  }
  const wrapA = (a) => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI; };
  function faceOf(vs) {
    let c = vs.reduce((s, v) => [s[0] + v[0], s[1] + v[1], s[2] + v[2]], [0, 0, 0]);
    if (Math.hypot(...c) < 0.35 * vs.length) c = vs[0];
    c = norm(c);
    const y = Math.atan2(-c[0], c[2]), z0 = Math.hypot(c[0], c[2]);
    return { y: rotY + wrapA(y - rotY), x: Math.max(-0.9, Math.min(0.9, Math.atan2(c[1], z0))) };
  }
  function resize() {
    S = stage.clientWidth; dpr = Math.min(2, devicePixelRatio || 1);
    R = S * 0.36; C = S / 2;
    cv.width = Math.round(S * dpr); cv.height = Math.round(S * dpr);
  }

  // ---- state ----
  let state = null, locked = null, selAt = 0, chain = [], touched = false, demo = null;
  const same = (a, b) => !!a && !!b && a.p === b.p && a.cap === b.cap && a.tool === b.tool;
  function lit(nd, s) {
    if (!s) return false;
    if (s.p) return nd.p.includes(s.p);
    if (s.cap) return nd.cap.includes(s.cap);
    return nd === s.tool;
  }
  const list = (a) => a.join(' · ');
  function readout(s) {
    if (!s) {
      rk.textContent = 'KI-01 · Parts list';
      rt.textContent = `${nodes.length} parts · ${cBtns.length} capabilities`;
      rd.textContent = 'Drag the globe to spin it. Pick a project to see what it was built with, or a capability to see the tools behind it.';
    } else if (s.p) {
      const on = nodes.filter((n) => lit(n, s));
      rk.textContent = 'Project'; rt.textContent = projName[s.p];
      rd.innerHTML = `<span class="mono">Built with</span>${list(on.map((n) => n.name))}`;
    } else if (s.cap) {
      const on = nodes.filter((n) => lit(n, s));
      const ps = pBtns.filter((b) => on.some((n) => n.p.includes(b.dataset.p))).map((b) => b.textContent);
      rk.textContent = 'Capability'; rt.textContent = capName[s.cap];
      rd.innerHTML = `<span class="mono">Tools</span>${list(on.map((n) => n.name))}` + (ps.length ? `<span class="gr-gap"><span class="mono">Used in</span>${list(ps)}</span>` : '');
    } else if (s.tool) {
      const t = s.tool;
      rk.textContent = t.cap.length ? capName[t.cap[0]] : 'Toolkit'; rt.textContent = t.name;
      rd.innerHTML = t.p.length ? `<span class="mono">Used in</span>${list(t.p.map((p) => projName[p]))}` : 'Part of my everyday toolkit.';
    }
  }
  function set(s) {
    if (same(s, state) || (!s && !state)) return;
    state = s; selAt = performance.now();
    const on = nodes.filter((n) => lit(n, s));
    // order the lit tools into a short chain, nearest first, for the packet routes
    chain = [];
    if (on.length > 1 && !(s && s.tool)) {
      const left = on.slice(1); chain.push(on[0]);
      while (left.length) {
        const a = chain[chain.length - 1].v;
        let bi = 0, bd = 9;
        left.forEach((n, k) => { const d = (n.v[0] - a[0]) ** 2 + (n.v[1] - a[1]) ** 2 + (n.v[2] - a[2]) ** 2; if (d < bd) { bd = d; bi = k; } });
        chain.push(left.splice(bi, 1)[0]);
      }
    }
    box.classList.toggle('active', !!s);
    nodes.forEach((n) => n.el.classList.toggle('on', on.includes(n)));
    pBtns.forEach((b) => b.classList.toggle('on', !!s && (s.p ? s.p === b.dataset.p : on.some((n) => n.p.includes(b.dataset.p)))));
    cBtns.forEach((b) => b.classList.toggle('on', !!s && (s.cap ? s.cap === b.dataset.cap : on.some((n) => n.cap.includes(b.dataset.cap)))));
    // turn to face the lit tools, but not when hovering a single tool (it would slide out from under the cursor)
    tgt = on.length && !(s && s.tool) ? faceOf(on.map((n) => n.v)) : null;
    if (REDUCE && tgt) { rotX = tgt.x; rotY = tgt.y; }
    readout(s);
    kick();
  }
  const release = () => set(locked);
  const stopDemo = () => { touched = true; clearInterval(demo); };
  const toggleLock = (s) => { stopDemo(); locked = same(locked, s) ? null : s; set(locked); };

  pBtns.forEach((b) => {
    const s = () => ({ p: b.dataset.p });
    b.addEventListener('mouseenter', () => { stopDemo(); set(s()); });
    b.addEventListener('focus', () => { stopDemo(); set(s()); });
    b.addEventListener('mouseleave', release); b.addEventListener('blur', release);
    b.addEventListener('click', () => toggleLock(s()));
  });
  cBtns.forEach((b) => {
    const s = () => ({ cap: b.dataset.cap });
    b.addEventListener('mouseenter', () => { stopDemo(); set(s()); });
    b.addEventListener('focus', () => { stopDemo(); set(s()); });
    b.addEventListener('mouseleave', release); b.addEventListener('blur', release);
    b.addEventListener('click', () => toggleLock(s()));
  });
  nodes.forEach((n) => {
    n.el.addEventListener('mouseenter', () => { if (!drag) { stopDemo(); set({ tool: n }); } });
    n.el.addEventListener('mouseleave', () => { if (!drag) release(); });
  });

  // ---- drag to spin (touch: sideways spins, up and down still scrolls the page) ----
  let drag = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    drag = { x: e.clientX, y: e.clientY, moved: 0, id: e.pointerId, target: e.target };
  });
  stage.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.x = e.clientX; drag.y = e.clientY; drag.moved += Math.abs(dx) + Math.abs(dy);
    if (drag.moved > 5 && !stage.classList.contains('grab')) {
      stage.classList.add('grab'); stopDemo(); tgt = null;
      try { stage.setPointerCapture(e.pointerId); } catch (_) {}
    }
    if (stage.classList.contains('grab')) {
      vY = dx * 0.008; vX = e.pointerType === 'touch' ? 0 : dy * 0.008;
      rotY += vY; rotX = Math.max(-1.1, Math.min(1.1, rotX + vX));
      kick();
    }
  });
  function endDrag(e) {
    if (!drag || (e && e.pointerId !== drag.id)) return;
    const tap = drag.moved <= 5, t = drag.target;
    drag = null; stage.classList.remove('grab');
    if (!tap || !e || e.type !== 'pointerup') return;
    const n = nodes.find((nd) => nd.el.contains(t));
    if (n) toggleLock({ tool: n });
    else if (locked) { locked = null; set(null); }
  }
  stage.addEventListener('pointerup', endDrag);
  stage.addEventListener('pointercancel', endDrag);

  // ---- render ----
  let running = false, raf = 0, introAt = 0, visible = false;
  function intro(now, d) { return REDUCE || !introAt ? 1 : smooth((now - introAt) / 1100 - d * 0.5); }
  function strokeSplit(pts, front, back) {
    for (let k = 1; k < pts.length; k++) {
      const a = pts[k - 1], b = pts[k], p = (a[2] + b[2]) > 0 ? front : back;
      p.moveTo(a[0], a[1]); p.lineTo(b[0], b[1]);
    }
  }
  const scr = (v, r = R) => { const p = rot(v); return [C + p[0] * r, C + p[1] * r, p[2]]; };
  function draw(now) {
    const k0 = intro(now, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, S, S);
    // glow and body
    const g = ctx.createRadialGradient(C, C, R * 0.2, C, C, R * 1.6);
    g.addColorStop(0, 'rgba(255,90,31,.10)'); g.addColorStop(0.55, 'rgba(212,165,72,.035)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    ctx.beginPath(); ctx.arc(C, C, R, 0, TAU); ctx.fillStyle = `rgba(7,9,7,${0.78 * k0})`; ctx.fill();
    // graticule
    const gf = new Path2D(), gb = new Path2D(), Rk = R * (0.6 + 0.4 * k0);
    for (let lat = -75; lat <= 75; lat += 15) {
      const la = lat * Math.PI / 180, pts = [];
      for (let t = 0; t <= TAU + 0.001; t += TAU / 72) pts.push(scr([Math.cos(la) * Math.cos(t), Math.sin(la), Math.cos(la) * Math.sin(t)], Rk));
      strokeSplit(pts, gf, gb);
    }
    for (let lon = 0; lon < 180; lon += 15) {
      const lo = lon * Math.PI / 180, pts = [];
      for (let t = 0; t <= TAU + 0.001; t += TAU / 72) pts.push(scr([Math.sin(t) * Math.cos(lo), Math.cos(t), Math.sin(t) * Math.sin(lo)], Rk));
      strokeSplit(pts, gf, gb);
    }
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = `rgba(212,165,72,${0.06 * k0})`; ctx.stroke(gb);
    ctx.strokeStyle = `rgba(212,165,72,${0.2 * k0})`; ctx.stroke(gf);
    // a scanning meridian
    if (!REDUCE) {
      const lo = (now * 0.00035) % TAU, pts = [], sf = new Path2D(), sb = new Path2D();
      for (let t = 0; t <= TAU + 0.001; t += TAU / 90) pts.push(scr([Math.sin(t) * Math.cos(lo), Math.cos(t), Math.sin(t) * Math.sin(lo)], Rk));
      strokeSplit(pts, sf, sb);
      ctx.lineWidth = 1.4; ctx.strokeStyle = `rgba(255,90,31,${0.3 * k0})`; ctx.stroke(sf);
    }
    ctx.beginPath(); ctx.arc(C, C, Rk, 0, TAU); ctx.lineWidth = 1.2; ctx.strokeStyle = `rgba(212,165,72,${0.38 * k0})`; ctx.stroke();
    // packet routes between lit tools
    if (chain.length > 1) {
      const grow = REDUCE ? 1 : clamp01((now - selAt) / 750);
      const af = new Path2D(), ab = new Path2D(), heads = [];
      for (let j = 1; j < chain.length; j++) {
        const a = chain[j - 1].v, b = chain[j].v;
        const ang = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])));
        const lift = 0.06 + 0.28 * ang / Math.PI, sa = Math.sin(ang) || 1;
        const reach = clamp01(grow * 1.5 - (j - 1) * (0.5 / chain.length));
        const pts = [];
        const at = (t) => {
          const w1 = Math.sin((1 - t) * ang) / sa, w2 = Math.sin(t * ang) / sa, h = 1 + Math.sin(Math.PI * t) * lift;
          return scr([(a[0] * w1 + b[0] * w2) * h, (a[1] * w1 + b[1] * w2) * h, (a[2] * w1 + b[2] * w2) * h]);
        };
        for (let s = 0; s <= 28; s++) { const t = (s / 28) * reach; pts.push(at(t)); }
        strokeSplit(pts, af, ab);
        if (reach >= 1 && !REDUCE) heads.push(at((now * 0.00042 + j * 0.31) % 1));
      }
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,90,31,.22)'; ctx.stroke(ab);
      ctx.save(); ctx.shadowColor = 'rgba(255,90,31,.9)'; ctx.shadowBlur = 8;
      ctx.lineWidth = 1.8; ctx.strokeStyle = 'rgba(255,90,31,.85)'; ctx.stroke(af);
      heads.forEach(([x, y, z]) => { ctx.beginPath(); ctx.arc(x, y, 2.8, 0, TAU); ctx.fillStyle = z > 0 ? '#fff1e6' : 'rgba(255,200,170,.35)'; ctx.fill(); });
      ctx.restore();
    }

    // tools
    const any = !!state;
    nodes.forEach((n) => {
      const k = intro(now, n.delay);
      const [x, y, z] = rot(n.v), d = (z + 1) / 2, on = n.el.classList.contains('on');
      const sc = (0.5 + d * 0.62) * (0.4 + 0.6 * k);
      let op = (0.12 + d * 0.88) * k;
      if (any && !on) op *= 0.28; else if (on) op = Math.max(op, 0.5 * k);
      n.el.style.transform = `translate(${(C + x * R * k).toFixed(1)}px,${(C + y * R * k).toFixed(1)}px) translate(-50%,-50%) scale(${sc.toFixed(3)})`;
      n.el.style.opacity = op.toFixed(3);
      n.el.style.zIndex = String(Math.round(d * 100));
      const face = z > 0.45, back = z < -0.1;
      if (face !== n.face) { n.face = face; n.el.classList.toggle('face', face); }
      if (back !== n.back) { n.back = back; n.el.classList.toggle('back', back); }
    });
  }
  function tick(now) {
    raf = 0;
    if (!drag || !stage.classList.contains('grab')) {
      if (tgt) {
        rotY += (tgt.y - rotY) * 0.075; rotX += (tgt.x - rotX) * 0.075;
        if (Math.abs(tgt.y - rotY) < 0.002 && Math.abs(tgt.x - rotX) < 0.002) { rotY = tgt.y; rotX = tgt.x; }
      } else {
        vY = vY * 0.95 + (state ? 0 : BASE) * 0.05; vX *= 0.92;
        rotY += vY; rotX = Math.max(-1.1, Math.min(1.1, rotX + vX));
        if (!state) rotX += (0.32 - rotX) * 0.01;
      }
    }
    draw(now);
    if (running) raf = requestAnimationFrame(tick);
  }
  // with reduced motion, draw only when something changes
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }

  resize(); readout(null);
  new ResizeObserver(() => { resize(); kick(); }).observe(stage);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !introAt) introAt = performance.now();
      running = visible && !REDUCE;
      if (running || visible) kick();
    }, { threshold: 0 }).observe(stage);
  } else { running = !REDUCE; kick(); }

  // until someone interacts, tour the projects once the globe is in view
  if (!REDUCE) onVisible(stage, () => {
    let i = 0;
    demo = setInterval(() => {
      if (touched) return clearInterval(demo);
      if (i >= pBtns.length) { clearInterval(demo); set(null); return; }
      set({ p: pBtns[i++].dataset.p });
    }, 2800);
  }, 0.45);
}

// Certificates on a tape: the pockets are copied once so the tape can loop without a seam.
function initReel() {
  const track = document.querySelector('.tape-track');
  if (!track) return;
  [...track.children].forEach((li) => {
    const copy = li.cloneNode(true);
    copy.setAttribute('aria-hidden', 'true');
    copy.querySelector('img').alt = '';
    track.appendChild(copy);
  });
  const speed = () => track.style.setProperty('--dur', (track.scrollWidth / 2 / 38).toFixed(1) + 's');
  speed();
  addEventListener('resize', speed);
}

// Case files: a full-screen overlay per project with a photo gallery and the full story.
// Photos are found automatically: assets/work/<slug>/01.jpg, 02.jpg, … (stops at the first gap).
// Captions are optional and live here.
// video: a YouTube (unlisted) demo. id is the part after "watch?v=", length is shown on the button,
// chapters are [time, label] pairs, e.g. ['1:40', 'Dashboard'].
// A short muted loop for the card is found automatically at assets/work/<slug>/loop.mp4.
//   'agroezuran': { captions: [], video: { id: 'dQw4w9WgXcQ', length: '10:24', chapters: [['0:00', 'Login'], ['1:40', 'Dashboard']] } },
const CASE_NOTES = {
  'agroezuran':     { captions: [
    'The sensor node and the app: ESP32 board with an OLED status screen, and the home, irrigation, crop advisor and disease detection screens',
    'Demo day: visitors try the app on the working prototype farm',
    'Sensor node: the ESP32 board in the farm house, with the OLED showing live sensor status',
    'Home and irrigation control: crop health and sensor readings, the pump switched on by hand, and auto mode with crop-specific soil moisture thresholds',
    'AI and camera: the crop advisor answers with live sensor and weather data, disease detection names the problem with a confidence score, and the farm camera keeps a snapshot history',
  ] },
  'dapur-kayu-mak': { screens: { laptop: [2, 3, 4, 5, 6, 7, 8, 9] }, captions: [
    'UI prototype, with sample data: the store on desktop and mobile, and the DuitNow QR payment page',
    'Home page: made fresh every week, product categories, and a WhatsApp button on every page',
    'Catalogue: category chips, filters and sorting, with best-seller and discount tags and live stock status',
    'Product page: pack size and quantity, add to cart or buy now, or ask on WhatsApp',
    'Checkout: customer details checked as you type, delivery choice and the order summary',
    'DuitNow QR payment: the exact amount, a QR with a countdown and live payment status',
    'Order tracking: no account needed, just the order number and phone number, confirmed with a one-time code',
    'Custom orders: a request form for kenduri and event packs, with quantity, date and budget',
    'Back office dashboard: sales and gross profit, orders waiting to be prepared, payment exceptions, low stock and raw materials, and a 14-day sales trend',
  ] },
  'rotee':          { captions: [
    'Landing page: the admin view with batches ranked by expiry, the order queue and the customer storefront',
    'The six modules: FEFO inventory, order management, customer ordering, promotions and clearance, staff operations, sustainability reporting',
    'One platform, three apps: customer app, staff app and admin dashboard share one core engine in real time',
    'FEFO engine: batches ranked by expiry, with clearance pricing switched on before a batch expires',
    'Sustainability module: rescue rate, FEFO compliance and zero-waste days, with a monthly CSR report to export',
  ] },
  'taska':          { captions: [
    'NFC check-in: the card is tapped on the reader and its LCD confirms the child, next to the JavaFX admin desktop',
    'The JavaFX admin desktop; the system also has a teacher app and a parent app',
    'Check-in: the child’s registered NFC card tapped on the reader, which reads the card ID',
    'The reader confirms on its LCD: “Checked In, Test Child”',
    'Admin dashboard: the child’s name appears in the Check-ins box straight away',
    'Check-out: the teacher app scans the parent’s QR code and verifies the parent before the child goes home',
    'Attendance, with a manual fallback: admin can check in, check out, mark absent or edit a record if NFC or QR fails',
    'Child registration, page 1: name, date of birth, MyKid number, siblings and home address',
    'Billing ledger: each family’s summary, invoices and receipts',
    'Parent app: live attendance status (in by NFC tap, out by parent QR) and invoice payment through Stripe in test mode',
    'Salary and overtime: monthly payroll for teachers from base salary and overtime',
    'Monthly attendance report for each child, exported as a PDF',
  ] },
  'halfday-cafe':   { captions: [] },
  'lamsoon-oee':  { screens: { tv: [1], laptop: [2], tablet: [3, 4, 5] }, compare: ['One big spreadsheet', 'Live OEE on the plant TV'], captions: [
    'Production board on the plant TV: plant and line OEE, top stops and shifts sent, refreshed every minute',
    'General Manager view: OEE with Availability, Performance and Quality, OEE over time and OEE by plant',
    'Tablet, product step: pick the product type and pack weight, then the SKU, which sets the line rate',
    'Tablet, stoppage logging: pick a downtime code, then drag the stop on the shift timeline',
    'Tablet, output step: good and rejected cartons, with live A, P, Q and OEE before the shift is submitted',
    'Before: manual OEE tracking, every shift keyed into one large spreadsheet with lookup formulas for A, P, Q and OEE (names blurred)',
  ] },
  'lamsoon-wms':  { screens: { laptop: [4, 8] }, compare: ['Handwritten tally on a clipboard', 'Tally on a phone at the pallet'], captions: [
    'Tally sheet on the phone: enter each pallet, sign, and the count tally sheet is generated',
    'In use at the pallet, on the warehouse floor',
    'Before: tally counts written by hand on a clipboard, then carried to the office',
    'Next: Phase 2, FEFO inventory dashboard (interface mock-up): stock by batch, near-expiry first',
    'Before: the handwritten count tally sheet, one row per pallet',
    'Before: the paper stuffing and loading checklist',
    'Before: handwritten pallet record sheets',
    'Next: near-expiry list (interface mock-up): batches sorted by expiry date so the oldest stock ships first',
  ] },
  'lamsoon-a3':   { screens: { laptop: [1, 2] }, compare: ['Every A3 its own Excel file', 'One guided form, every action tracked'], captions: [
    'My tasks: every action item from every A3 report in one list, overdue first',
    'New A3 report: a 7-step guided form, with import from an existing Excel A3',
    'Before: each A3 built by hand in Excel, so every report looked different (details blurred)',
    'Before: A3 actions tracked in a separate Excel sheet, chased by hand',
  ] },
  'lamsoon-room': { screens: { laptop: [1, 2] }, compare: ['Paper list on the door', 'One calendar for every room'], captions: [
    'Booking calendar: one shared day, week and month view for every room',
    'Book a room: only rooms free for the whole slot can be picked',
    'Before: a paper booking list taped to the training room door',
    'Before: the training room section of the office whiteboard',
  ] },
  'lamsoon-apex': { screens: { laptop: [2] }, compare: ['QR poster to a Google Form', 'Tracked cases, routed to the right team'], captions: [
    'Raising a ticket on the phone: describe it, pick a category that routes it to the right team, confirm',
    'Review queue: every case moves from new to reviewing, fixing and done',
    'Before: a QR poster on the notice board that led to a Google Form',
    'Before: the Google Form behind the poster, with no owner or status for each answer',
  ] },
};

// Case-file overview as a quick read: the old way, what I built, what changed.
const STORY = {
  'lamsoon-oee': {
    pain: ['Every shift typed into one giant spreadsheet', 'Lookup formulas that broke easily', 'The GM filtered row by row to see one plant'],
    built: ['Flutter tablet app: PIN login, 5 quick steps a shift', 'Pick a downtime code, drag the stop onto a timeline', 'A × P × Q and OEE work out live, before submit', 'Next.js dashboard on SQL Server, plus a TV board that cycles the plants'],
    result: [['60%', 'faster data entry'], ['6 · 13', 'plants · lines'], ['Live', 'OEE for the GM']],
  },
  'lamsoon-wms': {
    phases: [
      { name: 'Phase 1', status: 'Live', title: 'Digital tally sheet',
        problem: ['Container counts written by hand on a clipboard at the pallet', 'Loading checklists and pallet record sheets were on paper too', 'Sheets carried to the office and keyed in again, so mistakes crept in'],
        solution: ['Tally sheet on a phone that works offline at the pallet', 'Rows create themselves and totals add up automatically', '“Same as above” in one tap; the checker signs on screen', 'The office sees each tally the moment it syncs'] },
      { name: 'Phase 2', status: 'In development', title: 'FEFO inventory',
        problem: ['Stock went out by arrival date, not by shelf life', 'No live balance of what is on the shelf, batch by batch', 'Near-expiry stock was found too late, by walking the racks'],
        solution: ['Reuses the Phase 1 loading data: item, quantity, batch, production and expiry dates', 'Barcode stock in and stock out', 'Real-time balance for every batch', 'Near-expiry list, so the oldest stock ships first (FEFO)'] },
    ],
    result: [['20+', 'pallets a container'], ['Instant', 'office sees it'], ['FEFO', 'oldest stock ships first']],
  },
  'lamsoon-a3': {
    pain: ['Every A3 was its own Excel file', 'Layout depended on who made it; prints came out cropped', 'Actions lived in another sheet, chased by hand'],
    built: ['7-step guided form with validation', 'Import an existing Excel A3', 'Export to one fixed A3 layout', 'Every action gets an owner, a due date and a status'],
    result: [['7', 'guided steps'], ['1', 'A3 layout for all'], ['Overdue', 'flagged for the GM']],
  },
  'lamsoon-room': {
    pain: ['Bookings on a whiteboard and a sheet on the door', 'Walk over just to see if a room is free', 'Nothing stopped two bookings clashing'],
    built: ['One calendar for every room: day, week, month', 'Book in 4 steps; only free rooms can be picked', 'Clashes blocked before they happen', 'Old bookings in by AI-assisted Excel import; moved from Firebase to Supabase'],
    result: [['4', 'steps to book'], ['Blocked', 'double bookings'], ['1', 'record for admin']],
  },
  'lamsoon-apex': {
    pain: ['A QR poster led to a Google Form', 'Answers piled up in a sheet', 'No owner, no status: staff never heard back'],
    built: ['One form for complaints, feedback and ideas', 'The category routes each case to the right team', 'HR works it: new → reviewing → fixing → done', 'Staff can follow their own submissions'],
    result: [['1', 'form for everything'], ['4', 'status stages'], ['Every', 'case tracked']],
  },
  'agroezuran': {
    pain: ['You had to be at the farm to check the soil or switch a pump', 'Watering by routine, not by soil moisture or the weather', 'Plant disease spotted late, by eye'],
    built: ['ESP32 sensors and a live camera, watched from a Flutter app', 'Pumps switched remotely, or automatically on crop-specific moisture thresholds and the forecast', 'ESP32-CAM with MobileNetV2 on TensorFlow Lite names 10+ plant diseases', 'A farming chatbot for early diagnosis and guidance'],
    result: [['20–50%', 'less water waste (est.)'], ['10+', 'plant diseases detected'], ['80%+', 'detection accuracy']],
  },
  'dapur-kayu-mak': {
    pain: ['Every order taken one chat at a time on WhatsApp', 'Stock and raw materials kept in memory, not written down', 'Recipe costs worked out in the head, so profit per pack was a guess'],
    built: ['A store in Bahasa Melayu: catalogue, cart and checkout', 'DuitNow QR payment with live status; order tracking with a one-time code', 'Back office for orders, payment reconciliation, inventory and raw materials', 'Recipe costing and production, with an audit log on every change'],
    result: [['DuitNow QR', 'checkout'], ['Recipe', 'to production costing'], ['Audit log', 'on every change']],
  },
  'rotee': {
    pain: ['Older batches expired on the shelf', 'Surplus near-expiry bakes thrown away', 'Owners, workers and customers on scattered tools'],
    built: ['Supabase backend: FEFO inventory with batch tracking and expiry alerts', 'Clearance pricing before a batch expires, and surplus donation', 'Flutter customer and staff apps and a React admin dashboard on one real-time core', 'An AI assistant that suggests actions for operational issues'],
    result: [['Up to 40%', 'less food waste (projected)'], ['3', 'apps, one core'], ['Gold', 'RISE 2026']],
  },
  'taska': {
    pain: ['Attendance taken by hand', 'Parents had no instant word that their child had arrived', 'Fees and reports worked out manually'],
    built: ['ESP32 NFC reader: one tap checks a child in, straight into Firebase', 'Flutter teacher app that scans and verifies the parent’s QR at check-out', 'Flutter parent app with live attendance and Cloud Messaging alerts', 'With the team: a JavaFX admin desktop for billing, payroll and reports'],
    result: [['1 tap', 'NFC check-in'], ['Instant', 'parent notification'], ['Gold', 'DINS 2025 + Best Presenter']],
  },
  'halfday-cafe': {
    pain: ['Customers waited for staff to take their order', 'Orders written on paper and walked to the kitchen', 'No clear queue when the café got busy', 'Sales added up by hand'],
    built: ['Customers order from the table', 'The kitchen works from a live order queue', 'Separate secure logins for customers, staff and admin', 'The owner manages the menu and reviews sales analytics'],
    result: [['3', 'roles, one system'], ['Live', 'kitchen queue'], ['Sales', 'analytics for the owner']],
  },
};
const MAX_PHOTOS = 12;
const DRAFT = document.documentElement.classList.contains('draft');

function initCaseFiles() {
  const cf = document.getElementById('caseFile');
  if (!cf) return;
  const $ = (id) => document.getElementById(id);
  const ui = {
    no: $('cfNo'), title: $('cfTitle'), award: $('cfAward'), hook: $('cfHook'), overview: $('cfOverview'),
    tech: $('cfTech'), part: $('cfPart'), links: $('cfLinks'),
    stage: $('cfStage'), img: $('cfImg'), prev: $('cfPrev'), next: $('cfNext'), count: $('cfCount'),
    cap: $('cfCap'), thumbs: $('cfThumbs'), empty: $('cfEmpty'), tag: $('cfTag'), cmp: $('cfCompare'), laptop: $('cfLaptop'),
    video: $('cfVideo'), demo: $('cfDemo'), demoLen: $('cfDemoLen'), chapters: $('cfChapters'),
  };
  const photoCache = {};
  let photos = [], items = [], idx = 0, current = null, opener = null, openedHere = false;
  let vid = null, frame = null, playOnOpen = false;
  const toSec = (t) => String(t).split(':').reduce((a, n) => a * 60 + Number(n), 0);

  // YouTube player, loaded only when someone presses play (keeps the page fast).
  const yt = (func, args = []) => frame && frame.contentWindow && frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func, args }), '*');
  function facade() {
    frame = null;
    ui.video.innerHTML = `<button type="button" class="cf-play"><img src="https://i.ytimg.com/vi/${vid.id}/hqdefault.jpg" alt=""><i aria-hidden="true">▶</i><b class="mono">Play demo${vid.length ? ' · ' + vid.length : ''}</b></button>`;
    ui.video.querySelector('button').setAttribute('aria-label', `Play the ${ui.title.textContent} demo video`);
    ui.video.querySelector('button').addEventListener('click', () => play(0));
  }
  function play(start) {
    if (photos[idx] !== 'video') show(0);
    if (frame) { yt('seekTo', [start, true]); yt('playVideo'); return; }
    const q = new URLSearchParams({ autoplay: 1, start, rel: 0, playsinline: 1, enablejsapi: 1, origin: location.origin });
    frame = document.createElement('iframe');
    frame.src = `https://www.youtube-nocookie.com/embed/${vid.id}?${q}`;
    frame.title = `${ui.title.textContent} demo video`;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.addEventListener('load', () => frame && frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 'cf' }), '*'));
    ui.video.innerHTML = '';
    ui.video.appendChild(frame);
    frame.focus();
  }
  // light up the chapter that is playing
  addEventListener('message', (e) => {
    if (!frame || e.source !== frame.contentWindow) return;
    let d; try { d = JSON.parse(e.data); } catch { return; }
    const t = d && d.info && d.info.currentTime;
    if (typeof t !== 'number') return;
    const btns = [...ui.chapters.querySelectorAll('button')];
    let on = -1;
    btns.forEach((b, k) => { if (t + 0.5 >= Number(b.dataset.t)) on = k; });
    btns.forEach((b, k) => b.classList.toggle('on', k === on));
  });
  function fillDemo() {
    ui.demo.hidden = !vid;
    ui.chapters.innerHTML = '';
    if (!vid) return;
    ui.demoLen.textContent = vid.length ? '· ' + vid.length : '';
    (vid.chapters || []).forEach(([t, label]) => {
      const li = document.createElement('li');
      li.innerHTML = `<button type="button" data-t="${toSec(t)}"><b>${t}</b><span></span></button>`;
      li.querySelector('span').textContent = label;
      li.querySelector('button').addEventListener('click', () => play(toSec(t)));
      ui.chapters.appendChild(li);
    });
  }

  // Cards with a demo get a second button.
  Object.entries(CASE_NOTES).forEach(([slug, n]) => {
    if (!n.video || !n.video.id) return;
    const open = document.querySelector(`.card [data-open-case="${slug}"]`);
    if (!open) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'btn'; b.dataset.openCase = slug; b.dataset.demo = '';
    b.textContent = `▶ Watch demo${n.video.length ? ' · ' + n.video.length : ''}`;
    open.after(b);
  });

  // Find 01.jpg, 02.jpg, … for a project; resolves with the list of URLs that loaded.
  function findPhotos(slug) {
    if (photoCache[slug]) return photoCache[slug];
    photoCache[slug] = new Promise((resolve) => {
      const found = [];
      // each photo may be .jpg, .webp or .png; stop at the first number with none of them
      const EXT = ['jpg', 'webp', 'png'];
      const tryN = (n, e = 0) => {
        if (n > MAX_PHOTOS) return resolve(found);
        if (e >= EXT.length) return resolve(found);
        const src = `assets/work/${slug}/${String(n).padStart(2, '0')}.${EXT[e]}`;
        const im = new Image();
        im.onload = () => { found.push(src); tryN(n + 1); };
        im.onerror = () => tryN(n, e + 1);
        im.src = src;
      };
      tryN(1);
    });
    return photoCache[slug];
  }

  function placeLaptop() {
    const on = ui.img.dataset.device === 'laptop' && !cf.classList.contains('cf-on-compare') && !cf.classList.contains('cf-on-video') && ui.img.complete && ui.img.naturalWidth;
    ui.laptop.hidden = !on;
    if (!on) return;
    Object.assign(ui.laptop.style, { left: ui.img.offsetLeft + 'px', top: ui.img.offsetTop + 'px', width: ui.img.offsetWidth + 'px', height: ui.img.offsetHeight + 'px' });
  }
  ui.img.addEventListener('load', placeLaptop);
  addEventListener('resize', () => { if (!cf.hidden) placeLaptop(); });

  function show(i) {
    if (!photos.length) return;
    const was = idx;
    idx = (i + photos.length) % photos.length;
    const isVid = photos[idx] === 'video';
    const it = items[idx] || {};
    const isCmp = it.kind === 'compare';
    cf.classList.toggle('cf-on-video', isVid);
    cf.classList.toggle('cf-on-compare', isCmp);
    ui.cmp.hidden = !isCmp;
    ui.tag.hidden = isVid || !it.tag;
    ui.tag.textContent = isCmp ? 'Before → After' : it.tag || '';
    ui.tag.dataset.tag = isCmp ? 'compare' : it.tag || '';
    ui.video.hidden = !isVid;
    if (photos[was] === 'video' && !isVid) yt('pauseVideo');
    const p = idx - (vid ? 1 : 0);
    const caps = (CASE_NOTES[current] || {}).captions || [];
    if (isCmp) {
      ui.cmp.querySelector('.cf-cmp-before img').src = it.before;
      ui.cmp.querySelector('.cf-cmp-after img').src = it.after;
      ui.cmp.querySelector('.cf-cmp-after img').dataset.device = it.afterDevice || '';
      ui.cmp.querySelector('.cf-cmp-before figcaption').textContent = it.lines[0];
      ui.cmp.querySelector('.cf-cmp-after figcaption').textContent = it.lines[1];
      ui.cap.textContent = `${it.lines[0]} → ${it.lines[1]}`;
    } else if (isVid) {
      if (!ui.video.firstChild) facade();
      ui.cap.textContent = `Demo video${vid.length ? ' · ' + vid.length : ''}`;
    } else {
      const cap = it.cap !== undefined ? it.cap : caps[p];
      const n = it.n || p + 1;
      ui.img.dataset.device = it.device || '';
      ui.laptop.hidden = true;
      ui.img.src = photos[idx];
      ui.img.alt = cap || `${ui.title.textContent}, photo ${n}`;
      ui.cap.textContent = `Fig. ${n}${cap ? ' — ' + cap : ''}`;
    }
    ui.count.textContent = `${String(idx + 1).padStart(2, '0')} / ${String(photos.length).padStart(2, '0')}`;
    ui.thumbs.querySelectorAll('.cf-thumb').forEach((t, k) => t.setAttribute('aria-current', String(k === idx)));
    placeLaptop();
  }

  function fill(slug) {
    const btn = document.querySelector(`[data-open-case="${slug}"]`);
    const card = btn && btn.closest('.card');
    if (!card) return false;
    current = slug;
    const q = (s) => card.querySelector(s);
    const no = (q('.card-no span') || {}).textContent || '';
    ui.no.textContent = `Case file · ${no.replace(/^§0\d · /, '')}`;
    ui.title.textContent = q('h3').textContent;
    ui.award.textContent = (q('.card-award') || {}).textContent || '';
    ui.hook.textContent = (q('.hook') || {}).textContent || '';
    const st = STORY[slug];
    ui.overview.classList.toggle('cf-story', !!st);
    if (st) {
      const esc = (t) => t.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
      const list = (a) => '<ul>' + a.map((t) => `<li>${esc(t)}</li>`).join('') + '</ul>';
      const out = (n) => `<section class="st-out"><p class="mono st-k"><b>0${n}</b> Output · what changed</p><dl>` +
        st.result.map(([v, l]) => `<div><dt>${esc(v)}</dt><dd class="mono">${esc(l)}</dd></div>`).join('') + '</dl></section>';
      // Projects built in phases: each phase gets its own problem and solution.
      if (st.phases) ui.overview.innerHTML = st.phases.map((p, i) =>
        `<section class="st-phase${p.status === 'Live' ? ' st-live' : ''}"><p class="mono st-k"><b>0${i + 1}</b> ${esc(p.name)} · ${esc(p.title)} <span class="st-status">${esc(p.status)}</span></p>` +
        `<div class="st-pain"><p class="mono st-sub">Problem</p>${list(p.problem)}</div>` +
        `<div class="st-built"><p class="mono st-sub">Solution</p>${list(p.solution)}</div></section>`).join('') + out(st.phases.length + 1);
      else ui.overview.innerHTML =
        `<section class="st-pain"><p class="mono st-k"><b>01</b> Input · the old way</p>${list(st.pain)}</section>` +
        `<section class="st-built"><p class="mono st-k"><b>02</b> Process · what I built</p>${list(st.built)}</section>` +
        `<section class="st-out"><p class="mono st-k"><b>03</b> Output · what changed</p><dl>` +
        st.result.map(([v, l]) => `<div><dt>${esc(v)}</dt><dd class="mono">${esc(l)}</dd></div>`).join('') + '</dl></section>';
    } else {
      ui.overview.textContent = (q('.more p') || {}).textContent || '';
    }
    ui.tech.innerHTML = [...card.querySelectorAll('.chips li')].map((li) => `<li>${li.textContent}</li>`).join('');
    ui.part.innerHTML = (q('.part') || {}).innerHTML || '';
    ui.links.innerHTML = '';
    card.querySelectorAll('.card-actions a').forEach((a) => ui.links.appendChild(a.cloneNode(true)));


    // demo video
    const v = (CASE_NOTES[slug] || {}).video;
    vid = v && v.id ? v : null;
    frame = null; ui.video.innerHTML = ''; ui.video.hidden = true;
    fillDemo();

    // gallery
    photos = []; items = []; idx = 0; ui.thumbs.innerHTML = ''; ui.tag.hidden = true; ui.cmp.hidden = true; cf.classList.remove('cf-on-compare'); ui.img.removeAttribute('src');
    cf.classList.add('cf-loading'); cf.classList.remove('cf-nophotos');
    findPhotos(slug).then((list) => {
      if (current !== slug) return;
      const note = CASE_NOTES[slug] || {};
      const caps = note.captions || [];
      let order = list.map((src, k) => {
        const c = caps[k] || '';
        const m = c.match(/^(Before|Next):s*/i);
        return { kind: 'photo', src, tag: m ? m[1].toLowerCase() : '', cap: m ? c.slice(m[0].length) : c, device: Object.keys(note.screens || {}).find((d) => note.screens[d].includes(k + 1)) || '' };
      });
      if (order.some((o) => o.tag === 'before')) {
        order.forEach((o) => { if (!o.tag) o.tag = 'after'; });
        const rank = { before: 0, after: 1, next: 2 };
        order.sort((a, b) => rank[a.tag] - rank[b.tag]);
        const b4 = order.find((o) => o.tag === 'before'), af = order.find((o) => o.tag === 'after');
        if (note.compare && b4 && af) order.unshift({ kind: 'compare', src: 'compare', tag: 'compare', before: b4.src, after: af.src, afterDevice: af.device, lines: note.compare });
      }
      let n = 0;
      order.forEach((o) => { if (o.kind === 'photo') o.n = ++n; });
      items = vid ? [{ kind: 'video' }, ...order] : order;
      photos = items.map((o) => (o.kind === 'video' ? 'video' : o.src));
      cf.classList.remove('cf-loading');
      cf.classList.toggle('cf-nophotos', !photos.length);
      cf.classList.toggle('cf-single', photos.length === 1);
      ui.empty.textContent = DRAFT && !photos.length ? `No photos yet. Add assets/work/${slug}/01.jpg, 02.jpg, 03.jpg …` : '';
      let group = null;
      const GROUP = { compare: 'Side by side', before: 'Before', after: 'After', next: 'Next' };
      photos.forEach((src, k) => {
        const isVid = src === 'video';
        const it = items[k];
        if (it.tag && it.tag !== group) {
          group = it.tag;
          const g = document.createElement('span');
          g.className = 'cf-group mono'; g.dataset.tag = group; g.textContent = GROUP[group] || group;
          ui.thumbs.appendChild(g);
        }
        const b = document.createElement('button');
        b.type = 'button'; b.className = 'cf-thumb' + (isVid ? ' is-video' : '');
        b.setAttribute('aria-label', isVid ? 'Demo video' : `Photo ${k + (vid ? 0 : 1)}`);
        if (it.kind === 'compare') {
          b.className = 'cf-thumb is-compare';
          b.setAttribute('aria-label', 'Before and after, side by side');
          b.innerHTML = `<img src="${it.before}" alt="" loading="lazy"><img src="${it.after}" alt="" loading="lazy">`;
        } else b.innerHTML = `<img src="${isVid ? `https://i.ytimg.com/vi/${vid.id}/default.jpg` : src}" alt="" loading="lazy">`;
        if (it.tag && it.tag !== 'compare') b.setAttribute('aria-label', `${GROUP[it.tag]}: photo ${it.n}`);
        if (it.device) b.dataset.device = it.device;
        b.addEventListener('click', () => show(k));
        ui.thumbs.appendChild(b);
      });
      show(0);
      if (playOnOpen && vid) play(0);
      playOnOpen = false;
    });
    return true;
  }

  function reveal() {
    if (!cf.hidden) return;
    cf.hidden = false;
    document.documentElement.classList.add('cf-open');
    requestAnimationFrame(() => cf.classList.add('cf-in'));
    cf.querySelector('.cf-x').focus();
  }
  function conceal() {
    if (cf.hidden) return;
    cf.classList.remove('cf-in');
    document.documentElement.classList.remove('cf-open');
    cf.hidden = true;
    current = null;
    frame = null; ui.video.innerHTML = ''; cf.classList.remove('cf-on-video');
    if (opener) { opener.focus({ preventScroll: true }); opener = null; }
  }

  // The URL hash drives the overlay, so the phone's Back button closes it and links are shareable.
  function sync() {
    const m = location.hash.match(/^#case-([a-z0-9-]+)$/);
    if (m && fill(m[1])) reveal(); else conceal();
  }
  function close() {
    if (openedHere) { openedHere = false; history.back(); }
    else { history.replaceState(null, '', location.pathname + location.search); conceal(); }
  }

  document.querySelectorAll('[data-open-case]').forEach((b) => b.addEventListener('click', () => {
    opener = b; openedHere = true;
    playOnOpen = 'demo' in b.dataset;
    location.hash = `case-${b.dataset.openCase}`;
  }));
  cf.querySelectorAll('[data-cf-close]').forEach((el) => el.addEventListener('click', close));
  ui.prev.addEventListener('click', () => show(idx - 1));
  ui.next.addEventListener('click', () => show(idx + 1));
  addEventListener('hashchange', () => { if (!/^#case-/.test(location.hash)) openedHere = false; sync(); });
  addEventListener('keydown', (e) => {
    if (cf.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowRight') show(idx + 1);
    else if (e.key === 'ArrowLeft') show(idx - 1);
    else if (e.key === 'Tab') {
      // keep focus inside the dialog
      const f = [...cf.querySelectorAll('button:not([hidden]), a[href], iframe')].filter((el) => el.offsetParent !== null);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    }
  });
  // swipe between photos on touch screens
  let x0 = null;
  ui.stage.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  ui.stage.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 40) show(idx + (dx < 0 ? 1 : -1));
  });

  sync();
}

// A short muted loop on a project card, if assets/work/<slug>/loop.mp4 exists. Plays only while on screen.
function initLoops() {
  if (REDUCE || (navigator.connection && navigator.connection.saveData)) return;
  document.querySelectorAll('.card [data-open-case]:not([data-demo])').forEach((b) => {
    const card = b.closest('.card');
    const fig = card.querySelector('.card-fig');
    if (!fig) return;
    let v = null, dead = false;
    const io = new IntersectionObserver(([e]) => {
      if (dead) return;
      if (!e.isIntersecting) { if (v) v.pause(); return; }
      if (v) { v.play().catch(() => {}); return; }
      v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true;
      v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.setAttribute('aria-hidden', 'true');
      const img = fig.querySelector('img');
      if (img && img.complete && img.naturalWidth) v.poster = img.src;
      v.addEventListener('loadeddata', () => { fig.classList.remove('missing'); fig.classList.add('has-loop'); }, { once: true });
      v.addEventListener('error', () => { dead = true; v.remove(); io.disconnect(); }, { once: true });
      v.src = `assets/work/${b.dataset.openCase}/loop.mp4`;
      fig.prepend(v);
    }, { rootMargin: '200px 0px' });
    io.observe(card);
  });
}

// §02 system tour: one 5:42 video ties the Lam Soon card to the five system cards. It sits in the
// §02 card as a strip with a chapter bar; scrolling into U1 docks it as a mini-player that jumps to
// the chapter of whichever system card is on screen; it unplugs again when you leave U1.
const TOUR = [
  { key: 'apex', state: 'u1e', t: 13,  end: 73,  name: 'APEX Feedback', short: 'APEX' },
  { key: 'room', state: 'u1d', t: 73,  end: 131, name: 'Room Booking', short: 'Room' },
  { key: 'a3',   state: 'u1c', t: 131, end: 187, name: 'A3 Problem Solving', short: 'A3' },
  { key: 'wms',  state: 'u1b', t: 187, end: 251, name: 'Warehouse Management System', short: 'WMS' },
  { key: 'oee',  state: 'u1a', t: 251, end: 338, name: 'Margarine OEE', short: 'OEE' },
];
function initTour() {
  const fig = document.getElementById('tour');
  if (!fig) return;
  const v = document.getElementById('tourVideo');
  const slot = document.getElementById('tourSlot');
  const bar = document.getElementById('tourBar');
  const label = document.getElementById('tourLabel');
  const muteBtn = document.getElementById('tourMute');
  const bigBtn = document.getElementById('tourBig');
  const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

  const dock = document.createElement('div');
  dock.className = 'tour-dock'; dock.hidden = true;
  const shade = document.createElement('div');
  shade.className = 'tour-shade'; shade.hidden = true;
  document.body.append(shade, dock);

  // chapter bar, widths follow chapter length
  const segs = TOUR.map((c, i) => {
    const li = document.createElement('li');
    li.style.setProperty('--w', String((i === 0 ? c.end : c.end - c.t)));
    li.innerHTML = `<button type="button"><i></i><span>${String(i + 1).padStart(2, '0')} ${c.short}</span></button>`;
    li.querySelector('button').setAttribute('aria-label', `${c.name}, starts at ${fmt(c.t)}`);
    li.querySelector('button').addEventListener('click', () => (mode === 'inline' ? open(c) : seek(c, true)));
    bar.appendChild(li);
    return li;
  });
  document.querySelectorAll('[data-tour]').forEach((b) => {
    const c = TOUR.find((x) => x.key === b.dataset.tour);
    if (!c) return;
    b.textContent = `▶ Watch this part · ${fmt(c.end - c.t)}`;
    b.addEventListener('click', () => open(c));
  });

  let mode = 'inline', zone = null, held = false, back = null;
  const setMode = (m) => {
    mode = m;
    fig.dataset.mode = m;
    if (m === 'inline') { slot.appendChild(fig); dock.hidden = true; }
    else { dock.appendChild(fig); dock.hidden = false; }
    dock.classList.toggle('is-big', m === 'big');
    shade.hidden = m !== 'big';
    v.controls = m === 'big';
    document.documentElement.classList.toggle('tour-big', m === 'big');
    bigBtn.textContent = m === 'big' ? 'Minimise' : 'Expand';
    bigBtn.setAttribute('aria-label', m === 'big' ? 'Back to the small player' : 'Watch full size');
  };
  const play = () => v.play().catch(() => {});
  const seek = (c, go) => {
    if (!(v.currentTime >= c.t - 0.5 && v.currentTime < c.end)) v.currentTime = c.t;
    if (go) { held = false; play(); }
  };
  const setMuted = (m) => {
    v.muted = m;
    muteBtn.textContent = m ? 'Sound off' : 'Sound on';
    muteBtn.setAttribute('aria-pressed', String(!m));
  };
  const open = (c) => {
    // full size with sound only ever opens from a real click or key press
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    back = document.activeElement;
    setMode('big');
    if (c) v.currentTime = c.t; else if (v.currentTime < 1) v.currentTime = 0;
    setMuted(false);
    play();
    document.getElementById('tourClose').focus();
  };
  const close = () => {
    if (mode !== 'big') { held = true; v.pause(); setMode('inline'); zone = 'closed'; return; }
    setMuted(true);
    if (zone && zone !== 'closed') { setMode('dock'); seek(zone, !REDUCE); } else { v.pause(); setMode('inline'); }
    if (back) back.focus();
  };

  document.getElementById('tourPlay').addEventListener('click', () => {
    if (mode === 'inline') return open(null);
    if (v.paused) { held = false; play(); } else { held = true; v.pause(); }
  });
  document.getElementById('tourBig').addEventListener('click', () => (mode === 'big' ? close() : open(null)));
  document.getElementById('tourClose').addEventListener('click', close);
  muteBtn.addEventListener('click', () => setMuted(!v.muted));
  shade.addEventListener('click', close);
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && mode === 'big') close(); });
  document.addEventListener('click', (e) => { if (e.target.closest('[data-open-case]')) { held = true; v.pause(); } });
  v.addEventListener('play', () => fig.classList.add('is-playing'));
  v.addEventListener('pause', () => fig.classList.remove('is-playing'));

  // progress per chapter + which one is on
  v.addEventListener('timeupdate', () => {
    const t = v.currentTime;
    let on = -1;
    TOUR.forEach((c, i) => {
      const a = i === 0 ? 0 : c.t;
      segs[i].style.setProperty('--p', String(Math.max(0, Math.min(1, (t - a) / (c.end - a)))));
      if (t >= a && t < c.end) on = i;
    });
    segs.forEach((s, i) => s.classList.toggle('on', i === on));
    label.textContent = on < 0 ? 'System tour · 5:42 · all 5 systems' : `Tour ${String(on + 1).padStart(2, '0')} / 05 · ${mode === 'big' ? TOUR[on].name : TOUR[on].short}`;
  });

  // which system card is on screen
  const secs = TOUR.map((c) => document.querySelector(`[data-state="${c.state}"]`)).filter(Boolean);
  let raf = 0;
  const check = () => {
    raf = 0;
    const mid = innerHeight * 0.5;
    let hit = null;
    for (const s of secs) { const r = s.getBoundingClientRect(); if (r.top <= mid && r.bottom >= mid) { hit = s.dataset.state; break; } }
    const c = hit ? TOUR.find((x) => x.state === hit) : null;
    if (zone === 'closed') { if (!c) zone = null; return; }
    if (c === zone) return;
    zone = c;
    if (mode === 'big') return;
    if (c) {
      if (mode !== 'dock') setMode('dock');
      seek(c, !REDUCE && !held);
    } else {
      held = false;
      v.pause();
      setMode('inline');
    }
  };
  addEventListener('scroll', () => { if (!raf) raf = requestAnimationFrame(check); }, { passive: true });
  check();
}

function initUI() {
  initCounters();
  initTabs();
  initChips();
  initLogLogos();
  initScope();
  initJourney();
  initGlobe();
  initReel();
  initCaseFiles();
  initLoops();
  initTour();
}

initUI();
pageBits();
boot();
// Three 3D designs to compare: ?scene=pcb (original board), desk, lab (board wired to devices).
// The switcher in the corner only shows when a ?scene= is in the URL (for reviewing the older designs).
const SCENES = { pcb: 'A · PCB', desk: 'B · Desk', lab: 'C · Wired board', world: 'D · World' };
const sceneName = SCENES[new URLSearchParams(location.search).get('scene')] ? new URLSearchParams(location.search).get('scene') : 'desk';
if (sceneName === 'pcb') start();
else if (sceneName === 'world') startWorld({ CALLOUTS, REDUCE });
else if (sceneName === 'desk') startDesk({ CALLOUTS, REDUCE, receiptCanvas, nfcCardCanvas, leafCanvas });
else startLab({ CALLOUTS, REDUCE, boardTexture, oledCanvas, drawOLED, receiptCanvas, nfcCardCanvas });
if (new URLSearchParams(location.search).has('scene')) {
  const sw = document.createElement('nav');
  sw.className = 'scene-switch mono'; sw.setAttribute('aria-label', '3D design');
  sw.innerHTML = '<span>3D design</span>' + Object.entries(SCENES).map(([k, label]) =>
    `<a href="?scene=${k}"${k === sceneName ? ' aria-current="true"' : ''}>${label}</a>`).join('');
  document.body.appendChild(sw);
}
