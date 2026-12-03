'use strict';
/* GOKS Quest — deck interaktif laporan Creative Marketing November 2026.
   Vanilla canvas 2D (tanpa library) supaya bisa dibuka dobel-klik tanpa server.
   Dunia logis 960x540, digambar ulang sesuai ukuran layar. */

const W = 960, H = 540;
const D = window.DECK;
const $ = (id) => document.getElementById(id);
const stage = $('stage'), cv = $('game'), ctx = cv.getContext('2d');
const pad2 = (n) => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PX = '"Pixelify Sans", ui-monospace, monospace';

/* ---------- layar ---------- */
let K = 1;
function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  stage.style.left = (innerWidth - W * s) / 2 + 'px';
  stage.style.top = (innerHeight - H * s) / 2 + 'px';
  stage.style.transform = `scale(${s})`;
  const dpr = window.devicePixelRatio || 1;
  cv.width = Math.round(W * s * dpr); cv.height = Math.round(H * s * dpr);
  K = cv.width / W;
}
addEventListener('resize', fit); fit();

/* ---------- data project ---------- */
const P = D.projects.slice();
P.push({ no: 15, judul: 'Balai Desember: Daily Support & Rencana Desember', special: 'desember',
  pic: 'Seluruh tim Creative', tim: '', status: '544 / 546 task harian selesai', poin: [], catatan: [], chip: [], foto: [], link: [] });
const byNo = (n) => P.find((p) => p.no === n);
// slime cuma jaga 3 rumah acak (diacak tiap buka deck) supaya presentasi tidak lama; boss di Balai Desember tetap ada
const SLIME_ROOMS = (() => { const a = P.filter((p) => !p.special).map((p) => p.no);
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return new Set(a.slice(0, 3)); })();
const shortTitle = (p, n = 38) => (p.judul.length > n ? p.judul.slice(0, n - 1) + '…' : p.judul);
function statusColor(s) {
  s = s.toLowerCase();
  if (s.includes('approved')) return '#43a047';
  if (s.includes('menunggu')) return '#e69a17';
  if (s.includes('jalan')) return '#2f7fc9';
  if (s.includes('harian')) return '#8e44ad';
  return '#7d7d7d';
}

/* ---------- sprite ---------- */
const SPR = {};
const SPR_NAMES = ['cat', 'cat_portrait', 'house_orange', 'house_teal', 'house_red', 'tree', 'pine', 'bush', 'flowers',
  'boulder', 'rocks', 'grass', 'lamppost', 'sign', 'mushroom', 'log', 'fountain', 'board', 'tv', 'lamp_off', 'lamp_on',
  'chest', 'chest_open', 'rug', 'shelf', 'plant', 'table', 'barrel', 'crate', 'camera', 'megaphone', 'calendar',
  'laptop', 'bag', 'gift', 'clapper', 'easel', 'weapon1', 'weapon2', 'weapon3', 'weapon4', 'weapon5', 'weapon6'];
const loadSprites = () => Promise.all(SPR_NAMES.map((n) => new Promise((res) => {
  const i = new Image();
  i.onload = () => { SPR[n] = i; res(); };
  i.onerror = () => { console.warn('sprite hilang:', n); res(); };
  i.src = 'assets/sprites/' + n + '.png';
})));

// pixel art kecil digambar dari peta karakter
function pix(rows, pal, s = 1) {
  const c = document.createElement('canvas');
  c.width = rows[0].length * s; c.height = rows.length * s;
  const g = c.getContext('2d');
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (pal[ch]) { g.fillStyle = pal[ch]; g.fillRect(x * s, y * s, s, s); } }));
  return c;
}
const HEART = ['.KK.KK.', 'KWRKRRK', 'KRRRRRK', '.KRRRK.', '..KRK..', '...K...'];
const heartPal = { K: '#1a1020', R: '#e43b44', W: '#ffd0d0' };
const PIX = {
  heart: pix(HEART, heartPal, 2),
  heartHalf: pix(HEART.map((r) => [...r].map((c, x) => (x > 3 && c !== 'K' && c !== '.' ? 'G' : c)).join('')), { ...heartPal, G: '#4a4458' }, 2),
  heartEmpty: pix(HEART.map((r) => r.replace(/[RW]/g, 'G')), { ...heartPal, G: '#4a4458' }, 2),
  coin: pix(['..KK..', '.KYYK.', 'KYWYYK', 'KYYYOK', '.KYOK.', '..KK..'], { K: '#3a2410', Y: '#ffd23f', W: '#fff7c0', O: '#e09a1f' }, 2),
  slime: pix(['......KKKK......', '....KKGGGGKK....', '...KGGWWGGGGK...', '..KGGWWGGGGGGK..', '.KGGGGGGGGGGGGK.',
    '.KGGKKGGGGKKGGK.', 'KGGGKKGGGGKKGGGK', 'KGGGGGGGGGGGGGGK', 'KDGGGGGGGGGGGGDK', '.KDDGGGGGGGGDDK.', '..KKKKKKKKKKKK..'],
  { K: '#16301a', G: '#5fd35a', W: '#d8ffcc', D: '#3a9a3d' }, 2),
};
const PIXURL = Object.fromEntries(Object.entries(PIX).map(([k, c]) => [k, c.toDataURL()]));

/* ---------- suara (Web Audio, tanpa file) ---------- */
let AC = null, muted = false;
function tone(seq, type = 'square', vol = 0.06) {
  if (muted) return;
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  let t = AC.currentTime;
  for (const [f, d, slide = 0] of seq) {
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (slide) o.frequency.linearRampToValueAtTime(f + slide, t + d);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + d + 0.02); t += d * 0.9;
  }
}
function noise(d = 0.12, vol = 0.08) {
  if (muted) return;
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  const b = AC.createBuffer(1, AC.sampleRate * d, AC.sampleRate), ch = b.getChannelData(0);
  for (let i = 0; i < ch.length; i++) ch[i] = (Math.random() * 2 - 1) * (1 - i / ch.length);
  const s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  f.type = 'bandpass'; f.frequency.value = 1800; g.gain.value = vol;
  s.buffer = b; s.connect(f).connect(g).connect(AC.destination); s.start();
}
const SFX = {
  blip: () => tone([[660, 0.05]]),
  lamp: () => tone([[880, 0.05], [1320, 0.09]]),
  slash: () => noise(0.12),
  squish: () => tone([[320, 0.12, -220]], 'triangle', 0.12),
  coin: () => tone([[988, 0.06], [1319, 0.14]]),
  chest: () => tone([[523, 0.09], [659, 0.09], [784, 0.09], [1047, 0.25]]),
  level: () => tone([[523, 0.07], [784, 0.07], [1047, 0.07], [1568, 0.3]], 'triangle', 0.09),
  door: () => tone([[220, 0.07], [165, 0.1]], 'triangle', 0.1),
  tv: () => tone([[440, 0.04], [880, 0.04], [660, 0.1]]),
  deny: () => tone([[180, 0.12], [140, 0.15]], 'sawtooth', 0.05),
};

/* ---------- state ---------- */
const WEAPONS = [
  { n: 'Ranting Pohon', atk: 1, c: '#b07a3e' }, { n: 'Pedang Kayu', atk: 3, c: '#e0aa6a' },
  { n: 'Pedang Besi', atk: 5, c: '#e8eef3' }, { n: 'Pedang Kristal', atk: 8, c: '#7fe0ff' },
  { n: 'Pedang Petir GODA', atk: 12, c: '#ffe14a' }, { n: 'Pedang Api Legenda', atk: 18, c: '#ff7a2a' },
];
const S = {
  scene: 'title', ui: null, room: null,
  px: 950, py: 660, dir: 3, moving: false, walkT: 0, slashT: 0,
  hp: 6, maxHp: 6, exp: 0, lv: 1, coins: 0, weapon: 0, owned: 1, chests: 0, fountain: false,
  rooms: {}, visited: new Set(), lastNo: 0, tpSel: 0, photo: 0, t: 0, lampLearned: false,
};
// lampu cukup dinyalakan sekali (rumah pertama yang dimasuki); setelah itu semua rumah sudah terang
const roomState = (no) => (S.rooms[no] = S.rooms[no] || { lit: S.lampLearned, slime: SLIME_ROOMS.has(no) || byNo(no)?.special === 'desember', tv: false, chest: false });

/* ---------- desa (hub) ---------- */
const WORLD = { w: 1900, h: 1650 };
const HOUSE_X = [170, 500, 830, 1160, 1490], ROW_Y = [160, 760, 1210], STREET_H = 44;
const hub = { solids: [], things: [], low: [], doors: [], lamps: [], pond: { cx: 420, cy: 1520, rx: 170, ry: 72 } };
let ground = null;

function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hit = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

function buildHub() {
  const roads = [];
  ROW_Y.forEach((y) => roads.push({ x: 60, y: y + 130, w: 1780, h: STREET_H }));
  roads.push({ x: 60, y: ROW_Y[0] + 130, w: 48, h: ROW_Y[2] - ROW_Y[0] + STREET_H });
  roads.push({ x: 1792, y: ROW_Y[0] + 130, w: 48, h: ROW_Y[2] - ROW_Y[0] + STREET_H });
  roads.push({ x: 900, y: 330, w: 100, h: 60 });           // jalan A → alun-alun
  roads.push({ x: 1046, y: 690, w: 48, h: 210 });           // alun-alun → jalan B
  roads.push({ x: 1046, y: 930, w: 48, h: 420 });           // jalan B → jalan C
  const plaza = { x: 560, y: 380, w: 780, h: 320 };
  hub.roads = roads; hub.plaza = plaza;

  // rumah
  const kinds = ['house_orange', 'house_teal', 'house_red'];
  let no = 1;
  ROW_Y.forEach((y, r) => HOUSE_X.forEach((x, c) => {
    const img = SPR[kinds[(r + c) % 3]];
    const w = img ? img.width : 150, h = img ? img.height : 124, n = no++;
    hub.things.push({ img, x, y: y + 124 - h, sortY: y + 124, house: n });
    hub.solids.push({ x: x + 6, y: y + 52, w: w - 12, h: 124 - 52 });
    hub.doors.push({ no: n, x: x + w / 2, y: y + 124 + 10 });
  }));

  // alun-alun: air mancur & papan
  const f = SPR.fountain, b = SPR.board;
  hub.fountain = { x: 890, y: 420, w: f ? f.width : 120, h: f ? f.height : 130 };
  hub.things.push({ img: f, x: 890, y: 420, sortY: 420 + (f ? f.height : 130) - 6 });
  hub.solids.push({ x: 896, y: 470, w: 108, h: 74 });
  hub.things.push({ img: b, x: 620, y: 420, sortY: 420 + (b ? b.height : 134) });
  hub.solids.push({ x: 640, y: 530, w: 90, h: 22 });
  hub.board = { x: 685, y: 575 };

  // lampu jalan di sepanjang jalan
  ROW_Y.forEach((y) => [140, 470, 800, 1130, 1460, 1760].forEach((x) => {
    const ly = y + 130 + STREET_H + 4;
    hub.things.push({ img: SPR.lamppost, x: x - 10, y: ly - 64, sortY: ly });
    hub.solids.push({ x: x - 5, y: ly - 8, w: 10, h: 8 });
  }));
  [[600, 380], [1300, 380], [600, 700], [1300, 700]].forEach(([x, y]) => {
    hub.things.push({ img: SPR.lamppost, x: x - 10, y: y - 64, sortY: y });
    hub.solids.push({ x: x - 5, y: y - 8, w: 10, h: 8 });
  });

  // vegetasi acak (seed tetap)
  const R = rng(1111);
  const blocked = [...roads.map((r) => ({ x: r.x - 14, y: r.y - 14, w: r.w + 28, h: r.h + 28 })),
    { x: plaza.x - 20, y: plaza.y - 20, w: plaza.w + 40, h: plaza.h + 40 },
    ...ROW_Y.flatMap((y) => HOUSE_X.map((x) => ({ x: x - 24, y: y - 30, w: 198, h: 200 }))),
    { x: hub.pond.cx - hub.pond.rx - 20, y: hub.pond.cy - hub.pond.ry - 20, w: hub.pond.rx * 2 + 40, h: hub.pond.ry * 2 + 40 }];
  const placed = [];
  const free = (r) => !blocked.some((b) => hit(r, b)) && !placed.some((b) => hit(r, b));
  const add = (name, x, y, solid) => {
    const img = SPR[name]; if (!img) return;
    const r = { x, y: y - img.height, w: img.width, h: img.height };
    const foot = { x: x + 4, y: y - 14, w: img.width - 8, h: 14 };
    if (!free(foot)) return;
    placed.push(foot);
    if (solid) {
      hub.things.push({ img, x, y: y - img.height, sortY: y });
      hub.solids.push(solid === 'trunk' ? { x: x + img.width / 2 - 10, y: y - 12, w: 20, h: 10 } : { x: x + 4, y: y - 14, w: img.width - 8, h: 12 });
    } else hub.low.push({ img, x, y: r.y });
  };
  // bingkai pinus di tepi dunia
  for (let x = -20; x < WORLD.w; x += 52) { add('pine', x, 96, 'trunk'); add('pine', x + 20, WORLD.h + 30, 'trunk'); }
  for (let y = 150; y < WORLD.h; y += 64) { add('pine', -30, y, 'trunk'); add('pine', WORLD.w - 42, y, 'trunk'); }
  const table = [['tree', 'trunk', 22], ['pine', 'trunk', 12], ['bush', 'base', 18], ['flowers', 0, 16], ['grass', 0, 14],
    ['rocks', 0, 5], ['mushroom', 0, 6], ['boulder', 'base', 4], ['log', 'base', 3]];
  const tot = table.reduce((s, t) => s + t[2], 0);
  for (let gy = 120; gy < WORLD.h - 20; gy += 46) for (let gx = 30; gx < WORLD.w - 40; gx += 54) {
    if (R() < 0.42) continue;
    let p = R() * tot, pick = table[0];
    for (const t of table) { if ((p -= t[2]) < 0) { pick = t; break; } }
    add(pick[0], gx + (R() * 30 - 15) | 0, gy + (R() * 24 - 12) | 0, pick[1]);
  }
  // bunga di depan rumah
  ROW_Y.forEach((y) => HOUSE_X.forEach((x) => { hub.low.push({ img: SPR.flowers, x: x - 2, y: y + 92 }); hub.low.push({ img: SPR.flowers, x: x + 110, y: y + 92 }); }));
  const pd = hub.pond;
  hub.solids.push({ x: pd.cx - pd.rx + 10, y: pd.cy - pd.ry + 6, w: pd.rx * 2 - 20, h: pd.ry * 2 - 12 });
  hub.things.sort((a, b) => a.sortY - b.sortY);
  ground = renderGround();
}

function renderGround() {
  const c = document.createElement('canvas'); c.width = WORLD.w; c.height = WORLD.h;
  const g = c.getContext('2d'), R = rng(77);
  g.fillStyle = '#5ea84f'; g.fillRect(0, 0, WORLD.w, WORLD.h);
  for (let i = 0; i < (WORLD.w * WORLD.h) / 26; i++) {
    const x = R() * WORLD.w | 0, y = R() * WORLD.h | 0, k = R();
    g.fillStyle = k < 0.55 ? '#529646' : k < 0.85 ? '#6cb85a' : '#7fc766';
    g.fillRect(x, y, 1, k < 0.3 ? 2 : 1);
  }
  // alun-alun (batu)
  const pl = hub.plaza;
  g.fillStyle = '#8f7f66'; g.fillRect(pl.x - 3, pl.y - 3, pl.w + 6, pl.h + 6);
  g.fillStyle = '#c8b898'; g.fillRect(pl.x, pl.y, pl.w, pl.h);
  for (let y = pl.y; y < pl.y + pl.h; y += 12) {
    g.fillStyle = '#ad9d7f'; g.fillRect(pl.x, y, pl.w, 1);
    for (let x = pl.x + ((y / 12) % 2 ? 0 : 10); x < pl.x + pl.w; x += 20) g.fillRect(x, y, 1, 12);
  }
  for (let i = 0; i < 1600; i++) { g.fillStyle = R() < 0.5 ? '#d8caa9' : '#b5a586'; g.fillRect(pl.x + R() * pl.w, pl.y + R() * pl.h, 2, 1); }
  // jalan tanah
  for (const r of hub.roads) { g.fillStyle = '#a67c48'; g.fillRect(r.x - 2, r.y - 2, r.w + 4, r.h + 4); }
  for (const r of hub.roads) {
    g.fillStyle = '#d4ac70'; g.fillRect(r.x, r.y, r.w, r.h);
    for (let i = 0; i < (r.w * r.h) / 30; i++) { g.fillStyle = R() < 0.5 ? '#c39a5f' : '#e4c38c'; g.fillRect(r.x + R() * r.w, r.y + R() * r.h, 2, 1); }
  }
  // kolam
  const p = hub.pond;
  const ell = (rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(p.cx, p.cy, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
  ell(p.rx + 8, p.ry + 6, '#d9c08a'); ell(p.rx + 2, p.ry + 1, '#2a5d86'); ell(p.rx - 2, p.ry - 3, '#3f93d2'); ell(p.rx - 30, p.ry - 22, '#56a9e3');
  for (const [dx, dy] of [[-90, -10], [-40, 25], [60, -20], [100, 18], [10, -38]]) {
    g.fillStyle = '#3f8f3a'; g.beginPath(); g.ellipse(p.cx + dx, p.cy + dy, 11, 6, 0, 0.3, Math.PI * 2); g.fill();
    g.fillStyle = '#ff9ad5'; g.fillRect(p.cx + dx - 1, p.cy + dy - 3, 3, 3);
  }
  for (const l of hub.low) if (l.img) g.drawImage(l.img, l.x, l.y);
  return c;
}

/* ---------- ruangan (interior) ---------- */
const ROOM = { w: 640, h: 380, ox: 160, oy: 104 };
const SIDE = { y0: 186, y1: 256 };   // celah pintu samping (koordinat ruangan)
const THEMES = [
  { floor: ['#9a6a3e', '#8a5c34'], wall: '#6b3f24', trim: '#3e2414' },
  { floor: ['#9aa0ab', '#8a909b'], wall: '#55606e', trim: '#2c333d' },
  { floor: ['#5f8f86', '#557f77'], wall: '#2f5450', trim: '#1b3331' },
  { floor: ['#b07862', '#9f6a55'], wall: '#7a3f3a', trim: '#46221f' },
];
const PROPS = { 1: ['laptop', 'calendar'], 2: ['megaphone', 'bag'], 3: ['clapper', 'camera'], 4: ['easel', 'gift'], 5: ['laptop', 'calendar'],
  6: ['camera', 'clapper'], 7: ['bag', 'laptop'], 8: ['camera', 'megaphone'], 9: ['gift', 'easel'], 10: ['gift', 'calendar'],
  11: ['calendar', 'gift'], 12: ['easel', 'laptop'], 13: ['clapper', 'camera'], 14: ['bag', 'laptop'], 15: ['calendar', 'easel'] };
const roomBg = {};
function renderRoomBg(ti) {
  if (roomBg[ti]) return roomBg[ti];
  const t = THEMES[ti], c = document.createElement('canvas'); c.width = ROOM.w; c.height = ROOM.h;
  const g = c.getContext('2d'), R = rng(ti + 5);
  for (let y = 0, row = 0; y < ROOM.h; y += 16, row++) {
    g.fillStyle = t.floor[row % 2]; g.fillRect(0, y, ROOM.w, 16);
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, y + 15, ROOM.w, 1);
    for (let x = (R() * 80) | 0; x < ROOM.w; x += 60 + ((R() * 60) | 0)) g.fillRect(x, y, 1, 16);
  }
  g.fillStyle = t.wall; g.fillRect(0, 0, ROOM.w, 100);
  for (let x = 0; x < ROOM.w; x += 20) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x, 0, 1, 96); }
  g.fillStyle = t.trim; g.fillRect(0, 0, ROOM.w, 6); g.fillRect(0, 92, ROOM.w, 10);
  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(0, 92, ROOM.w, 2);
  for (const wx of [205, 395]) {   // jendela
    g.fillStyle = t.trim; g.fillRect(wx - 3, 22, 46, 46);
    g.fillStyle = '#9fd8ff'; g.fillRect(wx, 25, 40, 40);
    g.fillStyle = '#d8f2ff'; g.fillRect(wx + 3, 28, 12, 8);
    g.fillStyle = t.trim; g.fillRect(wx + 19, 25, 2, 40); g.fillRect(wx, 44, 40, 2);
  }
  g.fillStyle = t.trim; g.fillRect(0, 0, 16, ROOM.h); g.fillRect(ROOM.w - 16, 0, 16, ROOM.h);
  g.fillRect(0, ROOM.h - 16, 288, 16); g.fillRect(352, ROOM.h - 16, 288, 16);
  // pintu samping kiri/kanan (ke project sebelumnya / berikutnya)
  for (const x of [0, ROOM.w - 16]) {
    g.fillStyle = '#2a1a10'; g.fillRect(x, SIDE.y0, 16, SIDE.y1 - SIDE.y0);
    g.fillStyle = '#c4553a'; g.fillRect(x === 0 ? 16 : ROOM.w - 30, SIDE.y0 + 8, 14, SIDE.y1 - SIDE.y0 - 16);
    g.fillStyle = '#e8c070'; g.fillRect(x, SIDE.y0 - 3, 16, 3); g.fillRect(x, SIDE.y1, 16, 3);
  }
  g.fillStyle = '#2a1a10'; g.fillRect(288, ROOM.h - 16, 64, 16);
  g.fillStyle = '#c4553a'; g.fillRect(296, ROOM.h - 30, 48, 12);   // keset
  g.fillStyle = '#e07a52'; g.fillRect(298, ROOM.h - 28, 44, 2);
  if (SPR.rug) g.drawImage(SPR.rug, 255, 196);
  return (roomBg[ti] = c);
}

function buildRoom(no) {
  const st = roomState(no), sp = (n) => SPR[n] || { width: 30, height: 30 };
  const things = [], solids = [
    { x: 0, y: 0, w: ROOM.w, h: 104 },
    { x: 0, y: 0, w: 16, h: SIDE.y0 }, { x: 0, y: SIDE.y1, w: 16, h: ROOM.h - SIDE.y1 },
    { x: ROOM.w - 16, y: 0, w: 16, h: SIDE.y0 }, { x: ROOM.w - 16, y: SIDE.y1, w: 16, h: ROOM.h - SIDE.y1 },
    { x: 0, y: ROOM.h - 12, w: 288, h: 12 }, { x: 352, y: ROOM.h - 12, w: 288, h: 12 }];
  const put = (name, x, bottom, solid = true) => {
    const im = sp(name); const o = { name, x, y: bottom - im.height, w: im.width, h: im.height, sortY: bottom };
    things.push(o); if (solid) solids.push({ x: x + 2, y: bottom - 12, w: im.width - 4, h: 12 }); return o;
  };
  const tv = put('tv', 291, 116), lamp = put('lamp', 40, 116), chest = put('chest', 548, 196);
  put('shelf', 110, 108); put('plant', 584, 108);
  const [pa, pb] = PROPS[no] || ['gift', 'bag'];
  put(pa, 468, 110);
  // NPC: PIC project di rumahnya; Balai Desember berisi seluruh tim + boss serigala
  const p = byNo(no), boss = p.special === 'desember', guests = [];
  if (boss) {
    const spots = [[80, 330], [150, 340], [220, 330], [420, 330], [490, 340], [560, 330], [100, 285], [200, 290], [540, 285]];
    npcs.forEach((n, i) => guests.push({ n, x: spots[i][0], y: spots[i][1], face: spots[i][0] < 320 ? 1 : -1 }));
  } else {
    put('barrel', 34, 334); put('crate', 570, 338); put(pb, 120, 262);
    const n = npcs.find((x) => x.name === p.pic);
    if (n) guests.push({ n, x: 478, y: 300, face: -1 });
  }
  return { no, st, theme: (no - 1) % 4, things, solids, tv, lamp, chest, guests, party: 0,
    slime: !st.slime ? null : boss ? { x: 320, y: 214, t: 0, dir: 1, boss: true, hp: 3, flash: 0 } : { x: 320, y: 186, t: 0, dir: 1 } };
}

/* ---------- partikel ---------- */
const parts = [];
function burst(x, y, n, colors, speed = 80, up = 60, life = 0.7, size = 3) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = speed * (0.4 + Math.random() * 0.6);
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, life, max: life, c: colors[i % colors.length], s: size, g: 160 });
  }
}

/* ---------- NPC: tim Creative sebagai kucing gembul berkostum ---------- */
const TEAM = [
  { name: 'Zulhaj', role: 'SPV Creative Marketing', body: '#f0a04b', light: '#fff1dc', stripe: '#c46f22', acc: 'glasses', home: [800, 600] },
  { name: 'Raihan', body: '#e8823a', light: '#ffe9d2', acc: 'beret', home: [1200, 470] },
  { name: 'Awan', body: '#d9d4cc', light: '#f6f3ee', acc: 'hoodie', home: [700, 1000] },
  { name: 'Nanda', body: '#f3dfbf', light: '#fff8ec', acc: 'hijab', home: [1500, 330] },
  { name: 'Siswanto', body: '#9aa0a8', light: '#eef0f2', stripe: '#6b7179', acc: 'capbox', home: [300, 330] },
  { name: 'Rizky', role: 'Intern Graphic Design', body: '#9b6a43', light: '#e9d2b8', fat: true, acc: 'curly', home: [1350, 1050] },
  { name: 'Shafa', data: 'Shafa (Anggria)', body: '#ffffff', light: '#ffffff', patches: true, acc: 'camera', home: [1000, 1370] },
  { name: 'Candra', data: 'Candra (Andika)', body: '#2b2b33', light: '#ffffff', acc: 'headphones', home: [400, 920] },
  { name: 'Felin', role: 'Content Creator', body: '#fbfbfb', light: '#ffffff', acc: 'twintail', home: [1150, 620] },
];
// ambang alpha + garis tepi 1px → bentuk vektor jadi pixel art tajam
function pxOutline(g, w, h) {
  const im = g.getImageData(0, 0, w, h), d = im.data, op = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) { op[i] = d[i * 4 + 3] >= 110 ? 1 : 0; d[i * 4 + 3] = op[i] ? 255 : 0; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x; if (op[i]) continue;
    if ((x > 0 && op[i - 1]) || (x < w - 1 && op[i + 1]) || (y > 0 && op[i - w]) || (y < h - 1 && op[i + w])) { d[i * 4] = 26; d[i * 4 + 1] = 16; d[i * 4 + 2] = 32; d[i * 4 + 3] = 255; }
  }
  g.putImageData(im, 0, 0);
}
function upscale(c, k = 2) {
  const big = document.createElement('canvas'); big.width = c.width * k; big.height = c.height * k;
  const bg = big.getContext('2d'); bg.imageSmoothingEnabled = false; bg.drawImage(c, 0, 0, big.width, big.height);
  return big;
}
// boss Serigala Besar (menghadap kanan), frame 0/1 = langkah
function makeWolf(frame) {
  const w = 50, h = 42, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), b = frame ? 1 : 0;
  const ell = (x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
  const rect = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); };
  const tri = (p, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.lineTo(p[4], p[5]); g.closePath(); g.fill(); };
  const fur = '#69738c', dark = '#4b5368', light = '#cdd4e0';
  ell(8, 21 - b, 7, 4, dark); ell(3.5, 18 - b, 3.5, 3, light);                              // ekor
  (frame ? [[11, 31], [19, 33], [28, 33], [35, 31]] : [[12, 32], [19, 32], [28, 32], [34, 32]])
    .forEach(([x, y]) => { rect(x, y, 5, 41 - y, dark); rect(x, 39, 5, 2, light); });       // kaki
  ell(23, 27 - b, 14, 9, fur);                                                               // badan
  tri([24, 13 - b, 21, 5 - b, 30, 11 - b], dark); tri([21, 17 - b, 16, 11 - b, 26, 15 - b], dark);   // surai
  ell(33, 27 - b, 6, 6, light);                                                              // dada
  tri([29, 10 - b, 31, 0 - b, 35, 8 - b], fur); tri([36, 8 - b, 40, 0 - b, 42, 10 - b], fur);  // telinga
  ell(36, 15 - b, 9, 8, fur);                                                                // kepala
  ell(44, 18.5 - b, 5.5, 3.6, light);                                                        // moncong
  pxOutline(g, w, h);
  const K_ = '#1a1020';
  rect(31, 3 - b, 2, 3, '#ff9bb0'); rect(38, 3 - b, 2, 3, '#ff9bb0');
  rect(36, 13 - b, 3, 2, '#ff2e2e'); rect(37, 13 - b, 1, 1, '#ffe0e0'); rect(35, 12 - b, 4, 1, K_);   // mata marah
  rect(47, 16 - b, 2, 2, K_); rect(41, 21 - b, 7, 1, K_); rect(42, 22 - b, 1, 2, '#fff'); rect(46, 22 - b, 1, 2, '#fff');
  rect(15, 24 - b, 6, 1, dark); rect(17, 27 - b, 5, 1, dark);
  return upscale(c, 2);
}
const WOLF = [makeWolf(0), makeWolf(1)];
function makeCat(o, frame) {
  const w = 32, h = 28, c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'), b = frame ? 1 : 0, fat = o.fat ? 2 : 0;
  const ell = (x, y, rx, ry, col) => { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill(); };
  const rect = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); };
  const tri = (p, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(p[2], p[3]); g.lineTo(p[4], p[5]); g.closePath(); g.fill(); };
  // siluet
  ell(5, 14 + b, 2.3, 6, o.body); ell(4.6, 8.6 + b, 2.2, 2.3, o.stripe || o.body);              // ekor
  (frame ? [7, 11, 17, 21] : [8, 12, 16, 20]).forEach((x) => rect(x, 23, 3, 3, o.light));       // kaki
  ell(14, 19 - b, 10 + fat, 6.5 + fat / 2, o.body);                                              // badan
  const hideEars = ['hijab', 'hoodie', 'headphones'].includes(o.acc);
  if (!hideEars) { tri([13.5, 8 - b, 15, 1.5 - b, 18.5, 6 - b], o.body); tri([21.5, 6 - b, 25, 1.5 - b, 26.5, 8.5 - b], o.body); }
  ell(20, 12 - b, 8, 7, o.body);                                                                 // kepala
  if (o.patches) { ell(10, 17 - b, 4, 3, '#f0a04b'); ell(17, 7.5 - b, 3.2, 2.6, '#2b2b33'); ell(16, 21 - b, 3, 2, '#2b2b33'); }
  if (o.acc === 'hoodie') { ell(14, 19 - b, 10, 6.5, '#1f1f27'); ell(20, 11.5 - b, 9, 8, '#1f1f27'); }
  if (o.acc === 'hijab') { ell(20, 11.5 - b, 9, 8.2, '#f08db2'); ell(14, 18 - b, 8, 4, '#f08db2'); }
  ell(21.8, 13.8 - b, hideEars ? 5.4 : 5, hideEars ? 4.6 : 3.6, o.light);                         // wajah
  if (o.acc === 'capbox') { ell(19, 6.2 - b, 6.2, 2.8, '#2f6fd6'); rect(23, 6 - b, 6, 2, '#2559ad'); rect(21, 17, 10, 8, '#c48a4a'); }
  if (o.acc === 'curly') { [[17, 4.5], [20.5, 3.6], [24, 4.8], [19, 6], [22.5, 6.2]].forEach(([x, y]) => ell(x, y - b, 2.4, 2, '#4a2c18')); }
  if (o.acc === 'beret') { ell(18.5, 5.2 - b, 6.5, 2.6, '#d63c3c'); rect(18, 2 - b, 1, 1, '#d63c3c'); rect(29, 12, 2, 10, '#8a5a2b'); rect(29, 10, 2, 2, '#ff8a1f'); }
  if (o.acc === 'headphones') { rect(13, 3 - b, 15, 2, '#30303a'); ell(13.5, 10.5 - b, 2.2, 3, '#ff8a1f'); ell(27.5, 10.5 - b, 2.2, 3, '#ff8a1f'); }
  if (o.acc === 'twintail') { ell(12.5, 10 - b, 2.4, 3.5, '#c9a27a'); ell(28, 10 - b, 2.2, 3.5, '#c9a27a'); }
  pxOutline(g, w, h);
  // detail di atas garis tepi
  const K_ = '#1a1020';
  rect(18, 11 - b, 2, 2, K_); rect(24, 11 - b, 2, 2, K_); rect(18, 11 - b, 1, 1, '#fff'); rect(24, 11 - b, 1, 1, '#fff');
  rect(16, 14 - b, 2, 1, '#ff9bb0'); rect(26, 14 - b, 2, 1, '#ff9bb0'); rect(21, 13 - b, 2, 1, '#ff7f9a');
  if (!hideEars) { rect(15, 4 - b, 1, 2, '#ff9bb0'); rect(24, 4 - b, 1, 2, '#ff9bb0'); }
  if (o.stripe) { [[19, 6], [21, 5], [23, 6]].forEach(([x, y]) => rect(x, y - b, 1, 2, o.stripe)); [[9, 15], [12, 14], [15, 14]].forEach(([x, y]) => rect(x, y - b, 1, 3, o.stripe)); }
  if (o.acc === 'glasses') { g.strokeStyle = K_; g.lineWidth = 1; g.strokeRect(16.5, 9.5 - b, 5, 4); g.strokeRect(22.5, 9.5 - b, 5, 4); rect(21, 11 - b, 2, 1, K_); }
  if (o.acc === 'capbox') { rect(21, 20, 10, 1, '#8a5a2b'); rect(25, 17, 2, 8, '#e8c48c'); }
  if (o.acc === 'twintail') { rect(16, 6 - b, 10, 2, '#c9a27a'); rect(11, 7 - b, 3, 2, '#e2364a'); rect(27, 7 - b, 3, 2, '#e2364a'); }
  if (o.acc === 'camera') { rect(17, 16 - b, 8, 6, K_); rect(18, 17 - b, 6, 4, '#3a3a44'); rect(20, 18 - b, 2, 2, '#8fd0ff'); rect(15, 13 - b, 1, 3, K_); rect(26, 13 - b, 1, 3, K_); }
  if (o.acc === 'headphones') { rect(14, 15 - b, 2, 2, '#ff8a1f'); }
  return upscale(c, 2);
}
const npcs = [];
function buildNpcs() {
  const R = rng(4242);
  for (const t of TEAM) {
    const frames = [makeCat(t, 0), makeCat(t, 1)];
    const daily = D.daily.find((d) => d.orang === (t.data || t.name));
    const pic = P.filter((p) => p.pic === t.name).map((p) => pad2(p.no));
    const tim = P.filter((p) => p.tim && p.tim.includes(t.name)).map((p) => pad2(p.no));
    npcs.push({ ...t, frames, portrait: frames[0].toDataURL(), x: t.home[0], y: t.home[1], tx: t.home[0], ty: t.home[1],
      wait: R() * 2, face: 1, walk: 0, talk: 0, daily, pic, tim, R });
  }
}
function npcLines(n) {
  const L = [];
  L.push(`Halo! Aku ${n.name}${n.role ? `, ${n.role}` : ''}. Meong~`);
  if (n.daily) L.push(`November ini task harianku beres ${n.daily.task}. Isinya: ${n.daily.kerja}.`);
  if (n.pic.length) L.push(`Aku PIC di project ${n.pic.join(', ')}. Mampir ke rumahnya ya!`);
  if (n.tim.length) L.push(`Aku juga bantu di project ${n.tim.join(', ')}.`);
  return L;
}
function talkTo(n) {
  n.talk = 1; n.face = S.px < n.x ? -1 : 1;
  say(npcLines(n), () => { n.talk = 0; }, { name: n.name, img: n.portrait });
}
const stripTags = (h) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
function talkInRoom(g) {
  const p = byNo(S.room.no), n = g.n;
  g.face = S.px < g.x ? -1 : 1;
  if (p.special === 'desember') {
    const guard = S.room.slime;
    say(guard ? [`Awas! Boss Serigala Besar menjaga TV Balai Desember. Serang dia 3 kali!`]
      : [...npcLines(n), 'Terima kasih udah kalahin Boss Serigala! Ayo lanjut kerja keras di Desember!'], null, { name: n.name, img: n.portrait });
    return;
  }
  say([`Selamat datang di rumah project-ku: ${p.judul}.`, `Status sekarang: ${p.status}.`,
    p.poin[0] ? `Intinya: ${stripTags(p.poin[0])}` : 'Cek TV-nya ya!'].filter(Boolean), null, { name: `${n.name} · PIC`, img: n.portrait });
}
function updateNpcs(dt) {
  const feet = (x, y) => ({ x: x - 10, y: y - 6, w: 20, h: 7 });
  for (const n of npcs) {
    if (n.talk) { n.walk = 0; continue; }
    if (n.wait > 0) { n.wait -= dt; n.walk = 0; continue; }
    const dx = n.tx - n.x, dy = n.ty - n.y, dist = Math.hypot(dx, dy);
    if (dist < 3) {   // sampai: diam sebentar lalu pilih tujuan baru di sekitar rumahnya
      n.wait = 1 + n.R() * 2.5;
      for (let k = 0; k < 8; k++) {
        const tx = n.home[0] + (n.R() * 2 - 1) * 170, ty = n.home[1] + (n.R() * 2 - 1) * 110;
        if (!hub.solids.some((s) => hit(feet(tx, ty), s)) && tx > 40 && tx < WORLD.w - 40 && ty > 130 && ty < WORLD.h - 20) { n.tx = tx; n.ty = ty; break; }
      }
      continue;
    }
    const sp = 42 * dt, nx = n.x + (dx / dist) * sp, ny = n.y + (dy / dist) * sp;
    if (hub.solids.some((s) => hit(feet(nx, ny), s))) { n.tx = n.x; n.ty = n.y; continue; }   // terhalang: berhenti, pilih tujuan lain
    n.x = nx; n.y = ny; n.walk += dt; if (Math.abs(dx) > 1) n.face = dx < 0 ? -1 : 1;
  }
}
function drawNpc(n) {
  const img = n.frames[n.walk > 0 ? Math.floor(n.walk * 6) % 2 : 0];
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(n.x, n.y - 1, 18, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.save(); ctx.translate(Math.round(n.x), Math.round(n.y - img.height + 4));
  if (n.face < 0) { ctx.scale(-1, 1); ctx.drawImage(img, -img.width / 2 - 4, 0); } else ctx.drawImage(img, -img.width / 2 - 4, 0);
  ctx.restore();
}

/* ---------- UI: HUD, toast, hint, dialog ---------- */
function updateHud() {
  const hearts = [];
  for (let i = 0; i < S.maxHp / 2; i++) {
    const v = S.hp - i * 2;
    hearts.push(`<img src="${v >= 2 ? PIXURL.heart : v === 1 ? PIXURL.heartHalf : PIXURL.heartEmpty}">`);
  }
  $('hearts').innerHTML = hearts.join('');
  $('lv').textContent = S.lv;
  $('expbar').style.width = S.exp + '%';
  $('coins').innerHTML = `<img class="ico" src="${PIXURL.coin}" style="width:12px;height:12px"> ${S.coins}`;
  $('weaponImg').src = 'assets/sprites/weapon' + (S.weapon + 1) + '.png';
  $('weaponName').textContent = WEAPONS[S.weapon].n;
  $('questText').innerHTML = `TV dibuka <b>${S.visited.size}</b>/15`;
}
function toast(html, icon) {
  const d = document.createElement('div');
  d.className = 'toast'; d.innerHTML = (icon ? `<img src="${icon}">` : '') + html;
  $('toasts').appendChild(d); setTimeout(() => d.remove(), 2700);
}
let hintTimer = 0;
function hint(text, ms = 0) {
  clearTimeout(hintTimer);
  if (!text) { $('hint').classList.add('hidden'); return; }
  $('hintText').innerHTML = text; $('hint').classList.remove('hidden');
  if (ms) hintTimer = setTimeout(() => $('hint').classList.add('hidden'), ms);
}
function roomHint() {
  const r = S.room; if (!r) return;
  const st = r.st;
  if (!st.lit) hint('Gelap banget… nyalakan <b>lampu</b> di pojok kiri (E).');
  else if (st.slime && r.slime && r.slime.boss) hint(`<b>Boss Serigala Besar</b> menjaga TV! Serang <b>3 kali</b> (klik / Spasi). Sisa: ${r.slime.hp}`);
  else if (st.slime) hint('Ada <b>slime</b> jagain TV! <b>Klik</b> slimenya sekali.');
  else if (!st.tv) hint('Aman! Dekati <b>TV</b> lalu tekan <b>E</b>.');
  else if (!st.chest) hint('Masih ada <b>peti harta</b> di kanan, buka pakai E!');
  else hint('Ruangan beres! <b>Pintu kanan</b> ke rumah berikutnya, <b>pintu kiri</b> ke sebelumnya.', 5000);
}

const dlg = { lines: [], full: '', shown: 0, done: null };
const OYEN = { name: 'Kapten Oyen', img: 'assets/sprites/cat_portrait.png' };
function say(lines, done, who = OYEN) {
  $('dlgName').textContent = who.name; $('dlgImg').src = who.img;
  dlg.lines = lines.slice(); dlg.done = done || null; S.ui = 'dialog';
  $('dialog').classList.remove('hidden'); hint(null); nextLine();
}
function nextLine() {
  if (!dlg.lines.length) {
    $('dialog').classList.add('hidden'); S.ui = null;
    const d = dlg.done; dlg.done = null; if (d) d(); return;
  }
  dlg.full = dlg.lines.shift(); dlg.shown = 0; SFX.blip();
}
function dialogKey() {
  if (dlg.shown < dlg.full.length) dlg.shown = dlg.full.length; else nextLine();
}

/* ---------- progres ---------- */
function addExp(n) {
  S.exp += n;
  while (S.exp >= 100) {
    S.exp -= 100; S.lv++;
    if (S.maxHp < 20) S.maxHp += 2;
    S.hp = S.maxHp;
    setTimeout(() => { SFX.level(); toast(`LEVEL UP! <b>Lv ${S.lv}</b> · +1 hati`, PIXURL.heart); }, 350);
  }
  updateHud();
}
function addCoins(n) { S.coins += n; updateHud(); }

/* ---------- aksi ---------- */
// from: 'left' = datang lewat pintu kiri (dari project sebelumnya), 'right' = lewat pintu kanan
function enterRoom(no, from) {
  closeUi();
  S.scene = 'room'; S.room = buildRoom(no); S.lastNo = no; parts.length = 0;
  const midY = (SIDE.y0 + SIDE.y1) / 2 + 4;
  if (from === 'left') { S.px = 34; S.py = midY; S.dir = 2; }
  else if (from === 'right') { S.px = ROOM.w - 34; S.py = midY; S.dir = 1; }
  else { S.px = 320; S.py = ROOM.h - 26; S.dir = 3; }
  SFX.door();
  const p = byNo(no);
  $('roomTitleText').innerHTML = `<b>${pad2(no)}</b> · ${esc(shortTitle(p, 60))}`;
  $('roomTitle').classList.remove('hidden');
  roomHint();
}
function exitToHub(atDoor = true) {
  closeUi();
  const no = S.room ? S.room.no : 0;
  S.scene = 'hub'; S.room = null; parts.length = 0;
  $('roomTitle').classList.add('hidden');
  const d = hub.doors.find((x) => x.no === no);
  if (atDoor && d) { S.px = d.x; S.py = d.y + 22; S.dir = 0; } else { S.px = 950; S.py = 660; S.dir = 3; }
  SFX.door(); hint(null);
}
function lightOn() {
  const st = S.room.st; if (st.lit) return;
  st.lit = true; st.litByHand = true; S.lampLearned = true;
  SFX.lamp(); addExp(10); toast('Lampu menyala · +10 EXP · rumah lain ikut terang');
  burst(ROOM.ox + 54, ROOM.oy + 60, 14, ['#ffe9a0', '#ffd35a', '#fff']);
  roomHint();
}
function killSlime() {
  const r = S.room; if (!r || !r.slime) return;
  const s = r.slime, sx = ROOM.ox + s.x, sy = ROOM.oy + s.y - (s.boss ? 40 : 10);
  if (s.boss && s.hp > 1) {   // boss: butuh 3 serangan
    if (s.flash > 0) return;  // jeda singkat supaya satu klik = satu serangan
    s.hp--; s.flash = 0.25; s.x = clamp(s.x + (S.px < s.x ? 18 : -18), 250, 390);
    burst(sx, sy, 12, ['#ffffff', '#cdd4e0', '#ff5a5a'], 120, 30, 0.45, 4);
    noise(0.18, 0.12); tone([[160, 0.15, -60]], 'sawtooth', 0.08);
    toast(`Kena! Boss Serigala tinggal <b>${s.hp}</b> nyawa`);
    roomHint(); return;
  }
  burst(sx, sy, s.boss ? 50 : 22, s.boss ? ['#69738c', '#cdd4e0', '#ff5a5a', '#ffffff'] : ['#5fd35a', '#d8ffcc', '#3a9a3d', '#ffffff'], s.boss ? 200 : 140, 40, s.boss ? 1 : 0.6, 4);
  burst(sx, sy, s.boss ? 20 : 6, ['#ffd23f', '#fff7c0'], 90, 120, 0.9, 4);
  r.slime = null; r.st.slime = false;
  SFX.squish(); setTimeout(SFX.coin, 160);
  if (s.boss) {
    r.party = 4; setTimeout(SFX.level, 300);
    addExp(25); addCoins(100); toast('<b>Boss Serigala Besar kalah!</b> +100 koin · tim bersorak!', PIXURL.coin);
  } else { addExp(25); addCoins(10); toast('Slime kalah! +25 EXP · +10 koin', PIXURL.coin); }
  roomHint();
}
function goSide(dir) {   // pintu samping: -1 = project sebelumnya, +1 = berikutnya
  const next = S.room.no + dir;
  if (next < 1 || next > 15) exitToHub(false); else enterRoom(next, dir > 0 ? 'left' : 'right');
}
function openChest() {
  const st = S.room.st; if (st.chest) return;
  st.chest = true; S.chests++;
  SFX.chest(); burst(ROOM.ox + 569, ROOM.oy + 170, 26, ['#ffd23f', '#fff7c0', '#ff9f1c', '#ffffff'], 120, 80, 0.9, 3);
  if (S.owned < WEAPONS.length) {
    S.weapon = S.owned; S.owned++;
    const w = WEAPONS[S.weapon];
    toast(`Dapat <b>${w.n}</b>! ATK ${w.atk}`, 'assets/sprites/weapon' + (S.weapon + 1) + '.png');
  } else { addCoins(50); toast('Peti berisi <b>50 koin</b>!', PIXURL.coin); }
  addExp(15); roomHint();
}
function openTv() {
  const r = S.room;
  if (r.slime) { SFX.deny(); hint(r.slime.boss ? '<b>Boss Serigala</b> menghalangi TV! Serang 3 kali dulu.' : 'Slime menghalangi TV! <b>Klik</b> slimenya dulu.'); return; }
  if (!r.st.lit) { SFX.deny(); hint('Terlalu gelap, nyalakan <b>lampu</b> dulu ya.'); return; }
  if (!r.st.tv) { r.st.tv = true; S.visited.add(r.no); addExp(r.st.litByHand ? 50 : 60); }   // tetap 100 EXP per rumah
  SFX.tv(); showTv(r.no);
}
function useFountain() {
  if (S.fountain) { hint('Airnya segar banget.', 2000); return; }
  S.fountain = true; S.maxHp += 2; S.hp = S.maxHp; SFX.level(); updateHud();
  toast('Minum air mancur desa · <b>+1 hati</b>', PIXURL.heart);
}

/* ---------- interaksi terdekat ---------- */
function interactables() {
  if (S.scene === 'hub') {
    const list = [{ x: hub.board.x, y: hub.board.y, r: 46, label: 'Papan Desa · Ringkasan November', act: showBoard },
      { x: 950, y: 560, r: 44, label: 'Air mancur', act: useFountain }];
    for (const d of hub.doors) list.push({ x: d.x, y: d.y, r: 30, label: `Masuk · ${pad2(d.no)}`, act: () => enterRoom(d.no) });
    for (const n of npcs) list.push({ x: n.x, y: n.y, r: 40, label: `Ngobrol · ${n.name}`, act: () => talkTo(n), npc: true });
    return list;
  }
  if (S.scene === 'room') {
    const r = S.room, l = [];
    if (!r.st.lit) l.push({ x: 54, y: 128, r: 46, label: 'Nyalakan lampu', act: lightOn, box: r.lamp });
    l.push({ x: 320, y: 130, r: 48, label: r.st.tv ? 'Lihat TV lagi' : 'Nyalakan TV', act: openTv, box: r.tv });
    if (!r.st.chest) l.push({ x: 569, y: 208, r: 44, label: 'Buka peti', act: openChest, box: r.chest });
    l.push({ x: 320, y: ROOM.h - 14, r: 30, label: 'Keluar', act: () => exitToHub() });
    const mid = (SIDE.y0 + SIDE.y1) / 2 + 4, prev = r.no - 1, next = r.no + 1;
    l.push({ x: 22, y: mid, r: 30, label: prev >= 1 ? `◀ Rumah ${pad2(prev)}` : '◀ Alun-alun', act: () => goSide(-1), side: true });
    l.push({ x: ROOM.w - 22, y: mid, r: 30, label: next <= 15 ? `Rumah ${pad2(next)} ▶` : 'Alun-alun ▶', act: () => goSide(1), side: true });
    for (const g of r.guests) l.push({ x: g.x, y: g.y, r: 36, label: `Ngobrol · ${g.n.name}`, act: () => talkInRoom(g), npc: true });
    return l;
  }
  return [];
}
function nearest() {
  let best = null, bd = 1e9;
  for (const it of interactables()) {
    const d = Math.hypot(it.x - S.px, it.y - S.py);
    if (d < it.r && d < bd) { bd = d; best = it; }
  }
  return best;
}

/* ---------- panel ---------- */
function closeUi() {
  $('tvPanel').querySelectorAll('video').forEach((v) => v.pause());
  ['tvPanel', 'statusPanel', 'teleport', 'lightbox'].forEach((id) => $(id).classList.add('hidden'));
  if (S.ui !== 'dialog') S.ui = null;
}
function linksHtml(links) {
  if (!links.length) return '<div class="note">Belum ada link untuk project ini.</div>';
  return links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener"><span>${esc(l.label)}</span>↗</a>`).join('');
}
function showTv(no) {
  const p = byNo(no), el = $('tvPanel');
  S.ui = 'tv'; S.photo = 0; hint(null);
  const head = `<div class="panel-head"><span class="no">${pad2(no)}</span><h2>${esc(p.judul)}</h2>
    <span class="pill" style="background:${statusColor(p.status)}">${esc(p.status)}</span><span class="close">Esc / E tutup</span></div>`;
  if (p.special === 'desember') {
    el.innerHTML = head + `<div class="panel-body">
      <div class="tv" style="overflow:auto"><h3 class="sec" style="margin-top:0">Daily support per orang · ${esc(p.status)}</h3>
        <table class="daily"><tr><th>Orang</th><th>Task</th><th>Contoh pekerjaan</th></tr>
        ${D.daily.map((d) => `<tr><td><b>${esc(d.orang)}</b></td><td>${esc(d.task)}</td><td>${esc(d.kerja)}</td></tr>`).join('')}</table></div>
      <div class="info"><h3 class="sec" style="margin-top:0">Usulan Desember (lanjutan November)</h3><ol>${D.usulan.map((u) => `<li>${u}</li>`).join('')}</ol></div></div>`;
  } else {
    el.innerHTML = head + `<div class="panel-body">
      <div class="tv"><div class="screen" id="scr">
          <button class="nav prev" id="pv">◀</button><img id="tvImg" alt=""><video id="tvVid" controls playsinline class="hidden"></video>
          <button class="nav next" id="nx">▶</button><span class="count" id="cnt"></span></div>
        <div class="caption" id="tvCap"></div><div class="thumbs" id="thumbs">
        ${p.foto.map((f, i) => (f.video ? `<span class="vthumb" data-i="${i}">▶</span>` : `<img src="${esc(f.src)}" data-i="${i}" alt="">`)).join('')}</div></div>
      <div class="info">
        <div class="meta"><b>PIC</b> ${esc(p.pic)}${p.tim ? ` · <b>Tim</b> ${esc(p.tim)}` : ''}</div>
        ${p.catatan.map((c) => `<div class="note">${c}</div>`).join('')}
        <ol>${p.poin.map((x) => `<li>${x}</li>`).join('')}</ol>
        <div class="chips">${p.chip.map((c) => `<span class="chip">${esc(c)}</span>`).join('')}</div>
        <h3 class="sec">Link</h3><div class="links">${linksHtml(p.link)}</div></div></div>`;
    $('pv').onclick = (e) => { e.stopPropagation(); photo(-1); };
    $('nx').onclick = (e) => { e.stopPropagation(); photo(1); };
    $('scr').onclick = (e) => { if (e.target.tagName === 'IMG') openLightbox(); };
    $('thumbs').onclick = (e) => { if (e.target.dataset.i) { S.photo = +e.target.dataset.i; photo(0); } };
    photo(0);
  }
  el.classList.remove('hidden');
}
function photo(step) {
  const p = byNo(S.room ? S.room.no : S.lastNo); if (!p || !p.foto.length) {
    if ($('tvImg')) { $('scr').innerHTML = '<div class="noimg">Belum ada foto.</div>'; }
    return;
  }
  S.photo = (S.photo + step + p.foto.length) % p.foto.length;
  const f = p.foto[S.photo], img = $('tvImg'), vid = $('tvVid');
  if (f.video) {
    img.classList.add('hidden'); vid.classList.remove('hidden');
    if (!vid.src.endsWith(f.src)) vid.src = f.src;
    vid.play().catch(() => {});
  } else {
    vid.pause(); vid.removeAttribute('src'); vid.load(); vid.classList.add('hidden');
    img.classList.remove('hidden'); img.src = f.src;
  }
  $('tvCap').innerHTML = `<b>${f.video ? 'video' : 'foto'} ${pad2(S.photo + 1)}</b> · ${esc(f.caption)}`;
  $('cnt').textContent = `${S.photo + 1}/${p.foto.length}`;
  $('thumbs').querySelectorAll('[data-i]').forEach((im, i) => im.classList.toggle('on', i === S.photo));
  const on = $('thumbs').querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  if (!$('lightbox').classList.contains('hidden')) { $('lbImg').src = f.src; $('lbCap').textContent = f.caption; }
  if (step) SFX.blip();
}
function openLightbox() {
  const p = byNo(S.room.no), f = p.foto[S.photo]; if (!f || f.video) return;
  $('lbImg').src = f.src; $('lbCap').textContent = f.caption;
  $('lightbox').classList.remove('hidden'); S.ui = 'lightbox';
}
$('lightbox').onclick = () => { $('lightbox').classList.add('hidden'); S.ui = 'tv'; };

function showBoard() {
  S.ui = 'tv'; hint(null); SFX.tv();
  const cards = D.ringkasan.map(([k, v]) => {
    if (/omzet/i.test(k)) {
      const rp = (v.match(/Rp([\d.]+)/) || [])[1], pct = +((v.match(/(\d+)%/) || [])[1] || 0);
      const jt = rp ? 'Rp' + (parseInt(rp.replace(/\./g, ''), 10) / 1e6).toFixed(2).replace('.', ',') + ' jt' : v;
      return `<div class="card big"><div><div class="k">${esc(k)}</div><div class="v">${jt}</div></div>
        <div style="flex:1"><div class="s">${esc(v)}</div><div class="meter"><i style="width:100%"></i></div>
        <div class="s"><b>${pct}%</b> dari target — target terlampaui</div></div></div>`;
    }
    const m = v.match(/^(\d+) \/ (\d+)$/);
    return `<div class="card"><div class="k">${esc(k)}</div><div class="v">${esc(m ? v : v.split(' · ')[0])}</div>
      ${m ? `<div class="meter"><i style="width:${(100 * m[1] / m[2]).toFixed(1)}%"></i></div>` : `<div class="s">${esc(v.split(' · ').slice(1).join(' · '))}</div>`}</div>`;
  });
  const big = cards.find((c) => c.includes('card big'));
  $('tvPanel').innerHTML = `<div class="panel-head"><span class="no">★</span><h2>Papan Desa · Ringkasan November 2026</h2><span class="close">Esc / E tutup</span></div>
    <div class="panel-body"><div class="cards">${big || ''}${cards.filter((c) => c !== big).join('')}</div></div>`;
  $('tvPanel').classList.remove('hidden');
}

function showStatus() {
  S.ui = 'status'; hint(null);
  const w = WEAPONS[S.weapon];
  $('statusPanel').innerHTML = `<div class="panel-head"><span class="no">✦</span><h2>Status · Kapten Oyen</h2><span class="close">Tab / Esc tutup</span></div>
    <div class="panel-body"><div class="stat-wrap">
      <div class="stat-left"><div class="portrait"><img src="assets/sprites/cat_portrait.png" alt=""></div>
        <div class="stat-row"><span>Level</span><b>${S.lv}</b></div>
        <div class="stat-row"><span>EXP</span><b>${S.exp}/100</b></div>
        <div class="stat-row"><span>Hati</span><b>${S.hp / 2}/${S.maxHp / 2}</b></div>
        <div class="stat-row"><span>ATK</span><b>${w.atk}</b></div>
        <div class="stat-row"><span>Koin</span><b>${S.coins}</b></div>
        <div class="stat-row"><span>Peti dibuka</span><b>${S.chests}</b></div></div>
      <div style="flex:1;min-width:0"><h3 class="sec" style="margin-top:0">Senjata</h3>
        <div class="inv">${WEAPONS.map((x, i) => `<div class="${i < S.owned ? '' : 'locked'} ${i === S.weapon ? 'on' : ''}">
          <img src="assets/sprites/weapon${i + 1}.png" alt=""><small>${i < S.owned ? esc(x.n) : '???'}</small></div>`).join('')}</div>
        <h3 class="sec">Jurnal project</h3>
        <div class="questlist">${P.map((p) => `<div class="${S.visited.has(p.no) ? 'done' : ''}">${S.visited.has(p.no) ? '✔' : '·'} ${pad2(p.no)} ${esc(shortTitle(p, 34))}</div>`).join('')}</div>
      </div></div></div>`;
  $('statusPanel').classList.remove('hidden');
}

function showTeleport() {
  S.ui = 'teleport'; hint(null);
  const items = [{ no: 0, t: 'Alun-alun Desa (papan ringkasan)' }, ...P.map((p) => ({ no: p.no, t: shortTitle(p, 40) }))];
  $('teleport').innerHTML = `<div class="panel-head"><span class="no">T</span><h2>Teleport</h2><span class="close">↑↓←→ pilih · Enter pergi · Esc tutup</span></div>
    <div class="panel-body"><div class="tp-grid">${items.map((it, i) => `<div class="tp ${i === S.tpSel ? 'sel' : ''}" data-i="${i}">
      <span class="n">${it.no ? pad2(it.no) : '★'}</span><span>${esc(it.t)}</span>${S.visited.has(it.no) ? '<span class="ok">✔</span>' : ''}</div>`).join('')}</div></div>`;
  $('teleport').querySelectorAll('.tp').forEach((d) => (d.onclick = () => { S.tpSel = +d.dataset.i; teleportGo(); }));
  $('teleport').classList.remove('hidden');
}
function teleportGo() {
  const i = S.tpSel; closeUi();
  if (i === 0) { S.room = null; exitToHub(false); } else enterRoom(i);
}

/* ---------- input ---------- */
const keys = new Set();
const MOVE = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', (e) => {
  if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat && !MOVE[e.code]) return;
  const c = e.code;
  if (c === 'KeyF') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); return; }
  if (c === 'KeyM') { muted = !muted; toast(muted ? 'Suara mati' : 'Suara nyala'); return; }

  if (S.scene === 'title') { if (c === 'Enter' || c === 'Space') startGame(); return; }
  if (S.scene === 'opening') { if (['Enter', 'Space', 'Escape'].includes(c)) finishOpening(); return; }
  if (S.ui === 'dialog') { if (['Enter', 'Space', 'KeyE'].includes(c)) dialogKey(); return; }
  if (S.ui === 'lightbox') {
    if (c === 'ArrowLeft' || c === 'KeyA') photo(-1); else if (c === 'ArrowRight' || c === 'KeyD') photo(1);
    else { $('lightbox').classList.add('hidden'); S.ui = 'tv'; }
    return;
  }
  if (S.ui === 'tv') {
    if (c === 'Escape' || c === 'KeyE' || c === 'Enter') { closeUi(); SFX.blip(); roomHint(); }
    else if (c === 'ArrowLeft' || c === 'KeyA') photo(-1);
    else if (c === 'ArrowRight' || c === 'KeyD') photo(1);
    return;
  }
  if (S.ui === 'status') { if (c === 'Tab' || c === 'Escape' || c === 'KeyE') { closeUi(); roomHint(); } return; }
  if (S.ui === 'teleport') {
    const d = { ArrowUp: -2, KeyW: -2, ArrowDown: 2, KeyS: 2, ArrowLeft: -1, KeyA: -1, ArrowRight: 1, KeyD: 1 }[c];
    if (d) { S.tpSel = clamp(S.tpSel + d, 0, 15); showTeleport(); }
    else if (c === 'Enter' || c === 'KeyE') teleportGo();
    else if (c === 'Escape' || c === 'KeyT') { closeUi(); roomHint(); }
    return;
  }
  if (MOVE[c]) { keys.add(c); return; }
  if (c === 'KeyE' || c === 'Enter') { const it = nearest(); if (it) it.act(); return; }
  if (c === 'Space') { slash(); return; }
  if (c === 'Tab') { showStatus(); return; }
  if (c === 'KeyT') { S.tpSel = S.room ? S.room.no : 0; showTeleport(); return; }
  if (c === 'KeyN') { enterRoom((S.room ? S.room.no : S.lastNo) % 15 + 1); return; }
  if (c === 'Escape' && S.scene === 'room') exitToHub();
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

function toLogical(e) {
  const r = cv.getBoundingClientRect();
  return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
}
function slimeAt(m) {
  const r = S.room; if (!r || !r.slime) return false;
  const sx = ROOM.ox + r.slime.x, sy = ROOM.oy + r.slime.y, big = r.slime.boss;
  return m.x > sx - (big ? 54 : 26) && m.x < sx + (big ? 54 : 26) && m.y > sy - (big ? 86 : 34) && m.y < sy + 8;
}
function propAt(m) {
  if (S.scene !== 'room') return null;
  for (const it of interactables()) {
    const b = it.box; if (!b) continue;
    if (m.x > ROOM.ox + b.x - 4 && m.x < ROOM.ox + b.x + b.w + 4 && m.y > ROOM.oy + b.y - 4 && m.y < ROOM.oy + b.y + b.h + 4) return it;
  }
  return null;
}
cv.addEventListener('mousemove', (e) => { const m = toLogical(e); cv.style.cursor = slimeAt(m) ? 'crosshair' : propAt(m) ? 'pointer' : 'default'; });
cv.addEventListener('mousedown', (e) => {
  if (S.scene === 'title') { startGame(); return; }
  if (S.scene === 'opening') { finishOpening(); return; }
  if (S.ui) { if (S.ui === 'dialog') dialogKey(); return; }
  const m = toLogical(e);
  if (slimeAt(m)) { S.slashT = 0.2; S.dir = m.x < ROOM.ox + S.px ? 1 : 2; SFX.slash(); killSlime(); return; }
  const it = propAt(m); if (it) it.act();
});

function slash() {
  if (S.slashT > 0) return;
  S.slashT = 0.22; SFX.slash();
  const r = S.room; if (!r || !r.slime) return;
  const [fx, fy] = [[0, 1], [-1, 0], [1, 0], [0, -1]][S.dir];
  const hx = S.px + fx * 26, hy = S.py - 14 + fy * 24, s = r.slime;
  if (Math.hypot(hx - s.x, hy - (s.y - (s.boss ? 30 : 10))) < (s.boss ? 64 : 40)) setTimeout(killSlime, 60);
}

/* ---------- update ---------- */
function move(dt) {
  let dx = 0, dy = 0;
  for (const k of keys) { const v = MOVE[k]; if (v) { dx += v[0]; dy += v[1]; } }
  dx = Math.sign(dx); dy = Math.sign(dy);
  S.moving = !!(dx || dy);
  if (!S.moving) return;
  if (dx && !dy) S.dir = dx < 0 ? 1 : 2;
  else if (dy && !dx) S.dir = dy < 0 ? 3 : 0;
  else if (!((S.dir === 1 && dx < 0) || (S.dir === 2 && dx > 0) || (S.dir === 3 && dy < 0) || (S.dir === 0 && dy > 0))) S.dir = dx < 0 ? 1 : 2;
  const sp = 150 * dt / (dx && dy ? Math.SQRT2 : 1);
  const solids = S.scene === 'hub' ? hub.solids : S.room.solids;
  const feet = (x, y) => ({ x: x - 9, y: y - 7, w: 18, h: 8 });
  const nx = S.px + dx * sp; if (!solids.some((s) => hit(feet(nx, S.py), s))) S.px = nx;
  const ny = S.py + dy * sp; if (!solids.some((s) => hit(feet(S.px, ny), s))) S.py = ny;
  if (S.scene === 'hub') {
    S.px = clamp(S.px, 30, WORLD.w - 30); S.py = clamp(S.py, 120, WORLD.h - 10);
    // berjalan ke atas tepat di depan pintu = masuk
    if (dy < 0) for (const d of hub.doors) if (Math.abs(S.px - d.x) < 14 && S.py - d.y < 4 && S.py - d.y > -8) { enterRoom(d.no); return; }
  } else if (S.py > ROOM.h - 6) exitToHub();
  else if (S.px < 5) goSide(-1);
  else if (S.px > ROOM.w - 5) goSide(1);
}
function update(dt) {
  S.t += dt;
  if (S.ui === 'dialog' && dlg.shown < dlg.full.length) {
    dlg.shown = Math.min(dlg.full.length, dlg.shown + dt * 55);
    $('dlgText').textContent = dlg.full.slice(0, dlg.shown | 0);
  }
  if (S.scene === 'title' || S.scene === 'opening') return;
  if (!S.ui) move(dt);
  if (S.scene === 'hub') updateNpcs(dt);
  S.walkT = S.moving && !S.ui ? S.walkT + dt : 0;
  S.slashT = Math.max(0, S.slashT - dt);
  const r = S.room;
  if (r && r.slime) {
    const s = r.slime; s.t += dt; s.x += s.dir * (s.boss ? 14 : 22) * dt;
    if (s.x > 372 || s.x < 268) s.dir = s.x > 372 ? -1 : 1;
    if (s.flash) s.flash = Math.max(0, s.flash - dt);
  }
  if (r && r.party) r.party = Math.max(0, r.party - dt);
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt;
    if (p.life <= 0) { parts.splice(i, 1); continue; }
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
  }
  if (S.scene === 'hub' && Math.random() < dt * 1.5) {   // daun melayang
    parts.push({ leaf: true, x: Math.random() * W, y: -6, vx: 20 + Math.random() * 25, vy: 25 + Math.random() * 15, life: 14, max: 14, c: Math.random() < 0.5 ? '#9ccf5a' : '#f2b84b', s: 3, g: 0 });
  }
}

/* ---------- render ---------- */
const CELL = 59;
function drawCat(x, y) {
  const img = SPR.cat; if (!img) return;
  const row = S.dir, col = S.walkT > 0 ? [0, 1, 2, 1][Math.floor(S.walkT * 8) % 4] : 1;
  const bob = S.walkT > 0 ? (Math.floor(S.walkT * 8) % 2) : 0;
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(x, y - 1, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.drawImage(img, col * CELL, row * CELL, CELL, CELL, Math.round(x - CELL / 2), Math.round(y - CELL + 2 - bob), CELL, CELL);
  if (S.slashT > 0) {
    const k = 1 - S.slashT / 0.22, w = WEAPONS[S.weapon];
    const base = [Math.PI / 2, Math.PI, 0, -Math.PI / 2][S.dir];
    ctx.save(); ctx.translate(x, y - 22);
    ctx.strokeStyle = w.c; ctx.lineWidth = 4; ctx.globalAlpha = 1 - k * 0.7;
    ctx.beginPath(); ctx.arc(0, 0, 26 + k * 6, base - 1.2 + k * 1.6, base - 0.2 + k * 1.6); ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 0, 24 + k * 6, base - 1.1 + k * 1.6, base - 0.3 + k * 1.6); ctx.stroke();
    ctx.restore();
  }
}
function plaque(x, y, text, bg = '#6b4226', fg = '#fff', size = 12) {
  ctx.font = `700 ${size}px ${PX}`;
  const w = Math.ceil(ctx.measureText(text).width) + 12, h = size + 8;
  const lx = Math.round(x - w / 2), ly = Math.round(y - h);
  ctx.fillStyle = '#1a1020'; ctx.fillRect(lx - 2, ly - 2, w + 4, h + 4);
  ctx.fillStyle = bg; ctx.fillRect(lx, ly, w, h);
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fillRect(lx, ly, w, 2);
  ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, Math.round(x), ly + h / 2 + 1);
}
function promptBubble(x, y, label) {
  const b = Math.sin(S.t * 6) * 2;
  ctx.font = `600 11px ${PX}`;
  const tw = Math.ceil(ctx.measureText(label).width);
  const w = tw + 30, h = 20, lx = Math.round(x - w / 2), ly = Math.round(y - h + b);
  ctx.fillStyle = '#1a1020'; ctx.fillRect(lx - 2, ly - 2, w + 4, h + 4);
  ctx.fillStyle = '#fff6e4'; ctx.fillRect(lx, ly, w, h);
  ctx.fillStyle = '#ffcf4a'; ctx.fillRect(lx + 3, ly + 3, 14, 14);
  ctx.fillStyle = '#1a1020'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 11px ${PX}`; ctx.fillText('E', lx + 10, ly + 11);
  ctx.font = `600 11px ${PX}`; ctx.textAlign = 'left'; ctx.fillText(label, lx + 22, ly + 11);
}

function drawHub() {
  const cam = { x: Math.round(clamp(S.px - W / 2, 0, WORLD.w - W)), y: Math.round(clamp(S.py - 40 - H / 2, 0, WORLD.h - H)) };
  ctx.drawImage(ground, cam.x, cam.y, W, H, 0, 0, W, H);
  // kilau kolam
  const p = hub.pond;
  for (let i = 0; i < 6; i++) {
    const a = S.t * 0.6 + i * 1.7, x = p.cx + Math.cos(a * 1.3) * (p.rx - 40) - cam.x, y = p.cy + Math.sin(a) * (p.ry - 25) - cam.y;
    ctx.fillStyle = `rgba(255,255,255,${0.35 + 0.35 * Math.sin(S.t * 3 + i)})`; ctx.fillRect(x | 0, y | 0, 4, 1);
  }
  ctx.save(); ctx.translate(-cam.x, -cam.y);
  // aktor bergerak (Oyen + NPC) diselipkan ke urutan-Y benda statis
  const actors = [{ y: S.py, draw: () => drawCat(S.px, S.py) },
    ...npcs.filter((n) => Math.abs(n.x - S.px) < W && Math.abs(n.y - S.py) < H).map((n) => ({ y: n.y, draw: () => drawNpc(n) }))]
    .sort((a, b) => a.y - b.y);
  let ai = 0;
  for (const t of hub.things) {
    while (ai < actors.length && actors[ai].y < t.sortY) actors[ai++].draw();
    if (t.img) ctx.drawImage(t.img, t.x, t.y);
    if (t.house) {
      const done = S.visited.has(t.house);
      plaque(t.x + 75, t.y - 2, (done ? '✔ ' : '') + pad2(t.house), done ? '#2e7d32' : '#6b4226');
    }
  }
  while (ai < actors.length) actors[ai++].draw();
  // nama NPC terdekat
  for (const n of npcs) if (Math.hypot(n.x - S.px, n.y - S.py) < 110) plaque(n.x, n.y - 58, n.name, '#fff6e4', '#1a1020', 11);
  // air mancur: percikan
  for (let i = 0; i < 4; i++) {
    const a = (S.t * 2 + i * 1.6) % (Math.PI * 2);
    ctx.fillStyle = 'rgba(220,245,255,.9)'; ctx.fillRect(950 + Math.cos(a) * 30 | 0, 500 + Math.sin(a) * 9 | 0, 2, 2);
  }
  // label rumah saat dekat
  for (const d of hub.doors) {
    if (Math.hypot(d.x - S.px, d.y - S.py) < 120) {
      const pr = byNo(d.no);
      plaque(d.x, d.y - 150, `${pad2(d.no)} · ${shortTitle(pr, 46)}`, '#fff6e4', '#1a1020', 13);
    }
  }
  const it = !S.ui && nearest();
  if (it) promptBubble(it.x, it.npc ? it.y - 74 : it.label.startsWith('Masuk') ? it.y - 52 : it.y - 64, it.label);
  for (const q of parts) if (!q.leaf) { ctx.globalAlpha = q.life / q.max; ctx.fillStyle = q.c; ctx.fillRect(q.x | 0, q.y | 0, q.s, q.s); }
  ctx.globalAlpha = 1; ctx.restore();
  for (const q of parts) if (q.leaf) { ctx.fillStyle = q.c; ctx.fillRect(q.x + Math.sin(S.t * 3 + q.vx) * 8 | 0, q.y | 0, 3, 2); }
}

function drawRoom() {
  const r = S.room, st = r.st;
  ctx.fillStyle = '#07050a'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(ROOM.ox, ROOM.oy);
  ctx.drawImage(renderRoomBg(r.theme), 0, 0);
  const list = r.things.map((t) => ({ ...t, img: SPR[t.name === 'lamp' ? (st.lit ? 'lamp_on' : 'lamp_off') : t.name === 'chest' ? (st.chest ? 'chest_open' : 'chest') : t.name] }));
  if (r.slime) list.push({ slime: true, sortY: r.slime.y });
  list.push({ cat: true, sortY: S.py });
  for (const g of r.guests) list.push({ guest: g, sortY: g.y });
  list.sort((a, b) => a.sortY - b.sortY);
  for (const t of list) {
    if (t.cat) drawCat(S.px, S.py);
    else if (t.guest) {   // NPC di dalam rumah: diam bernapas, lompat-lompat saat pesta
      const g = t.guest, img = g.n.frames[0];
      const jump = r.party ? Math.abs(Math.sin(S.t * 9 + g.x)) * 10 : Math.round(Math.sin(S.t * 2 + g.x) * 0.6);
      ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(g.x, g.y - 1, 18, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(Math.round(g.x), Math.round(g.y - img.height + 4 - jump));
      if (g.face < 0) ctx.scale(-1, 1);
      ctx.drawImage(img, -img.width / 2 - 4, 0); ctx.restore();
    } else if (t.slime && r.slime.boss) {
      const s = r.slime, img = WOLF[Math.floor(s.t * 4) % 2], shake = s.flash ? Math.sin(S.t * 80) * 3 : 0;
      ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 40, 7, 0, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.translate(Math.round(s.x + shake), Math.round(s.y - img.height + 2));
      if (S.px < s.x) ctx.scale(-1, 1);   // selalu menghadap Oyen
      ctx.drawImage(img, -img.width / 2, 0);
      if (s.flash) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = s.flash * 2; ctx.drawImage(img, -img.width / 2, 0); }
      ctx.restore();
      for (let i = 0; i < 3; i++) ctx.drawImage(i < s.hp ? PIX.heart : PIX.heartEmpty, Math.round(s.x - 24 + i * 17), Math.round(s.y - img.height - 16));
      ctx.font = `700 11px ${PX}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.strokeStyle = '#1a1020'; ctx.lineWidth = 3;
      ctx.strokeText('BOSS SERIGALA', s.x, s.y - img.height - 22); ctx.fillText('BOSS SERIGALA', s.x, s.y - img.height - 22);
    } else if (t.slime) {
      const s = r.slime, q = Math.sin(s.t * 7), img = PIX.slime;
      const sw = img.width * (1 + q * 0.08), sh = img.height * (1 - q * 0.1);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(s.x, s.y, 15, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.drawImage(img, Math.round(s.x - sw / 2), Math.round(s.y - sh), Math.round(sw), Math.round(sh));
    } else if (t.img) ctx.drawImage(t.img, t.x, t.y);
  }
  // layar TV menyala setelah dibuka
  if (st.tv && SPR.tv) { ctx.fillStyle = `rgba(120,220,255,${0.25 + 0.1 * Math.sin(S.t * 8)})`; ctx.fillRect(r.tv.x + 8, r.tv.y + 12, 32, 26); }
  for (const q of parts) { ctx.globalAlpha = q.life / q.max; ctx.fillStyle = q.c; ctx.fillRect((q.x - ROOM.ox) | 0, (q.y - ROOM.oy) | 0, q.s, q.s); }
  ctx.globalAlpha = 1;
  // cahaya
  if (!st.lit) {
    const g = ctx.createRadialGradient(S.px, S.py - 20, 16, S.px, S.py - 20, 120);
    g.addColorStop(0, 'rgba(8,6,20,0)'); g.addColorStop(1, 'rgba(8,6,20,.93)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, ROOM.w, ROOM.h);
    const f = 0.5 + 0.5 * Math.sin(S.t * 4);   // lampu berkedip menunggu dinyalakan
    ctx.fillStyle = `rgba(255,220,120,${0.25 * f})`; ctx.fillRect(r.lamp.x + 6, r.lamp.y + 2, r.lamp.w - 12, 14);
  } else {
    const g = ctx.createRadialGradient(r.lamp.x + 14, r.lamp.y + 14, 4, r.lamp.x + 14, r.lamp.y + 14, 160);
    g.addColorStop(0, 'rgba(255,210,120,.28)'); g.addColorStop(1, 'rgba(255,210,120,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, ROOM.w, ROOM.h);
  }
  // papan nama pintu samping
  const prev = r.no - 1, next = r.no + 1;
  plaque(36, SIDE.y0 - 8, prev >= 1 ? `◀ ${pad2(prev)}` : '◀ Desa', '#6b4226', '#fff', 11);
  plaque(ROOM.w - 36, SIDE.y0 - 8, next <= 15 ? `${pad2(next)} ▶` : 'Desa ▶', '#6b4226', '#fff', 11);
  for (const g of r.guests) if (Math.hypot(g.x - S.px, g.y - S.py) < 90) plaque(g.x, g.y - 58, g.n.name, '#fff6e4', '#1a1020', 11);
  const it = !S.ui && nearest();
  if (it) promptBubble(it.x, it.y - (it.label === 'Keluar' ? 26 : it.side ? 44 : 70), it.label);
  ctx.restore();
}

function draw() {
  ctx.setTransform(K, 0, 0, K, 0, 0);
  ctx.imageSmoothingEnabled = false;
  if (S.scene === 'opening') drawOpening(openingTime()); else if (S.scene === 'room') drawRoom(); else drawHub();
}

/* ---------- alur ---------- */
function startGame() {
  if (S.scene !== 'title') return;
  $('title').classList.add('hidden');
  if (window.startOpening) startOpening(); else enterVillage();   // opening.js: video pembuka ber-VO
}
function enterVillage() {
  S.scene = 'hub';
  $('title').classList.add('hidden');
  ['hud', 'quest', 'keys'].forEach((id) => $(id).classList.remove('hidden'));
  updateHud(); SFX.level();
  say([
    'Sekarang giliranmu jalan-jalan di Desa GODA!',
    'Jalan pakai W A S D. Dekati pintu rumah lalu tekan E (atau jalan ke atas) untuk masuk.',
    'Rumah pertama masih gelap, nyalakan lampunya sekali saja. Ada 3 rumah yang dijaga slime, kalahkan cukup sekali klik. Lalu nyalakan TV, dan buka peti harta buat senjata baru!',
    'Teman-teman tim Creative juga lagi jalan-jalan di desa. Dekati dan tekan E buat ngobrol!',
    'Papan di alun-alun berisi ringkasan bulan ini. Rumah ke-15 itu Balai Desember. Ayo mulai!',
  ], () => hint('Mulai dari <b>Papan Desa</b> di kiri air mancur, lalu rumah <b>01</b>. Tekan <b>T</b> untuk teleport.', 7000));
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  update(dt); draw();
  requestAnimationFrame(frame);
}

(async function init() {
  $('dlgImg').src = $('hintImg').src = $('titleCat').src = 'assets/sprites/cat_portrait.png';
  try { await document.fonts.load(`12px ${PX}`); } catch { /* offline: font cadangan */ }
  await loadSprites();
  buildHub(); buildNpcs();
  requestAnimationFrame(frame);
  window.GQ = { S, hub, P, npcs, enterRoom, exitToHub, killSlime, lightOn, openTv, openChest, showBoard,   // untuk uji
    tick: (n = 1) => { for (let i = 0; i < n; i++) update(1 / 60); draw(); } };
})();
