import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/* ════════════════════════════════════════════════════════════
   KI-02: the desk the work was built on.
   Every project runs on a real device here: the camera moves to the
   device a section is about, and its screen shows that system.
   Built from primitives in code, with the real screenshots on the screens.
   ════════════════════════════════════════════════════════════ */

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };

// what each callout is pinned to on the desk
const TAGS = {
  shield: 'LAPTOP · Work', die: 'LAPTOP · Stack', ant: 'TROPHY · Awards', led: 'LAMP · Status',
  header: 'BOOKS · Education', sw: 'ESP32 · Workshop', usb: 'PHONE · Contact',
};

/* ── canvases for the screens that have no screenshot ───────── */
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rrect(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

export function codeCanvas() {
  const cv = canvas(1600, 1000), g = cv.getContext('2d');
  g.fillStyle = '#14161a'; g.fillRect(0, 0, 1600, 1000);
  g.fillStyle = '#1c1f24'; g.fillRect(0, 0, 1600, 54); g.fillRect(0, 54, 250, 946);
  ['#ff5f57', '#febc2e', '#28c840'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.arc(30 + i * 30, 27, 9, 0, 7); g.fill(); });
  g.font = '500 22px "IBM Plex Mono", monospace';
  g.fillStyle = '#8b9099'; g.fillText('oee_entry.dart', 300, 35);
  ['lib/', '  screens/', '  oee_entry.dart', '  stoppage.dart', '  api.dart', 'server/', '  oee.php', '  tally.php'].forEach((t, i) => {
    g.fillStyle = i === 2 ? '#ff5a1f' : '#8b9099'; g.fillText(t, 22, 100 + i * 36);
  });
  const L = [
    [['#c678dd', 'class '], ['#e5c07b', 'OeeEntry '], ['#abb2bf', 'extends StatefulWidget {']],
    [['#abb2bf', '  final '], ['#e5c07b', 'Line '], ['#abb2bf', 'line;']],
    [],
    [['#7f848e', '  // one tap per product step, no spreadsheet']],
    [['#c678dd', '  Future'], ['#abb2bf', '<void> '], ['#61afef', 'submit'], ['#abb2bf', '() async {']],
    [['#c678dd', '    final '], ['#abb2bf', 'oee = availability * performance * quality;']],
    [['#c678dd', '    await '], ['#61afef', 'api.post'], ['#abb2bf', '('], ['#98c379', "'/oee'"], ['#abb2bf', ', {']],
    [['#98c379', "      'line'"], ['#abb2bf', ': line.id,']],
    [['#98c379', "      'oee'"], ['#abb2bf', ': oee,']],
    [['#98c379', "      'stoppages'"], ['#abb2bf', ': stoppages.map((s) => s.toJson()),']],
    [['#abb2bf', '    });']],
    [['#61afef', '    board.refresh'], ['#abb2bf', '(); '], ['#7f848e', '// the GM sees it live']],
    [['#abb2bf', '  }']],
    [['#abb2bf', '}']],
  ];
  g.font = '500 27px "IBM Plex Mono", monospace';
  L.forEach((row, i) => {
    g.fillStyle = '#4b5059'; g.fillText(String(i + 1).padStart(2), 280, 110 + i * 44);
    let x = 340; row.forEach(([c, t]) => { g.fillStyle = c; g.fillText(t, x, 110 + i * 44); x += g.measureText(t).width; });
  });
  g.fillStyle = '#ff5a1f'; g.fillRect(340 + 17 * 16.2, 110 + 11 * 44 - 26, 3, 32);
  g.fillStyle = '#1c1f24'; g.fillRect(250, 760, 1350, 240);
  g.fillStyle = '#28c840'; g.font = '500 22px "IBM Plex Mono", monospace';
  g.fillText('$ flutter run -d tablet', 280, 810);
  g.fillStyle = '#8b9099'; g.fillText('✓ Built build/app/outputs/flutter-apk/app-release.apk', 280, 850);
  g.fillText('Syncing files to device SM-X200...', 280, 890);
  return cv;
}

// a small app screen: header, stat tiles, then a list
export function appCanvas(w, h, s) {
  const cv = canvas(w, h), g = cv.getContext('2d');
  const u = Math.min(w, h) / 100, tall = h > w;
  g.fillStyle = s.bg || '#f3f4f1'; g.fillRect(0, 0, w, h);
  const top = tall ? u * 15 : 0, p = tall ? u * 8 : u * 5;
  if (tall) { g.fillStyle = '#111'; g.font = `600 ${u * 4}px Archivo, sans-serif`; g.fillText('09:41', u * 11, u * 9.5); }
  g.fillStyle = s.accent; g.fillRect(0, top, w, u * 16);
  g.fillStyle = '#fff'; g.font = `800 ${u * 6.2}px Archivo, sans-serif`; g.fillText(s.app, p, top + u * 8.5);
  g.globalAlpha = 0.85; g.font = `500 ${u * 3.2}px "IBM Plex Mono", monospace`; g.fillText(s.sub, p, top + u * 13); g.globalAlpha = 1;
  let y = top + u * 21;
  const cols = tall ? 2 : s.stats.length, gap = u * 3, tw = (w - p * 2 - gap * (cols - 1)) / cols, th = u * 17;
  s.stats.forEach(([label, val, hot], i) => {
    const x = p + (i % cols) * (tw + gap), yy = y + Math.floor(i / cols) * (th + gap);
    g.fillStyle = '#fff'; rrect(g, x, yy, tw, th, u * 2); g.fill();
    g.fillStyle = '#7b7f78'; g.font = `500 ${u * 3}px "IBM Plex Mono", monospace`; g.fillText(label.toUpperCase(), x + u * 3, yy + u * 5.5);
    g.fillStyle = hot ? s.accent : '#1b1d1a'; g.font = `800 ${u * 7.5}px Archivo, sans-serif`; g.fillText(val, x + u * 3, yy + u * 13.5);
  });
  y += Math.ceil(s.stats.length / cols) * (th + gap) + u * 2;
  g.fillStyle = '#7b7f78'; g.font = `600 ${u * 3.2}px "IBM Plex Mono", monospace`; g.fillText(s.listTitle.toUpperCase(), p, y + u * 3); y += u * 6;
  for (const [a, b, hot] of s.rows) {
    if (y + u * 11 > h - (tall ? u * 12 : u * 3)) break;
    g.fillStyle = '#fff'; rrect(g, p, y, w - p * 2, u * 10, u * 1.6); g.fill();
    g.fillStyle = hot ? s.accent : '#c9ccc5'; g.fillRect(p, y, u * 1.2, u * 10);
    g.fillStyle = '#1b1d1a'; g.font = `600 ${u * 3.6}px Archivo, sans-serif`; g.fillText(a, p + u * 4, y + u * 6.3);
    g.fillStyle = hot ? s.accent : '#7b7f78'; g.font = `600 ${u * 3}px "IBM Plex Mono", monospace`;
    g.textAlign = 'right'; g.fillText(b, w - p - u * 3, y + u * 6.3); g.textAlign = 'left';
    y += u * 12;
  }
  return cv;
}

export function contactCanvas() {
  const cv = canvas(600, 1260), g = cv.getContext('2d');
  g.fillStyle = '#0d0e0c'; g.fillRect(0, 0, 600, 1260);
  g.fillStyle = '#ece8df'; g.font = '600 26px Archivo, sans-serif'; g.fillText('09:41', 40, 70);
  g.fillStyle = '#ff5a1f'; rrect(g, 40, 360, 520, 300, 28); g.fill();
  g.fillStyle = '#0d0e0c'; g.font = '500 24px "IBM Plex Mono", monospace'; g.fillText('NEW MESSAGE · NOW', 76, 420);
  g.font = '800 64px Archivo, sans-serif'; g.fillText('Hire Khairul?', 76, 510);
  g.font = '500 30px Archivo, sans-serif'; g.fillText('Junior software engineer,', 76, 570); g.fillText('ready from Jan 2027.', 76, 612);
  g.fillStyle = '#ece8df'; rrect(g, 40, 720, 520, 110, 55); g.fill();
  g.fillStyle = '#0d0e0c'; g.font = '700 34px Archivo, sans-serif'; g.textAlign = 'center'; g.fillText('Reply', 300, 788);
  return cv;
}

export function keyboardCanvas() {
  const cv = canvas(1024, 400), g = cv.getContext('2d');
  g.fillStyle = '#26282a'; g.fillRect(0, 0, 1024, 400);
  const rows = [14, 14, 13, 12, 10];
  rows.forEach((n, r) => {
    const kw = (1024 - 40) / 14;
    for (let i = 0; i < n; i++) {
      let w = kw - 8, x = 20 + i * kw + (14 - n) * kw / 2;
      if (r === 4) { // space bar row
        if (i === 4) { w = kw * 5 - 8; } else if (i > 4) x += kw * 4;
      }
      if (r === 4 && i > 4 + 5) continue;
      g.fillStyle = '#121314'; rrect(g, x, 20 + r * 74, w, 64, 8); g.fill();
    }
  });
  return cv;
}

function woodCanvas() {
  const cv = canvas(2048, 1024), g = cv.getContext('2d');
  g.fillStyle = '#4a2f1d'; g.fillRect(0, 0, 2048, 1024);
  for (let i = 0; i < 900; i++) {
    const y = Math.random() * 1024, a = Math.random() * 0.08;
    g.strokeStyle = Math.random() < 0.5 ? `rgba(20,10,4,${a})` : `rgba(140,96,60,${a})`;
    g.lineWidth = 1 + Math.random() * 5;
    g.beginPath(); g.moveTo(0, y);
    for (let x = 0; x <= 2048; x += 64) g.lineTo(x, y + Math.sin(x / 300 + i) * 10 + Math.sin(x / 47 + i * 3) * 2);
    g.stroke();
  }
  return cv;
}

function nfcTopCanvas() {
  const cv = canvas(512, 620), g = cv.getContext('2d');
  g.fillStyle = '#e8e4da'; g.fillRect(0, 0, 512, 620);
  g.strokeStyle = '#2a2b27'; g.lineWidth = 14; g.lineCap = 'round';
  for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(200, 280, 50 + i * 46, -0.75, 0.75); g.stroke(); }
  g.fillStyle = '#2a2b27'; g.font = '600 34px "IBM Plex Mono", monospace'; g.fillText('TAP CARD', 150, 520);
  return cv;
}

function rng(seed) { let x = seed >>> 0; return () => ((x = (x * 1664525 + 1013904223) >>> 0) / 4294967296); }
function grassCanvas() {
  const cv = canvas(1024, 1024), g = cv.getContext('2d'), r = rng(7);
  g.fillStyle = '#4a7a30'; g.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 60; i++) { // soft patches
    const x = r() * 1024, y = r() * 1024, rad = 40 + r() * 120;
    const gr = g.createRadialGradient(x, y, 0, x, y, rad); const c = r() > 0.5 ? '90,140,55' : '58,95,36';
    gr.addColorStop(0, 'rgba(' + c + ',.55)'); gr.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 26000; i++) { // blades
    const x = r() * 1024, y = r() * 1024, l = 4 + r() * 9, a = -Math.PI / 2 + (r() - 0.5) * 0.9;
    const k = r(); g.strokeStyle = k < 0.33 ? '#3b6626' : k < 0.66 ? '#5f9a3c' : k < 0.97 ? '#79b24c' : '#b9b25a';
    g.lineWidth = 1 + r() * 1.2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  return cv;
}
function soilCanvas() {
  const cv = canvas(512, 512), g = cv.getContext('2d'), r = rng(11);
  g.fillStyle = '#3a2618'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { const v = r(); g.fillStyle = v < 0.5 ? 'rgba(20,12,6,.5)' : v < 0.85 ? 'rgba(92,64,40,.55)' : 'rgba(150,120,90,.5)'; const sz = 1 + r() * 3.5; g.fillRect(r() * 512, r() * 512, sz, sz); }
  for (let i = 0; i < 160; i++) { const x = r() * 512, y = r() * 512, rad = 2 + r() * 5; g.fillStyle = r() > 0.5 ? '#6b5442' : '#2b1b10'; g.beginPath(); g.ellipse(x, y, rad, rad * 0.7, r() * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 70; i++) { g.strokeStyle = 'rgba(196,170,100,.6)'; g.lineWidth = 1.5; const x = r() * 512, y = r() * 512, a = r() * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); g.stroke(); } // straw mulch
  return cv;
}
function plankCanvas(base, seed = 3, planks = 4) {
  const cv = canvas(512, 512), g = cv.getContext('2d'), r = rng(seed), pw = 512 / planks;
  for (let p = 0; p < planks; p++) {
    g.fillStyle = base; g.fillRect(p * pw, 0, pw, 512);
    g.fillStyle = 'rgba(' + (r() > 0.5 ? '255,230,200' : '0,0,0') + ',' + (0.05 + r() * 0.1) + ')'; g.fillRect(p * pw, 0, pw, 512);
    for (let i = 0; i < 40; i++) { // grain
      g.strokeStyle = 'rgba(40,22,10,' + (0.12 + r() * 0.2) + ')'; g.lineWidth = 0.8 + r() * 1.5;
      const x0 = p * pw + r() * pw; g.beginPath(); g.moveTo(x0, 0);
      for (let y = 0; y <= 512; y += 32) g.lineTo(x0 + Math.sin(y * 0.02 + i) * 3 + (r() - 0.5) * 2, y);
      g.stroke();
    }
    if (r() > 0.4) { const kx = p * pw + pw * (0.3 + r() * 0.4), ky = r() * 512; g.fillStyle = 'rgba(50,28,12,.6)'; g.beginPath(); g.ellipse(kx, ky, 5, 9, 0, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(20,10,4,.75)'; g.fillRect(p * pw, 0, 3, 512); // gap between planks
    g.fillStyle = '#2a2a2a'; for (const y of [40, 470]) { g.beginPath(); g.arc(p * pw + pw / 2, y, 3, 0, 7); g.fill(); } // nails
  }
  return cv;
}
function zincCanvas() {
  const cv = canvas(256, 256), g = cv.getContext('2d'), r = rng(5);
  for (let x = 0; x < 256; x++) { const v = 150 + Math.sin(x / 256 * Math.PI * 2 * 8) * 60; g.fillStyle = 'rgb(' + v + ',' + (v + 4) + ',' + (v + 8) + ')'; g.fillRect(x, 0, 1, 256); }
  for (let i = 0; i < 18; i++) { const x = r() * 256, gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, 'rgba(140,70,30,.0)'); gr.addColorStop(1, 'rgba(140,70,30,.45)'); g.fillStyle = gr; g.fillRect(x, 120 + r() * 80, 3 + r() * 6, 136); } // rust streaks
  return cv;
}
function gravelCanvas() {
  const cv = canvas(256, 512), g = cv.getContext('2d'), r = rng(9);
  g.fillStyle = '#9c8a6a'; g.fillRect(0, 0, 256, 512);
  for (let i = 0; i < 1400; i++) { const v = 110 + r() * 110 | 0; g.fillStyle = 'rgb(' + v + ',' + (v - 8) + ',' + (v - 22) + ')'; g.beginPath(); g.ellipse(r() * 256, r() * 512, 2 + r() * 4, 1.5 + r() * 3, r() * 3, 0, 7); g.fill(); }
  return cv;
}
function tankCanvas() {
  const cv = canvas(1024, 512), g = cv.getContext('2d');
  g.fillStyle = '#2f6fb5'; g.fillRect(0, 0, 1024, 512);
  for (let y = 30; y < 512; y += 70) { const gr = g.createLinearGradient(0, y - 10, 0, y + 10); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, 'rgba(0,0,0,.28)'); gr.addColorStop(1, 'rgba(255,255,255,.12)'); g.fillStyle = gr; g.fillRect(0, y - 10, 1024, 20); }
  g.fillStyle = '#f4f2ec'; g.fillRect(380, 170, 260, 150);
  g.fillStyle = '#1f4f8f'; g.font = '800 40px Archivo, sans-serif'; g.textAlign = 'center'; g.fillText('500 L', 510, 235);
  g.font = '600 22px "IBM Plex Mono", monospace'; g.fillText('RAINWATER', 510, 275); g.fillText('AGROEZURAN', 510, 302);
  return cv;
}
function signCanvas() {
  const cv = canvas(512, 200), g = cv.getContext('2d');
  g.drawImage(plankCanvas('#b8875a', 21, 3), 0, 0, 512, 512, 0, 0, 512, 200);
  g.save(); g.translate(512, 0); g.rotate(Math.PI / 2); g.restore();
  g.fillStyle = '#1f4f22'; g.font = '800 64px Archivo, sans-serif'; g.textAlign = 'center'; g.fillText('AGROEZURAN', 256, 105);
  g.font = '600 26px "IBM Plex Mono", monospace'; g.fillStyle = '#3b2412'; g.fillText('SMART FARM · PLOT 01', 256, 155);
  return cv;
}
function plaqueCanvas() {
  const cv = canvas(1024, 80), g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 80); gr.addColorStop(0, '#e6c779'); gr.addColorStop(0.5, '#c9a24a'); gr.addColorStop(1, '#9c7a2e');
  g.fillStyle = gr; g.fillRect(0, 0, 1024, 80);
  g.fillStyle = '#3a2a0c'; g.font = '700 34px "IBM Plex Mono", monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('AGROEZURAN · SOLAR SMART FARM · PUTRAHACK 2026', 512, 42);
  return cv;
}

function sickLeafCanvas() {
  const cv = canvas(256, 256), g = cv.getContext('2d'), r = rng(31);
  g.fillStyle = '#a7a43a'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 40; i++) { const x = r() * 256, y = r() * 256, rad = 18 + r() * 30, gr = g.createRadialGradient(x, y, 0, x, y, rad); gr.addColorStop(0, 'rgba(214,190,60,.7)'); gr.addColorStop(1, 'rgba(214,190,60,0)'); g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2); }
  for (let i = 0; i < 26; i++) { // leaf spots: dark centre, brown ring, yellow halo
    const x = r() * 256, y = r() * 256, rad = 5 + r() * 12;
    g.fillStyle = 'rgba(230,200,70,.8)'; g.beginPath(); g.arc(x, y, rad * 1.6, 0, 7); g.fill();
    g.fillStyle = '#6b3f1c'; g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill();
    g.fillStyle = '#2a170a'; g.beginPath(); g.arc(x, y, rad * 0.5, 0, 7); g.fill();
  }
  return cv;
}
function detectLabelCanvas() {
  const cv = canvas(512, 128), g = cv.getContext('2d');
  g.fillStyle = '#e5322d'; rrect(g, 0, 0, 512, 128, 14); g.fill();
  g.fillStyle = '#fff'; g.font = '800 50px Archivo, sans-serif'; g.textBaseline = 'middle'; g.fillText('LEAF SPOT', 26, 50);
  g.font = '700 30px "IBM Plex Mono", monospace'; g.fillText('87% · BED 2 / P3', 26, 100);
  g.textAlign = 'right'; g.font = '800 50px Archivo, sans-serif'; g.fillText('!', 486, 52);
  return cv;
}
function agroAlertCanvas() {
  const W = 600, H = 1300, cv = canvas(W, H), g = cv.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#16301c'); bg.addColorStop(1, '#0a120c'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  g.fillStyle = '#e8efe6'; g.font = '600 26px Archivo, sans-serif'; g.fillText('09:41', 66, 58);
  g.textAlign = 'center'; g.font = '300 150px Archivo, sans-serif'; g.fillText('09:41', W / 2, 300);
  g.font = '500 30px Archivo, sans-serif'; g.fillText('Monday, 7 December', W / 2, 350); g.textAlign = 'left';
  // notification
  g.fillStyle = 'rgba(245,245,240,.94)'; rrect(g, 36, 420, W - 72, 250, 34); g.fill();
  g.fillStyle = '#2f7d3a'; rrect(g, 64, 448, 60, 60, 14); g.fill();
  g.fillStyle = '#fff'; g.font = '800 38px Archivo, sans-serif'; g.fillText('A', 82, 492);
  g.fillStyle = '#5c625b'; g.font = '600 24px Archivo, sans-serif'; g.fillText('AGROEZURAN', 140, 488); g.textAlign = 'right'; g.fillText('now', W - 64, 488); g.textAlign = 'left';
  g.fillStyle = '#c62828'; g.font = '800 34px Archivo, sans-serif'; g.fillText('Disease detected', 64, 560);
  g.fillStyle = '#1b1d1a'; g.font = '500 28px Archivo, sans-serif'; g.fillText('Leaf spot (87%) on Bed 2,', 64, 604); g.fillText('Plant 3. Tap to see photo.', 64, 642);
  // camera frame card with the leaf and a box
  g.fillStyle = 'rgba(245,245,240,.94)'; rrect(g, 36, 700, W - 72, 430, 34); g.fill();
  g.save(); rrect(g, 64, 728, W - 128, 300, 20); g.clip();
  g.drawImage(sickLeafCanvas(), 64, 728, W - 128, 300);
  g.restore();
  g.strokeStyle = '#e5322d'; g.lineWidth = 6; g.strokeRect(190, 790, 200, 170);
  g.fillStyle = '#e5322d'; g.fillRect(190, 754, 170, 36); g.fillStyle = '#fff'; g.font = '700 22px "IBM Plex Mono", monospace'; g.fillText('leaf_spot .87', 198, 780);
  g.fillStyle = '#5c625b'; g.font = '600 24px "IBM Plex Mono", monospace'; g.fillText('ESP32-CAM · TFLITE · 09:41', 64, 1080);
  return cv;
}

function drawTankLcd(g, pct, pumping) {
  const W = 256, H = 176;
  g.fillStyle = '#04080a'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#4ab8ff'; g.font = '700 20px "IBM Plex Mono", monospace'; g.textBaseline = 'middle';
  g.fillText('WATER LEVEL', 14, 20);
  g.font = '800 64px "IBM Plex Mono", monospace'; g.fillStyle = pct < 25 ? '#ff4a3a' : '#7fe0ff'; g.fillText(pct + '%', 14, 74);
  // vertical segment gauge on the right
  for (let i = 0; i < 10; i++) { const on = i < Math.round(pct / 10); g.fillStyle = on ? (pct < 25 ? '#ff4a3a' : '#4ab8ff') : '#10222c'; g.fillRect(200, 150 - i * 14, 42, 10); }
  g.font = '700 18px "IBM Plex Mono", monospace'; g.fillStyle = '#8aa'; g.fillText(Math.round(pct * 5) + ' / 500 L', 14, 124);
  g.fillStyle = pumping ? '#5dff6a' : '#556'; g.fillText(pumping ? '▸ PUMP ON' : '  PUMP OFF', 14, 154);
  g.fillStyle = 'rgba(0,0,0,.45)';
  for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
}

// Taska attendance terminal screen: idle (tap prompt + today's count) or a check-in confirmation
function drawCheckIn(g, st) {
  const W = 640, H = 380, sans = 'Archivo, sans-serif', mono = '"IBM Plex Mono", monospace';
  g.textBaseline = 'middle'; g.textAlign = 'left';
  if (!st.student) {
    g.fillStyle = '#f6f3fb'; g.fillRect(0, 0, W, H);
    g.fillStyle = '#6b3fa0'; g.fillRect(0, 0, W, 64);
    g.fillStyle = '#fff'; g.font = '800 28px ' + sans; g.fillText('TASKA ZURAH', 24, 33);
    g.font = '600 20px ' + mono; g.textAlign = 'right'; g.fillText('07:4' + (st.n % 10), W - 24, 34); g.textAlign = 'left';
    // NFC glyph
    g.strokeStyle = '#6b3fa0'; g.lineWidth = 7; g.lineCap = 'round';
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(110, 170, 26 + i * 22, -0.75, 0.75); g.stroke(); }
    g.fillStyle = '#6b3fa0'; g.beginPath(); g.arc(110, 170, 9, 0, 7); g.fill();
    g.fillStyle = '#1b1d1a'; g.font = '800 40px ' + sans; g.fillText('Tap card to', 210, 150); g.fillText('check in', 210, 196);
    g.fillStyle = '#ece6f5'; rrect(g, 24, 262, W - 48, 92, 14); g.fill();
    g.fillStyle = '#6a6475'; g.font = '600 18px ' + mono; g.fillText('CHECKED IN TODAY', 46, 290);
    g.fillStyle = '#6b3fa0'; g.font = '800 40px ' + sans; g.fillText(st.count + ' / 22', 46, 330);
    g.fillStyle = '#d9d0e8'; g.fillRect(260, 318, 330, 16); g.fillStyle = '#6b3fa0'; g.fillRect(260, 318, 330 * st.count / 22, 16);
    return;
  }
  g.fillStyle = '#1f9d55'; g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, 0, W, 64);
  g.fillStyle = '#fff'; g.font = '800 26px ' + sans; g.fillText('CHECKED IN', 24, 33);
  g.font = '600 20px ' + mono; g.textAlign = 'right'; g.fillText('07:4' + (st.n % 10) + ' AM', W - 24, 34); g.textAlign = 'left';
  // avatar + tick
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(110, 180, 66, 0, 7); g.fill();
  g.fillStyle = '#6b3fa0'; g.font = '800 64px ' + sans; g.textAlign = 'center'; g.fillText(st.student[0], 110, 184); g.textAlign = 'left';
  g.fillStyle = '#0f6b37'; g.beginPath(); g.arc(160, 228, 24, 0, 7); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(149, 229); g.lineTo(157, 237); g.lineTo(172, 219); g.stroke();
  g.fillStyle = '#fff'; g.font = '800 40px ' + sans; g.fillText(st.student, 206, 150);
  g.font = '600 22px ' + mono; g.fillStyle = 'rgba(255,255,255,.85)'; g.fillText(st.cls + '  ·  ID ' + st.id, 206, 196);
  g.fillStyle = 'rgba(0,0,0,.18)'; rrect(g, 206, 226, 300, 44, 22); g.fill();
  g.fillStyle = '#fff'; g.font = '700 22px ' + sans; g.fillText('\u2713 Parent notified', 226, 249);
  g.fillStyle = 'rgba(255,255,255,.18)'; rrect(g, 24, 296, W - 48, 60, 12); g.fill();
  g.fillStyle = '#fff'; g.font = '600 20px ' + mono; g.fillText('TODAY ' + st.count + ' / 22  ·  NEXT: PICK-UP 5:30 PM', 44, 327);
}

function solarCanvas() {
  const cv = canvas(512, 256), g = cv.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 512, 256); gr.addColorStop(0, '#1d3a6b'); gr.addColorStop(0.5, '#12264a'); gr.addColorStop(1, '#1a3360');
  g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
  g.strokeStyle = 'rgba(200,215,235,.55)'; g.lineWidth = 3;
  for (let x = 0; x <= 512; x += 512 / 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
  for (let y = 0; y <= 256; y += 256 / 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  g.strokeStyle = 'rgba(200,215,235,.18)'; g.lineWidth = 1;
  for (let x = 0; x < 512; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
  g.strokeStyle = '#c9ccd0'; g.lineWidth = 10; g.strokeRect(0, 0, 512, 256);
  return cv;
}
function drawLedBoard(g, d) {
  const W = 768, H = 384, mono = '"IBM Plex Mono", monospace';
  g.fillStyle = '#030405'; g.fillRect(0, 0, W, H); g.textBaseline = 'middle'; g.textAlign = 'left';
  // header
  g.fillStyle = '#ffb347'; g.font = '800 30px ' + mono; g.fillText('AGROEZURAN', 20, 28);
  g.fillStyle = '#6f7a80'; g.font = '600 20px ' + mono; g.fillText('PLOT 01 · SENSOR READINGS', 232, 30);
  g.fillStyle = d.flash ? '#5dff6a' : '#1d5a24'; g.beginPath(); g.arc(W - 30, 28, 8, 0, 7); g.fill();
  g.fillStyle = '#1a2226'; g.fillRect(16, 52, W - 32, 2);
  const TW = 360, TH = 116;
  const tile = (x, y, label, val, col, size = 52) => {
    g.fillStyle = '#0b1114'; rrect(g, x, y, TW, TH, 10); g.fill();
    g.fillStyle = '#8a979e'; g.font = '700 19px ' + mono; g.fillText(label, x + 16, y + 22);
    g.fillStyle = col; g.font = '800 ' + size + 'px ' + mono; g.fillText(val, x + 16, y + 74);
  };
  const bar = (x, y, w, pct, col, marks) => {
    g.fillStyle = '#16232a'; g.fillRect(x, y, w, 14); g.fillStyle = col; g.fillRect(x, y, w * Math.min(100, pct) / 100, 14);
    if (marks) for (const m of marks) { g.fillStyle = '#e8eef0'; g.fillRect(x + w * m / 100 - 1, y - 6, 3, 26); }
  };
  // soil moisture, with the pump thresholds marked
  const sc = d.soil < 35 ? '#ff5a3a' : d.soil < 50 ? '#ffc24a' : '#5dff6a';
  tile(16, 64, 'SOIL MOISTURE', d.soil + '%', sc);
  bar(180, 128, 178, d.soil, sc, [35, 60]);
  g.fillStyle = '#5c6b72'; g.font = '600 15px ' + mono; g.fillText('ON<35   OFF≥60', 180, 162);
  // humidity + temperature
  tile(392, 64, 'HUMIDITY · TEMP', d.hum + '%', '#5dff6a');
  g.fillStyle = '#ffd84a'; g.font = '800 40px ' + mono; g.textAlign = 'right'; g.fillText(d.temp + '°C', 392 + TW - 18, 64 + 74); g.textAlign = 'left';
  // water tank
  const tc = d.tank < 25 ? '#ff5a3a' : '#4ab8ff';
  tile(16, 190, 'WATER TANK', d.tank + '%', tc);
  bar(180, 254, 178, d.tank, tc);
  // weather, with an icon
  tile(392, 190, 'WEATHER', d.weather, { SUNNY: '#ffd84a', CLOUDY: '#c8d0d8', RAIN: '#7fd0ff' }[d.weather], 42);
  const ix = 392 + TW - 62, iy = 190 + 66;
  if (d.weather === 'SUNNY') {
    g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(ix, iy, 20, 0, 7); g.fill();
    g.strokeStyle = '#ffd84a'; g.lineWidth = 5; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(ix + Math.cos(a) * 28, iy + Math.sin(a) * 28); g.lineTo(ix + Math.cos(a) * 38, iy + Math.sin(a) * 38); g.stroke(); }
  } else {
    g.fillStyle = '#c8d0d8'; for (const [dx, dy, r] of [[-18, 4, 18], [4, -8, 24], [24, 6, 16], [0, 10, 18]]) { g.beginPath(); g.arc(ix + dx, iy + dy - 6, r, 0, 7); g.fill(); }
    if (d.weather === 'RAIN') { g.strokeStyle = '#4ab8ff'; g.lineWidth = 5; for (const dx of [-18, 0, 18]) { g.beginPath(); g.moveTo(ix + dx, iy + 26); g.lineTo(ix + dx - 6, iy + 42); g.stroke(); } }
  }
  // status strip
  let txt, col, bg;
  if (d.alert) { bg = d.flash ? '#b3170f' : '#5a0a06'; col = '#ffffff'; txt = '! LEAF SPOT · BED 2 / P3 · 87%'; }
  else if (d.weather === 'RAIN') { bg = '#0b2a40'; col = '#7fd0ff'; txt = 'RAINING · IRRIGATION SKIPPED'; }
  else if (d.pump) { bg = '#0b2a40'; col = '#7fd0ff'; txt = 'PUMP ON · WATERING ' + '>>>'.slice(0, 1 + (d.phase || 0)); }
  else if (d.soil < 35) { bg = '#3a2208'; col = '#ffc24a'; txt = 'SOIL DRY · STARTING PUMP'; }
  else { bg = '#0d1f12'; col = '#5dff6a'; txt = 'PUMP OFF · SOIL OK'; }
  g.fillStyle = bg; rrect(g, 16, 316, W - 32, 54, 10); g.fill();
  g.fillStyle = col; g.font = '800 28px ' + mono; g.fillText(txt, 34, 344);
  // LED dot mask
  g.fillStyle = 'rgba(0,0,0,.32)';
  for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  for (let x = 0; x < W; x += 3) g.fillRect(x, 0, 1, H);
}

function menuBarCanvas() {
  const cv = canvas(1870, 40), g = cv.getContext('2d');
  g.fillStyle = '#e9e7e4'; g.fillRect(0, 0, 1870, 40);
  g.fillStyle = '#1b1b1d'; g.font = '600 22px -apple-system, "Segoe UI", Archivo, sans-serif'; g.textBaseline = 'middle';
  g.fillText('Chrome', 40, 21);
  g.font = '400 22px -apple-system, "Segoe UI", Archivo, sans-serif';
  ['File', 'Edit', 'View', 'History', 'Bookmarks', 'Window', 'Help'].reduce((x, w) => { g.fillText(w, x, 21); return x + g.measureText(w).width + 30; }, 150);
  g.textAlign = 'right'; g.fillText('Mon 7 Dec  09:14', 1840, 21);
  g.fillRect(1590, 13, 34, 15); g.fillRect(1625, 17, 3, 7);
  return cv;
}

function grilleCanvas() {
  const cv = canvas(64, 512), g = cv.getContext('2d');
  g.fillStyle = '#6f7277'; g.fillRect(0, 0, 64, 512);
  g.fillStyle = '#1a1b1d';
  for (let y = 6; y < 512; y += 10) for (let x = 6; x < 64; x += 10) { g.beginPath(); g.arc(x + (y % 20 ? 5 : 0), y, 2.4, 0, 7); g.fill(); }
  return cv;
}

function noteCanvas(bg, lines) {
  const cv = canvas(256, 256), g = cv.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
  g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(0, 0, 256, 34);
  g.fillStyle = '#2a2622'; g.font = '600 38px "Segoe Print", "Comic Sans MS", cursive';
  lines.forEach((l, i) => g.fillText(l, 22, 96 + i * 56));
  return cv;
}
function badgeCanvas() {
  const cv = canvas(320, 500), g = cv.getContext('2d');
  g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, 320, 500);
  g.fillStyle = '#c8102e'; g.fillRect(0, 0, 320, 110);
  g.fillStyle = '#fff'; g.font = '800 46px Archivo, sans-serif'; g.fillText('LAM SOON', 34, 72);
  g.fillStyle = '#b9b4a8'; g.fillRect(90, 150, 140, 160);
  g.fillStyle = '#1b1d1a'; g.font = '800 34px Archivo, sans-serif'; g.fillText('KHAIRUL', 34, 370); g.fillText('IKMAL', 34, 410);
  g.fillStyle = '#c8102e'; g.font = '600 22px "IBM Plex Mono", monospace'; g.fillText('SOFTWARE ENG. TRAINEE', 34, 456);
  return cv;
}
function certCanvas(title, sub) {
  const cv = canvas(640, 460), g = cv.getContext('2d');
  g.fillStyle = '#efe9dc'; g.fillRect(0, 0, 640, 460);
  g.strokeStyle = '#c9a24a'; g.lineWidth = 10; g.strokeRect(24, 24, 592, 412);
  g.fillStyle = '#7a6a48'; g.font = '500 24px "IBM Plex Mono", monospace'; g.textAlign = 'center'; g.fillText('CERTIFICATE OF AWARD', 320, 110);
  g.fillStyle = '#1b1d1a'; g.font = '800 64px Archivo, sans-serif'; g.fillText(title, 320, 220);
  g.fillStyle = '#4b463c'; g.font = '500 28px Archivo, sans-serif'; g.fillText(sub, 320, 280);
  g.fillStyle = '#c9a24a'; g.beginPath(); g.arc(320, 360, 34, 0, 7); g.fill();
  return cv;
}

/* ════════════════════════════════════════════════════════════ */
export async function startDesk({ CALLOUTS, REDUCE, receiptCanvas, nfcCardCanvas, leafCanvas }) {
  const cvs = document.getElementById('scene');
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas: cvs, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    document.documentElement.classList.add('no-webgl');
    return;
  }
  try { await Promise.all([document.fonts.load('600 34px "IBM Plex Mono"'), document.fonts.load('800 96px "Archivo"')]); } catch (e) { /* fallback fonts */ }

  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const maxAniso = renderer.capabilities.getMaxAnisotropy();

  const BG = 0x0b0c0a;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 22, 42);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 120);

  const loader = new THREE.TextureLoader();
  const canvasTex = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; return t; };
  const shadowy = (o) => { o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } }); return o; };

  /* ── materials ─────────────────────────── */
  const env = 0.55;
  const M = {
    alu: new THREE.MeshStandardMaterial({ color: 0x9a9da1, roughness: 0.32, metalness: 0.9, envMapIntensity: env }),
    aluDark: new THREE.MeshStandardMaterial({ color: 0x3a3c3f, roughness: 0.35, metalness: 0.85, envMapIntensity: env }),
    black: new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.35, metalness: 0.2, envMapIntensity: env }),
    plastic: new THREE.MeshStandardMaterial({ color: 0x1a1b1c, roughness: 0.6, envMapIntensity: env }),
    white: new THREE.MeshStandardMaterial({ color: 0xe6e2d8, roughness: 0.55, envMapIntensity: env }),
    gold: new THREE.MeshStandardMaterial({ color: 0xd4a548, roughness: 0.25, metalness: 1, envMapIntensity: 1 }),
    pcb: new THREE.MeshStandardMaterial({ color: 0x13202e, roughness: 0.5, metalness: 0.2, envMapIntensity: env }),
    spaceGrey: new THREE.MeshStandardMaterial({ color: 0x6e7177, roughness: 0.38, metalness: 0.9, envMapIntensity: 0.8 }),
    titanium: new THREE.MeshStandardMaterial({ color: 0x8c8781, roughness: 0.3, metalness: 1, envMapIntensity: 0.9 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.08, metalness: 0.3, envMapIntensity: 1.2 }),
    lens: new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.05, metalness: 0.8, envMapIntensity: 1.5 }),
    felt: new THREE.MeshStandardMaterial({ color: 0x1c1d1f, roughness: 0.95, envMapIntensity: 0.3 }),
    clay: new THREE.MeshStandardMaterial({ color: 0xa65a3a, roughness: 0.85, envMapIntensity: env }),
    soil: new THREE.MeshStandardMaterial({ color: 0x2a1c12, roughness: 1 }),
  };

  /* ── room: wall and desk ───────────────── */
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 24), new THREE.MeshStandardMaterial({ color: 0x1b1c1a, roughness: 0.95 }));
  wall.position.set(0, 6, -4.2); wall.receiveShadow = true; scene.add(wall);

  const woodTex = canvasTex(woodCanvas()); woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
  const deskMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.5, metalness: 0, envMapIntensity: 0.5 });
  const desk = new THREE.Mesh(new RoundedBoxGeometry(17, 0.5, 8, 4, 0.06), deskMat);
  desk.position.set(0, -0.25, -0.2); desk.receiveShadow = true; scene.add(desk);
  const mat = new THREE.Mesh(new RoundedBoxGeometry(7.4, 0.03, 4.4, 3, 0.012), M.felt);
  mat.position.set(1.0, 0.015, 0.7); mat.receiveShadow = true; scene.add(mat);

  const anchors = {};
  const anchor = (id, parent, x, y, z) => { const a = new THREE.Object3D(); a.position.set(x, y, z); parent.add(a); anchors[id] = a; };

  /* ── screens: every device's display is one of these ─── */
  const screens = {};   // name -> { mesh, mat, aspect, key }
  function roundedPlane(w, h, r, rBottom = r) {
    const x = -w / 2, y = -h / 2, sh = new THREE.Shape();
    sh.moveTo(x + rBottom, y); sh.lineTo(x + w - rBottom, y); sh.quadraticCurveTo(x + w, y, x + w, y + rBottom);
    sh.lineTo(x + w, y + h - r); sh.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    sh.lineTo(x + r, y + h); sh.quadraticCurveTo(x, y + h, x, y + h - r);
    sh.lineTo(x, y + rBottom); sh.quadraticCurveTo(x, y, x + rBottom, y);
    const g = new THREE.ShapeGeometry(sh, 12), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - x) / w, (p.getY(i) - y) / h);
    return g;
  }
  function slab(w, h, d, r, material, bev = 0.015) {
    const iw = w - bev * 2, ih = h - bev * 2, ir = Math.max(0.001, r - bev), x = -iw / 2, y = -ih / 2, sh = new THREE.Shape();
    sh.moveTo(x + ir, y); sh.lineTo(x + iw - ir, y); sh.absarc(x + iw - ir, y + ir, ir, -Math.PI / 2, 0);
    sh.lineTo(x + iw, y + ih - ir); sh.absarc(x + iw - ir, y + ih - ir, ir, 0, Math.PI / 2);
    sh.lineTo(x + ir, y + ih); sh.absarc(x + ir, y + ih - ir, ir, Math.PI / 2, Math.PI);
    sh.lineTo(x, y + ir); sh.absarc(x + ir, y + ir, ir, Math.PI, Math.PI * 1.5);
    const g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.001, d - bev * 2), bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 4, curveSegments: 20 });
    g.translate(0, 0, -(d - bev * 2) / 2);
    g.computeVertexNormals();
    return new THREE.Mesh(g, material);
  }
  function makeScreen(name, w, h, r = 0, rBottom = r) {
    const m = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
    const mesh = new THREE.Mesh(r ? roundedPlane(w, h, r, rBottom) : new THREE.PlaneGeometry(w, h), m);
    screens[name] = { mesh, mat: m, aspect: w / h, key: '', wide: name === 'laptop' || name === 'monitor' || name === 'tablet' };
    return mesh;
  }

  // A cable lying on the desk between two points, sagging through optional mid points.
  function cord(pts, r = 0.035, col = 0x161616) {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    const m = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, r, 8, false), new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }));
    m.castShadow = true; scene.add(m); return m;
  }

  /* Plan (top view, x right, z toward you; desk spans x -8.5..8.5, z -4.2..3.8):
     back:   lamp (-7.7) · monitor (-2.9) · laptop (1.6) · tablet (5.2) · trophy (7.5)
     front:  books (-7.3) · plant (-5.6) · breadboard (-3.2) · notebook + badge · phone (-0.9)
             · mouse (4.2) · mug (5.4) · NFC reader (7.2) · printer (7.4, middle right) */

  /* ── laptop: a MacBook-style notebook, 16:9 panel so full desktop pages fit ── */
  const laptop = new THREE.Group();
  laptop.position.set(1.6, 0.03, 0.7); laptop.rotation.y = -0.12; scene.add(laptop);
  const lb = slab(3.9, 2.55, 0.12, 0.17, M.spaceGrey, 0.03); lb.rotation.x = -Math.PI / 2; lb.position.y = 0.06; laptop.add(lb);
  const kbWell = new THREE.Mesh(roundedPlane(3.2, 1.3, 0.04), M.black); kbWell.rotation.x = -Math.PI / 2; kbWell.position.set(0, 0.1205, -0.4); laptop.add(kbWell);
  const kb = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.22), new THREE.MeshStandardMaterial({ map: canvasTex(keyboardCanvas()), roughness: 0.6 }));
  kb.rotation.x = -Math.PI / 2; kb.position.set(0, 0.122, -0.4); laptop.add(kb);
  const grilleTex = canvasTex(grilleCanvas());
  for (const x of [-1.78, 1.78]) {
    const gr = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 1.3), new THREE.MeshStandardMaterial({ map: grilleTex, roughness: 0.5, metalness: 0.6 }));
    gr.rotation.x = -Math.PI / 2; gr.position.set(x, 0.1205, -0.4); laptop.add(gr);
  }
  const pad = new THREE.Mesh(roundedPlane(1.75, 0.98, 0.06), new THREE.MeshStandardMaterial({ color: 0x5f6267, roughness: 0.18, metalness: 0.7 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.1205, 0.7); laptop.add(pad);
  const lip = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.03, 0.04), M.aluDark); lip.position.set(0, 0.1, 1.27); laptop.add(lip);
  for (const z of [-0.6, -0.3]) { const p = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.04, 0.12, 2, 0.01), M.black); p.position.set(-1.951, 0.06, z); laptop.add(p); }
  const magsafe = new THREE.Mesh(new RoundedBoxGeometry(0.02, 0.03, 0.18, 2, 0.01), M.black); magsafe.position.set(-1.951, 0.06, -0.95); laptop.add(magsafe);
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 16), M.aluDark); hinge.rotation.z = Math.PI / 2; hinge.position.set(0, 0.12, -1.22); laptop.add(hinge);
  anchor('die', laptop, 1.2, 0.14, -0.3);
  const lid = new THREE.Group(); lid.position.set(0, 0.12, -1.25); laptop.add(lid);
  const lidBody = slab(3.9, 2.28, 0.045, 0.15, M.spaceGrey, 0.012); lidBody.position.y = 1.14; lid.add(lidBody);
  const bezel = new THREE.Mesh(roundedPlane(3.86, 2.24, 0.13), M.glass); bezel.position.set(0, 1.14, 0.0235); lid.add(bezel);
  // panel = macOS menu bar strip (top 0.08) + the page below it; the notch sits in the menu bar,
  // so it never covers the screenshot
  const lapScreen = makeScreen('laptop', 3.74, 2.02, 0, 0.02); lapScreen.position.set(0, 1.12, 0.025); lid.add(lapScreen);
  const menuMat = new THREE.MeshBasicMaterial({ map: canvasTex(menuBarCanvas()), toneMapped: false });
  const menuBar = new THREE.Mesh(roundedPlane(3.74, 0.08, 0.06, 0), menuMat); menuBar.position.set(0, 2.17, 0.025); lid.add(menuBar);
  const notch = new THREE.Mesh(roundedPlane(0.34, 0.082, 0, 0.03), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  notch.position.set(0, 2.169, 0.0262); lid.add(notch);
  const cam = new THREE.Mesh(new THREE.CircleGeometry(0.016, 16), M.lens); cam.position.set(0, 2.18, 0.0268); lid.add(cam);
  anchor('shield', lid, -1.4, 2.0, 0.05);
  shadowy(laptop);

  /* ── monitor: the plant TV / big dashboard ─ */
  const monitor = new THREE.Group();
  monitor.position.set(-2.9, 0, -2.55); monitor.rotation.y = 0.14; scene.add(monitor);
  const mBase = new THREE.Mesh(new RoundedBoxGeometry(1.7, 0.07, 1.05, 3, 0.03), M.aluDark); mBase.position.y = 0.035; monitor.add(mBase);
  const neck = new THREE.Mesh(new RoundedBoxGeometry(0.3, 1.95, 0.12, 3, 0.04), M.aluDark); neck.position.set(0, 1.0, -0.3); monitor.add(neck);
  const mBody = new THREE.Mesh(new RoundedBoxGeometry(4.9, 2.86, 0.14, 4, 0.04), M.black); mBody.position.set(0, 2.55, -0.2); monitor.add(mBody);
  const monScreen = makeScreen('monitor', 4.76, 2.6); monScreen.position.set(0, 2.62, -0.129); monitor.add(monScreen);
  const monLed = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.01), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 2 })); monLed.position.set(2.2, 1.2, -0.13); monitor.add(monLed);
  const webcam = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.16, 0.18, 2, 0.05), M.plastic); webcam.position.set(0, 4.06, -0.18); monitor.add(webcam);
  const wlens = new THREE.Mesh(new THREE.CircleGeometry(0.05, 16), new THREE.MeshStandardMaterial({ color: 0x223344, roughness: 0.05, metalness: 0.6 })); wlens.position.set(0, 4.06, -0.089); monitor.add(wlens);
  // sticky notes on the bezel
  [['#f6d75a', ['UAT fri', 'OEE v2']], ['#ff9b6a', ['deploy', 'tally →', 'PSG']]].forEach(([c, l], i) => {
    const note = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshStandardMaterial({ map: canvasTex(noteCanvas(c, l)), roughness: 0.9 }));
    note.position.set(2.18 - i * 0.02, 1.45 + i * 0.47, -0.125); note.rotation.z = (i ? -0.08 : 0.06); monitor.add(note);
  });
  shadowy(monitor);
  // video cable from the monitor to the laptop's left side
  cord([[-2.95, 0.6, -2.9], [-2.9, 0.05, -3.1], [-1.2, 0.04, -1.6], [-0.2, 0.05, -0.6], [-0.25, 0.1, 0.05]]);

  /* ── tablet: an iPad-style slate on a stand ─ */
  const tablet = new THREE.Group();
  tablet.position.set(5.2, 0, -1.1); tablet.rotation.y = -0.42; scene.add(tablet);
  const sBase = new THREE.Mesh(new RoundedBoxGeometry(1.2, 0.06, 0.9, 3, 0.02), M.aluDark); sBase.position.y = 0.03; tablet.add(sBase);
  const sArm = new THREE.Mesh(new RoundedBoxGeometry(0.5, 1.0, 0.06, 3, 0.02), M.aluDark); sArm.position.set(0, 0.5, -0.15); sArm.rotation.x = -0.3; tablet.add(sArm);
  const tab = new THREE.Group(); tab.position.set(0, 1.08, 0.0); tab.rotation.x = -0.32; tablet.add(tab);
  tab.add(slab(2.86, 1.84, 0.05, 0.15, M.spaceGrey, 0.014));
  const tGlass = new THREE.Mesh(roundedPlane(2.82, 1.8, 0.13), M.glass); tGlass.position.z = 0.0255; tab.add(tGlass);
  const tabScreen = makeScreen('tablet', 2.72, 1.7, 0.09); tabScreen.position.z = 0.027; tab.add(tabScreen);
  const tCam = new THREE.Mesh(new THREE.CircleGeometry(0.018, 12), M.lens); tCam.position.set(0, 0.875, 0.027); tab.add(tCam);
  for (const [x, w] of [[1.05, 0.3]]) { const b = new THREE.Mesh(new RoundedBoxGeometry(w, 0.03, 0.03, 2, 0.01), M.spaceGrey); b.position.set(x, 0.92, 0); tab.add(b); }
  const tBackCam = new THREE.Mesh(new RoundedBoxGeometry(0.2, 0.2, 0.03, 3, 0.05), M.spaceGrey); tBackCam.position.set(-1.2, 0.72, -0.035); tab.add(tBackCam);
  shadowy(tablet);

  /* ── phone: an iPhone-style handset in a dock, front of the desk ── */
  const phone = new THREE.Group();
  phone.position.set(-0.9, 0, 2.55); phone.rotation.y = 0.15; scene.add(phone);
  // Stand: a low aluminium base, a ledge the phone's bottom edge sits on, a small front lip,
  // and a back rest leaning at the same angle as the phone. The phone's lowest corner is placed
  // just above the ledge (0.12), so nothing passes through it.
  const rubber = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.95 });
  const sBase2 = slab(0.95, 0.78, 0.06, 0.12, M.aluDark, 0.015); sBase2.rotation.x = -Math.PI / 2; sBase2.position.set(0, 0.03, -0.02); phone.add(sBase2);
  const ledge = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.06, 0.22, 3, 0.02), M.aluDark); ledge.position.set(0, 0.09, 0.21); phone.add(ledge);
  const ledgePad = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.004, 0.12), rubber); ledgePad.position.set(0, 0.122, 0.2); phone.add(ledgePad);
  const frontLip = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.06, 0.04, 2, 0.015), M.aluDark); frontLip.position.set(0, 0.11, 0.31); phone.add(frontLip);
  const PH_TILT = -0.26, PH_Y = 0.12 + 0.81 * Math.cos(PH_TILT) + 0.035 * Math.sin(-PH_TILT) + 0.004;
  const rest = new THREE.Group(); rest.position.set(0, PH_Y, 0); rest.rotation.x = PH_TILT; phone.add(rest);
  const restPlate = new THREE.Mesh(new RoundedBoxGeometry(0.5, 1.0, 0.05, 3, 0.02), M.aluDark); restPlate.position.set(0, -0.32, -0.064); rest.add(restPlate);
  const restPad = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.6, 0.004), rubber); restPad.position.set(0, -0.2, -0.037); rest.add(restPad);
  const ph = new THREE.Group(); ph.position.set(0, PH_Y, 0); ph.rotation.x = PH_TILT; phone.add(ph);
  ph.add(slab(0.78, 1.62, 0.07, 0.135, M.titanium, 0.018));
  const phGlass = new THREE.Mesh(roundedPlane(0.76, 1.6, 0.125), M.glass); phGlass.position.z = 0.0355; ph.add(phGlass);
  const phScreen = makeScreen('phone', 0.72, 1.56, 0.09); phScreen.position.z = 0.037; ph.add(phScreen);
  // Dynamic Island: a black pill floating over the top of the screen
  const islandGeo = roundedPlane(0.2, 0.058, 0.029);
  const island = new THREE.Mesh(islandGeo, new THREE.MeshBasicMaterial({ color: 0x000000 })); island.position.set(0, 0.705, 0.0385); ph.add(island);
  const islandCam = new THREE.Mesh(new THREE.CircleGeometry(0.012, 12), M.lens); islandCam.position.set(0.065, 0.705, 0.039); ph.add(islandCam);
  // side buttons: action + volume on the left, power on the right
  for (const [x, y, h] of [[-0.393, 0.45, 0.07], [-0.393, 0.3, 0.13], [-0.393, 0.14, 0.13], [0.393, 0.3, 0.2]]) {
    const b = new THREE.Mesh(new RoundedBoxGeometry(0.014, h, 0.03, 2, 0.006), M.titanium); b.position.set(x, y, 0); ph.add(b);
  }
  // rear camera plateau with three lenses
  const bump = slab(0.34, 0.34, 0.03, 0.08, M.titanium, 0.008); bump.position.set(-0.17, 0.56, -0.048); ph.add(bump);
  for (const [x, y] of [[-0.24, 0.64], [-0.24, 0.48], [-0.1, 0.56]]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.03, 20), M.lens); l.rotation.x = Math.PI / 2; l.position.set(x, y, -0.07); ph.add(l);
  }
  anchor('usb', ph, 0.3, 0.6, 0.05);
  shadowy(phone);
  cord([[-0.9, 0.05, 2.25], [-0.6, 0.03, 1.7], [-0.3, 0.03, 1.2], [-0.24, 0.08, 0.55]], 0.025, 0xe6e2d8);

  /* ── notebook, pen and the Lam Soon staff badge ── */
  const notebook = new THREE.Group(); notebook.position.set(-1.9, 0, -0.6); notebook.rotation.y = 0.3; scene.add(notebook);
  const nbCover = new THREE.Mesh(new RoundedBoxGeometry(1.4, 0.07, 1.9, 2, 0.02), new THREE.MeshStandardMaterial({ color: 0x24282c, roughness: 0.85 })); nbCover.position.y = 0.035; notebook.add(nbCover);
  const band = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.075, 1.92), new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.6 })); band.position.set(0.5, 0.036, 0); notebook.add(band);
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.3, 10), new THREE.MeshStandardMaterial({ color: 0xd9d6cf, roughness: 0.3, metalness: 0.4 }));
  pen.rotation.set(Math.PI / 2, 0, 0.35); pen.position.set(-0.85, 0.035, 0.1); notebook.add(pen);
  shadowy(notebook);
  const badge = new THREE.Group(); badge.position.set(-1.75, 0.08, 1.0); badge.rotation.y = -0.25; scene.add(badge);
  const card = new THREE.Mesh(new RoundedBoxGeometry(0.55, 0.02, 0.86, 2, 0.01), M.white); badge.add(card);
  const cardTop = new THREE.Mesh(new THREE.PlaneGeometry(0.53, 0.83), new THREE.MeshStandardMaterial({ map: canvasTex(badgeCanvas()), roughness: 0.4 }));
  cardTop.rotation.x = -Math.PI / 2; cardTop.position.y = 0.011; badge.add(cardTop);
  shadowy(badge);
  cord([[-1.75, 0.09, 0.57], [-1.55, 0.03, 0.2], [-1.0, 0.02, 0.1], [-1.1, 0.02, 0.7], [-1.4, 0.03, 0.4], [-1.75, 0.09, 0.57]], 0.018, 0xc8102e);

  /* ── AgroEzuran: a small-scale smart farm diorama ──
     Pondok with a solar roof (the main ESP32, charge controller and battery live inside), an LED status
     board, raised beds with soil probes and drip lines, a water tank with a level sensor, the pump,
     a humidity sensor, an ESP32-CAM and a CCTV camera watching the beds. */
  const farm = new THREE.Group(); farm.position.set(-4.9, 0, 1.75); farm.rotation.y = 0.12; scene.add(farm);
  const FM = {
    board: new THREE.MeshStandardMaterial({ color: 0x5b3d26, roughness: 0.85 }),
    grass: new THREE.MeshStandardMaterial({ color: 0x4d7a33, roughness: 1 }),
    path: new THREE.MeshStandardMaterial({ color: 0x9c8a6a, roughness: 1 }),
    plank: new THREE.MeshStandardMaterial({ color: 0x9a6b43, roughness: 0.85 }),
    plankDark: new THREE.MeshStandardMaterial({ color: 0x6e4a2c, roughness: 0.9 }),
    zinc: new THREE.MeshStandardMaterial({ color: 0xaeb3b8, roughness: 0.45, metalness: 0.75, envMapIntensity: env }),
    tank: new THREE.MeshStandardMaterial({ color: 0x2f6fb5, roughness: 0.45 }),
    pipe: new THREE.MeshStandardMaterial({ color: 0x1f2124, roughness: 0.6 }),
    pvc: new THREE.MeshStandardMaterial({ color: 0xe8e6df, roughness: 0.5 }),
    grey: new THREE.MeshStandardMaterial({ color: 0x8d9196, roughness: 0.5, metalness: 0.2 }),
    leaf: new THREE.MeshStandardMaterial({ color: 0x3f8f3a, roughness: 0.8, flatShading: true }),
    leaf2: new THREE.MeshStandardMaterial({ color: 0x5fae45, roughness: 0.8, flatShading: true }),
    chili: new THREE.MeshStandardMaterial({ color: 0xd8321f, roughness: 0.4 }),
    blueBoard: new THREE.MeshStandardMaterial({ color: 0x1f5fbf, roughness: 0.5 }),
    water: new THREE.MeshBasicMaterial({ color: 0x5fc4ff, transparent: true, opacity: 0.85, toneMapped: false }),
  };
  const G = 0.14; // ground level on top of the board
  const tx = (cv, rx = 1, ry = 1) => { const t = canvasTex(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; };
  const plankTex = tx(plankCanvas('#9a6b43')), plankDarkTex = tx(plankCanvas('#6e4a2c', 8, 2)), boardTex = tx(plankCanvas('#5b3d26', 13, 6), 0.5, 0.5);
  FM.plank.map = plankTex; FM.plank.bumpMap = plankTex; FM.plank.bumpScale = 0.6; FM.plank.color.set(0xffffff);
  FM.plankDark.map = plankDarkTex; FM.plankDark.color.set(0xffffff);
  FM.board.map = boardTex; FM.board.bumpMap = boardTex; FM.board.bumpScale = 0.4; FM.board.color.set(0xffffff);
  FM.grass.map = tx(grassCanvas(), 1.6, 1.05); FM.grass.color.set(0xffffff);
  FM.path.map = tx(gravelCanvas(), 1, 1.5); FM.path.bumpMap = FM.path.map; FM.path.bumpScale = 1.2; FM.path.color.set(0xffffff);
  const zincTex = tx(zincCanvas(), 3, 1);
  FM.zinc.map = zincTex; FM.zinc.bumpMap = zincTex; FM.zinc.bumpScale = 2; FM.zinc.color.set(0xffffff);
  FM.soilT = new THREE.MeshStandardMaterial({ map: tx(soilCanvas(), 3, 1), roughness: 1 }); FM.soilT.bumpMap = FM.soilT.map; FM.soilT.bumpScale = 1.5;
  FM.tankLid = new THREE.MeshStandardMaterial({ color: 0x2a62a3, roughness: 0.45 });
  FM.tank.map = canvasTex(tankCanvas()); FM.tank.bumpMap = FM.tank.map; FM.tank.bumpScale = 0.8; FM.tank.color.set(0xffffff);
  const box = (w, h, d, mat, x, y, z, parent = farm) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; };
  const cyl = (r, h, mat, x, y, z, parent = farm, seg = 16) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat); m.position.set(x, y, z); parent.add(m); return m; };
  const wire = (pts, r = 0.008, col = 0x111111, parent = farm) => {
    const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 48, r, 6, false),
      typeof col === 'number' ? new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 }) : col);
    parent.add(m); return m;
  };

  // board, grass, a gravel path to the pondok
  const fBase = slab(3.8, 2.5, 0.14, 0.12, FM.board, 0.02); fBase.rotation.x = -Math.PI / 2; fBase.position.y = 0.07; farm.add(fBase);
  const grass = new THREE.Mesh(roundedPlane(3.7, 2.4, 0.09), FM.grass); grass.rotation.x = -Math.PI / 2; grass.position.y = G + 0.001; farm.add(grass);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 1.0), FM.path); path.rotation.x = -Math.PI / 2; path.position.set(-1.3, G + 0.003, 0.72); farm.add(path);

  // ── pondok (stilted hut) with a solar roof ──
  const hut = new THREE.Group(); hut.position.set(-1.3, G, -0.45); farm.add(hut);
  for (const [x, z] of [[-0.5, -0.38], [0.5, -0.38], [-0.5, 0.38], [0.5, 0.38]]) box(0.06, 0.9, 0.06, FM.plankDark, x, 0.45, z, hut);
  box(1.08, 0.04, 0.84, FM.plank, 0, 0.14, 0, hut); // raised floor
  box(0.3, 0.03, 0.1, FM.plankDark, 0, 0.06, 0.48, hut); box(0.3, 0.03, 0.1, FM.plankDark, 0, 0.1, 0.44, hut); // steps
  box(1.0, 0.72, 0.03, FM.plank, 0, 0.52, -0.39, hut); // back wall
  box(0.03, 0.72, 0.78, FM.plank, -0.51, 0.52, 0, hut); // left wall
  box(0.03, 0.72, 0.78, FM.plank, 0.51, 0.52, 0, hut); // right wall
  box(0.012, 0.2, 0.26, M.black, 0.528, 0.6, 0.05, hut); // window
  box(1.0, 0.22, 0.03, FM.plank, 0, 0.27, 0.39, hut); // low front rail, so the inside stays visible
  for (let i = 0; i < 9; i++) box(0.004, 0.72, 0.03, FM.plankDark, -0.48 + i * 0.12, 0.52, -0.372, hut); // plank seams
  // gable roof: two zinc slopes, the front one carries the solar panel
  const roofA = 0.42, slopeL = 0.62;
  for (const side of [-1, 1]) {
    const r = box(1.24, 0.025, slopeL, FM.zinc, 0, 0.88 + Math.sin(roofA) * slopeL / 2, side * Math.cos(roofA) * slopeL / 2, hut);
    r.rotation.x = side * roofA;
  }
  box(1.24, 0.04, 0.04, FM.zinc, 0, 0.88 + Math.sin(roofA) * slopeL, 0, hut); // ridge cap
  const solar = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.03, 0.46), [M.aluDark, M.aluDark, new THREE.MeshStandardMaterial({ map: canvasTex(solarCanvas()), roughness: 0.15, metalness: 0.5, envMapIntensity: 1.3 }), M.aluDark, M.aluDark, M.aluDark]);
  solar.position.set(0, 0.88 + Math.sin(roofA) * slopeL / 2 + 0.035, Math.cos(roofA) * slopeL / 2 + 0.012); solar.rotation.x = roofA; hut.add(solar);
  wire([[0.45, 1.05, 0.42], [0.53, 0.95, 0.42], [0.53, 0.75, 0.4], [0.4, 0.62, -0.3]], 0.008, 0xb22222, hut); // panel lead into the hut
  // inside: control box with the main ESP32, charge controller, 12 V battery
  const ctrl = new THREE.Group(); ctrl.position.set(-0.15, 0.55, -0.35); hut.add(ctrl);
  box(0.36, 0.28, 0.06, FM.grey, 0, 0, 0, ctrl);
  box(0.32, 0.24, 0.004, new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.18, roughness: 0.05 }), 0, 0, 0.033, ctrl);
  box(0.16, 0.1, 0.01, M.pcb, -0.06, 0.04, 0.03, ctrl); // ESP32 dev board
  box(0.07, 0.006, 0.05, M.alu, -0.08, 0.04, 0.036, ctrl).rotation.x = Math.PI / 2; // RF can
  box(0.1, 0.08, 0.012, FM.blueBoard, 0.1, -0.06, 0.03, ctrl); // relay module (pump)
  const espLedMat = new THREE.MeshStandardMaterial({ color: 0x3aa0ff, emissive: 0x3aa0ff, emissiveIntensity: 3 });
  box(0.014, 0.014, 0.01, espLedMat, 0.01, 0.07, 0.037, ctrl);
  const relayLedMat = new THREE.MeshStandardMaterial({ color: 0xff3a2a, emissive: 0xff3a2a, emissiveIntensity: 0 });
  box(0.012, 0.012, 0.01, relayLedMat, 0.13, -0.03, 0.038, ctrl);
  anchor('sw', ctrl, 0, 0.16, 0.04);
  const cc = new THREE.Group(); cc.position.set(0.25, 0.55, -0.35); hut.add(cc); // solar charge controller
  box(0.16, 0.2, 0.05, new THREE.MeshStandardMaterial({ color: 0x1d4f8f, roughness: 0.5 }), 0, 0, 0, cc);
  box(0.09, 0.04, 0.005, new THREE.MeshBasicMaterial({ color: 0x6dffb0, toneMapped: false }), 0, 0.04, 0.027, cc);
  const batt = new THREE.Group(); batt.position.set(0.25, 0.22, -0.2); hut.add(batt);
  box(0.26, 0.15, 0.16, M.plastic, 0, 0, 0, batt);
  cyl(0.018, 0.03, new THREE.MeshStandardMaterial({ color: 0xc0392b }), -0.08, 0.09, 0, batt); cyl(0.018, 0.03, M.black, 0.08, 0.09, 0, batt);
  wire([[0.17, 0.32, -0.2], [0.2, 0.42, -0.3], [0.25, 0.45, -0.33]], 0.007, 0xb22222, hut);
  wire([[0.17, 0.5, -0.33], [0.05, 0.5, -0.33], [0.03, 0.5, -0.33]], 0.007, 0x111111, hut);
  // CCTV bullet camera on the front-right corner post, aimed at the beds
  const cctv = new THREE.Group(); cctv.position.set(0.56, 0.82, 0.4); hut.add(cctv);
  box(0.03, 0.03, 0.08, FM.pvc, 0, 0, -0.02, cctv);
  const cBody = new THREE.Group(); cBody.position.set(0.04, -0.04, 0.04); cBody.rotation.set(-0.35, 0.9, 0); cctv.add(cBody);
  const cb = cyl(0.045, 0.22, FM.pvc, 0, 0, 0, cBody, 20); cb.rotation.x = Math.PI / 2;
  const shade = box(0.11, 0.01, 0.26, FM.pvc, 0, 0.05, 0.01, cBody);
  const cl = cyl(0.03, 0.01, M.lens, 0, 0, 0.112, cBody, 16); cl.rotation.x = Math.PI / 2;

  // ── LED status board on two posts in front of the pondok ──
  const ledCv = canvas(768, 384), ledG = ledCv.getContext('2d');
  const farmData = { soil: 44, hum: 72, temp: 32, tank: 70, pump: false, weather: 'SUNNY', soilF: 44, tankF: 70, humF: 72, pumpOn: false, rainF: 0, phase: 0 };
  drawLedBoard(ledG, farmData);
  const ledTex = canvasTex(ledCv);
  const ledMat = new THREE.MeshBasicMaterial({ map: ledTex, toneMapped: false });
  const ledBoard = new THREE.Group(); ledBoard.position.set(0.35, G, -1.0); ledBoard.rotation.y = 0.12; ledBoard.scale.setScalar(1.2); farm.add(ledBoard);
  for (const x of [-0.4, 0.4]) box(0.03, 0.62, 0.03, FM.grey, x, 0.31, 0, ledBoard);
  box(0.9, 0.47, 0.05, M.black, 0, 0.62, 0, ledBoard);
  const ledFace = new THREE.Mesh(new THREE.PlaneGeometry(0.86, 0.43), ledMat); ledFace.position.set(0, 0.62, 0.026); ledBoard.add(ledFace);
  box(0.9, 0.04, 0.08, FM.grey, 0, 0.865, 0.01, ledBoard); // sun hood
  { const pivot = new THREE.Group(); pivot.position.y = 0.62; pivot.rotation.x = -0.18; ledBoard.children.slice(2).forEach((c) => { c.position.y -= 0.62; pivot.add(c); }); ledBoard.add(pivot); }

  // ── raised beds: soil, crops, soil probes, drip lines ──
  const plants = [];
  const BED_X = 0.35, BED_W = 1.8;
  const sprinkHeads = [], probeLeds = [], valveLeds = [];
  const wetMat = new THREE.MeshStandardMaterial({ color: 0x0d0704, roughness: 0.2, transparent: true, opacity: 0, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  [-0.42, 0.42].forEach((bz, bi) => {
    const bed = new THREE.Group(); bed.position.set(BED_X, G, bz); farm.add(bed);
    box(BED_W, 0.16, 0.05, FM.plank, 0, 0.08, -0.285, bed); box(BED_W, 0.16, 0.05, FM.plank, 0, 0.08, 0.285, bed);
    box(0.05, 0.16, 0.52, FM.plank, -BED_W / 2 + 0.025, 0.08, 0, bed); box(0.05, 0.16, 0.52, FM.plank, BED_W / 2 - 0.025, 0.08, 0, bed);
    box(BED_W - 0.1, 0.13, 0.52, FM.soilT, 0, 0.065, 0, bed);
    for (let i = 0; i < 6; i++) {
      for (const pz of [-0.12, 0.12]) {
        const p = new THREE.Group(); p.position.set(-0.72 + i * 0.29 + (pz > 0 ? 0.08 : 0), 0.13, pz); bed.add(p);
        cyl(0.008, 0.12, FM.plankDark, 0, 0.06, 0, p, 6).material = FM.leaf;
        const n = bi ? 4 : 5;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 + i;
          const l = new THREE.Mesh(new THREE.IcosahedronGeometry(bi ? 0.05 : 0.06, 0), k % 2 ? FM.leaf : FM.leaf2);
          l.position.set(Math.cos(a) * 0.05, 0.1 + (k % 3) * 0.03, Math.sin(a) * 0.05); l.scale.set(1, bi ? 1.3 : 0.7, 1); p.add(l);
        }
        if (bi) for (let k = 0; k < 3; k++) { // chillies
          const c = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.04, 3, 6), FM.chili);
          c.position.set(Math.cos(k * 2.1) * 0.06, 0.1, Math.sin(k * 2.1) * 0.06); c.rotation.z = 0.3; p.add(c);
        }
        plants.push(p);
      }
    }
    // drip line along the bed, with emitters at each plant
    wire([[0.85, 0.15, 0], [-0.82, 0.15, 0]], 0.012, FM.pipe, bed);
    for (let i = 0; i < 6; i++) box(0.02, 0.02, 0.02, FM.pipe, -0.72 + i * 0.29 + 0.04, 0.15, 0, bed);
    // capacitive soil probes, two per bed
    for (const px of [-0.45, 0.4]) {
      const pr = new THREE.Group(); pr.position.set(px, 0.13, bi ? -0.2 : 0.2); bed.add(pr);
      box(0.05, 0.2, 0.008, M.pcb, 0, 0.04, 0, pr);
      box(0.06, 0.04, 0.02, M.white, 0, 0.15, 0, pr);
      const pl = new THREE.MeshStandardMaterial({ color: 0x5dff6a, emissive: 0x5dff6a, emissiveIntensity: 2.5 });
      box(0.014, 0.014, 0.006, pl, 0, 0.155, 0.012, pr); probeLeds.push(pl);
      wire([[0, 0.17, 0], [0, 0.24, 0.02], [-0.3 - px * 0.2, 0.06, bi ? -0.27 : 0.27]], 0.006, 0x111111, pr);
    }
    // solenoid valve where the feed enters this bed's drip line
    box(0.06, 0.05, 0.05, FM.grey, 0.87, 0.16, 0, bed);
    cyl(0.018, 0.045, M.black, 0.87, 0.205, 0, bed, 12);
    const vLed = new THREE.MeshStandardMaterial({ color: 0x4ab8ff, emissive: 0x4ab8ff, emissiveIntensity: 0 });
    box(0.012, 0.012, 0.006, vLed, 0.87, 0.17, 0.027, bed); valveLeds.push(vLed);
    // micro-sprinklers on stakes, between plants
    for (const sx of [-0.575, 0.295]) {
      cyl(0.005, 0.22, FM.pipe, sx, 0.24, 0.04, bed, 6);
      cyl(0.016, 0.025, M.black, sx, 0.36, 0.04, bed, 10);
      cyl(0.006, 0.01, FM.blueBoard, sx, 0.377, 0.04, bed, 8);
      sprinkHeads.push(new THREE.Vector3(BED_X + sx, G + 0.38, bz + 0.04));
    }
    // damp patches under each dripper (opacity follows soil moisture)
    for (let i = 0; i < 6; i++) { const w = new THREE.Mesh(new THREE.CircleGeometry(0.075, 18), wetMat); w.rotation.x = -Math.PI / 2; w.position.set(-0.68 + i * 0.29, 0.1312, 0); bed.add(w); }
  });
  // sprinkler spray: each particle follows a short ballistic arc from its head
  const SPR_N = 120, sprayPos = new Float32Array(sprinkHeads.length * SPR_N * 3), spraySeed = [];
  { const r = rng(55); for (let i = 0; i < sprinkHeads.length * SPR_N; i++) spraySeed.push([r() * Math.PI * 2, 0.55 + r() * 0.45, 0.45 + r() * 0.45, r()]); }
  const sprayGeo = new THREE.BufferGeometry(); sprayGeo.setAttribute('position', new THREE.BufferAttribute(sprayPos, 3));
  const sprayMat = new THREE.PointsMaterial({ color: 0xbfe9ff, size: 0.034, transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false });
  const spray = new THREE.Points(sprayGeo, sprayMat); spray.frustumCulled = false; spray.visible = false; farm.add(spray);
  // sensor bundle running along the ground to the pondok
  wire([[-0.6, G + 0.01, -0.02], [-0.75, G + 0.01, -0.05], [-1.0, G + 0.01, -0.1], [-1.15, G + 0.2, -0.2], [-1.2, G + 0.5, -0.75]], 0.012);

  // ── water tank on a stand, ultrasonic level sensor on the lid, pump below ──
  const tankG = new THREE.Group(); tankG.position.set(1.52, G, -0.85); farm.add(tankG);
  for (const [x, z] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) box(0.04, 0.42, 0.04, FM.plankDark, x, 0.21, z, tankG);
  box(0.5, 0.04, 0.5, FM.plank, 0, 0.44, 0, tankG);
  const tankBody = cyl(0.22, 0.5, FM.tank, 0, 0.71, 0, tankG, 32);
  cyl(0.225, 0.03, FM.tankLid, 0, 0.975, 0, tankG, 32);
  for (const y of [0.5, 0.92]) { const band = new THREE.Mesh(new THREE.TorusGeometry(0.222, 0.008, 6, 40), FM.tankLid); band.rotation.x = Math.PI / 2; band.position.y = y; tankG.add(band); }
  const tap = cyl(0.015, 0.08, M.alu, 0, 0.52, -0.24, tankG, 10); tap.rotation.x = Math.PI / 2;
  // sight tube showing the water level
  box(0.04, 0.44, 0.01, new THREE.MeshStandardMaterial({ color: 0xdfe8ee, transparent: true, opacity: 0.5 }), Math.sin(-0.6) * 0.222, 0.71, Math.cos(-0.6) * 0.222, tankG).rotation.y = -0.6;
  const waterLvl = box(0.03, 1, 0.012, FM.water, Math.sin(-0.6) * 0.224, 0.5, Math.cos(-0.6) * 0.224, tankG); waterLvl.rotation.y = -0.6;
  // small LCD on the tank showing the level reading
  const tankLcdCv = canvas(256, 176), tankLcdG = tankLcdCv.getContext('2d');
  drawTankLcd(tankLcdG, 64, false);
  const tankLcdTex = canvasTex(tankLcdCv);
  const tankLcd = new THREE.Group(); tankLcd.position.set(Math.sin(0.3) * 0.228, 0.76, Math.cos(0.3) * 0.228); tankLcd.rotation.y = 0.3; tankG.add(tankLcd);
  box(0.25, 0.18, 0.025, M.black, 0, 0, 0, tankLcd);
  const tankLcdFace = new THREE.Mesh(new THREE.PlaneGeometry(0.23, 0.158), new THREE.MeshBasicMaterial({ map: tankLcdTex, toneMapped: false })); tankLcdFace.position.z = 0.0131; tankLcd.add(tankLcdFace);
  wire([[0.1, -0.09, 0], [0.12, -0.2, 0.02], [0.13, -0.33, 0.04]], 0.005, 0x111111, tankLcd);
  // HC-SR04 style ultrasonic sensor
  const us = new THREE.Group(); us.position.set(0, 0.995, 0); tankG.add(us);
  box(0.2, 0.012, 0.09, FM.blueBoard, 0, 0.006, 0, us);
  for (const x of [-0.055, 0.055]) { cyl(0.034, 0.05, M.alu, x, 0.036, 0, us, 20); cyl(0.026, 0.002, M.black, x, 0.062, 0, us, 16); }
  // pump
  const pump = new THREE.Group(); pump.position.set(1.52, G, -0.35); farm.add(pump);
  box(0.22, 0.03, 0.16, FM.grey, 0, 0.015, 0, pump);
  const motor = cyl(0.06, 0.16, new THREE.MeshStandardMaterial({ color: 0x2b5fa8, roughness: 0.4, metalness: 0.3 }), -0.03, 0.09, 0, pump, 20); motor.rotation.z = Math.PI / 2;
  cyl(0.05, 0.08, FM.grey, 0.08, 0.09, 0, pump, 16);
  const pumpLedMat = new THREE.MeshStandardMaterial({ color: 0x28c840, emissive: 0x28c840, emissiveIntensity: 0 });
  box(0.02, 0.012, 0.02, pumpLedMat, -0.03, 0.156, 0, pump);
  // plumbing: tank -> pump -> manifold -> both drip lines
  wire([[1.52, G + 0.46, -0.85], [1.52, G + 0.3, -0.7], [1.6, G + 0.09, -0.5], [1.6, G + 0.09, -0.4]], 0.016, FM.pipe);
  const feed = new THREE.CatmullRomCurve3([[1.44, G + 0.09, -0.35], [1.3, G + 0.15, -0.35], [1.25, G + 0.15, -0.42], [1.25, G + 0.15, 0.42]].map((p) => new THREE.Vector3(...p)));
  farm.add(new THREE.Mesh(new THREE.TubeGeometry(feed, 48, 0.016, 8, false), FM.pipe));
  const drops = [];
  for (let i = 0; i < 6; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), FM.water); d.userData.o = i / 6; farm.add(d); drops.push(d); }

  // ── humidity sensor (DHT22) on a post ──
  const dhtG = new THREE.Group(); dhtG.position.set(1.62, G, 0.5); farm.add(dhtG);
  box(0.025, 0.5, 0.025, FM.grey, 0, 0.25, 0, dhtG);
  box(0.09, 0.13, 0.04, M.white, 0, 0.5, 0.03, dhtG);
  for (let i = 0; i < 4; i++) box(0.07, 0.008, 0.004, M.black, 0, 0.46 + i * 0.025, 0.052, dhtG);
  box(0.11, 0.02, 0.07, FM.grey, 0, 0.58, 0.03, dhtG); // rain hood

  // ── ESP32-CAM on a pole at the front corner, looking back over the beds ──
  const camPole = new THREE.Group(); camPole.position.set(1.62, G, 1.0); farm.add(camPole);
  box(0.025, 0.72, 0.025, FM.grey, 0, 0.36, 0, camPole);
  const camHead = new THREE.Group(); camHead.position.set(0, 0.74, 0); camHead.rotation.set(-0.45, -2.4, 0); camPole.add(camHead);
  box(0.1, 0.14, 0.05, new THREE.MeshStandardMaterial({ color: 0xf0efe9, transparent: true, opacity: 0.55, roughness: 0.1 }), 0, 0, 0, camHead); // clear case
  box(0.08, 0.12, 0.008, M.pcb, 0, 0, -0.005, camHead);
  const ecl = cyl(0.016, 0.03, M.black, 0, 0.025, 0.03, camHead, 14); ecl.rotation.x = Math.PI / 2;
  const ecg = cyl(0.01, 0.004, M.lens, 0, 0.025, 0.046, camHead, 12); ecg.rotation.x = Math.PI / 2;
  const camLedMat = new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff2a2a, emissiveIntensity: 2 });
  box(0.01, 0.01, 0.006, camLedMat, 0.03, -0.045, 0.026, camHead);
  wire([[1.62, G + 0.02, 1.0], [1.0, G + 0.01, 1.05], [-0.4, G + 0.01, 1.0], [-1.0, G + 0.01, 0.4], [-1.15, G + 0.2, -0.05]], 0.007);
  wire([[1.62, G + 0.02, 0.5], [1.4, G + 0.01, 0.0], [1.3, G + 0.01, -0.02], [-0.6, G + 0.01, -0.02]], 0.007);

  // a little fence along the back edge
  for (let i = 0; i < 13; i++) box(0.03, 0.22, 0.03, FM.plankDark, -0.55 + i * 0.19, G + 0.11, -1.15);
  box(2.32, 0.025, 0.02, FM.plank, 0.59, G + 0.16, -1.15); box(2.32, 0.025, 0.02, FM.plank, 0.59, G + 0.07, -1.15);

  // ── scattered detail: grass tufts, flowers, path stones ──
  {
    const r = rng(42);
    const blocked = (x, z) =>
      (x > -0.6 && x < 1.3 && z > -0.78 && z < 0.78) ||   // beds
      (x > -1.95 && x < -0.65 && z > -1.0 && z < 0.12) || // pondok
      (x > -1.5 && x < -1.1 && z > 0.18 && z < 1.25) ||   // path
      (x > -1.8 && x < -0.8 && z > 0.38 && z < 0.75) ||   // LED board
      (x > 1.22 && x < 1.85 && z > -1.15 && z < -0.18) || // tank + pump
      Math.hypot(x - 1.62, z - 0.5) < 0.08 || Math.hypot(x - 1.62, z - 1.0) < 0.08 || Math.hypot(x - 1.74, z + 0.08) < 0.12 || Math.hypot(x + 0.75, z - 1.0) < 0.3 || Math.hypot(x + 0.95, z - 0.15) < 0.12 || Math.hypot(x + 0.45, z + 0.95) < 0.17 || z < -1.08;
    const pts = [];
    while (pts.length < 420) { const x = -1.78 + r() * 3.56, z = -1.12 + r() * 2.27; if (!blocked(x, z)) pts.push([x, z]); }
    const tuft = new THREE.InstancedMesh(new THREE.ConeGeometry(0.014, 0.09, 3), new THREE.MeshStandardMaterial({ roughness: 0.9, flatShading: true }), pts.length * 3);
    const o = new THREE.Object3D(), c = new THREE.Color(); let n = 0;
    for (const [x, z] of pts) for (let k = 0; k < 3; k++) {
      o.position.set(x + (r() - 0.5) * 0.03, G + 0.035, z + (r() - 0.5) * 0.03); o.rotation.set((r() - 0.5) * 0.6, r() * 3, (r() - 0.5) * 0.6);
      o.scale.setScalar(0.6 + r() * 0.9); o.updateMatrix(); tuft.setMatrixAt(n, o.matrix);
      tuft.setColorAt(n++, c.setHSL(0.25 + r() * 0.05, 0.55 + r() * 0.2, 0.11 + r() * 0.1));
    }
    farm.add(tuft);
    const flower = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.014, 0), new THREE.MeshStandardMaterial({ roughness: 0.6 }), 40);
    for (let i = 0; i < 40; i++) { const [x, z] = pts[(i * 7) % pts.length]; o.position.set(x, G + 0.07, z); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); flower.setMatrixAt(i, o.matrix); flower.setColorAt(i, c.set([0xf2d14b, 0xffffff, 0xe86fa0][i % 3])); }
    farm.add(flower);
    const stone = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(0.03, 0), new THREE.MeshStandardMaterial({ color: 0x8f8a80, roughness: 0.9, flatShading: true }), 22);
    for (let i = 0; i < 22; i++) { const side = i % 2 ? -1 : 1; o.position.set(-1.3 + side * 0.2, G + 0.012, 0.25 + Math.floor(i / 2) * 0.09); o.rotation.set(r() * 3, r() * 3, r() * 3); o.scale.set(0.8 + r() * 0.6, 0.5 + r() * 0.3, 0.8 + r() * 0.6); o.updateMatrix(); stone.setMatrixAt(i, o.matrix); }
    farm.add(stone);
  }
  // signboard at the entrance
  const sign = new THREE.Group(); sign.position.set(-0.75, G, 1.0); sign.rotation.y = -0.25; farm.add(sign);
  for (const x of [-0.2, 0.2]) box(0.025, 0.36, 0.025, FM.plankDark, x, 0.18, -0.026, sign);
  box(0.52, 0.2, 0.025, FM.plankDark, 0, 0.27, 0, sign);
  const signFace = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.18), new THREE.MeshStandardMaterial({ map: canvasTex(signCanvas()), roughness: 0.85 })); signFace.position.set(0, 0.27, 0.0135); sign.add(signFace);
  // brass plaque on the front edge of the base
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.08), new THREE.MeshStandardMaterial({ map: canvasTex(plaqueCanvas()), roughness: 0.3, metalness: 0.8, envMapIntensity: 1.2 }));
  plaque.position.set(0, 0.07, 1.252); farm.add(plaque);
  // watering can by the steps
  const can2 = new THREE.Group(); can2.position.set(-0.95, G, 0.15); can2.rotation.y = 0.6; farm.add(can2);
  const canMat = new THREE.MeshStandardMaterial({ color: 0x2e8b57, roughness: 0.4, metalness: 0.3 });
  cyl(0.06, 0.11, canMat, 0, 0.055, 0, can2, 18);
  const spout = cyl(0.008, 0.16, canMat, 0.08, 0.1, 0, can2, 8); spout.rotation.z = -0.9;
  const handle2 = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.007, 6, 16, Math.PI), canMat); handle2.position.set(-0.02, 0.11, 0); can2.add(handle2);
  // fertiliser sack behind the beds
  const sack = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.26, 0.12, 3, 0.04), new THREE.MeshStandardMaterial({ color: 0xe9e2cf, roughness: 1 }));
  sack.position.set(-1.72, G + 0.12, 0.55); sack.rotation.set(-0.15, 0.3, 0.05); farm.add(sack);
  const sackBand = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.06), new THREE.MeshStandardMaterial({ color: 0x2f7d3a, roughness: 1 })); sackBand.position.set(0, 0.02, 0.061); sack.add(sackBand);
  // hose coiled next to the pump
  for (let i = 0; i < 3; i++) { const hc = new THREE.Mesh(new THREE.TorusGeometry(0.075 - i * 0.004, 0.011, 8, 28), new THREE.MeshStandardMaterial({ color: 0x2f8f3f, roughness: 0.5 })); hc.rotation.x = Math.PI / 2; hc.position.set(1.74, G + 0.012 + i * 0.02, -0.08); farm.add(hc); }

  // ── disease detection: one sick plant, the ESP32-CAM's scan cone, a 3D bounding box and a label ──
  const sick = plants[16]; // front bed, third plant, back row
  const sickMat = new THREE.MeshStandardMaterial({ map: canvasTex(sickLeafCanvas()), roughness: 0.85, flatShading: true });
  const rotMat = new THREE.MeshStandardMaterial({ color: 0x4a2a12, roughness: 0.8 });
  sick.children.forEach((c, i) => {
    if (c.geometry.type === 'IcosahedronGeometry') { c.material = sickMat; c.rotation.z = 0.3 + i * 0.1; c.position.y -= 0.015; }
    else if (c.geometry.type === 'CapsuleGeometry') c.material = rotMat;
  });
  farm.updateMatrixWorld(true);
  const sickPos = farm.worldToLocal(sick.getWorldPosition(new THREE.Vector3())).add(new THREE.Vector3(0, 0.1, 0));
  const camEye = new THREE.Vector3(1.62, G + 0.765, 1.0);
  // scan cone (tip at the lens, base on the beds), drawn as a soft fill plus bright edges
  const coneGeo = new THREE.ConeGeometry(0.2, 1, 4, 1, true); coneGeo.rotateY(Math.PI / 4); coneGeo.translate(0, -0.5, 0);
  const scanFill = new THREE.Mesh(coneGeo, new THREE.MeshBasicMaterial({ color: 0x5fc4ff, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }));
  const scanEdge = new THREE.LineSegments(new THREE.EdgesGeometry(coneGeo), new THREE.LineBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.7, toneMapped: false }));
  const scan = new THREE.Group(); scan.add(scanFill, scanEdge); scan.position.copy(camEye); scan.visible = false; farm.add(scan);
  const scanPath = new THREE.CatmullRomCurve3([
    new THREE.Vector3(1.15, G + 0.15, -0.42), new THREE.Vector3(0.2, G + 0.15, -0.45), new THREE.Vector3(-0.45, G + 0.15, -0.38),
    new THREE.Vector3(-0.4, G + 0.15, 0.4), new THREE.Vector3(0.9, G + 0.15, 0.45), sickPos.clone(),
  ]);
  // bounding box with corner ticks
  const bbox = new THREE.Group(); bbox.position.copy(sickPos).add(new THREE.Vector3(0, 0.02, 0)); bbox.visible = false; farm.add(bbox);
  const boxMat = new THREE.LineBasicMaterial({ color: 0xff3a2a, transparent: true, toneMapped: false });
  bbox.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.24, 0.26, 0.24)), boxMat));
  const boxFill = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.24), new THREE.MeshBasicMaterial({ color: 0xff3a2a, transparent: true, opacity: 0.08, depthWrite: false, toneMapped: false }));
  bbox.add(boxFill);
  const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(detectLabelCanvas()), depthTest: false, transparent: true, toneMapped: false }));
  label.scale.set(0.56, 0.14, 1); label.position.set(0, 0.32, 0); label.renderOrder = 10; bbox.add(label);
  const stem2 = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.12, 6), new THREE.MeshBasicMaterial({ color: 0xff3a2a, toneMapped: false })); stem2.position.y = 0.19; bbox.add(stem2);
  const agroAlertTex = canvasTex(agroAlertCanvas());
  let agroSince = -1;

  // ── weather station behind the beds: anemometer, wind vane, rain gauge ──
  const wx = new THREE.Group(); wx.position.set(-0.45, G, -0.95); farm.add(wx);
  box(0.03, 0.95, 0.03, FM.grey, 0, 0.475, 0, wx);
  const anemo = new THREE.Group(); anemo.position.y = 1.0; wx.add(anemo);
  cyl(0.012, 0.08, FM.grey, 0, -0.03, 0, anemo, 8);
  const cupMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.4, side: THREE.DoubleSide });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    const arm = box(0.16, 0.008, 0.008, FM.grey, Math.cos(a) * 0.08, 0, Math.sin(a) * 0.08, anemo); arm.rotation.y = -a;
    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), cupMat);
    cup.position.set(Math.cos(a) * 0.16, 0, Math.sin(a) * 0.16); cup.rotation.set(0, -a, Math.PI / 2); anemo.add(cup);
  }
  const vane = new THREE.Group(); vane.position.y = 0.86; wx.add(vane);
  box(0.24, 0.008, 0.008, M.black, 0.02, 0, 0, vane);
  const tail = box(0.004, 0.06, 0.08, M.black, -0.1, 0, 0, vane); tail.rotation.y = Math.PI / 2;
  const arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.05, 4), M.black); arrowHead.rotation.z = -Math.PI / 2; arrowHead.position.x = 0.155; vane.add(arrowHead);
  box(0.12, 0.01, 0.02, FM.grey, 0.06, 0.62, 0, wx); // gauge arm
  const gauge = cyl(0.035, 0.1, new THREE.MeshStandardMaterial({ color: 0xdfe8ee, transparent: true, opacity: 0.6, roughness: 0.1 }), 0.12, 0.67, 0, wx, 16);
  const gaugeWater = cyl(0.03, 1, FM.water, 0.12, 0.625, 0, wx, 16); gaugeWater.scale.y = 0.01;
  box(0.1, 0.14, 0.05, M.white, -0.05, 0.42, 0.03, wx); // logger box
  const wxLedMat = new THREE.MeshStandardMaterial({ color: 0x28c840, emissive: 0x28c840, emissiveIntensity: 2 });
  box(0.012, 0.012, 0.006, wxLedMat, -0.05, 0.47, 0.056, wx);
  wire([[-0.45, G + 0.3, -0.92], [-0.5, G + 0.01, -0.85], [-0.75, G + 0.01, -0.8], [-0.95, G + 0.2, -0.75]], 0.006);

  const leaves = plants; // sway in the loop
  shadowy(farm);
  ledFace.castShadow = false;

  /* ── mouse on a pad, mug on a coaster ───── */
  const mpad = new THREE.Mesh(new RoundedBoxGeometry(1.6, 0.03, 1.3, 2, 0.012), new THREE.MeshStandardMaterial({ color: 0x2a2b2d, roughness: 0.95 }));
  mpad.position.set(5.6, 0.016, 1.4); mpad.rotation.y = -0.1; mpad.receiveShadow = true; scene.add(mpad);
  const mouseG = new THREE.Mesh(new THREE.SphereGeometry(0.3, 24, 16), new THREE.MeshStandardMaterial({ color: 0x2c2e31, roughness: 0.35, metalness: 0.3 }));
  mouseG.scale.set(0.9, 0.45, 1.5); mouseG.position.set(5.65, 0.165, 1.35); mouseG.rotation.y = -0.2; mouseG.castShadow = true; scene.add(mouseG);
  const mug = new THREE.Group(); mug.position.set(5.5, 0, 2.95); scene.add(mug);
  const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.04, 32), new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: 0.9 })); coaster.position.y = 0.02; mug.add(coaster);
  const mugMat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, roughness: 0.35, envMapIntensity: env, side: THREE.DoubleSide });
  const mugB = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.33, 0.82, 32, 1, true), mugMat); mugB.position.y = 0.45; mug.add(mugB);
  const mugBot = new THREE.Mesh(new THREE.CircleGeometry(0.33, 32), mugMat); mugBot.rotation.x = Math.PI / 2; mugBot.position.y = 0.05; mug.add(mugBot);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.34, 32), new THREE.MeshStandardMaterial({ color: 0x2a160b, roughness: 0.15 })); coffee.rotation.x = -Math.PI / 2; coffee.position.y = 0.74; mug.add(coffee);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.05, 10, 24, Math.PI), mugMat); handle.position.set(0.36, 0.46, 0); handle.rotation.z = -Math.PI / 2; mug.add(handle);
  // steam
  const steam = [];
  for (let i = 0; i < 4; i++) { const st = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); st.userData.o = i / 4; mug.add(st); steam.push(st); }
  shadowy(mug); steam.forEach((st) => { st.castShadow = false; });

  /* ── NFC reader + the child's card (Taska) ─ */
  const nfc = new THREE.Group(); nfc.position.set(7.2, 0, 2.4); nfc.rotation.y = -0.35; scene.add(nfc);
  const nfcBody = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.26, 1.4, 4, 0.08), M.white); nfcBody.position.y = 0.13; nfc.add(nfcBody);
  const nfcTop = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.21), new THREE.MeshStandardMaterial({ map: canvasTex(nfcTopCanvas()), roughness: 0.6 }));
  nfcTop.rotation.x = -Math.PI / 2; nfcTop.position.y = 0.261; nfc.add(nfcTop);
  const nfcLedMat = new THREE.MeshStandardMaterial({ color: 0x28c840, emissive: 0x28c840, emissiveIntensity: 0 });
  const nfcLed = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.05), nfcLedMat); nfcLed.position.set(0, 0.265, 0.58); nfc.add(nfcLed);
  const tapCard = new THREE.Group();
  tapCard.add(new THREE.Mesh(new RoundedBoxGeometry(0.86, 0.022, 0.54, 3, 0.01), M.white));
  const cardFace = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.52), new THREE.MeshStandardMaterial({ map: canvasTex(nfcCardCanvas()), roughness: 0.55 }));
  cardFace.rotation.x = -Math.PI / 2; cardFace.position.y = 0.012; tapCard.add(cardFace);
  nfc.add(tapCard);
  const rippleMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.34, 48), rippleMat); ripple.rotation.x = -Math.PI / 2; ripple.position.y = 0.27; nfc.add(ripple);
  // attendance screen on a pod at the back of the reader, leaning back toward the parent
  const ciCv = canvas(640, 380), ciG = ciCv.getContext('2d');
  const ciState = { student: null, count: 14, n: 2 };
  drawCheckIn(ciG, ciState);
  const ciTex = canvasTex(ciCv);
  const pod = new THREE.Group(); pod.position.set(0, 0.2, -0.58); pod.rotation.x = -0.42; nfc.add(pod);
  const podBody = new THREE.Mesh(new RoundedBoxGeometry(1.08, 0.68, 0.1, 4, 0.04), M.white); podBody.position.y = 0.36; pod.add(podBody);
  const podBezel = new THREE.Mesh(roundedPlane(1.0, 0.6, 0.04), M.glass); podBezel.position.set(0, 0.37, 0.051); pod.add(podBezel);
  const ciScreen = new THREE.Mesh(roundedPlane(0.94, 0.56, 0.03), new THREE.MeshBasicMaterial({ map: ciTex, toneMapped: false }));
  ciScreen.position.set(0, 0.37, 0.053); pod.add(ciScreen);
  const podFoot = new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.12, 0.3, 3, 0.04), M.white); podFoot.position.set(0, 0.0, 0.02); pod.add(podFoot);
  shadowy(nfc);
  cord([[7.0, 0.12, 1.75], [6.9, 0.04, 1.2], [6.6, 0.04, 0.6], [6.9, 0.04, 0.15]], 0.025, 0xe6e2d8);

  /* ── receipt printer (Halfday Cafe) ──────── */
  const printer = new THREE.Group(); printer.position.set(7.45, 0, -0.35); printer.rotation.y = -0.4; scene.add(printer);
  const prBody = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.62, 1.1, 4, 0.1), M.plastic); prBody.position.y = 0.31; printer.add(prBody);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.02, 0.07), M.black); slot.position.set(0, 0.625, -0.2); printer.add(slot);
  const prLedMat = new THREE.MeshStandardMaterial({ color: 0xff5a1f, emissive: 0xff5a1f, emissiveIntensity: 1 });
  const prLed = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.03, 0.09), prLedMat); prLed.position.set(0.55, 0.63, 0.35); printer.add(prLed);
  const rTex = canvasTex(receiptCanvas());
  const paperGeo = new THREE.PlaneGeometry(0.9, 1.4); paperGeo.translate(0, 0.7, 0);
  const paper = new THREE.Mesh(paperGeo, new THREE.MeshStandardMaterial({ map: rTex, color: 0x9d998f, roughness: 0.95, side: THREE.DoubleSide }));
  paper.position.set(0, 0.63, -0.2); paper.rotation.x = -0.28; printer.add(paper);
  shadowy(printer);

  /* ── desk lamp, back left: the warm key light ── */
  const lamp = new THREE.Group(); lamp.position.set(-7.7, 0, -2.9); scene.add(lamp);
  const lBase = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.12, 32), M.black); lBase.position.y = 0.06; lamp.add(lBase);
  // arm: base -> elbow -> head, each segment a rod between two joints (lamp-local)
  const J = [new THREE.Vector3(0, 0.12, 0), new THREE.Vector3(0.3, 3.7, 0.2), new THREE.Vector3(1.5, 4.5, 1.0)];
  const rod = (a, b) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, a.distanceTo(b), 10), M.black);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); lamp.add(m);
  };
  rod(J[0], J[1]); rod(J[1], J[2]);
  for (const j of J.slice(1)) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 8), M.black); k.position.copy(j); lamp.add(k); }
  // head: an open cone pointing from the last joint at the middle of the desk
  const aim = new THREE.Vector3(7.7, -0.2, 3.7).sub(J[2]).normalize();
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.85, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.4, metalness: 0.5, side: THREE.DoubleSide }));
  head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), aim.clone().negate());
  head.position.copy(J[2]).addScaledVector(aim, 0.35); lamp.add(head);
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xffe2b0, emissive: 0xffd08a, emissiveIntensity: 4 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 20, 12), bulbMat); bulb.position.copy(J[2]).addScaledVector(aim, 0.65); lamp.add(bulb);
  anchor('led', lamp, J[2].x, J[2].y + 0.3, J[2].z);
  shadowy(lamp);
  const spot = new THREE.SpotLight(0xffd6a6, 300, 0, 0.9, 0.65, 2);
  spot.position.copy(bulb.position).add(lamp.position); spot.target.position.set(0.6, 0, 0.8);
  spot.castShadow = true; spot.shadow.mapSize.set(2048, 2048); spot.shadow.bias = -0.0004; spot.shadow.radius = 4;
  scene.add(spot, spot.target);

  /* ── trophy, books, certificates on the wall ── */
  const trophy = new THREE.Group(); trophy.position.set(7.5, 0, -3.1); scene.add(trophy);
  const tBase = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.3, 0.7), M.black); tBase.position.y = 0.15; trophy.add(tBase);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.14), M.gold); plate.position.set(0, 0.15, 0.351); trophy.add(plate);
  const cupPts = [[0, 0], [0.08, 0], [0.08, 0.35], [0.12, 0.42], [0.36, 0.62], [0.42, 1.05], [0.4, 1.08]].map(([x, y]) => new THREE.Vector2(x, y));
  const cup = new THREE.Mesh(new THREE.LatheGeometry(cupPts, 32), M.gold); cup.material.side = THREE.DoubleSide; cup.position.y = 0.3; trophy.add(cup);
  for (const sx of [-1, 1]) { const h2 = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.03, 8, 16, Math.PI), M.gold); h2.position.set(sx * 0.42, 1.1, 0); h2.rotation.z = sx * -Math.PI / 2; trophy.add(h2); }
  anchor('ant', trophy, 0, 1.4, 0);
  shadowy(trophy);

  const books = new THREE.Group(); books.position.set(-7.2, 0, -1.25); books.rotation.y = 0.25; scene.add(books);
  [[0x24406b, 2.2, 0.3], [0x7a2a22, 2.0, 0.26], [0xd8cfbd, 1.9, 0.22]].reduce((y, [c, w, h], i) => {
    const b = new THREE.Mesh(new RoundedBoxGeometry(w, h, 1.4, 2, 0.02), new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
    b.position.set(i * 0.06, y + h / 2, 0); b.rotation.y = i * 0.08; books.add(b);
    const pages = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, h * 0.7, 0.02), new THREE.MeshStandardMaterial({ color: 0xf1ece0, roughness: 0.9 })); pages.position.set(i * 0.06, y + h / 2, 0.705); pages.rotation.y = i * 0.08; books.add(pages);
    return y + h;
  }, 0);
  anchor('header', books, 0, 0.85, 0);
  shadowy(books);

  [['GOLD', 'RISE 2026', 4.2], ['GOLD · 3RD', 'DINS 2025', 6.9]].forEach(([t, sub, x]) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 0.08), new THREE.MeshStandardMaterial({ color: 0x1a1714, roughness: 0.5 }));
    frame.position.set(x, 4.6, -4.15); scene.add(frame);
    const certM = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.36), new THREE.MeshStandardMaterial({ map: canvasTex(certCanvas(t, sub)), roughness: 0.8 }));
    certM.position.set(x, 4.6, -4.105); scene.add(certM);
  });

  // fill + rim, so the dark side still reads
  scene.add(new THREE.HemisphereLight(0x9fb4d8, 0x1a120c, 0.35));
  const rimL = new THREE.PointLight(0xff5a1f, 18, 18, 2); rimL.position.set(6, 4, -3.5); scene.add(rimL);

  /* ── screen content ────────────────────── */
  const TEX = {};
  // crop: [x, y, w, h] in image pixels; the texture covers the screen from the top of the crop
  function img(key, src, crop) {
    const t = loader.load(src, () => fitAll());
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso;
    TEX[key] = { t, crop };
  }
  function cnv(key, cv) { TEX[key] = { t: canvasTex(cv) }; }
  // fit a texture to a screen's aspect (cover, anchored to the top like a scrolled page)
  function fit(entry, aspect) {
    const im = entry.t.image; if (!im || !im.width) return;
    const W = im.width, H = im.height;
    let [x, y, w, h] = entry.crop || [0, 0, W, H];
    if (w / h > aspect) { const nw = h * aspect; x += (w - nw) / 2; w = nw; } else { h = w / aspect; }
    entry.t.repeat.set(w / W, h / H); entry.t.offset.set(x / W, 1 - (y + h) / H);
  }
  // Desktop pages (wide screens): show the whole page width, top first, and fill any space below
  // with the page's own background colour instead of cropping the sides.
  const LB = {};
  function texFor(key, s) {
    const e = TEX[key], im = e.t.image;
    if (!s.wide || e.crop || !im || !im.width || im.width / im.height <= s.aspect) { fit(e, s.aspect); return e.t; }
    const id = key + '@' + s.aspect.toFixed(3);
    if (!LB[id]) {
      const W2 = im.width, H2 = Math.round(W2 / s.aspect), cv = canvas(W2, H2), g = cv.getContext('2d');
      g.drawImage(im, 0, 0);
      const px = g.getImageData(6, im.height - 6, 1, 1).data;
      g.fillStyle = `rgb(${px[0]},${px[1]},${px[2]})`; g.fillRect(0, im.height, W2, H2 - im.height);
      LB[id] = canvasTex(cv);
    }
    return LB[id];
  }
  function fitAll() {
    for (const s of Object.values(screens)) if (s.key && TEX[s.key]) { const t = texFor(s.key, s); if (s.mat.map !== t) { s.mat.map = t; s.mat.needsUpdate = true; } }
  }

  const W = 'assets/work/';
  img('oee-tv', W + 'lamsoon-oee/01.webp');
  img('oee-gm', W + 'lamsoon-oee/02.webp');
  img('oee-tab', W + 'lamsoon-oee/03.webp');
  img('wms-phone', W + 'lamsoon-wms/01.webp', [48, 44, 314, 684]);
  img('wms-dash', W + 'lamsoon-wms/04.webp');
  img('a3', W + 'lamsoon-a3/01.webp');
  img('a3-new', W + 'lamsoon-a3/02.webp');
  img('room', W + 'lamsoon-room/01.webp');
  img('room-book', W + 'lamsoon-room/02.webp');
  img('apex-phone', W + 'lamsoon-apex/01.webp', [48, 44, 322, 698]);
  img('apex-queue', W + 'lamsoon-apex/02.webp');
  cnv('code', codeCanvas());
  cnv('contact', contactCanvas());
  cnv('agro-phone', appCanvas(600, 1300, { app: 'AgroEzuran', sub: 'FIELD NODE 01 · LIVE', accent: '#2f7d3a', listTitle: 'Today',
    stats: [['Soil', '41.8%'], ['Rain', '72%', 1], ['Pump', 'HOLD'], ['Leaf', 'Blight', 1]],
    rows: [['Leaf scan · blight', '94%', 1], ['Irrigation skipped', 'RAIN'], ['Soil dry · bed 3', '35%', 1], ['Pump ran 6 min', '07:10'], ['Weather synced', '06:00']] }));
  cnv('agro-dash', appCanvas(1600, 900, { app: 'AgroEzuran', sub: 'FARM DASHBOARD · 3 NODES', accent: '#2f7d3a', listTitle: 'Alerts',
    stats: [['Soil avg', '41.8%'], ['Rain chance', '72%', 1], ['Water saved', '34%'], ['Leaf health', '2 alerts', 1]],
    rows: [['Bed 3 · blight detected by ESP32-CAM', '94% · 08:12', 1], ['Irrigation held: rain expected', '72%'], ['Node 02 battery', '81%']] }));
  cnv('dapur-phone', appCanvas(600, 1300, { app: 'Dapur Kayu Mak', sub: 'ORDER #1042', accent: '#7a4a2a', listTitle: 'Your order',
    stats: [['Total', 'RM 38'], ['Pay', 'PAID', 1]],
    rows: [['Nasi lemak ayam ×2', 'RM 22'], ['Kuih lapis ×6', 'RM 9'], ['Teh tarik ×2', 'RM 7'], ['DuitNow QR', 'PAID', 1], ['Pickup 12:30', 'READY']] }));
  cnv('dapur-admin', appCanvas(1600, 1000, { app: 'Dapur Kayu Mak', sub: 'KITCHEN ORDERS', accent: '#7a4a2a', listTitle: 'Incoming',
    stats: [['Orders today', '42'], ['Paid by QR', '100%', 1], ['Revenue', 'RM 1.2k']],
    rows: [['#1042 · Nasi lemak ×2, kuih ×6', 'PAID', 1], ['#1041 · Mee goreng ×3', 'COOKING'], ['#1040 · Teh tarik ×4', 'DONE']] }));
  img('rotee-tab', W + 'rotee/screen.png');
  cnv('rotee-old', appCanvas(1600, 1000, { app: 'ROTEE', sub: 'FEFO · FIRST EXPIRED, FIRST OUT', accent: '#c46a1c', listTitle: 'Sell next',
    stats: [['Batches', '24'], ['Expiring today', '3', 1], ['Waste cut', '40%']],
    rows: [['B-0412 · Croissant', 'MARK DOWN · 9h', 1], ['B-0415 · Sourdough', 'SELL FIRST · 21h'], ['B-0418 · Bun', 'SELL FIRST · 30h'], ['B-0421 · Danish', 'OK · 48h']] }));
  cnv('taska-phone', appCanvas(600, 1300, { app: 'Taska Zurah', sub: 'PARENT APP', accent: '#6b3fa0', listTitle: 'Aisyah today',
    stats: [['In', '08:02', 1], ['Out', '—']],
    rows: [['Checked in by NFC', '08:02', 1], ['Breakfast', 'DONE'], ['Nap', '13:00'], ['Pickup expected', '17:30']] }));
  cnv('taska-admin', appCanvas(1600, 1000, { app: 'Taska Zurah', sub: 'ATTENDANCE · NFC', accent: '#6b3fa0', listTitle: 'Taps',
    stats: [['Present', '27/30', 1], ['Parents notified', '27'], ['Late', '2']],
    rows: [['ID 0412 · Aisyah', 'IN 08:02', 1], ['ID 0415 · Danial', 'IN 08:05'], ['ID 0419 · Hana', 'IN 08:11']] }));
  cnv('cafe-pos', appCanvas(1600, 1000, { app: 'Halfday Cafe', sub: 'POINT OF SALE', accent: '#1f1f1f', listTitle: 'Order #208',
    stats: [['Items', '3'], ['Total', 'RM 27.50', 1], ['Table', '4']],
    rows: [['Iced latte', 'RM 11.00'], ['Croffle', 'RM 9.50'], ['Americano', 'RM 7.00'], ['Sent to printer', 'PRINTING', 1]] }));

  /* ════════════════════════════════════════
     SCROLL CHOREOGRAPHY
     Each section names the device to look at and what every screen shows.
     ════════════════════════════════════════ */
  const DEV = ['laptop', 'monitor', 'tablet', 'phone'];
  const v = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Quaternion();
  scene.updateMatrixWorld(true);
  // camera in front of a screen: dist away along its normal, turned by yaw / pitch, looking at it
  function view(mesh, dist, yaw = 0, pitch = 0.12, lift = 0) {
    mesh.getWorldPosition(v); mesh.getWorldQuaternion(q);
    n.set(0, 0, 1).applyQuaternion(q);
    n.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    n.y += pitch; n.normalize();
    return { c: [v.x + n.x * dist, v.y + n.y * dist, v.z + n.z * dist], t: [v.x, v.y + lift, v.z] };
  }
  // laptop screen pose when open (the lid is set open while we measure)
  lid.rotation.x = -0.3; scene.updateMatrixWorld(true);
  const objAt = (o, dy = 0) => { o.getWorldPosition(v); return [v.x, v.y + dy, v.z]; };

  const base = { lid: 1, pow: 1, ox: 0.21, lb: 0, focus: -1, act: '' };
  const S = {
    hero:    { ...base, c: [9.5, 7.2, 13.5], t: [-0.2, 0.9, -0.2], lid: 0, pow: 0, scr: {} },
    build:   { ...base, c: [0.6, 11.5, 13.0], t: [-0.4, 0.4, -0.3], lb: 1, ox: -0.12, scr: { laptop: 'code', monitor: 'oee-tv', tablet: 'oee-tab', phone: 'wms-phone' } },
    xp:      { ...base, c: [4.2, 5.6, 11.5], t: [-0.9, 1.2, -0.6], ox: 0.2, scr: { laptop: 'a3', monitor: 'oee-tv', tablet: 'oee-tab', phone: 'apex-phone' } },
    u1a:     { ...base, ...view(tabScreen, 5.4, 0.38, 0.14), focus: 2, scr: { laptop: 'oee-gm', monitor: 'oee-tv', tablet: 'oee-tab', phone: 'wms-phone' } },
    u1b:     { ...base, ...view(phScreen, 4.6, 0.25, 0.15), focus: 3, scr: { laptop: 'wms-dash', monitor: 'oee-tv', tablet: 'oee-tab', phone: 'wms-phone' } },
    u1c:     { ...base, ...view(lapScreen, 10.8, -0.2, 0.15), focus: 0, scr: { laptop: 'a3', monitor: 'oee-tv', tablet: 'oee-tab', phone: 'wms-phone' } },
    u1d:     { ...base, ...view(lapScreen, 10.8, 0.25, 0.2), focus: 0, scr: { laptop: 'room', monitor: 'oee-tv', tablet: 'oee-tab', phone: 'wms-phone' } },
    u1e:     { ...base, ...view(phScreen, 4.6, -0.2, 0.12), focus: 3, scr: { laptop: 'apex-queue', monitor: 'oee-tv', tablet: 'oee-tab', phone: 'apex-phone' } },
    probe:   { ...base, c: [-0.6, 5.2, 10.0], t: [-3.6, 1.0, 1.6], focus: 1, act: 'agro', scr: { laptop: 'code', monitor: 'agro-dash', tablet: 'rotee-tab', phone: 'agro-phone' } },
    oled:    { ...base, ...view(phScreen, 4.6, -0.3, 0.2), focus: 3, scr: { laptop: 'dapur-admin', monitor: 'agro-dash', tablet: 'rotee-tab', phone: 'dapur-phone' } },
    xtal:    { ...base, ...view(tabScreen, 5.4, -0.25, 0.2), focus: 2, scr: { laptop: 'code', monitor: 'agro-dash', tablet: 'rotee-tab', phone: 'dapur-phone' } },
    nfc:     { ...base, c: [5.0, 3.6, 6.2], t: [5.2, 0.4, 1.9], focus: 3, act: 'nfc', scr: { laptop: 'taska-admin', monitor: 'agro-dash', tablet: 'rotee-tab', phone: 'taska-phone' } },
    printer: { ...base, c: [9.6, 4.2, 3.6], t: [5.6, 0.9, -1.0], focus: 0, act: 'printer', scr: { laptop: 'cafe-pos', monitor: 'agro-dash', tablet: 'rotee-tab', phone: 'taska-phone' } },
    record:  { ...base, c: [0.2, 17, 7.5], t: [0.0, 0.0, 0.0], ox: 0, scr: { laptop: 'code', monitor: 'oee-tv', tablet: 'rotee-tab', phone: 'agro-phone' } },
    contact: { ...base, c: [10.5, 9.5, 15.5], t: [1.5, 0.6, 0.2], focus: 3, ox: 0.3, pow: 0.6, scr: { laptop: 'code', monitor: 'oee-tv', tablet: 'oee-tab', phone: 'contact' } },
  };
  // the agro camera looks at the plant and the node; tie it to their real position
  S.probe.t = objAt(farm, 0.45);
  S.nfc.t = objAt(nfc, 0.3); S.printer.t = objAt(printer, 0.7);
  const off = (t, d) => t.map((x, i) => x + d[i]);
  S.probe.c = off(S.probe.t, [2.0, 3.0, 5.6]);
  S.nfc.c = off(S.nfc.t, [-0.8, 3.2, 4.4]);
  S.printer.c = off(S.printer.t, [-4.4, 3.0, 4.8]);

  let mobile = false;
  const stateFor = (name) => {
    const s = S[name] || S.hero;
    if (!mobile) return s;
    // phones: pull back so the device fits a tall screen, and keep it centred
    const c = s.c.map((x, i) => s.t[i] + (x - s.t[i]) * 1.55);
    return { ...s, c, ox: 0 };
  };

  const secs = [...document.querySelectorAll('[data-state]')];
  let tops = [];
  const measure = () => { tops = secs.map((s) => s.getBoundingClientRect().top + scrollY); };
  const NUM = ['lid', 'pow', 'ox', 'lb'];
  const focusArr = (s) => DEV.map((_, i) => (s.focus < 0 ? 1 : s.focus === i ? 1 : 0.3));
  const blend = (a, b, t) => {
    const o = { c: a.c.map((x, i) => lerp(x, b.c[i], t)), t: a.t.map((x, i) => lerp(x, b.t[i], t)), f: focusArr(a).map((x, i) => lerp(x, focusArr(b)[i], t)) };
    for (const k of NUM) o[k] = lerp(a[k], b[k], t);
    return o;
  };
  function targetAt(y) {
    const vh = innerHeight;
    for (let i = 0; i < secs.length - 1; i++) {
      const s = tops[i + 1] - vh, e = tops[i + 1];
      if (y < s) return blend(stateFor(secs[i].dataset.state), stateFor(secs[i].dataset.state), 0);
      if (y < e) return blend(stateFor(secs[i].dataset.state), stateFor(secs[i + 1].dataset.state), smooth((y - s) / (e - s)));
    }
    const last = stateFor(secs[secs.length - 1].dataset.state);
    return blend(last, last, 0);
  }
  // the section the middle of the screen is in decides what the screens show
  function activeAt(y) {
    const mid = y + innerHeight * 0.55;
    let k = 0; for (let i = 0; i < secs.length; i++) if (tops[i] <= mid) k = i;
    return S[secs[k].dataset.state] || S.hero;
  }
  measure();
  const cur = targetAt(scrollY);

  function setScreens(st) {
    for (const d of DEV) {
      const key = (st.scr && st.scr[d]) || S.build.scr[d];
      const s = screens[d];
      if (s.key === key) continue;
      s.key = key; s.flash = 1;
      s.mat.map = texFor(key, s); s.mat.needsUpdate = true;
    }
  }

  /* ── callouts (same column layout as before, pinned to desk objects) ── */
  const coWrap = document.getElementById('callouts');
  const SVGNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('class', 'co-svg'); coWrap.appendChild(svg);
  const coEls = CALLOUTS.filter((c) => anchors[c.id]).map((c) => {
    const el = document.createElement('div'); el.className = 'co';
    el.innerHTML = `<div class="co-box"><span class="mono">${TAGS[c.id] || c.tag}</span><span>${c.text}</span></div>`;
    coWrap.appendChild(el);
    const line = document.createElementNS(SVGNS, 'polyline'); svg.appendChild(line);
    const dot = document.createElementNS(SVGNS, 'circle'); dot.setAttribute('r', '5'); svg.appendChild(dot);
    return { el, a: anchors[c.id], line, dot, ax: 0, ay: 0, sy: -1, bh: 0 };
  });
  const v3 = new THREE.Vector3();

  /* ── post-processing ─────────────────────── */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.35, 0.5, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  addEventListener('pointermove', (e) => { mouse.x = e.clientX / innerWidth - 0.5; mouse.y = e.clientY / innerHeight - 0.5; }, { passive: true });
  function resize() {
    const w = innerWidth, h = innerHeight;
    mobile = w < 860;
    renderer.setSize(w, h, false); composer.setSize(w, h); bloom.resolution.set(w / 2, h / 2);
    camera.aspect = w / h; camera.fov = mobile ? 44 : 32; camera.updateProjectionMatrix();
    measure();
  }
  addEventListener('resize', resize); addEventListener('load', measure); resize();

  /* ── loop ───────────────────────────────── */
  const clock = new THREE.Clock();
  const look = new THREE.Vector3();
  let tapT = 0, printT = 0, lastActive = null;
  for (const k of ['c', 't']) cur[k] = [...cur[k]];

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    const motion = REDUCE ? 0 : 1;
    const tgt = targetAt(scrollY);
    const k = REDUCE ? 1 : 1 - Math.exp(-dt * 4);
    for (let i = 0; i < 3; i++) { cur.c[i] = lerp(cur.c[i], tgt.c[i], k); cur.t[i] = lerp(cur.t[i], tgt.t[i], k); }
    for (let i = 0; i < DEV.length; i++) cur.f[i] = lerp(cur.f[i], tgt.f[i], k);
    for (const key of NUM) cur[key] = lerp(cur[key], tgt[key], k);

    const act = activeAt(scrollY);
    if (act !== lastActive) { lastActive = act; setScreens(act); }

    // laptop lid opens, screens wake
    lid.rotation.x = lerp(Math.PI / 2 - 0.02, -0.3, smooth(cur.lid));
    DEV.forEach((d, i) => {
      const s = screens[d];
      s.flash = Math.max(0, (s.flash || 0) - dt * 3);
      const b = smooth(cur.pow) * (0.25 + 0.6 * cur.f[i]) * (1 - s.flash * 0.6);
      s.mat.color.setScalar(b);
      if (d === 'laptop') menuMat.color.setScalar(b);
    });

    // camera with a slow breath and a little mouse parallax
    mouse.sx = lerp(mouse.sx, mouse.x, 0.05); mouse.sy = lerp(mouse.sy, mouse.y, 0.05);
    const par = mobile ? 0 : 0.6 * motion;
    camera.position.set(cur.c[0] + mouse.sx * par + Math.sin(t * 0.3) * 0.08 * motion, cur.c[1] - mouse.sy * par * 0.6 + Math.sin(t * 0.4) * 0.05 * motion, cur.c[2]);
    look.set(cur.t[0], cur.t[1], cur.t[2]);
    camera.lookAt(look);
    const w = innerWidth, h = innerHeight;
    if (Math.abs(cur.ox) > 0.002) camera.setViewOffset(w, h, -cur.ox * w, 0, w, h); else camera.clearViewOffset();

    // steam off the coffee
    steam.forEach((st) => { const p = (t * 0.35 + st.userData.o) % 1; st.position.set(Math.sin(t + st.userData.o * 6) * 0.08, 0.8 + p * 0.9, 0); st.scale.setScalar(0.6 + p * 1.4); st.material.opacity = REDUCE ? 0 : 0.045 * Math.sin(p * Math.PI); });
    // ESP32 blinks, leaves sway
    espLedMat.emissiveIntensity = (REDUCE || Math.floor(t * 2) % 2) ? 3 : 0.2;
    leaves.forEach((l, i) => { l.rotation.z = Math.sin(t * 0.8 + i) * 0.04 * motion; });
    // farm: weather (shown on the LED board only) and a closed irrigation loop driven by the soil probes
    {
      const agro = act.act === 'agro';
      if (agro && agroSince < 0) { agroSince = t; farmData.soilF = 37; farmData.wx0 = t; } else if (!agro) agroSince = -1;
      const D = Math.min(dt, 0.1);
      // weather (40 s): sunny → cloudy → rain → cloudy → sunny; opening the section starts it sunny
      const wt = REDUCE ? 0 : (t - (farmData.wx0 || 0)) % 40;
      const raining = wt >= 27 && wt < 35, cloudy = (wt >= 23 && wt < 27) || (wt >= 35 && wt < 38);
      farmData.weather = raining ? 'RAIN' : cloudy ? 'CLOUDY' : 'SUNNY';
      // pump control with hysteresis: on below 35 %, off at 60 %, never in rain or with an empty tank
      if (raining || farmData.tankF < 8) farmData.pumpOn = false;
      else if (farmData.soilF < 35) farmData.pumpOn = true;
      else if (farmData.soilF >= 60) farmData.pumpOn = false;
      const pumping = farmData.pumpOn && !REDUCE;
      if (!REDUCE) {
        farmData.soilF = Math.min(80, Math.max(20, farmData.soilF + D * (pumping ? 6.5 : raining ? 3 : cloudy ? -1.2 : -2.2)));
        farmData.tankF = Math.min(95, Math.max(15, farmData.tankF + D * (pumping ? -1.1 : raining ? 1.6 : 0)));
        farmData.humF += (((raining ? 94 : cloudy ? 82 : 70) + (pumping ? 4 : 0)) - farmData.humF) * Math.min(1, D * 0.8);
        farmData.rainF = Math.min(1, Math.max(0, farmData.rainF + D * (raining ? 0.12 : -0.03)));
      }
      farmData.soil = Math.round(farmData.soilF); farmData.tank = Math.round(farmData.tankF); farmData.hum = Math.round(farmData.humF);
      farmData.temp = raining ? 26 : cloudy ? 29 : 32;
      farmData.phase = Math.floor(t * 4) % 3;
      // weather station
      anemo.rotation.y -= D * (REDUCE ? 0 : raining ? 12 : cloudy ? 8 : 3);
      vane.rotation.y = 0.6 + Math.sin(t * 0.4) * 0.3 + (cloudy || raining ? 1.2 : 0);
      gaugeWater.scale.y = Math.max(0.01, 0.08 * farmData.rainF); gaugeWater.position.y = 0.625 + gaugeWater.scale.y / 2;
      // what the water does: spray, damp soil, tank level, flow in the feed pipe
      const wet = Math.min(1, Math.max(0, (farmData.soilF - 30) / 35));
      FM.soilT.color.setScalar(1.15 - wet * 0.5); FM.soilT.roughness = 1 - wet * 0.45;
      wetMat.opacity = wet * 0.6;
      spray.visible = pumping;
      if (pumping) {
        let n = 0;
        sprinkHeads.forEach((h) => { for (let k = 0; k < SPR_N; k++, n++) {
          const [a, v, up, o] = spraySeed[n], tau = ((t * 1.7 + o) % 1) * 0.34;
          const y = Math.max(G + 0.135, h.y + up * tau - 4.9 * tau * tau);
          sprayPos[n * 3] = h.x + Math.cos(a) * v * tau; sprayPos[n * 3 + 1] = y; sprayPos[n * 3 + 2] = h.z + Math.max(-0.26, Math.min(0.22, Math.sin(a) * v * tau));
        } });
        sprayGeo.attributes.position.needsUpdate = true;
      }
      waterLvl.scale.y = 0.42 * farmData.tank / 100; waterLvl.position.y = 0.49 + waterLvl.scale.y / 2;
      pumpLedMat.emissiveIntensity = pumping ? 2.5 : 0; relayLedMat.emissiveIntensity = pumping ? 2.5 : 0;
      valveLeds.forEach((m) => { m.emissiveIntensity = pumping ? 3 : 0; });
      const pc = farmData.soil < 35 ? 0xff3a2a : farmData.soil < 50 ? 0xffb020 : 0x3dff5a;
      probeLeds.forEach((m) => { m.color.setHex(pc); m.emissive.setHex(pc); });
      motor.rotation.x = pumping ? t * 20 : 0;
      drops.forEach((d) => { d.visible = pumping; d.position.copy(feed.getPointAt(((t * 0.35) + d.userData.o) % 1)); });
      camLedMat.emissiveIntensity = Math.floor(t * 1.5) % 2 ? 2 : 0.3;
      // disease detection cycle (8 s): sweep both beds, lock on the sick plant, alert, then reset
      const cyc = agro ? (REDUCE ? 5 : (t - agroSince) % 8) : -1;
      const sweeping = cyc >= 0 && cyc < 3.2, locked = cyc >= 3.2 && cyc < 7.6;
      scan.visible = sweeping || locked;
      if (scan.visible) {
        const aim = locked ? sickPos : scanPath.getPointAt(smooth(cyc / 3.2));
        const dir = aim.clone().sub(camEye), dist = dir.length();
        scan.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
        const w = locked ? 0.55 : 1; scan.scale.set(dist * w, dist, dist * w);
        scanFill.material.opacity = locked ? 0.06 : 0.1;
        scanEdge.material.color.set(locked ? 0xff6a4a : 0x8fd8ff);
      }
      bbox.visible = locked;
      if (locked) {
        const k = Math.min(1, (cyc - 3.2) / 0.35); bbox.scale.setScalar(0.6 + 0.4 * smooth(k));
        boxMat.opacity = 0.6 + 0.4 * Math.abs(Math.sin(t * 6)); boxFill.material.opacity = 0.05 + 0.06 * Math.abs(Math.sin(t * 6));
      }
      farmData.alert = locked; farmData.flash = Math.floor(t * 3) % 2 === 0;
      if (locked) camLedMat.emissiveIntensity = 3;
      // the phone on the desk gets the push notification
      { const P = screens.phone; if (P.key === 'agro-phone') { const want = locked ? agroAlertTex : texFor(P.key, P); if (P.mat.map !== want) { P.mat.map = want; P.mat.needsUpdate = true; if (locked) P.flash = 1; } } }
      const key = [farmData.weather, farmData.soil, farmData.hum, farmData.tank, pumping, locked, farmData.flash, pumping && farmData.phase].join('|');
      if (key !== ledMat.userData.k) { ledMat.userData.k = key; farmData.pump = pumping; drawLedBoard(ledG, farmData); ledTex.needsUpdate = true; }
      const tk = farmData.tank + '|' + pumping;
      if (tk !== tankLcdTex.userData.k) { tankLcdTex.userData.k = tk; drawTankLcd(tankLcdG, farmData.tank, pumping); tankLcdTex.needsUpdate = true; }
    }

    // Taska: the card taps the reader, the LED goes green
    const tapping = act.act === 'nfc' && !REDUCE;
    if (tapping) tapT += dt;
    const c = tapT % 3.2;
    const down = !tapping ? 0 : c < 0.7 ? smooth(c / 0.7) : c < 1.6 ? 1 : c < 2.3 ? 1 - smooth((c - 1.6) / 0.7) : 0;
    tapCard.position.set(0.05, 0.3 + (1 - down) * 0.7, (1 - down) * 0.75);
    tapCard.rotation.set((1 - down) * 0.45, 0.15, (1 - down) * 0.12);
    tapCard.visible = tapping || REDUCE;
    const on = tapping && c >= 0.7 && c < 1.6, rp = on ? (c - 0.7) / 0.9 : 0;
    ripple.scale.setScalar(1 + rp * 2.2); rippleMat.opacity = on ? (1 - rp) * 0.9 : 0;
    nfcLedMat.emissiveIntensity = on ? 3 : 0.1;
    {
      const KIDS = [['Aisyah Humaira', 'Kelas Melur', '0412'], ['Muhammad Adam', 'Kelas Mawar', '0388'], ['Nur Iman Sofea', 'Kelas Melur', '0431'], ['Danish Hakim', 'Kelas Orkid', '0405']];
      const n = Math.floor(tapT / 3.2), shown = REDUCE || (tapping && c >= 0.75);
      const kid = KIDS[n % KIDS.length];
      const st = { student: shown ? kid[0] : null, cls: kid[1], id: kid[2], count: Math.min(22, 14 + n + (shown ? 1 : 0)), n: n + 2 };
      const k = st.student + '|' + st.count;
      if (k !== ciTex.userData.k) { ciTex.userData.k = k; drawCheckIn(ciG, st); ciTex.needsUpdate = true; }
    }

    // Halfday: the printer prints when its section is up
    const printing = act.act === 'printer';
    printT = printing ? (printT + dt) % 5 : 0;
    const pp = REDUCE ? 1 : printing ? smooth(printT / 3) : 0.35;
    paper.scale.y = Math.max(0.001, pp);
    rTex.repeat.set(1, Math.max(0.001, pp)); rTex.offset.set(0, 1 - pp);
    prLedMat.emissiveIntensity = printing && printT < 3 ? (Math.floor(t * 6) % 2 ? 3 : 0.4) : 1;

    // callouts
    if (!mobile) {
      scene.updateMatrixWorld();
      const vis = smooth((cur.lb - 0.55) / 0.4);
      coWrap.style.opacity = vis.toFixed(3);
      if (vis > 0.001) {
        const gut = Math.min(56, Math.max(16, w * 0.04)), colX = w - gut - 300;
        coEls.forEach((it) => { it.a.getWorldPosition(v3); v3.project(camera); it.ax = (v3.x * 0.5 + 0.5) * w; it.ay = (-v3.y * 0.5 + 0.5) * h; it.bh = it.el.offsetHeight; });
        const order = [...coEls].sort((p, q2) => p.ay - q2.ay), gap = 14;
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
