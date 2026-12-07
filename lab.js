import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { codeCanvas, appCanvas, contactCanvas, keyboardCanvas } from './desk.js';

/* ════════════════════════════════════════════════════════════
   KI-03: the board, plugged in.
   A realistic dev board in the middle; every device that runs my work
   is wired to it. Scrolling sends current down the cable to the device
   a section is about, and its screen shows that system.
   ════════════════════════════════════════════════════════════ */

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

// laser-etched lid of the ESP32 module
function canTexture() {
  const cv = canvas(512, 512), g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 512, 512); gr.addColorStop(0, '#c9ccd0'); gr.addColorStop(0.5, '#e4e6e8'); gr.addColorStop(1, '#aeb1b5');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.04})`; g.fillRect(0, Math.random() * 512, 512, 1); }
  g.fillStyle = '#55585c'; g.font = '700 50px "IBM Plex Mono", monospace'; g.fillText('ESP32-WROOM-32E', 30, 120);
  g.font = '500 30px "IBM Plex Mono", monospace';
  ['KI-01 · rev 2026', 'FCC ID: 2AC7Z-ESPWROOM32E', 'R 211-161007', 'MOD-U1 · 240 MHz'].forEach((t, i) => g.fillText(t, 30, 200 + i * 52));
  g.strokeStyle = '#55585c'; g.lineWidth = 4; g.strokeRect(380, 390, 90, 90);
  for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) if ((i * 7 + j * 3) % 4 < 2) g.fillRect(388 + i * 13, 398 + j * 13, 11, 11);
  return cv;
}
// the printed antenna end of the module
function antTexture() {
  const cv = canvas(512, 160), g = cv.getContext('2d');
  g.fillStyle = '#121a24'; g.fillRect(0, 0, 512, 160);
  g.strokeStyle = '#c99a3e'; g.lineWidth = 9; g.beginPath(); g.moveTo(30, 140);
  for (let i = 0; i < 9; i++) { const x = 40 + i * 50; g.lineTo(x, 30); g.lineTo(x + 25, 30); g.lineTo(x + 25, 120); g.lineTo(x + 50, 120); }
  g.stroke();
  return cv;
}
// red PN532 NFC module
function nfcTexture() {
  const cv = canvas(512, 400), g = cv.getContext('2d');
  g.fillStyle = '#7d1712'; g.fillRect(0, 0, 512, 400);
  g.strokeStyle = '#d9a648'; g.lineWidth = 6;
  for (let i = 0; i < 6; i++) { const p = 24 + i * 16; g.strokeRect(p, p, 512 - p * 2, 400 - p * 2); }
  g.fillStyle = '#f0e6d0'; g.font = '600 26px "IBM Plex Mono", monospace'; g.fillText('PN532 NFC · NFC1', 150, 210);
  return cv;
}

export async function startLab({ CALLOUTS, REDUCE, boardTexture, oledCanvas, drawOLED, receiptCanvas, nfcCardCanvas }) {
  const cvs = document.getElementById('scene');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas: cvs, antialias: true, powerPreference: 'high-performance' }); }
  catch (e) { document.documentElement.classList.add('no-webgl'); return; }
  try { await Promise.all([document.fonts.load('600 34px "IBM Plex Mono"'), document.fonts.load('800 96px "Archivo"')]); } catch (e) { /* fallback */ }

  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const aniso = renderer.capabilities.getMaxAnisotropy();

  const BG = 0x0b0c0a;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(BG); scene.fog = new THREE.Fog(BG, 24, 46);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 140);
  const loader = new THREE.TextureLoader();
  const ctex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; return t; };
  const shadowy = (o) => { o.traverse((m) => { if (m.isMesh && !m.material.isShaderMaterial) { m.castShadow = true; m.receiveShadow = true; } }); return o; };

  const env = 0.6;
  const M = {
    alu: new THREE.MeshStandardMaterial({ color: 0x9a9da1, roughness: 0.32, metalness: 0.9, envMapIntensity: env }),
    aluDark: new THREE.MeshStandardMaterial({ color: 0x3a3c3f, roughness: 0.35, metalness: 0.85, envMapIntensity: env }),
    black: new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.35, metalness: 0.2, envMapIntensity: env }),
    plastic: new THREE.MeshStandardMaterial({ color: 0x1a1b1c, roughness: 0.6, envMapIntensity: env }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd4a548, roughness: 0.25, metalness: 1, envMapIntensity: 1 }),
    tin: new THREE.MeshStandardMaterial({ color: 0xcfd1d4, roughness: 0.3, metalness: 1, envMapIntensity: 1 }),
    mask: new THREE.MeshStandardMaterial({ color: 0x10150f, roughness: 0.5, metalness: 0.15, envMapIntensity: env }),
    blue: new THREE.MeshStandardMaterial({ color: 0x143a7a, roughness: 0.45, metalness: 0.15, envMapIntensity: env }),
    ic: new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4, metalness: 0.2 }),
    cap: new THREE.MeshStandardMaterial({ color: 0xa98457, roughness: 0.6 }),
    white: new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.55, envMapIntensity: env }),
  };

  /* ── bench: a dark ESD mat with a faint grid ── */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: 0x141614, roughness: 0.75, metalness: 0.05 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const grid = new THREE.GridHelper(80, 80, 0x262823, 0x1c1e1a); grid.position.y = 0.005; scene.add(grid);

  /* ── the board ─────────────────────────── */
  const BW = 7, BD = 4.4, BY = 0.6;           // board size, and height on its standoffs
  const board = new THREE.Group(); board.position.y = BY; scene.add(board);
  const parts = [];
  const addPart = (o, lift, delay = 0, tilt = 0) => { board.add(o); parts.push({ o, y: o.position.y, rx: o.rotation.x, lift, delay, tilt }); return o; };
  const anchors = {};
  const anchor = (id, parent, x, y, z) => { const a = new THREE.Object3D(); a.position.set(x, y, z); parent.add(a); anchors[id] = a; };

  const pcb = new THREE.Mesh(new RoundedBoxGeometry(BW, 0.16, BD, 4, 0.06), M.mask); board.add(pcb);
  const silk = new THREE.Mesh(new THREE.PlaneGeometry(BW, BD), new THREE.MeshStandardMaterial({ map: boardTexture(), transparent: true, roughness: 0.55, metalness: 0.2 }));
  silk.rotation.x = -Math.PI / 2; silk.position.y = 0.081; board.add(silk);
  for (const [x, z] of [[-3.2, -1.9], [3.2, -1.9], [-3.2, 1.9], [3.2, 1.9]]) {
    const so = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, BY, 6), M.tin); so.position.set(x, -BY / 2, z); board.add(so);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.04, 8, 20), M.gold); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.085, z); board.add(ring);
  }

  // U1: ESP32-WROOM module (carrier, metal can, printed antenna)
  const mod = new THREE.Group(); mod.position.set(-1.7, 0.12, 0.1);
  mod.add(new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.08, 2.55), M.blue));
  const ant = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.56), new THREE.MeshStandardMaterial({ map: ctex(antTexture()), roughness: 0.4, metalness: 0.4 }));
  ant.rotation.x = -Math.PI / 2; ant.position.set(0, 0.041, -0.98); mod.add(ant);
  const pads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.085, 0.05), M.gold, 38);
  { const o = new THREE.Object3D(); let n = 0;
    for (let i = 0; i < 14; i++) for (const x of [-0.9, 0.9]) { o.position.set(x, 0, -0.55 + i * 0.13); o.updateMatrix(); pads.setMatrixAt(n++, o.matrix); }
    for (let i = 0; i < 10; i++) { o.position.set(-0.6 + i * 0.13, 0, 1.27); o.rotation.y = Math.PI / 2; o.updateMatrix(); pads.setMatrixAt(n++, o.matrix); o.rotation.y = 0; } }
  mod.add(pads);
  anchor('ant', mod, -0.5, 0.06, -1.0);
  addPart(mod, 0.5, 0.05);
  const shield = new THREE.Group(); shield.position.set(-1.7, 0.27, 0.42);
  shield.add(new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.2, 1.78, 2, 0.02), M.tin));
  const canTop = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.78), new THREE.MeshStandardMaterial({ map: ctex(canTexture()), roughness: 0.35, metalness: 0.85, envMapIntensity: 1 }));
  canTop.rotation.x = -Math.PI / 2; canTop.position.y = 0.101; shield.add(canTop);
  anchor('shield', shield, 0.8, 0.1, -0.3);
  addPart(shield, 2.2, 0.15, -0.15);
  const die = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.06, 0.7), M.ic); die.position.set(-1.7, 0.2, 0.42);
  anchor('die', die, 0.35, 0.04, 0);
  addPart(die, 1.2, 0.1, 0.1);

  // DSP1: 0.96" OLED module on four header pins (Dapur Kayu Mak)
  const dsp = new THREE.Group(); dsp.position.set(1.75, 0.45, 1.05);
  dsp.add(new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.05, 1.5), M.blue));
  const glass = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.04, 1.0), M.black); glass.position.set(0, 0.045, 0.12); dsp.add(glass);
  const oled = oledCanvas(); const oledTex = ctex(oled);
  const oScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 0.8), new THREE.MeshBasicMaterial({ map: oledTex, toneMapped: false, color: 0xbdbdbd }));
  oScreen.rotation.x = -Math.PI / 2; oScreen.position.set(0, 0.067, 0.12); dsp.add(oScreen);
  for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), M.gold); p.position.set(-0.3 + i * 0.2, -0.2, -0.62); dsp.add(p); }
  addPart(dsp, 1.0, 0.2, -0.08);

  // NFC1: PN532 module with its coil; the child's card taps it (Taska)
  const nfc = new THREE.Group(); nfc.position.set(1.75, 0.22, -1.05);
  nfc.add(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.05, 1.35), new THREE.MeshStandardMaterial({ map: ctex(nfcTexture()), roughness: 0.45, metalness: 0.2 })));
  const nfcChip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.06, 0.3), M.ic); nfcChip.position.set(0.55, 0.05, 0.35); nfc.add(nfcChip);
  const tapCard = new THREE.Group();
  tapCard.add(new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.022, 0.54, 3, 0.01), M.white));
  const cardFace = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.52), new THREE.MeshStandardMaterial({ map: ctex(nfcCardCanvas()), roughness: 0.55 }));
  cardFace.rotation.x = -Math.PI / 2; cardFace.position.y = 0.012; tapCard.add(cardFace); nfc.add(tapCard);
  const rippleMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.34, 48), rippleMat); ripple.rotation.x = -Math.PI / 2; ripple.position.y = 0.05; nfc.add(ripple);
  addPart(nfc, 1.3, 0.22, 0.1);

  // J1 headers, USB-C, buttons, status LED, passives
  const header = new THREE.Group(); header.position.set(0.9, 0.2, 1.95);
  header.add(new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.24, 0.26), M.plastic));
  const pins = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.62, 0.06), M.gold, 18);
  { const o = new THREE.Object3D(); for (let i = 0; i < 18; i++) { o.position.set(-2.15 + i * 0.253, 0.12, 0); o.updateMatrix(); pins.setMatrixAt(i, o.matrix); } }
  header.add(pins); anchor('header', header, 2.2, 0.4, 0); addPart(header, 0.9, 0.2);
  const usb = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.26, 0.85, 3, 0.1), M.tin); usb.position.set(-3.28, 0.2, 1.3);
  anchor('usb', usb, -0.31, 0, 0); addPart(usb, 0.7, 0.12);
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff5a1f, emissiveIntensity: 3 });
  const led = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.14), ledMat); led.position.set(-0.35, 0.13, -1.85);
  anchor('led', led, -0.11, 0.05, 0); addPart(led, 1.5, 0.25);
  for (const z of [-1.0, -0.3]) {
    const b = new THREE.Group(); b.position.set(-3.0, 0.15, z);
    b.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.42), M.tin));
    const cp = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.1, 20), M.plastic); cp.position.y = 0.11; b.add(cp);
    if (z === -1.0) anchor('sw', b, 0, 0.16, 0);
    addPart(b, 1.0, 0.18);
  }
  { const rnd = (() => { let a = 7; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
    for (const [mat, n, lift] of [[M.cap, 30, 0.45], [M.ic, 30, 0.7]]) {
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.17, 0.07, 0.09), mat, n); const o = new THREE.Object3D(); let c = 0;
      while (c < n) { const x = -0.65 + rnd() * 1.4, z = -1.6 + rnd() * 3.2; o.position.set(x, 0.115, z); o.rotation.y = rnd() < 0.5 ? 0 : Math.PI / 2; o.updateMatrix(); im.setMatrixAt(c++, o.matrix); }
      const gp = new THREE.Group(); gp.add(im); addPart(gp, lift, 0.08);
    } }
  // P1: capacitive soil probe off the right edge (AgroEzuran)
  const probe = new THREE.Group();
  const conn = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.9), M.plastic); conn.position.set(3.32, 0.2, 0); probe.add(conn);
  const pBase = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 1.0), M.mask); pBase.position.set(3.95, 0.12, 0); probe.add(pBase);
  for (const z of [-0.28, 0.28]) {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.06, 0.26), M.mask); prong.position.set(5.4, 0.12, z); probe.add(prong);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.01, 0.06), M.gold); strip.position.set(5.35, 0.155, z); probe.add(strip);
  }
  const probeLedMat = new THREE.MeshStandardMaterial({ color: 0x28c840, emissive: 0x28c840, emissiveIntensity: 0.3 });
  const probeLed = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 0.1), probeLedMat); probeLed.position.set(3.75, 0.17, -0.3); probe.add(probeLed);
  addPart(probe, 0.2, 0.2);
  shadowy(board);

  /* ── devices around the board ──────────── */
  const screens = {};
  function makeScreen(name, w, h) {
    const m = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
    screens[name] = { mesh, mat: m, aspect: w / h, key: '' }; return mesh;
  }
  const place = (g, x, z, ry) => { g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); return g; };

  // laptop, left
  const laptop = place(new THREE.Group(), -8.6, 1.2, 0.62);
  { const b = new THREE.Mesh(new RoundedBoxGeometry(3.4, 0.14, 2.3, 4, 0.05), M.alu); b.position.y = 0.07; laptop.add(b);
    const kb = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.15), new THREE.MeshStandardMaterial({ map: ctex(keyboardCanvas()), roughness: 0.7 }));
    kb.rotation.x = -Math.PI / 2; kb.position.set(0, 0.142, -0.32); laptop.add(kb); }
  const lid = new THREE.Group(); lid.position.set(0, 0.14, -1.13); lid.rotation.x = -0.3; laptop.add(lid);
  { const body = new THREE.Mesh(new RoundedBoxGeometry(3.4, 2.2, 0.07, 4, 0.03), M.alu); body.position.y = 1.1; lid.add(body);
    const bz = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.1), M.black); bz.position.set(0, 1.1, 0.0355); lid.add(bz); }
  const lapScreen = makeScreen('laptop', 3.12, 1.95); lapScreen.position.set(0, 1.07, 0.037); lid.add(lapScreen);
  shadowy(laptop);

  // big monitor, back left: the plant TV
  const monitor = place(new THREE.Group(), -4.6, -6.0, 0.3);
  { const b = new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.08, 1.3, 3, 0.03), M.aluDark); b.position.y = 0.04; monitor.add(b);
    const nk = new THREE.Mesh(new RoundedBoxGeometry(0.34, 2.6, 0.14, 3, 0.05), M.aluDark); nk.position.set(0, 1.3, -0.35); monitor.add(nk);
    const body = new THREE.Mesh(new RoundedBoxGeometry(6.4, 3.7, 0.16, 4, 0.05), M.black); body.position.set(0, 3.3, -0.24); monitor.add(body); }
  const monScreen = makeScreen('monitor', 6.24, 3.51); monScreen.position.set(0, 3.32, -0.159); monitor.add(monScreen);
  shadowy(monitor);

  // tablet on a stand, right
  const tablet = place(new THREE.Group(), 8.4, 0.4, -0.6);
  { const b = new THREE.Mesh(new RoundedBoxGeometry(1.3, 0.06, 1.0, 3, 0.02), M.aluDark); b.position.y = 0.03; tablet.add(b);
    const a = new THREE.Mesh(new RoundedBoxGeometry(0.55, 1.1, 0.06, 3, 0.02), M.aluDark); a.position.set(0, 0.55, -0.15); a.rotation.x = -0.3; tablet.add(a); }
  const tab = new THREE.Group(); tab.position.set(0, 1.25, 0); tab.rotation.x = -0.32; tablet.add(tab);
  tab.add(new THREE.Mesh(new RoundedBoxGeometry(2.9, 1.9, 0.07, 4, 0.03), M.black));
  const tabScreen = makeScreen('tablet', 2.72, 1.7); tabScreen.position.z = 0.036; tab.add(tabScreen);
  shadowy(tablet);

  // phone in a dock, front right
  const phone = place(new THREE.Group(), 5.6, 4.6, -0.45);
  { const d = new THREE.Mesh(new RoundedBoxGeometry(0.95, 0.22, 0.62, 3, 0.06), M.plastic); d.position.y = 0.11; phone.add(d); }
  const ph = new THREE.Group(); ph.position.set(0, 0.95, -0.05); ph.rotation.x = -0.26; phone.add(ph);
  ph.add(new THREE.Mesh(new RoundedBoxGeometry(0.78, 1.6, 0.07, 4, 0.1), M.aluDark));
  { const f = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 1.56), M.black); f.position.z = 0.0355; ph.add(f); }
  const phScreen = makeScreen('phone', 0.7, 1.5); phScreen.position.z = 0.037; ph.add(phScreen);
  shadowy(phone);

  // receipt printer, back right (Halfday Cafe)
  const printer = place(new THREE.Group(), 5.6, -5.2, -0.35);
  { const b = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.66, 1.2, 4, 0.1), M.plastic); b.position.y = 0.33; printer.add(b);
    const s = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.02, 0.07), M.black); s.position.set(0, 0.665, -0.2); printer.add(s); }
  const prLedMat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff5a1f, emissiveIntensity: 1 });
  { const l = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.09), prLedMat); l.position.set(0.6, 0.67, 0.4); printer.add(l); }
  const rTex = ctex(receiptCanvas());
  const paperGeo = new THREE.PlaneGeometry(0.95, 1.5); paperGeo.translate(0, 0.75, 0);
  const paper = new THREE.Mesh(paperGeo, new THREE.MeshStandardMaterial({ map: rTex, color: 0x9d998f, roughness: 0.95, side: THREE.DoubleSide }));
  paper.position.set(0, 0.67, -0.2); paper.rotation.x = -0.28; printer.add(paper);
  shadowy(printer);

  /* ── cables: board connector -> floor -> device; current pulses along them ── */
  const cableShader = () => new THREE.ShaderMaterial({
    uniforms: { uP: { value: 0 }, uI: { value: 0 }, uHot: { value: new THREE.Color(0xff5a1f) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uP; uniform float uI; uniform vec3 uHot; varying vec2 vUv; varying vec3 vN;
      void main(){
        float l = 0.35 + 0.65 * max(dot(vN, normalize(vec3(0.2, 0.9, 0.4))), 0.0);
        vec3 c = vec3(0.045, 0.047, 0.045) * l + vec3(0.05) * pow(l, 12.0);
        float d = fract(uP - vUv.x * 4.0);
        float head = exp(-pow((d - 0.5) * 12.0, 2.0));
        c += uHot * (head * 3.5 + 0.12) * uI;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const cables = {};
  const wv = new THREE.Vector3();
  function cable(name, from, toObj, toLocal) {
    scene.updateMatrixWorld(true);
    const a = new THREE.Vector3(...from);
    const b = toObj.localToWorld(new THREE.Vector3(...toLocal));
    const dir = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize();
    const pts = [
      a, a.clone().addScaledVector(dir, 0.7).setY(a.y - 0.05),
      a.clone().addScaledVector(dir, 1.5).setY(0.08),
      new THREE.Vector3(lerp(a.x, b.x, 0.55), 0.08, lerp(a.z, b.z, 0.55) + 0.4),
      b.clone().addScaledVector(dir, -0.9).setY(0.08), b,
    ];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.4);
    const mat = cableShader();
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 160, 0.07, 10, false), mat);
    scene.add(mesh);
    // a plug at the device end
    const plug = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.14, 0.34, 2, 0.04), M.plastic);
    plug.position.copy(b); plug.lookAt(b.clone().add(dir)); plug.castShadow = true; scene.add(plug);
    cables[name] = mat;
  }
  // board connectors in world space (board group sits at y = BY)
  cable('laptop', [-3.5, BY + 0.2, 1.3], laptop, [1.72, 0.07, 0.2]);
  cable('monitor', [-2.2, BY + 0.15, -2.2], monitor, [0.5, 0.05, 0.3]);
  cable('tablet', [3.5, BY + 0.2, -1.5], tablet, [0, 0.05, 0.5]);
  cable('phone', [2.6, BY + 0.2, 2.2], phone, [0, 0.12, 0.31]);
  cable('printer', [1.8, BY + 0.15, -2.2], printer, [0, 0.1, 0.6]);

  /* ── lights ─────────────────────────────── */
  const key = new THREE.SpotLight(0xfff0dc, 420, 0, 0.62, 0.7, 2);
  key.position.set(-2, 16, 6); key.target.position.set(0, 0, -0.5);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.radius = 4;
  scene.add(key, key.target);
  scene.add(new THREE.HemisphereLight(0x9fb4d8, 0x14100c, 0.4));
  const rim = new THREE.PointLight(0xff5a1f, 26, 22, 2); rim.position.set(-7, 4, -6); scene.add(rim);

  /* ── screen content (same screens as the desk) ── */
  const TEX = {};
  function img(k, src, crop) { const t = loader.load(src, () => fitAll()); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; TEX[k] = { t, crop }; }
  function cnv(k, cv) { TEX[k] = { t: ctex(cv) }; }
  function fit(e, aspect) {
    const im = e.t.image; if (!im || !im.width) return;
    const W = im.width, H = im.height; let [x, y, w, h] = e.crop || [0, 0, W, H];
    if (w / h > aspect) { const nw = h * aspect; x += (w - nw) / 2; w = nw; } else { h = w / aspect; }
    e.t.repeat.set(w / W, h / H); e.t.offset.set(x / W, 1 - (y + h) / H);
  }
  function fitAll() { for (const s of Object.values(screens)) if (s.key && TEX[s.key]) fit(TEX[s.key], s.aspect); }
  const W = 'assets/work/';
  img('oee-tv', W + 'lamsoon-oee/01.webp'); img('oee-gm', W + 'lamsoon-oee/02.webp'); img('oee-tab', W + 'lamsoon-oee/03.webp');
  img('wms-phone', W + 'lamsoon-wms/01.webp', [48, 44, 314, 684]); img('wms-dash', W + 'lamsoon-wms/04.webp');
  img('a3', W + 'lamsoon-a3/01.webp'); img('room', W + 'lamsoon-room/01.webp');
  img('apex-phone', W + 'lamsoon-apex/01.webp', [48, 44, 322, 698]); img('apex-queue', W + 'lamsoon-apex/02.webp');
  cnv('code', codeCanvas()); cnv('contact', contactCanvas());
  cnv('agro-phone', appCanvas(600, 1280, { app: 'AgroEzuran', sub: 'FIELD NODE 01 · LIVE', accent: '#2f7d3a', listTitle: 'Today',
    stats: [['Soil', '41.8%'], ['Rain', '72%', 1], ['Pump', 'HOLD'], ['Leaf', 'Blight', 1]],
    rows: [['Leaf scan · blight', '94%', 1], ['Irrigation skipped', 'RAIN'], ['Soil dry · bed 3', '35%', 1], ['Pump ran 6 min', '07:10']] }));
  cnv('agro-dash', appCanvas(1600, 900, { app: 'AgroEzuran', sub: 'FARM DASHBOARD · 3 NODES', accent: '#2f7d3a', listTitle: 'Alerts',
    stats: [['Soil avg', '41.8%'], ['Rain chance', '72%', 1], ['Water saved', '34%'], ['Leaf health', '2 alerts', 1]],
    rows: [['Bed 3 · blight detected by ESP32-CAM', '94% · 08:12', 1], ['Irrigation held: rain expected', '72%'], ['Node 02 battery', '81%']] }));
  cnv('dapur-phone', appCanvas(600, 1280, { app: 'Dapur Kayu Mak', sub: 'ORDER #1042', accent: '#7a4a2a', listTitle: 'Your order',
    stats: [['Total', 'RM 38'], ['Pay', 'PAID', 1]],
    rows: [['Nasi lemak ayam ×2', 'RM 22'], ['Kuih lapis ×6', 'RM 9'], ['Teh tarik ×2', 'RM 7'], ['DuitNow QR', 'PAID', 1]] }));
  cnv('rotee-tab', appCanvas(1600, 1000, { app: 'ROTEE', sub: 'FEFO · FIRST EXPIRED, FIRST OUT', accent: '#c46a1c', listTitle: 'Sell next',
    stats: [['Batches', '24'], ['Expiring today', '3', 1], ['Waste cut', '40%']],
    rows: [['B-0412 · Croissant', 'MARK DOWN · 9h', 1], ['B-0415 · Sourdough', 'SELL FIRST · 21h'], ['B-0418 · Bun', 'SELL FIRST · 30h']] }));
  cnv('taska-phone', appCanvas(600, 1280, { app: 'Taska Zurah', sub: 'PARENT APP', accent: '#6b3fa0', listTitle: 'Aisyah today',
    stats: [['In', '08:02', 1], ['Out', '—']],
    rows: [['Checked in by NFC', '08:02', 1], ['Breakfast', 'DONE'], ['Nap', '13:00'], ['Pickup expected', '17:30']] }));
  cnv('cafe-pos', appCanvas(1600, 1000, { app: 'Halfday Cafe', sub: 'POINT OF SALE', accent: '#1f1f1f', listTitle: 'Order #208',
    stats: [['Items', '3'], ['Total', 'RM 27.50', 1], ['Table', '4']],
    rows: [['Iced latte', 'RM 11.00'], ['Croffle', 'RM 9.50'], ['Americano', 'RM 7.00'], ['Sent to printer', 'PRINTING', 1]] }));

  /* ════════════════════════════════════════
     SCROLL CHOREOGRAPHY
     live: which cables carry current. focus: which screen is bright.
     ════════════════════════════════════════ */
  const DEV = ['laptop', 'monitor', 'tablet', 'phone'];
  const CAB = ['laptop', 'monitor', 'tablet', 'phone', 'printer'];
  const v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion();
  scene.updateMatrixWorld(true);
  function view(mesh, dist, yaw = 0, pitch = 0.12) {
    mesh.getWorldPosition(v); mesh.getWorldQuaternion(q);
    n.set(0, 0, 1).applyQuaternion(q).applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw); n.y += pitch; n.normalize();
    return { c: [v.x + n.x * dist, v.y + n.y * dist, v.z + n.z * dist], t: [v.x, v.y, v.z] };
  }
  const LS = { laptop: 'a3', monitor: 'oee-tv', tablet: 'oee-tab', phone: 'wms-phone' };
  const P3 = { laptop: 'code', monitor: 'agro-dash', tablet: 'rotee-tab', phone: 'agro-phone' };
  const base = { pow: 1, ox: 0.21, lb: 0, ex: 0, focus: -1, live: [], act: '' };
  const S = {
    hero:    { ...base, c: [8.5, 8.8, 14.5], t: [-0.4, 0.6, -0.4], pow: 0.35, scr: LS },
    build:   { ...base, c: [9.6, 9.4, 9.2], t: [0.6, 1.0, -1.2], ex: 1, lb: 1, ox: -0.06, scr: { ...LS, laptop: 'code' } },
    xp:      { ...base, c: [2.5, 11, 19], t: [-1.2, 1.2, -1.5], live: ['laptop', 'monitor', 'tablet', 'phone'], scr: LS },
    u1a:     { ...base, ...view(tabScreen, 6.2, 0.35, 0.15), focus: 2, live: ['tablet', 'monitor'], scr: { ...LS, laptop: 'oee-gm' } },
    u1b:     { ...base, ...view(phScreen, 4.6, 0.2, 0.2), focus: 3, live: ['phone'], scr: { ...LS, laptop: 'wms-dash' } },
    u1c:     { ...base, ...view(lapScreen, 7.5, 0.1, 0.18), focus: 0, live: ['laptop'], scr: LS },
    u1d:     { ...base, ...view(lapScreen, 7.5, -0.3, 0.22), focus: 0, live: ['laptop'], scr: { ...LS, laptop: 'room' } },
    u1e:     { ...base, ...view(phScreen, 4.6, -0.25, 0.15), focus: 3, live: ['phone'], scr: { ...LS, laptop: 'apex-queue', phone: 'apex-phone' } },
    probe:   { ...base, c: [7.8, 4.6, 6.8], t: [4.6, BY, 0.6], live: ['phone'], act: 'agro', scr: P3 },
    oled:    { ...base, c: [3.4, 4.4, 5.4], t: [1.75, BY + 0.4, 1.0], live: ['phone'], scr: { ...P3, phone: 'dapur-phone' } },
    xtal:    { ...base, ...view(tabScreen, 6.0, 0.4, 0.2), focus: 2, live: ['tablet'], scr: P3 },
    nfc:     { ...base, c: [2.6, 4.6, 2.6], t: [1.8, BY + 0.3, -1.05], live: ['phone'], act: 'nfc', scr: { ...P3, phone: 'taska-phone' } },
    printer: { ...base, c: [10.5, 4.6, -1.0], t: [5.4, 0.9, -5.0], live: ['printer'], act: 'printer', scr: { ...P3, laptop: 'cafe-pos' } },
    record:  { ...base, c: [0.0, 24, 8], t: [0, 0, -0.8], ox: 0, live: CAB, scr: LS },
    contact: { ...base, c: [9, 11, 17], t: [0, 0.8, -1], ox: 0.3, pow: 0.6, live: ['phone'], focus: 3, scr: { ...LS, phone: 'contact' } },
  };

  let mobile = false;
  const stateFor = (name) => {
    const s = S[name] || S.hero; if (!mobile) return s;
    return { ...s, c: s.c.map((x, i) => s.t[i] + (x - s.t[i]) * 1.55), ox: 0 };
  };
  const secs = [...document.querySelectorAll('[data-state]')];
  let tops = [];
  const measure = () => { tops = secs.map((s) => s.getBoundingClientRect().top + scrollY); };
  const NUM = ['pow', 'ox', 'lb', 'ex'];
  const fArr = (s) => DEV.map((_, i) => (s.focus < 0 ? 1 : s.focus === i ? 1 : 0.3));
  const lArr = (s) => CAB.map((c) => (s.live.includes(c) ? 1 : 0));
  const blend = (a, b, t) => {
    const o = { c: a.c.map((x, i) => lerp(x, b.c[i], t)), t: a.t.map((x, i) => lerp(x, b.t[i], t)),
      f: fArr(a).map((x, i) => lerp(x, fArr(b)[i], t)), l: lArr(a).map((x, i) => lerp(x, lArr(b)[i], t)) };
    for (const k of NUM) o[k] = lerp(a[k], b[k], t);
    return o;
  };
  function targetAt(y) {
    const vh = innerHeight;
    for (let i = 0; i < secs.length - 1; i++) {
      const s = tops[i + 1] - vh, e = tops[i + 1];
      const A = stateFor(secs[i].dataset.state);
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
  function setScreens(st) {
    for (const d of DEV) {
      const key = st.scr[d], s = screens[d];
      if (s.key === key) continue;
      s.key = key; s.flash = 1;
      const e = TEX[key]; s.mat.map = e.t; s.mat.needsUpdate = true; fit(e, s.aspect);
    }
  }

  /* ── callouts (the original PCB tags) ───── */
  const coWrap = document.getElementById('callouts');
  const SVGNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('class', 'co-svg'); coWrap.appendChild(svg);
  const coEls = CALLOUTS.filter((c) => anchors[c.id]).map((c) => {
    const el = document.createElement('div'); el.className = 'co';
    el.innerHTML = `<div class="co-box"><span class="mono">${c.tag}</span><span>${c.text}</span></div>`; coWrap.appendChild(el);
    const line = document.createElementNS(SVGNS, 'polyline'); svg.appendChild(line);
    const dot = document.createElementNS(SVGNS, 'circle'); dot.setAttribute('r', '5'); svg.appendChild(dot);
    return { el, a: anchors[c.id], line, dot, ax: 0, ay: 0, sy: -1, bh: 0 };
  });
  const v3 = new THREE.Vector3();

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.45, 0.5, 0.9);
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
  let lastActive = null, tapT = 0, printT = 0, oledT = 0, oledN = 0;

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime, motion = REDUCE ? 0 : 1;
    const tgt = targetAt(scrollY), k = REDUCE ? 1 : 1 - Math.exp(-dt * 4);
    for (let i = 0; i < 3; i++) { cur.c[i] = lerp(cur.c[i], tgt.c[i], k); cur.t[i] = lerp(cur.t[i], tgt.t[i], k); }
    cur.f = cur.f.map((x, i) => lerp(x, tgt.f[i], k)); cur.l = cur.l.map((x, i) => lerp(x, tgt.l[i], k));
    for (const key of NUM) cur[key] = lerp(cur[key], tgt[key], k);
    const act = activeAt(scrollY);
    if (act !== lastActive) { lastActive = act; setScreens(act); }

    // explode the board parts upward (the §01 view)
    for (const p of parts) {
      const e = smooth(cur.ex * 1.3 - p.delay);
      p.o.position.y = p.y + p.lift * e; p.o.rotation.x = p.rx + p.tilt * e;
    }
    // screens: brightness from power and focus
    DEV.forEach((d, i) => {
      const s = screens[d]; s.flash = Math.max(0, (s.flash || 0) - dt * 3);
      s.mat.color.setScalar(smooth(cur.pow) * (0.25 + 0.6 * cur.f[i]) * (1 - s.flash * 0.6));
    });
    // current flows down every live cable
    CAB.forEach((c, i) => { cables[c].uniforms.uP.value = t * 0.6 * motion + i * 0.21; cables[c].uniforms.uI.value = 0.15 + cur.l[i] * 0.85; });
    ledMat.emissiveIntensity = (REDUCE || Math.floor(t * 1.1) % 2 === 0) ? 4 : 0.5;

    // OLED: a Dapur Kayu Mak order is paid by DuitNow QR
    oledT += dt; const ph2 = oledT / 2.4; if (ph2 > 1.5) { oledT = 0; oledN++; }
    drawOLED(oled, oledN, REDUCE ? 1 : ph2); oledTex.needsUpdate = true;

    // Taska tap
    const tapping = act.act === 'nfc' && !REDUCE; if (tapping) tapT += dt;
    const c = tapT % 3.2;
    const down = !tapping ? 0 : c < 0.7 ? smooth(c / 0.7) : c < 1.6 ? 1 : c < 2.3 ? 1 - smooth((c - 1.6) / 0.7) : 0;
    tapCard.visible = tapping; tapCard.position.set(0.05, 0.06 + (1 - down) * 0.8, 0); tapCard.rotation.set((1 - down) * -0.35, 0.15, (1 - down) * 0.12);
    const on = tapping && c >= 0.7 && c < 1.6, rp = on ? (c - 0.7) / 0.9 : 0;
    ripple.scale.setScalar(1 + rp * 2.2); rippleMat.opacity = on ? (1 - rp) * 0.9 : 0;

    // Agro probe LED pulses while it reads the soil
    probeLedMat.emissiveIntensity = act.act === 'agro' ? 1.5 + Math.sin(t * 5) * 1.2 * motion : 0.3;

    // Halfday printer
    const printing = act.act === 'printer'; printT = printing ? (printT + dt) % 5 : 0;
    const pp = REDUCE ? 1 : printing ? smooth(printT / 3) : 0.35;
    paper.scale.y = Math.max(0.001, pp); rTex.repeat.set(1, Math.max(0.001, pp)); rTex.offset.set(0, 1 - pp);
    prLedMat.emissiveIntensity = printing && printT < 3 ? (Math.floor(t * 6) % 2 ? 3 : 0.4) : 1;

    // camera
    mouse.sx = lerp(mouse.sx, mouse.x, 0.05); mouse.sy = lerp(mouse.sy, mouse.y, 0.05);
    const par = mobile ? 0 : 0.6 * motion;
    camera.position.set(cur.c[0] + mouse.sx * par + Math.sin(t * 0.3) * 0.08 * motion, cur.c[1] - mouse.sy * par * 0.6, cur.c[2]);
    look.set(cur.t[0], cur.t[1], cur.t[2]); camera.lookAt(look);
    const w = innerWidth, h = innerHeight;
    if (Math.abs(cur.ox) > 0.002) camera.setViewOffset(w, h, -cur.ox * w, 0, w, h); else camera.clearViewOffset();

    // callouts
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
