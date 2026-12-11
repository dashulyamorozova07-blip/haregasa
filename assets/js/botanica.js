// HAREGASA — «ботаническая гравюра»: гортензии, листья и веточки тонкой линией.
// Один и тот же «почерк» рисует орнамент на куполе (текстура) и задаёт графику интерфейса.
import * as THREE from 'three';

const TAU = Math.PI * 2;
export function rng(seed = 7) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// ---------- примитивы гравюры (рисуют в 2D-контексте, единицы — пиксели) ----------
// лист гортензии: чистый овальный контур с мягкими зубчиками, жилки не доходят до края, штриховка строго внутри
export function leaf(g, x, y, len, ang, lw, R, opt = {}) {
  const w = len * (opt.w ?? .42), n = 48, teeth = 9;
  const half = t => Math.sin(Math.PI * Math.pow(t, .8)) * (1 - .18 * t);
  g.save(); g.translate(x, y); g.rotate(ang); g.lineCap = 'round'; g.lineJoin = 'round';
  const path = () => { g.beginPath(); g.moveTo(0, 0);
    for (const side of [1, -1]) { const seq = []; for (let i = 1; i <= n; i++) { const t = i / n, ph = t * teeth, tooth = t > .12 && t < .94 ? Math.pow(.5 - .5 * Math.cos(ph * TAU), 2) * len * .009 : 0; seq.push([t * len, (half(t) * w + tooth) * side]); }
      if (side === -1) seq.reverse(); for (const p of seq) g.lineTo(p[0], p[1]); if (side === 1) g.lineTo(len, 0); }
    g.closePath(); };
  g.globalCompositeOperation = 'destination-out'; path(); g.fill(); g.globalCompositeOperation = 'source-over';
  // штриховка — внутри контура, только на теневой половине, параллельно боковым жилкам
  g.save(); path(); g.clip(); g.beginPath(); g.rect(0, 0, len, w * 1.2); g.clip();
  g.lineWidth = lw * .42; g.globalAlpha = .8; const step = Math.max(lw * 2.6, len * .035);
  for (let k = -w; k < len; k += step) { g.beginPath(); g.moveTo(k, w * 1.1); g.lineTo(k + w * .9, 0); g.stroke(); }
  g.restore();
  g.lineWidth = lw; path(); g.stroke();
  // черешок и центральная жилка
  g.beginPath(); g.moveTo(-len * .05, 0); g.quadraticCurveTo(len * .45, w * .05, len * .9, 0); g.stroke();
  g.lineWidth = lw * .62;
  for (let i = 1; i <= 6; i++) { const t = i / 7.4; for (const s of [1, -1]) { const x0 = t * len * .95, x1 = Math.min(len * .93, x0 + len * .13), ww = half(x1 / len) * w * .72 * s;
    g.beginPath(); g.moveTo(x0, 0); g.quadraticCurveTo(x0 + len * .06, ww * .5, x1, ww); g.stroke(); } }
  g.restore();
}
// цветочек гортензии: 4 округлых чашелистика и точка — без лишних штрихов
export function floret(g, x, y, r, ang, lw, R, open = 1) {
  g.save(); g.translate(x, y); g.rotate(ang); g.lineJoin = 'round';
  const pet = () => { g.beginPath(); for (let k = 0; k < 4; k++) { const a = k * TAU / 4, rr = r * open;
    const p0 = [Math.cos(a - .78) * r * .16, Math.sin(a - .78) * r * .16], p1 = [Math.cos(a + .78) * r * .16, Math.sin(a + .78) * r * .16];
    if (k === 0) g.moveTo(p0[0], p0[1]); else g.lineTo(p0[0], p0[1]);
    g.bezierCurveTo(Math.cos(a - .62) * rr * 1.15, Math.sin(a - .62) * rr * 1.15, Math.cos(a + .62) * rr * 1.15, Math.sin(a + .62) * rr * 1.15, p1[0], p1[1]); } g.closePath(); };
  g.globalCompositeOperation = 'destination-out'; pet(); g.fill(); g.globalCompositeOperation = 'source-over';
  g.lineWidth = lw; pet(); g.stroke();
  g.beginPath(); g.arc(0, 0, Math.max(lw * .8, r * .1), 0, TAU); g.fill();
  g.restore();
}
// шапка гортензии: цветочки без наложений (выборка с отталкиванием), крупные — спереди
export function hydrangea(g, cx, cy, rad, lw, R, n = 34) {
  const fl = [], minD = rad * .3;
  for (let tries = 0; fl.length < n && tries < n * 60; tries++) { const a = R() * TAU, d = Math.sqrt(R()) * rad, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d * .82, s = rad * (.24 - .06 * d / rad);
    if (fl.every(f => Math.hypot(f[0] - x, f[1] - y) > (f[3] + s) * .5)) fl.push([x, y, d / rad, s]); }
  fl.sort((p, q) => q[2] - p[2]);
  for (const [x, y, d, s] of fl) floret(g, x, y, s, R() * TAU, lw * (1 - .2 * d), R, .95);
}
// веточка: одна чистая линия, тоньше к концу, несколько почек
export function twig(g, pts, lw, R, buds = 3) {
  const P = t => { const u = 1 - t; if (pts.length === 3) return [u * u * pts[0][0] + 2 * u * t * pts[1][0] + t * t * pts[2][0], u * u * pts[0][1] + 2 * u * t * pts[1][1] + t * t * pts[2][1]];
    return [u * u * u * pts[0][0] + 3 * u * u * t * pts[1][0] + 3 * u * t * t * pts[2][0] + t * t * t * pts[3][0], u * u * u * pts[0][1] + 3 * u * u * t * pts[1][1] + 3 * u * t * t * pts[2][1] + t * t * t * pts[3][1]]; };
  g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
  const N = 40; for (let i = 0; i < N; i++) { const a = P(i / N), b = P((i + 1) / N); g.lineWidth = lw * (1.25 - .65 * i / N); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
  g.lineWidth = lw * .7;
  for (let i = 1; i <= buds; i++) { const t = i / (buds + 1), p = P(t), q = P(t + .01), a = Math.atan2(q[1] - p[1], q[0] - p[0]) + (i % 2 ? .7 : -.7), l = lw * 4.5;
    const e = [p[0] + Math.cos(a) * l, p[1] + Math.sin(a) * l]; g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(e[0], e[1]); g.stroke();
    g.beginPath(); g.ellipse(e[0] + Math.cos(a) * l * .38, e[1] + Math.sin(a) * l * .38, l * .4, l * .22, a, 0, TAU); g.stroke(); }
  g.restore();
  return P;
}

// ---------- текстура купола ----------
// одна текстура на ДВЕ секции купола (вариант и его зеркало); x — по секции, y — от центра (0) к кромке (1).
// Рисуем в «физической» полосе, затем перекладываем строки так, чтобы клин секции не искажал рисунок.
export function canopyPattern(size = 2048) {
  const PW = size / 2, Q0 = .5, BH = Math.round(PW * .95); // физическая полоса одной секции у кромки: ширина PW, высота BH ~ (1-Q0) радиуса
  const ink = '#ffffff';
  const panel = (seed, mirror) => {
    const c = document.createElement('canvas'); c.width = PW; c.height = BH; const g = c.getContext('2d'); const R = rng(seed);
    g.strokeStyle = ink; g.fillStyle = ink; g.lineJoin = 'round';
    if (mirror) { g.translate(PW, 0); g.scale(-1, 1); }
    const lw = 7.5, Y = q => (q - Q0) / (1 - Q0) * BH, X = (u, q) => PW / 2 + u * PW * q; // u: -.5..+.5 по ширине секции на радиусе q
    // кромка: двойная линия и пунктир — как подшитый край винила
    g.lineWidth = lw * 1.1; for (const q of [.968, .985]) { g.beginPath(); g.moveTo(0, Y(q)); g.lineTo(PW, Y(q)); g.stroke(); }
    g.lineWidth = lw * .8; for (let x = 6; x < PW; x += 22) { g.beginPath(); g.arc(x, Y(.952), lw * .55, 0, TAU); g.fill(); }
    // веточка, перекинутая через секцию
    twig(g, [[X(-.46, .93), Y(.93)], [X(-.15, .80), Y(.80)], [X(.18, .77), Y(.77)], [X(.44, .85), Y(.85)]], lw, R, 4);
    // шапка гортензии слева, листья справа — без наложений, чтобы рисунок читался чисто
    leaf(g, X(.02, .86), Y(.86), PW * .3, -.5, lw, R);
    leaf(g, X(.3, .905), Y(.905), PW * .2, -1.35, lw, R, { w: .4 });
    hydrangea(g, X(-.21, .815), Y(.815), PW * .235, lw, R, 28);
    for (const [u, q] of [[-.42, .93], [-.05, .94], [.16, .945], [.42, .935], [-.3, .945]]) floret(g, X(u, q), Y(q), PW * (.026 + .014 * R()), R() * TAU, lw * .8, R);
    return c;
  };
  const out = document.createElement('canvas'); out.width = size; out.height = size; const o = out.getContext('2d');
  [panel(11, false), panel(11, true)].forEach((src, k) => {
    // строка текстуры y ↔ радиус q; ширина секции на этом радиусе ∝ q → берём центральную часть физической строки
    for (let ty = Math.floor(Q0 * size); ty < size; ty++) { const q = (ty + .5) / size, sy = (q - Q0) / (1 - Q0) * BH; if (sy < 0 || sy >= BH) continue;
      const sw = PW * Math.min(1, q); o.drawImage(src, (PW - sw) / 2, sy, sw, 1, k * PW, ty, PW, 1); }
  });
  const t = new THREE.CanvasTexture(out); t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.flipY = false; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
