'use strict';
/* Opening motion GOKS Quest — 7 adegan disinkronkan ke VO Kapten Oyen (assets/audio/opening-vo.mp3, ±61,8 dtk).
   Semua gambar adalah fungsi murni dari waktu t (detik), jadi bisa juga dirender frame-per-frame ke MP4. */

const OP_END = 63.8;                       // VO selesai 61,8 + 2 dtk kartu judul
const OP_SCENES = [0, 7.6, 19.2, 27.7, 37.7, 48.5, 53.4];
const opAudio = new Audio('assets/audio/opening-vo.mp3');
opAudio.preload = 'auto';
let opStart = 0, opDone = false;

const OP_IMG = {};
[['p02', 'assets/foto/02/foto-01.jpg'], ['p04', 'assets/foto/04/foto-02.jpg'], ['p03', 'assets/foto/03/foto-03.jpg'],
  ['p08', 'assets/foto/08/foto-08.jpg'], ['p05', 'assets/foto/05/foto-04.jpg']].forEach(([k, src]) => { const i = new Image(); i.src = src; OP_IMG[k] = i; });
const MONTAGE = [
  { k: 'p02', l: 'Kampanye 11.11 · Novem Move' }, { k: 'p04', l: 'Maskot baru GOCHA' },
  { k: 'p03', l: 'Storyboard TVC GODA x Jumbo' }, { k: 'p08', l: 'Uji tangguh Garuda X' }, { k: 'p05', l: 'Riset produk ke China' },
];

function startOpening() {
  S.scene = 'opening'; opDone = false; opStart = performance.now(); _endAt = 0;
  ['hud', 'quest', 'keys', 'hint', 'roomTitle'].forEach((id) => $(id).classList.add('hidden'));
  opAudio.currentTime = 0;
  opAudio.play().catch(() => { opAudio.dataset.failed = '1'; });   // gagal autoplay → pakai jam biasa
}
function openingTime() {
  let t;
  if (opAudio.ended) t = 61.8 + (performance.now() - opEndAt()) / 1000;          // kartu penutup setelah VO
  else if (opAudio.dataset.failed) t = (performance.now() - opStart) / 1000;      // tanpa suara: jam biasa
  else t = opAudio.currentTime;
  if (t >= OP_END) setTimeout(finishOpening, 0);
  return Math.min(t, OP_END);
}
let _endAt = 0;
function opEndAt() { if (!_endAt) _endAt = performance.now(); return _endAt; }
function finishOpening() {
  if (opDone) return; opDone = true;
  opAudio.pause();
  enterVillage();
}

/* ---------- util ---------- */
const seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const outBack = (x) => { const c = 1.9; return x <= 0 ? 0 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const hsh = (i) => { const x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const lerp = (a, b, k) => a + (b - a) * k;
const rupiah = (n) => 'Rp' + Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

function txt(s, x, y, size, color = '#fff', align = 'center', alpha = 1) {
  if (alpha <= 0) return;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.font = `700 ${size}px ${PX}`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(3, size / 7); ctx.strokeStyle = '#1a1020';
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillText(s, x + size / 18 + 1, y + size / 12 + 2);
  ctx.strokeText(s, x, y); ctx.fillStyle = color; ctx.fillText(s, x, y);
  ctx.restore();
}
function pop(t, t0, dur = 0.45) { return outBack(seg(t, t0, t0 + dur)); }
function scaled(k, x, y, fn) { if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); fn(); ctx.restore(); }
function panel(x, y, w, h, alpha = 0.82) {
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.fillStyle = '#1a1020'; ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  ctx.fillStyle = '#2b1d33'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(x, y, w, 3);
  ctx.restore();
}
function oyen(x, y, dir = 0, k = 1, walkT = 0, sword = 0) {
  const img = SPR.cat; if (!img) return;
  const col = walkT ? [0, 1, 2, 1][Math.floor(walkT * 8) % 4] : 1;
  ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.scale(k, k);
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0, -1, 13, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.drawImage(img, col * CELL, dir * CELL, CELL, CELL, -CELL / 2, -CELL + 2, CELL, CELL);
  if (sword > 0) {   // tebasan
    const base = [Math.PI / 2, Math.PI, 0, -Math.PI / 2][dir];
    ctx.translate(0, -22); ctx.globalAlpha = 1 - sword * 0.7;
    ctx.strokeStyle = '#ffe14a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, 28 + sword * 8, base - 1.2 + sword * 1.6, base - 0.2 + sword * 1.6); ctx.stroke();
  }
  ctx.restore();
}
function cat(n, x, y, k = 1, face = 1, walkT = 0, hop = 0) {
  const img = n.frames[walkT ? Math.floor(walkT * 6) % 2 : 0];
  ctx.save(); ctx.translate(Math.round(x), Math.round(y - hop)); ctx.scale(k * face, k);
  ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(0, hop / k - 1, 18, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.drawImage(img, -img.width / 2 - 4, -img.height + 4);
  ctx.restore();
}
// dunia desa dilihat dari kamera (cx, cy); di atas peta = langit
function world(cx, cy) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#5fb8f5'); sky.addColorStop(1, '#bfe8ff');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 7; i++) {   // awan
    const x = ((i * 237 + opClock * 14) % 1200) - 120, y = -cy - 520 + hsh(i) * 380;
    if (y < -60 || y > H) continue;
    ctx.fillStyle = 'rgba(255,255,255,.92)';
    [[0, 0, 34], [30, -12, 28], [62, 0, 30], [30, 8, 30]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2); ctx.fill(); });
  }
  const sy = Math.max(0, cy), dy = sy - cy;
  if (H - dy > 0) ctx.drawImage(ground, cx, sy, W, H - dy, 0, dy, W, H - dy);
  ctx.save(); ctx.translate(-cx, -cy);
  for (const t of hub.things) if (t.img && t.x < cx + W && t.x + t.img.width > cx && t.y < cy + H && t.y + t.img.height > cy) ctx.drawImage(t.img, t.x, t.y);
  ctx.restore();
}
function dim(a, col = '20,10,30') { ctx.fillStyle = `rgba(${col},${a})`; ctx.fillRect(0, 0, W, H); }
function sparkle(x, y, s, a) { ctx.globalAlpha = a; ctx.fillStyle = '#fff6c0'; ctx.fillRect(x - s, y - 1, s * 2, 2); ctx.fillRect(x - 1, y - s, 2, s * 2); ctx.globalAlpha = 1; }
function coinAt(x, y, k = 2) { ctx.drawImage(PIX.coin, Math.round(x - 6 * k), Math.round(y - 6 * k), 12 * k, 12 * k); }
function scooter(x, y, c = '#ff8a1f') {   // ikon motor listrik mini
  ctx.fillStyle = '#1a1020'; ctx.beginPath(); ctx.arc(x - 9, y, 5, 0, 7); ctx.arc(x + 9, y, 5, 0, 7); ctx.fill();
  ctx.fillStyle = '#ddd'; ctx.fillRect(x - 10, y - 1, 2, 2); ctx.fillRect(x + 8, y - 1, 2, 2);
  ctx.fillStyle = c; ctx.fillRect(x - 10, y - 8, 16, 5); ctx.fillRect(x + 4, y - 15, 4, 10);
  ctx.fillStyle = '#1a1020'; ctx.fillRect(x - 6, y - 11, 9, 3); ctx.fillRect(x + 2, y - 17, 8, 2);
}

/* ---------- adegan ---------- */
let opClock = 0;
function drawOpening(t) {
  opClock = t;
  ctx.imageSmoothingEnabled = false;
  if (t < 7.6) sc1(t); else if (t < 19.2) sc2(t); else if (t < 27.7) sc3(t); else if (t < 37.7) sc4(t);
  else if (t < 48.5) sc5(t); else if (t < 53.4) sc6(t); else if (t < 61.9) sc7(t); else card(t);
  // transisi: kedipan hitam singkat di tiap pergantian adegan
  for (const s of OP_SCENES.slice(1)) { const d = Math.abs(t - s); if (d < 0.18) dim(1 - d / 0.18, '0,0,0'); }
  if (t < 61.9) txt('Enter = lewati', W - 70, H - 14, 11, 'rgba(255,255,255,.7)', 'center', 0.8);
}

// 1 · Desa dari langit, Oyen mendarat, judul
function sc1(t) {
  const cy = lerp(-640, 330, ease(seg(t, 0, 3))), cx = 470;
  world(cx, cy);
  for (const n of npcs) cat(n, n.home[0] - cx, n.home[1] - cy, 1, n.home[0] % 2 ? 1 : -1, 0, Math.abs(Math.sin(t * 3 + n.home[0])) * 2);
  const land = 3.0, ox = 950 - cx, oyFloor = 640 - cy;
  if (t > 2.3) {
    const k = seg(t, 2.3, land), y = t < land ? lerp(-60, oyFloor, k * k) : oyFloor;
    const sq = t > land && t < land + 0.25 ? 1 - Math.sin(seg(t, land, land + 0.25) * Math.PI) * 0.25 : 1;
    ctx.save(); ctx.translate(ox, y); ctx.scale(1.5 * (2 - sq), 1.5 * sq); ctx.translate(-ox, -y);   // squash saat mendarat
    oyen(ox, y, 0, 1, 0, t > 4.3 && t < 4.75 ? seg(t, 4.3, 4.75) : 0); ctx.restore();
    if (t > land && t < land + 0.8) {   // debu
      const k2 = seg(t, land, land + 0.8);
      ctx.fillStyle = `rgba(240,225,190,${1 - k2})`;
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ctx.fillRect(ox + Math.cos(a) * 40 * k2 - 3, oyFloor + Math.sin(a) * 10 * k2 - 3, 6, 6); }
    }
  }
  scaled(pop(t, 1.0, 0.6), W / 2, 112, () => txt('GOKS QUEST', 0, 0, 66, '#ffcf4a'));
  txt('Laporan Creative Marketing · November 2026', W / 2, 168, 20, '#fff', 'center', seg(t, 1.6, 2.2));
  if (t > 4.3) for (let i = 0; i < 6; i++) sparkle(ox - 40 + hsh(i) * 80, oyFloor - 110 + hsh(i + 9) * 50, 4 + 3 * Math.sin(t * 9 + i), 0.9);
}

// 2 · Omzet Rp331 jt, 166%, naik 77%
function sc2(t) {
  world(470, 330); dim(0.78);
  oyen(150, 500, 2, 2.2, 0, t > 16.55 && t < 17 ? seg(t, 16.55, 17) : 0);
  if (t < 9.1) { panel(210, 300, 120, 44); txt('Psst...', 270, 322, 22, '#fff6e4'); }
  txt('OMZET MARKETPLACE NOVEMBER', 600, 92, 22, '#ffd9a0', 'center', seg(t, 8.8, 9.3));
  const v = 331260842 * ease(seg(t, 9.1, 12.4));
  if (t > 9.1) scaled(t < 12.4 ? 1 : pop(t, 12.4, 0.35) * 0.08 + 1, 600, 150, () => txt(rupiah(v), 0, 0, 54, '#ffcf4a'));
  // hujan koin ke peti
  if (t > 9.1 && t < 14) for (let i = 0; i < 46; i++) {
    const s0 = 9.1 + hsh(i) * 3.6, y = (t - s0) * 430 - 20, x = 380 + hsh(i + 50) * 440;
    if (y > -20 && y < 470) coinAt(x + Math.sin(t * 5 + i) * 6, y, 2);
  }
  if (SPR.chest_open && t < 14) ctx.drawImage(SPR.chest_open, 556, 430, 88, 94);
  // bar target 166%
  if (t > 13.5) {
    const bx = 340, bw = 540, by = 250, tgt = bx + bw * (100 / 166), k = ease(seg(t, 13.7, 15.3)), fw = bw * k;
    panel(bx - 6, by - 6, bw + 12, 46, 0.9);
    ctx.fillStyle = bx + fw > tgt ? '#ffb02e' : '#ff7a1a'; ctx.fillRect(bx, by, fw, 34);
    ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(bx, by, fw, 6);
    ctx.fillStyle = '#fff'; ctx.fillRect(tgt - 1, by - 16, 3, 66);
    txt('TARGET Rp200 jt', tgt, by - 26, 14, '#fff');
    scaled(pop(t, 15.2), bx + bw - 60, by + 92, () => txt('166%', 0, 0, 52, '#7dff8a'));
    txt('dari target', bx + bw - 60, by + 130, 15, '#fff', 'center', seg(t, 15.3, 15.6));
    // kembang api
    if (t > 15.2) for (let f = 0; f < 3; f++) {
      const t0 = 15.2 + f * 0.45, k2 = seg(t, t0, t0 + 1.1); if (k2 <= 0 || k2 >= 1) continue;
      const fx = 420 + f * 190, fy = 120 + (f % 2) * 50;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        ctx.fillStyle = ['#ffcf4a', '#ff7a1a', '#7dff8a', '#fff'][i % 4]; ctx.globalAlpha = 1 - k2;
        ctx.fillRect(fx + Math.cos(a) * 70 * ease(k2) - 2, fy + Math.sin(a) * 70 * ease(k2) + k2 * k2 * 30 - 2, 4, 4);
      }
      ctx.globalAlpha = 1;
    }
  }
  if (t > 16.55) {   // stempel naik 77%
    const k = seg(t, 16.55, 16.85), s = lerp(2.6, 1, ease(k));
    ctx.save(); ctx.translate(480, 440); ctx.rotate(-0.08); ctx.scale(s, s); ctx.globalAlpha = k;
    ctx.fillStyle = '#1a1020'; ctx.fillRect(-176, -30, 352, 60); ctx.fillStyle = '#2e9d4a'; ctx.fillRect(-172, -26, 344, 52);
    ctx.restore(); ctx.save(); ctx.translate(480, 440); ctx.rotate(-0.08); ctx.scale(s, s);
    txt('▲ 77% vs OKTOBER', 0, 0, 30, '#fff', 'center', k); ctx.restore();
  }
}

// 3 · 28 unit, 135 sparepart, respons chat 88%
function sc3(t) {
  world(300, 180); dim(0.8);
  panel(60, 60, 400, 220); panel(500, 60, 400, 220);
  txt(`${Math.round(28 * ease(seg(t, 19.4, 21.2)))} UNIT`, 260, 100, 38, '#ffcf4a', 'center', seg(t, 19.3, 19.6));
  for (let i = 0; i < 28; i++) {
    const a = 19.5 + i * 0.065; if (t < a) continue;
    const k = outBack(seg(t, a, a + 0.3)), x = 100 + (i % 7) * 52, y = 165 + Math.floor(i / 7) * 30;
    scaled(k, x, y, () => scooter(0, 0, ['#ff8a1f', '#3d8fd6', '#ffcf4a', '#e2364a'][i % 4]));
  }
  txt(`${Math.round(135 * ease(seg(t, 20.2, 22.6)))} SPAREPART`, 700, 100, 38, '#ffcf4a', 'center', seg(t, 20.1, 20.4));
  const crates = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [0.5, 1], [1.5, 1], [2.5, 1], [3.5, 1], [1, 2], [2, 2], [3, 2], [1.5, 3], [2.5, 3], [2, 4]];
  crates.forEach(([cx, cy], i) => {
    const a = 20.3 + i * 0.14; if (t < a || !SPR.crate) return;
    const fall = 1 - ease(seg(t, a, a + 0.35)), x = 590 + cx * 44, y = 238 - cy * 34 - fall * 160;
    ctx.drawImage(SPR.crate, x, y - 38, 40, 44);
  });
  if (t > 23.6) {
    panel(140, 320, 680, 170, 0.9 * seg(t, 23.6, 23.9));
    txt('RESPONS CHAT PELANGGAN', 480, 352, 22, '#ffd9a0', 'center', seg(t, 23.7, 24));
    const k = ease(seg(t, 24.2, 26)), pct = lerp(80, 88, k);
    ctx.fillStyle = '#1a1020'; ctx.fillRect(196, 384, 568, 38);
    ctx.fillStyle = '#4caf50'; ctx.fillRect(200, 388, 560 * pct / 100, 30);
    txt(`${pct.toFixed(0)}%`, 200 + 560 * pct / 100 - 36, 404, 20, '#fff');
    txt('80% → 88%', 330, 455, 20, '#fff', 'center', seg(t, 25.8, 26.1));
    scaled(pop(t, 25.6), 650, 455, () => txt('Shopee 4.9 ★', 0, 0, 24, '#ffcf4a'));
    // gelembung chat
    for (let i = 0; i < 3; i++) {
      const a = 24 + i * 0.5, k2 = seg(t, a, a + 0.3); if (!k2) continue;
      scaled(outBack(k2), 830 + (i % 2) * 40, 300 - i * 34, () => {
        ctx.fillStyle = '#1a1020'; ctx.fillRect(-26, -14, 52, 28); ctx.fillStyle = '#fff6e4'; ctx.fillRect(-24, -12, 48, 24);
        ctx.fillStyle = '#1a1020'; [-10, 0, 10].forEach((d) => ctx.fillRect(d - 2, -2, 4, 4));
      });
    }
  }
}

// 4 · Peta desa: 14 rumah menyala, 73/78 task, 544 harian
function sc4(t) {
  ctx.fillStyle = '#1b2a1b'; ctx.fillRect(0, 0, W, H);
  // peta di tengah, lalu geser ke kiri saat panel angka muncul di kanan
  const s = Math.min((W - 40) / WORLD.w, (H - 20) / WORLD.h), ox = lerp((W - WORLD.w * s) / 2, 24, ease(seg(t, 30.8, 31.4))), oy = 10;
  ctx.save(); ctx.translate(ox, oy); ctx.scale(s, s); ctx.imageSmoothingEnabled = true;
  ctx.drawImage(ground, 0, 0);
  for (const th of hub.things) if (th.img) ctx.drawImage(th.img, th.x, th.y);
  ctx.restore(); ctx.imageSmoothingEnabled = false;
  dim(0.25 + 0.2 * seg(t, 31, 31.5));
  for (const d of hub.doors) {
    if (d.no > 14) continue;
    const a = 27.95 + (d.no - 1) * 0.21, k = seg(t, a, a + 0.3); if (!k) continue;
    const x = ox + d.x * s, y = oy + (d.y - 80) * s;
    const g = ctx.createRadialGradient(x, y, 2, x, y, 34); g.addColorStop(0, `rgba(255,214,90,${0.75 * k})`); g.addColorStop(1, 'rgba(255,214,90,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 34, y - 34, 68, 68);
    scaled(outBack(k), x, y - 4, () => plaque(0, 8, '✔ ' + pad2(d.no), '#2e7d32', '#fff', 11));
  }
  scaled(pop(t, 27.9), ox + WORLD.w * s / 2, 44, () => txt('14 RUMAH PROJECT', 0, 0, 34, '#ffcf4a'));
  if (t > 31.2) {
    const px = 650, a0 = seg(t, 31.2, 31.5);
    panel(px, 70, 290, 400, 0.92 * a0);
    const k = ease(seg(t, 31.3, 33.4));
    txt('TASK PROJECT', px + 145, 108, 20, '#ffd9a0', 'center', a0);
    txt(`${Math.round(73 * k)}/78`, px + 145, 160, 50, '#fff', 'center', a0);
    ctx.fillStyle = '#1a1020'; ctx.fillRect(px + 24, 198, 242, 22); ctx.fillStyle = '#4caf50'; ctx.fillRect(px + 27, 201, 236 * (73 / 78) * k, 16);
    const h = Math.round(544 * ease(seg(t, 34, 36.6)));
    txt('TASK HARIAN', px + 145, 276, 20, '#ffd9a0', 'center', seg(t, 33.8, 34));
    txt(`+${h}`, px + 145, 334, 56, '#7dff8a', 'center', seg(t, 33.8, 34));
    txt('selesai 544 / 546', px + 145, 386, 16, '#fff', 'center', seg(t, 36.4, 36.8));
    for (let i = 0; i < 14; i++) {   // centang beterbangan
      const a = 34 + hsh(i + 3) * 2.6, k2 = seg(t, a, a + 0.9); if (!k2 || k2 >= 1) continue;
      txt('✔', px + 30 + hsh(i) * 230, 450 - k2 * 110, 18, '#7dff8a', 'center', 1 - k2);
    }
  }
}

// 5 · Montase TV: 11.11 → GOCHA → TVC → Garuda X → China
function sc5(t) {
  const th = THEMES[0];
  ctx.fillStyle = th.wall; ctx.fillRect(0, 0, W, H);
  for (let x = 0; x < W; x += 24) { ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(x, 0, 2, H); }
  ctx.fillStyle = th.floor[0]; ctx.fillRect(0, 440, W, 100); ctx.fillStyle = th.trim; ctx.fillRect(0, 432, W, 10);
  const d = (48.4 - 37.8) / MONTAGE.length, i = clamp(Math.floor((t - 37.8) / d), 0, MONTAGE.length - 1), lt = t - 37.8 - i * d;
  const tx = 150, ty = 40, tw = 560, th2 = 360;
  ctx.fillStyle = '#1a1020'; ctx.fillRect(tx - 6, ty - 6, tw + 12, th2 + 12);
  ctx.fillStyle = '#6b4226'; ctx.fillRect(tx, ty, tw, th2); ctx.fillStyle = '#4a2c18'; ctx.fillRect(tx, ty + th2 - 30, tw, 30);
  const sx = tx + 18, sy = ty + 16, sw = tw - 36, sh = th2 - 58;
  ctx.fillStyle = '#000'; ctx.fillRect(sx, sy, sw, sh);
  const m = MONTAGE[i], img = OP_IMG[m.k], slide = (1 - ease(seg(lt, 0, 0.3))) * sw;
  ctx.save(); ctx.beginPath(); ctx.rect(sx, sy, sw, sh); ctx.clip();
  if (img && img.complete && img.naturalWidth) {
    const k = Math.min(sw / img.naturalWidth, sh / img.naturalHeight), w = img.naturalWidth * k, h = img.naturalHeight * k;
    ctx.imageSmoothingEnabled = true; ctx.drawImage(img, sx + (sw - w) / 2 + slide, sy + (sh - h) / 2, w, h); ctx.imageSmoothingEnabled = false;
  }
  if (lt < 0.14) for (let n = 0; n < 900; n++) { ctx.fillStyle = hsh(n + i * 999 + Math.floor(t * 30)) > 0.5 ? '#ddd' : '#222'; ctx.fillRect(sx + hsh(n * 3 + i) * sw, sy + hsh(n * 7 + i) * sh, 4, 3); }
  ctx.fillStyle = 'rgba(0,0,0,.12)'; for (let y = sy; y < sy + sh; y += 4) ctx.fillRect(sx, y, sw, 1);
  ctx.restore();
  ctx.fillStyle = '#ff3b3b'; ctx.fillRect(tx + tw - 40, ty + th2 - 20, 8, 8);
  scaled(pop(t, 37.8 + i * d, 0.35), tx + tw / 2, 470, () => txt(m.l, 0, 0, 26, '#ffcf4a'));
  txt(`${i + 1}/${MONTAGE.length}`, tx + tw - 24, ty + 26, 14, '#fff');
  oyen(830, 430, 1, 2.4, 0, lt > 0.1 && lt < 0.5 ? seg(lt, 0.1, 0.5) : 0);
}

// 6 · Tim berjalan masuk, Felin bergabung
function sc6(t) {
  world(470, 330); dim(0.35);
  const felin = npcs.find((n) => n.name === 'Felin'), others = npcs.filter((n) => n !== felin);
  others.forEach((n, i) => {
    const a = 48.5 + i * 0.1, k = ease(seg(t, a, a + 1.3)), x = lerp(-80, 140 + i * 98, k);
    cat(n, x, 360, 1.3, 1, k < 1 ? t : 0, k >= 1 ? Math.abs(Math.sin(t * 6 + i)) * 4 : 0);
    if (k >= 1) txt(n.name, x, 268, 12, '#fff6e4');
  });
  if (felin && t > 50.2) {
    const k = ease(seg(t, 50.2, 51.2)), x = lerp(W + 80, W / 2, k);
    cat(felin, x, 500, 1.9, -1, k < 1 ? t : 0, k >= 1 ? Math.abs(Math.sin(t * 7)) * 8 : 0);
    if (k >= 1) {
      for (let i = 0; i < 8; i++) sparkle(x - 70 + hsh(i) * 140, 400 + hsh(i + 4) * 70, 4 + 3 * Math.sin(t * 10 + i), 0.9);
      scaled(pop(t, 51.2), x + 70, 392, () => { ctx.fillStyle = '#1a1020'; ctx.fillRect(-36, -16, 72, 32); ctx.fillStyle = '#e2364a'; ctx.fillRect(-33, -13, 66, 26); txt('NEW!', 0, 0, 18, '#fff'); });
    }
  }
  scaled(pop(t, 50.4), W / 2, 60, () => txt('WELCOME, FELIN!', 0, 0, 40, '#ffcf4a'));
  txt('Content Creator · bergabung 17 November', W / 2, 106, 18, '#fff', 'center', seg(t, 50.8, 51.2));
}

// 7 · Senja, Boss Serigala muncul, rencana Desember, Oyen siap
let wolfSil = null;
function sc7(t) {
  const house = hub.doors.find((d) => d.no === 15), cx = house.x - 480, cy = house.y - 330;
  world(cx, cy);
  const dusk = seg(t, 53.4, 55);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `rgba(80,30,110,${0.75 * dusk})`); g.addColorStop(0.6, `rgba(230,110,60,${0.45 * dusk})`); g.addColorStop(1, `rgba(20,10,30,${0.5 * dusk})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  if (!wolfSil) {   // siluet hitam dari sprite serigala
    wolfSil = document.createElement('canvas'); wolfSil.width = WOLF[0].width; wolfSil.height = WOLF[0].height;
    const w = wolfSil.getContext('2d'); w.drawImage(WOLF[0], 0, 0); w.globalCompositeOperation = 'source-in'; w.fillStyle = '#120818'; w.fillRect(0, 0, wolfSil.width, wolfSil.height);
  }
  if (t > 53.6) {   // siluet serigala muncul dari balik Balai Desember
    const rise = ease(seg(t, 53.6, 54.6)), k = 2, wx = W / 2 + 10, wy = 240 + (1 - rise) * 120;
    ctx.save(); ctx.globalAlpha = 0.95 * rise; ctx.translate(wx, wy); ctx.scale(-k, k);
    ctx.drawImage(wolfSil, -wolfSil.width / 2, -wolfSil.height);
    const glow = 0.6 + 0.4 * Math.sin(t * 6);
    ctx.fillStyle = `rgba(255,46,46,${0.4 * glow})`; ctx.fillRect(-wolfSil.width / 2 + 68, -wolfSil.height + 22, 14, 10);
    ctx.fillStyle = '#ff2e2e'; ctx.fillRect(-wolfSil.width / 2 + 72, -wolfSil.height + 26, 6, 4);   // mata merah
    ctx.restore();
    const hs = hub.things.find((x) => x.house === 15);   // rumah digambar ulang di depan siluet
    if (hs && hs.img) {   // diwarnai senja hanya di piksel rumahnya
      const tmp = document.createElement('canvas'); tmp.width = hs.img.width; tmp.height = hs.img.height;
      const tg = tmp.getContext('2d'); tg.drawImage(hs.img, 0, 0);
      tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = `rgba(170,80,90,${0.42 * dusk})`; tg.fillRect(0, 0, tmp.width, tmp.height);
      ctx.drawImage(tmp, hs.x - cx, hs.y - cy);
    }
  }
  const items = [['Shooting TVC GODA x Jumbo', 54.6], ['Godasantara Ep.4 · ±15 Des', 55.9], ['Photoshoot Atta', 57.2]];
  scaled(pop(t, 53.5), 190, 70, () => txt('NEXT: DESEMBER', 0, 0, 30, '#ffcf4a'));
  items.forEach(([s, a], i) => scaled(pop(t, a, 0.4), 190, 130 + i * 50, () => plaque(0, 16, s, '#fff6e4', '#1a1020', 16)));
  if (t > 59.1) {
    const k = ease(seg(t, 59.1, 59.7)), y = lerp(H + 120, 500, k);
    oyen(W / 2 - 160, y, 3, 2.6, 0, t > 60 && t < 60.5 ? seg(t, 60, 60.5) : 0);
    if (t > 60 && t < 60.4) dim(1 - seg(t, 60, 60.4), '255,255,255');
    scaled(pop(t, 59.4), W / 2 + 120, 470, () => txt('AYO MASUK!', 0, 0, 34, '#fff'));
  }
}

// kartu penutup
function card(t) {
  ctx.fillStyle = '#0c0910'; ctx.fillRect(0, 0, W, H);
  oyen(W / 2, 300, 0, 3, 0);
  scaled(pop(t, 61.9, 0.5), W / 2, 100, () => txt('GOKS QUEST', 0, 0, 70, '#ffcf4a'));
  txt('Laporan Creative Marketing · November 2026', W / 2, 360, 20, '#fff', 'center', seg(t, 62.2, 62.6));
  if (Math.floor(t * 2) % 2 === 0) txt('Tekan Enter untuk masuk desa', W / 2, 440, 22, '#fff', 'center', seg(t, 62.5, 62.8));
}

window.startOpening = startOpening;
window.GQ_OPENING = { drawOpening, OP_END, opAudio };
