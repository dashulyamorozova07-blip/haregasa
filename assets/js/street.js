import { Plates } from './plates.js';
import { World3D } from './world3d.js';
// Трёхмерная дождливая улица Токио — фон всего лендинга.
// Камера идёт по улице вместе со скроллом: у каждого экрана своё место и своё время суток.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/BufferGeometryUtils.js';

const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const C = h => new THREE.Color(h);
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
function glowTex() {
  return canvasTex(128, 128, (g, w) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.18, 'rgba(255,255,255,.55)'); r.addColorStop(.5, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, w); });
}
function streakTex() {
  return canvasTex(64, 256, (g, w, h) => { const r = g.createLinearGradient(0, 0, 0, h); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(.15, 'rgba(255,255,255,.9)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); const s = g.createLinearGradient(0, 0, w, 0); s.addColorStop(0, 'rgba(0,0,0,1)'); s.addColorStop(.5, 'rgba(0,0,0,0)'); s.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = s; g.fillRect(0, 0, w, h); });
}

// настроение каждого экрана: место на улице, время суток, фокус
const LOOKS = {
  hero:    { pos: [0.4, 1.25, 10],   tgt: [-0.2, 2.6, -40],  fov: 42, sky0: '#9fb7b0', sky1: '#5d7c76', fog: '#7e9893', fogD: .042, hemi: 1.3, sun: .35, win: .35, lamp: .8, vm: .6, blur: 0,   expo: 1.25, a: .95 },
  weather: { pos: [-1.6, 1.0, -12],  tgt: [1.2, 2.3, -60],   fov: 38, sky0: '#86a6a0', sky1: '#4b6b66', fog: '#6b8984', fogD: .040, hemi: 1.0,  sun: .2,  win: .6,  lamp: 1.1, vm: .8, blur: 3.5, expo: .85, a: .85 },
  anatomy: { pos: [1.4, 1.7, -30],   tgt: [-1.2, 2.2, -80],  fov: 40, sky0: '#22383b', sky1: '#0f1d1f', fog: '#1d3134', fogD: .045, hemi: .35, sun: 0,   win: 1.1, lamp: 1.8, vm: 1.2, blur: 6,  expo: .7,  a: .75 },
  calib:   { pos: [-1.1, 1.45, -47], tgt: [2.6, 1.9, -64],   fov: 40, sky0: '#3e5f85', sky1: '#1c3150', fog: '#2f4a66', fogD: .035, hemi: .6,  sun: 0,   win: 1.3, lamp: 1.6, vm: 1.0, blur: 2.5, expo: .9, a: .9 },
  autonomy:{ pos: [-0.6, 1.35, -74],  tgt: [3.2, 1.0, -82],   fov: 38, sky0: '#1b2a3c', sky1: '#0a121c', fog: '#16222f', fogD: .04,  hemi: .28, sun: 0,   win: 1.5, lamp: 1.6, vm: 2.2, blur: 2.5, expo: .85, a: .9 },
  memo:    { pos: [1.2, 1.45, -106], tgt: [5.5, 2.6, -115],  fov: 40, sky0: '#5f7d7a', sky1: '#304a49', fog: '#4b6664', fogD: .038, hemi: .8,  sun: .1,  win: .8,  lamp: 1.2, vm: .8, blur: 4,   expo: .8,  a: .8 },
  feel:    { pos: [0.2, 1.5, -126],  tgt: [-0.4, 2.0, -175], fov: 40, sky0: '#7b8f95', sky1: '#3a4f5a', fog: '#5d7176', fogD: .034, hemi: .8,  sun: .2,  win: 1.0, lamp: 1.4, vm: 1.0, blur: 3,   expo: .85, a: .85 },
  c07:     { pos: [0.2, 1.5, -126],  tgt: [-0.4, 2.0, -175], fov: 40, sky0: '#6e7f8c', sky1: '#2f4150', fog: '#53666f', fogD: .036, hemi: .7,  sun: .15, win: 1.1, lamp: 1.6, vm: 1.0, blur: 3.5, expo: .8, a: .8 },
};

export class Street {
  constructor({ mobile = false } = {}) {
    // процедурная 3D-улица — только запасной вариант, если не загрузились кадры Blender; строим её лениво (экономит память и WebGL-контекст на телефоне)
    this.ok = true; this.mobile = mobile; this.sx = 0; this.sy = 0; this.cur = null;
  }
  init3D() {
    if (this.renderer !== undefined) return !!this.renderer;
    const cv = this.canvas = document.createElement('canvas');
    let r; try { r = this.renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); } catch (e) { this.renderer = null; return false; }
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    const sc = this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(42, 16 / 9, .1, 400);
    sc.fog = new THREE.FogExp2(0x7e9893, .03);
    this.hemi = new THREE.HemisphereLight(0xbfd6d0, 0x243530, 1.1); sc.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0d8, .3); this.sun.position.set(-20, 40, 10); sc.add(this.sun);
    this.glowT = glowTex(); this.streakT = streakTex();
    this.lampMats = []; this.winMats = []; this.vmMats = []; this.glows = [];
    this.build();
    return true;
  }

  // ---------- материалы ----------
  mats() {
    const M = this.M = {};
    M.road = new THREE.MeshStandardMaterial({ color: 0x56645f, roughness: .2, metalness: .25, envMapIntensity: 1.6, map: canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#3a4444'; g.fillRect(0, 0, w, h); const R = rng(7); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${R() < .5 ? 0 : 255},${R() < .5 ? 0 : 255},${R() < .5 ? 0 : 255},${.03 + R() * .05})`; g.fillRect(R() * w, R() * h, 2, 2); } }, [3, 40]) });
    M.line = new THREE.MeshStandardMaterial({ color: 0xd9dcd2, roughness: .4 });
    M.curb = new THREE.MeshStandardMaterial({ color: 0x6f7774, roughness: .8 });
    M.wall = [0xd8d2c4, 0xc9c3b4, 0xb9c0b6, 0xd2cbbd, 0xaeb5ad, 0xc4b9a6].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .9 }));
    M.roof = [0x2d3539, 0x3a3f44, 0x283034, 0x4a3b35].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .55, metalness: .2 }));
    M.dark = new THREE.MeshStandardMaterial({ color: 0x1a1f1f, roughness: .7 });
    M.frame = new THREE.MeshStandardMaterial({ color: 0x5b5f5c, roughness: .5, metalness: .5 });
    M.block = new THREE.MeshStandardMaterial({ color: 0x9a9f98, roughness: .95, map: canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#a6aaa2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7c8079'; g.lineWidth = 3; for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (y / 32) % 2 ? 32 : 0; x <= w; x += 64) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke(); } } g.fillStyle = '#3f4440'; for (let x = 16; x < w; x += 64) { g.beginPath(); g.arc(x + 16, 80, 9, 0, 7); g.fill(); } }, [1, 1]) });
    M.pole = new THREE.MeshStandardMaterial({ color: 0x777b76, roughness: .85 });
    M.wire = new THREE.MeshBasicMaterial({ color: 0x1b2122 });
    M.leaf = [0x2f4d36, 0x3c5c3c, 0x27402d, 0x4a6a45].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .85, flatShading: true }));
    M.trunk = new THREE.MeshStandardMaterial({ color: 0x3b3128, roughness: .9 });
    M.hyd = [0x8d78c9, 0x7b8fd6, 0xa27cc2, 0x6f9bd0, 0xb98cc8].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: .7, flatShading: true }));
    M.torii = new THREE.MeshStandardMaterial({ color: 0xc4422a, roughness: .55 });
    M.toriiDark = new THREE.MeshStandardMaterial({ color: 0x1e1a18, roughness: .6 });
    M.stone = new THREE.MeshStandardMaterial({ color: 0x8b8e86, roughness: .95, flatShading: true });
    M.orange = new THREE.MeshStandardMaterial({ color: 0xe0782f, roughness: .5 });
    M.mirror = new THREE.MeshStandardMaterial({ color: 0xdfe6e6, roughness: .05, metalness: 1 });
    M.white = new THREE.MeshStandardMaterial({ color: 0xe9ebe6, roughness: .5 });
    M.red = new THREE.MeshStandardMaterial({ color: 0xb8352f, roughness: .45 });
    M.blue = new THREE.MeshStandardMaterial({ color: 0x2c5fa3, roughness: .45 });
  }
  winMat(lit) {
    const m = new THREE.MeshStandardMaterial({ color: lit ? 0x2a2a22 : 0x1b2426, roughness: .15, metalness: .3, emissive: lit ? C('#ffd79a') : C('#2b3d40'), emissiveIntensity: lit ? 1 : .2 });
    m.userData.lit = lit; this.winMats.push(m); return m;
  }
  glow(pos, color, size, kind = 'lamp', streak = true) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowT, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    sp.position.copy(pos); sp.scale.setScalar(size); sp.userData = { kind, base: size }; this.scene.add(sp); this.glows.push(sp);
    if (streak) { // отражение света на мокром асфальте — вытянутый блик
      const m = new THREE.Mesh(new THREE.PlaneGeometry(.4 * size, (kind === 'vm' ? 2.2 : 6) * size), new THREE.MeshBasicMaterial({ map: this.streakT, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .55, fog: true }));
      m.rotation.x = -Math.PI / 2; m.position.set(pos.x * .92, .015, pos.z + (kind === 'vm' ? 1.1 : 2.8) * size); m.userData = { kind, streak: true }; this.scene.add(m); this.glows.push(m);
    }
  }

  // ---------- постройки ----------
  house(x, z, side, R, opts = {}) {
    const g = new THREE.Group(); const w = opts.w ?? 6 + R() * 3, d = opts.d ?? 6 + R() * 3, h = opts.h ?? (R() < .55 ? 5.6 : 3.1), wall = this.M.wall[Math.floor(R() * 6)], roof = this.M.roof[Math.floor(R() * 4)];
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wall); body.position.y = h / 2; g.add(body);
    // двускатная крыша со свесами
    const rh = 1.1 + R() * .5, ov = .45; const sh = new THREE.Shape([new THREE.Vector2(-w / 2 - ov, 0), new THREE.Vector2(w / 2 + ov, 0), new THREE.Vector2(0, rh)]);
    const rf = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: d + ov * 2, bevelEnabled: false }), roof); rf.position.set(0, h, -d / 2 - ov); g.add(rf);
    // карниз второго этажа
    if (h > 4) { const e = new THREE.Mesh(new THREE.BoxGeometry(w + .6, .12, .7), roof); e.position.set(0, 2.9, d / 2 + .3); g.add(e); }
    // окна на фасаде к улице
    const floors = h > 4 ? 2 : 1;
    for (let f = 0; f < floors; f++) for (let i = 0; i < 2; i++) {
      if (R() < .25) continue; const lit = R() < .45; const ww = 1.2 + R() * .6, wh = f ? 1.1 : 1.3;
      const win = new THREE.Mesh(new THREE.PlaneGeometry(ww, wh), this.winMat(lit)); win.position.set((i ? 1 : -1) * w * .24, 1.5 + f * 2.7, d / 2 + .02); g.add(win);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(ww + .12, .08, .12), this.M.frame); fr.position.set(win.position.x, win.position.y - wh / 2 - .04, d / 2 + .05); g.add(fr);
      const mid = new THREE.Mesh(new THREE.BoxGeometry(.05, wh, .05), this.M.frame); mid.position.set(win.position.x, win.position.y, d / 2 + .04); g.add(mid);
    }
    // наружный блок кондиционера и водосток
    if (R() < .6) { const ac = new THREE.Mesh(new THREE.BoxGeometry(.8, .55, .3), this.M.white); ac.position.set(w * .38, h > 4 ? 3.4 : .4, d / 2 + .2); g.add(ac); }
    const gp = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, h, 6), this.M.frame); gp.position.set(-w / 2 + .1, h / 2, d / 2 + .1); g.add(gp);
    g.position.set(x, 0, z); g.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2; this.scene.add(g);
    return g;
  }
  fence(x, z0, z1) {
    const len = Math.abs(z1 - z0); const m = this.M.block.clone(); m.map = this.M.block.map.clone(); m.map.needsUpdate = true; m.map.wrapS = THREE.RepeatWrapping; m.map.repeat.set(len / 2.2, 1);
    const f = new THREE.Mesh(new THREE.BoxGeometry(.18, 1.3, len), m); f.position.set(x, .65, (z0 + z1) / 2); this.scene.add(f);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(.24, .06, len), this.M.curb); cap.position.set(x, 1.33, (z0 + z1) / 2); this.scene.add(cap);
  }
  pole(x, z, lamp) {
    const g = new THREE.Group(); const p = new THREE.Mesh(new THREE.CylinderGeometry(.12, .16, 9.5, 10), this.M.pole); p.position.y = 4.75; g.add(p);
    for (const y of [8.3, 7.6]) { const a = new THREE.Mesh(new THREE.BoxGeometry(1.8, .1, .1), this.M.frame); a.position.y = y; g.add(a); for (const s of [-.75, 0, .75]) { const ins = new THREE.Mesh(new THREE.CylinderGeometry(.04, .05, .14, 6), this.M.white); ins.position.set(s, y + .1, 0); g.add(ins); } }
    if (Math.random() < 2) { const tr = new THREE.Mesh(new THREE.CylinderGeometry(.28, .28, .8, 10), this.M.pole); tr.position.set(.38 * Math.sign(-x), 6.6, 0); g.add(tr); }
    for (const y of [2.2, 2.9]) { const band = new THREE.Mesh(new THREE.CylinderGeometry(.165, .165, .25, 10), y < 2.5 ? this.M.orange : this.M.dark); band.position.y = y; g.add(band); }
    g.position.set(x, 0, z); this.scene.add(g);
    if (lamp) {
      const dir = -Math.sign(x); const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, .07, .07), this.M.frame); arm.position.set(x + dir * .55, 5.4, z); this.scene.add(arm);
      const head = new THREE.Mesh(new THREE.BoxGeometry(.55, .1, .22), new THREE.MeshStandardMaterial({ color: 0x333, emissive: C('#fff1d0'), emissiveIntensity: 2 })); head.position.set(x + dir * 1.05, 5.33, z); this.scene.add(head); this.lampMats.push(head.material);
      this.glow(V3(x + dir * 1.05, 5.2, z), 0xffe3b0, 2.4, 'lamp');
    }
    return V3(x, 8.3, z);
  }
  wires(points) {
    const geos = [];
    for (let i = 0; i < points.length - 1; i++) for (const [dx, dy] of [[-.75, 0], [0, 0], [.75, 0], [-.6, -.7], [.6, -.7]]) {
      const a = points[i].clone().add(V3(dx, dy + .12, 0)), b = points[i + 1].clone().add(V3(dx, dy + .12, 0)); const sag = .55 + Math.abs(dx) * .1; const pts = [];
      for (let k = 0; k <= 16; k++) { const t = k / 16; const p = a.clone().lerp(b, t); p.y -= Math.sin(t * Math.PI) * sag; pts.push(p); }
      geos.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, .012, 3, false));
    }
    this.scene.add(new THREE.Mesh(mergeGeometries(geos), this.M.wire));
  }
  tree(x, z, s, R) {
    const g = new THREE.Group(); const t = new THREE.Mesh(new THREE.CylinderGeometry(.12 * s, .2 * s, 2.4 * s, 6), this.M.trunk); t.position.y = 1.2 * s; g.add(t);
    for (let i = 0; i < 5; i++) { const geo = new THREE.IcosahedronGeometry((1.1 + R() * .7) * s, 1); const pa = geo.attributes.position; for (let k = 0; k < pa.count; k++) { const f = 1 + (R() - .5) * .25; pa.setXYZ(k, pa.getX(k) * f, pa.getY(k) * f, pa.getZ(k) * f); } geo.computeVertexNormals(); const m = new THREE.Mesh(geo, this.M.leaf[Math.floor(R() * 4)]); m.position.set((R() - .5) * 1.8 * s, (2.6 + R() * 1.4) * s, (R() - .5) * 1.8 * s); g.add(m); }
    g.position.set(x, 0, z); this.scene.add(g);
  }
  hydrangea(x, z, n, R) {
    const leafG = [], flowerG = this.M.hyd.map(() => []);
    for (let i = 0; i < n; i++) {
      const cx = x + (R() - .5) * 1.4, cz = z + (R() - .5) * 2.4, cy = .35 + R() * .55;
      const l = new THREE.IcosahedronGeometry(.35 + R() * .2, 0); l.translate(cx, cy - .2, cz); leafG.push(l);
      const fi = Math.floor(R() * this.M.hyd.length); const head = new THREE.IcosahedronGeometry(.2 + R() * .1, 1); const pa = head.attributes.position; for (let k = 0; k < pa.count; k++) { const f = 1 + (R() - .5) * .35; pa.setXYZ(k, pa.getX(k) * f, pa.getY(k) * f, pa.getZ(k) * f); } head.translate(cx, cy + .12, cz); flowerG[fi].push(head);
    }
    this.scene.add(new THREE.Mesh(mergeGeometries(leafG), this.M.leaf[2]));
    flowerG.forEach((gs, i) => { if (gs.length) this.scene.add(new THREE.Mesh(mergeGeometries(gs), this.M.hyd[i])); });
  }
  vending(x, z) {
    const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.BoxGeometry(1.05, 1.85, .8), this.M.white); body.position.y = .93; g.add(body);
    const face = canvasTex(256, 448, (c, w, h) => { c.fillStyle = '#f4f7f6'; c.fillRect(0, 0, w, h); const cols = ['#d33', '#2a6', '#e93', '#36c', '#eee', '#a5d', '#4bb', '#fc3']; for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) { const bx = 18 + k * 38, by = 26 + r * 64; c.fillStyle = cols[(r * 3 + k) % 8]; c.fillRect(bx, by, 24, 44); c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(bx + 4, by + 6, 5, 30); c.fillStyle = '#2b8'; c.fillRect(bx + 2, by + 50, 20, 6); } c.fillStyle = '#c33'; c.fillRect(0, 280, w, 40); c.fillStyle = '#fff'; c.font = 'bold 24px sans-serif'; c.fillText('つめた〜い', 60, 308); c.fillStyle = '#ccd'; c.fillRect(20, 340, w - 40, 80); });
    const fm = new THREE.MeshStandardMaterial({ map: face, emissive: C('#ffffff'), emissiveMap: face, emissiveIntensity: 1.2, roughness: .3 }); this.vmMats.push(fm);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(.92, 1.6), fm); f.position.set(0, 1.0, .41); g.add(f);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.1, .18, .85), this.M.red); top.position.y = 1.9; g.add(top);
    g.position.set(x, 0, z); g.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2; this.scene.add(g);
    this.glow(V3(x - Math.sign(x) * .6, 1.1, z), 0xe8f4ff, 3.2, 'vm', true);
    const pl = new THREE.PointLight(0xdff0ff, 6, 9, 1.6); pl.position.set(x - Math.sign(x) * 1.2, 1.2, z); this.scene.add(pl); this.vmLight = pl;
  }
  busStop(x, z) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 2.6, 8), this.M.frame); p.position.set(x, 1.3, z); this.scene.add(p);
    const sign = new THREE.Mesh(new THREE.CylinderGeometry(.38, .38, .06, 24), this.M.blue); sign.rotation.z = Math.PI / 2; sign.rotation.y = Math.PI / 2; sign.position.set(x, 2.55, z); this.scene.add(sign);
    const bench = new THREE.Mesh(new THREE.BoxGeometry(.45, .08, 1.8), this.M.trunk); bench.position.set(x + .5 * Math.sign(x), .45, z - 1.6); this.scene.add(bench);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.4, .08, 3.2), this.M.frame); roof.position.set(x + .5 * Math.sign(x), 2.4, z - 1.6); this.scene.add(roof);
    for (const dz of [-3, -.2]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, 2.4, 6), this.M.frame); s.position.set(x + 1.1 * Math.sign(x), 1.2, z + dz); this.scene.add(s); }
  }
  torii(x, z) {
    const g = new THREE.Group(); const M = this.M;
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.17, .2, 4.2, 12), M.torii); p.position.set(s * 1.55, 2.1, 0); g.add(p); const base = new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, .35, 12), M.toriiDark); base.position.set(s * 1.55, .17, 0); g.add(base); }
    const nuki = new THREE.Mesh(new THREE.BoxGeometry(3.8, .2, .18), M.torii); nuki.position.y = 3.35; g.add(nuki);
    // изогнутая верхняя балка касаги
    const pts = []; for (let k = 0; k <= 20; k++) { const t = k / 20 * 2 - 1; pts.push(V3(t * 2.35, 4.15 + t * t * .22, 0)); }
    const kas = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, .14, 6), M.toriiDark); g.add(kas);
    const sh = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => p.clone().add(V3(0, -.22, 0)))), 24, .12, 6), M.torii); g.add(sh);
    const gaku = new THREE.Mesh(new THREE.BoxGeometry(.38, .55, .06), M.toriiDark); gaku.position.set(0, 3.72, .1); g.add(gaku);
    g.position.set(x, 0, z); g.rotation.y = Math.PI / 2 * Math.sign(-x) * -1; this.scene.add(g);
    // каменные фонари и ступени к святилищу
    for (const dz of [-2.6, 2.6]) this.lantern(x + 1.8 * Math.sign(x), z + dz);
    for (let i = 0; i < 6; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(1.2, .18, 3.2), M.stone); st.position.set(x + Math.sign(x) * (3.4 + i * .6), .09 + i * .18, z); this.scene.add(st); }
    this.glow(V3(x + 1.8 * Math.sign(x), 1.25, z - 2.6), 0xffc98a, 1.2, 'lamp', false); this.glow(V3(x + 1.8 * Math.sign(x), 1.25, z + 2.6), 0xffc98a, 1.2, 'lamp', false);
  }
  lantern(x, z) {
    const M = this.M, g = new THREE.Group();
    const parts = [[.32, .38, .2, .1], [.12, .14, .7, .55], [.34, .3, .14, .97], [.26, .26, .34, 1.21], [.05, .46, .3, 1.53]];
    for (const [r0, r1, h, y] of parts) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 6), M.stone); m.position.y = y; g.add(m); }
    const light = new THREE.Mesh(new THREE.BoxGeometry(.2, .2, .2), new THREE.MeshStandardMaterial({ color: 0x222, emissive: C('#ffc98a'), emissiveIntensity: 2 })); light.position.y = 1.21; g.add(light); this.lampMats.push(light.material);
    g.position.set(x, 0, z); this.scene.add(g);
  }
  shop(x, z, text, color) {
    const s = Math.sign(x), g = new THREE.Group();
    const sign = canvasTex(256, 64, (c, w, h) => { c.fillStyle = color; c.fillRect(0, 0, w, h); c.fillStyle = '#fff8ea'; c.font = 'bold 40px serif'; c.textAlign = 'center'; c.fillText(text, w / 2, 47); });
    const sm = new THREE.MeshStandardMaterial({ map: sign, emissive: C('#ffffff'), emissiveMap: sign, emissiveIntensity: 1.1 }); this.vmMats.push(sm);
    const b = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .65), sm); b.position.set(0, 3.1, 0); g.add(b);
    const vs = canvasTex(64, 256, (c, w, h) => { c.fillStyle = '#f3efe4'; c.fillRect(0, 0, w, h); c.fillStyle = color; c.font = 'bold 44px serif'; c.textAlign = 'center'; [...text].forEach((ch, i) => c.fillText(ch, w / 2, 56 + i * 56)); });
    const vm = new THREE.MeshStandardMaterial({ map: vs, emissive: C('#ffffff'), emissiveMap: vs, emissiveIntensity: 1 }); this.vmMats.push(vm);
    const v = new THREE.Mesh(new THREE.BoxGeometry(.12, 1.6, .45), vm); v.position.set(1.6, 2.2, .5); g.add(v);
    const awn = new THREE.Mesh(new THREE.BoxGeometry(3.2, .06, 1.1), new THREE.MeshStandardMaterial({ color: color, roughness: .6 })); awn.position.set(0, 2.55, .5); awn.rotation.x = .18; g.add(awn);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.9), this.winMat(true)); glass.position.set(0, 1.05, .01); g.add(glass);
    const noren = canvasTex(128, 64, (c, w, h) => { c.fillStyle = '#23324a'; c.fillRect(0, 0, w, h); c.fillStyle = '#e9e4d6'; c.font = '28px serif'; c.textAlign = 'center'; c.fillText(text[0], w / 2, 42); c.fillStyle = '#0000'; });
    const nr = new THREE.Mesh(new THREE.PlaneGeometry(1.2, .6), new THREE.MeshStandardMaterial({ map: noren, side: THREE.DoubleSide, roughness: .9 })); nr.position.set(-.5, 1.75, .25); g.add(nr);
    g.position.set(x, 0, z); g.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2; this.scene.add(g);
    this.glow(V3(x - s * .3, 3.1, z), new THREE.Color(color).lerp(C('#ffffff'), .5).getHex(), 2.2, 'vm', false);
  }
  curveMirror(x, z) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 3, 8), this.M.orange); p.position.set(x, 1.5, z); this.scene.add(p);
    const m = new THREE.Mesh(new THREE.SphereGeometry(.42, 20, 10, 0, Math.PI * 2, 0, .6), this.M.mirror); m.rotation.x = Math.PI / 2; m.rotation.z = Math.sign(x) * .6; m.position.set(x, 3.05, z + .1); this.scene.add(m);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(.24, .04, 6, 24), this.M.orange); rim.position.set(x, 3.05, z + .28); this.scene.add(rim);
  }

  build() {
    this.mats(); const M = this.M, R = rng(20261210), sc = this.scene;
    // небо: градиентная сфера
    this.skyU = { c0: { value: C('#9fb7b0') }, c1: { value: C('#5d7c76') } };
    const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU, vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform vec3 c0,c1;varying vec3 p;float h(vec2 q){return fract(sin(dot(q,vec2(127.1,311.7)))*43758.5);}float n(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}void main(){float t=clamp(p.y*1.6+.15,0.,1.);vec2 q=p.xz/(p.y+.25)*2.;float c=n(q)*.5+n(q*2.1)*.3+n(q*4.3)*.2;vec3 col=mix(c0,c1,t);col=mix(col,c0*1.12,smoothstep(.45,.8,c)*.35*smoothstep(0.,.3,p.y));gl_FragColor=vec4(col,1.);}' }));
    sc.add(sky);
    // окружение для отражений мокрых поверхностей
    try { const pm = new THREE.PMREMGenerator(this.renderer); const es = new THREE.Scene(); const sk2 = sky.clone(); sk2.material = sky.material.clone(); sk2.material.uniforms = { c0: { value: C('#b9cdc8') }, c1: { value: C('#6f8d88') } }; es.add(sk2); const lampS = new THREE.Mesh(new THREE.SphereGeometry(4, 8, 8), new THREE.MeshBasicMaterial({ color: 0xfff0d0 })); lampS.position.set(0, 30, -120); es.add(lampS); sc.environment = pm.fromScene(es, .04).texture; pm.dispose(); } catch (e) { }
    // дорога, бордюры, разметка
    const road = new THREE.Mesh(new THREE.PlaneGeometry(7, 260), M.road); road.rotation.x = -Math.PI / 2; road.position.z = -100; sc.add(road);
    const side = new THREE.Mesh(new THREE.PlaneGeometry(40, 260), new THREE.MeshStandardMaterial({ color: 0x46524e, roughness: .35, metalness: .2 })); side.rotation.x = -Math.PI / 2; side.position.set(0, -.01, -100); sc.add(side);
    for (const s of [-1, 1]) { const ln = new THREE.Mesh(new THREE.PlaneGeometry(.12, 260), M.line); ln.rotation.x = -Math.PI / 2; ln.position.set(s * 3.0, .01, -100); sc.add(ln); const cb = new THREE.Mesh(new THREE.BoxGeometry(.3, .12, 260), M.curb); cb.position.set(s * 3.6, .06, -100); sc.add(cb); }
    // лужи: гладкие тёмные пятна, сильнее отражают
    const pud = new THREE.MeshStandardMaterial({ color: 0x0d1414, roughness: .04, metalness: .6, transparent: true, opacity: .8 });
    for (let i = 0; i < 26; i++) { const p = new THREE.Mesh(new THREE.CircleGeometry(1, 20), pud); p.rotation.x = -Math.PI / 2; p.scale.set(.6 + R() * 1.4, .4 + R() * 1.6, 1); p.position.set((R() - .5) * 5, .012, 10 - R() * 180); sc.add(p); }
    // переход у перекрёстка
    for (let i = 0; i < 8; i++) { const zb = new THREE.Mesh(new THREE.PlaneGeometry(.45, 3), M.line); zb.rotation.x = -Math.PI / 2; zb.position.set(-2.8 + i * .8, .013, -140); sc.add(zb); }
    // дома по обе стороны
    for (const s of [-1, 1]) {
      let z = 16; while (z > -175) {
        const w = 6 + R() * 3; z -= w / 2;
        const special = (s > 0 && z < -106 && z > -122) || (z < -133 && z > -150); // место для тории и перекрёстка
        if (!special) this.house(s * (8.6 + R() * 1.2), z, s, R, { w });
        z -= w / 2 + .8 + R() * 1.5;
      }
      this.fence(s * 4.05, 14, -104); this.fence(s * 4.05, s > 0 ? -123 : -104, -133); this.fence(s * 4.05, -150, -180);
    }
    // столбы, провода, фонари
    for (const s of [-1, 1]) { const tops = []; for (let z = (s > 0 ? -2 : 6); z > -180; z -= 19) { const lamp = (Math.round(z) % 3 === 0) || (z < -60 && z > -70) || (z > -30 && z < -15); tops.push(this.pole(s * 3.95, z, lamp)); } this.wires(tops); }
    // зелень и гортензии
    for (let i = 0; i < 14; i++) { const s = R() < .5 ? -1 : 1; this.tree(s * (5.5 + R() * 2.5), 8 - R() * 170, .9 + R() * .6, R); }
    this.hydrangea(-3.1, 1, 30, R); this.hydrangea(3.2, -4, 16, R); this.hydrangea(-3.3, -22, 14, R); this.hydrangea(3.3, -40, 12, R); this.hydrangea(3.4, -100, 30, R); this.hydrangea(3.4, -126, 24, R); this.hydrangea(-3.3, -118, 18, R);
    // места для экранов
    this.vending(3.35, -82); this.vending(-3.35, -28);
    this.busStop(3.3, -62); this.glow(V3(3.6, 2.35, -63.6), 0xd9ecff, 1.4, 'lamp', false);
    this.torii(4.5, -114);
    this.shop(-4.6, -9, '喫茶', '#b0402e'); this.shop(4.6, -37, '薬局', '#2f6e5a'); this.shop(-4.6, -58, '酒屋', '#7a3b2a'); this.shop(-4.6, -88, '本屋', '#2c4f7c'); this.shop(4.6, -130, '食堂', '#a8572c');
    this.curveMirror(-3.4, -136); this.curveMirror(3.4, -144);
    // дальний город: силуэты в тумане
    for (let i = 0; i < 22; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(6 + R() * 10, 8 + R() * 24, 6), M.dark); b.position.set((R() - .5) * 90, 4, -200 - R() * 60); sc.add(b); }
  }

  look(st) {
    const w = st.w, keys = Object.keys(w); let sw = 0; for (const k of keys) sw += w[k];
    const L = {}; let al = 0;
    if (sw > 1e-3) for (const k of keys) { const wk = w[k] / sw; if (wk <= 0) continue; const lk = LOOKS[k]; al += lk.a * wk; for (const f in lk) { const v = lk[f]; if (typeof v === 'string') { L[f] = L[f] || new THREE.Color(0, 0, 0); L[f].add(C(v).multiplyScalar(wk)); } else if (Array.isArray(v)) { L[f] = L[f] || [0, 0, 0]; v.forEach((x, i) => L[f][i] += x * wk); } else L[f] = (L[f] || 0) + v * wk; } }
    const hold = Math.min(1, sw / .35);
    if (!this.cur) { if (sw <= 1e-3) return null; this.cur = L; this.curA = al; }
    // плавная камера: место меняется с задержкой, как шаги по улице
    const now = performance.now(), dt = Math.min(.5, this.lastT ? (now - this.lastT) / 1000 : .016); this.lastT = now; const P = this.cur, k = 1 - Math.exp(-dt / .45);
    for (const f in P) { if (L[f] === undefined) continue; const t = k * hold; if (P[f].isColor) P[f].lerp(L[f], t); else if (Array.isArray(P[f])) P[f] = P[f].map((x, i) => x + (L[f][i] - x) * t); else P[f] += (L[f] - P[f]) * t; }
    this.curA += ((sw > 1e-3 ? al : this.curA) - this.curA) * k * hold;
    return P;
  }

  drawPlates(g, W, H, tms, st) {
    if (!this.plates) { this.plates = {}; for (const k of ['hero']) { const im = new Image(); im.src = new URL(`../plates/${k}.jpg`, import.meta.url).href; this.plates[k] = im; } this.pa = {}; }
    const w = st.w; let sw = 0; for (const k in w) sw += w[k];
    for (const k in this.plates) {
      const im = this.plates[k]; const target = sw > 1e-3 ? (w[k] || 0) / sw : (this.pa[k] || 0);
      this.pa[k] = (this.pa[k] || 0) + (target - (this.pa[k] || 0)) * .12; const a = this.pa[k];
      if (a < .01 || !im.complete || !im.naturalWidth) continue;
      const z = Math.max(W / im.naturalWidth, H / im.naturalHeight) * (1.06 + (k === 'hero' ? (st.prog || 0) * .6 : 0));
      const dw = im.naturalWidth * z, dh = im.naturalHeight * z, ox = (W - dw) * (W / H < 1 ? .62 : .5) - this.sx * 14, oy = (H - dh) * .55 - this.sy * 8;
      g.save(); g.globalAlpha = a; g.filter = 'saturate(1.1) brightness(1.06)'; g.drawImage(im, ox, oy, dw, dh); g.restore();
      if (k === 'hero') this.plateFx(g, W, H, tms, a, oy + dh * .58);
    }
    window.plateA = this.pa.hero || 0;
  }

  // дождь в глубине кадра и брызги на мокром асфальте — поверх живописного плана
  plateFx(g, W, H, tms, a, horPx) {
    const t = tms * .001, hor = horPx, n = W < 701 ? 70 : 160;
    if (!this.fx) { const R = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(11); this.fx = { far: Array.from({ length: 260 }, () => [R(), R(), .5 + R(), R()]), sp: Array.from({ length: 90 }, () => [R(), R(), R() * 10, .6 + R() * .8]) }; }
    g.save(); g.globalAlpha = a; g.lineCap = 'round';
    // дальний дождь: короткие тонкие штрихи над дорогой, чем ниже — тем крупнее
    g.beginPath();
    for (let i = 0; i < Math.min(n * 1.6, this.fx.far.length); i++) { const d = this.fx.far[i]; const yy = ((d[1] + t * (.55 + .4 * d[3])) % 1); const y = H * .12 + yy * (hor - H * .12 + H * .08); const x = d[0] * W; const l = 5 + 10 * d[2] * (y / H); g.moveTo(x, y); g.lineTo(x - l * .08, y + l); }
    g.strokeStyle = 'rgba(214,236,228,.16)'; g.lineWidth = .7; g.stroke();
    // брызги: кольца расходятся по асфальту, перспективно сплюснуты
    for (const d of this.fx.sp.slice(0, n / 2)) {
      const ph = (t * d[3] + d[2]) % 1, cyc = Math.floor(t * d[3] + d[2]);
      const rx = ((d[0] * 7.13 + cyc * .618) % 1), ry = ((d[1] * 3.71 + cyc * .382) % 1);
      const y = hor + Math.pow(ry, 1.6) * (H - hor), depth = (y - hor) / Math.max(1, H - hor), x = rx * W;
      const r = (2 + 16 * depth) * (.3 + ph), al = (1 - ph) * (.12 + .3 * depth);
      g.strokeStyle = `rgba(226,242,236,${al.toFixed(3)})`; g.lineWidth = .6 + depth;
      g.beginPath(); g.ellipse(x, y, r, r * (.18 + .12 * depth), 0, 0, Math.PI * 2); g.stroke();
      if (ph < .25) { g.fillStyle = `rgba(236,248,242,${((.25 - ph) * 2 * (.2 + .5 * depth)).toFixed(3)})`; for (let j = -1; j <= 1; j++) { g.beginPath(); g.arc(x + j * r * .5, y - ph * 40 * depth - 2, .7 + depth, 0, Math.PI * 2); g.fill(); } }
    }
    g.restore();
  }

  // 01: девять кадров из Blender, снятых камерой, сдвинутой влево-вправо; курсор выбирает ракурс — настоящий параллакс без растяжек по глубине
  heroReady() { return this.hg && this.hg.ok >= this.hg.N; }
  drawHeroGrid(g, W, H, tms, a, px, py, prog, reduced) {
    if (!this.hg) { const N = 9, base = new URL('../plates/herogrid/', import.meta.url).href; this.hg = { N, im: [], ok: 0 };
      for (const i of [4, 0, 8, 2, 6, 1, 3, 5, 7]) { const im = new Image(); if (i === 4) im.fetchPriority = 'high'; im.onload = () => this.hg.ok++; im.src = `${base}h${i}.jpg`; this.hg.im[i] = im; } }
    const S = this.hg, L = im => im && im.complete && im.naturalWidth > 0; if (!L(S.im[4])) return false;
    if (!S.t0) S.t0 = tms; a *= Math.min(1, (tms - S.t0) / 700); // мягкое появление кадра при загрузке
    const pick = i => { if (L(S.im[i])) return S.im[i]; for (let d = 1; d < S.N; d++) for (const j of [i - d, i + d]) if (L(S.im[j])) return S.im[j]; return S.im[4]; };
    const br = reduced ? 0 : 1;
    this.hx = (this.hx ?? 0) + ((px || 0) * 2 * br - (this.hx ?? 0)) * .05; this.hy = (this.hy ?? 0) + ((py || 0) * 2 * br - (this.hy ?? 0)) * .05;
    const f = Math.min(S.N - 1, Math.max(0, (this.hx * .5 + .5) * (S.N - 1) + Math.sin(tms * .00019) * .25 * br)), i0 = Math.floor(f), i1 = Math.min(S.N - 1, i0 + 1), u = f - i0;
    const im = pick(i0), im1 = pick(i1), IW = im.naturalWidth, IH = im.naturalHeight;
    const push = Math.min(1, (prog || 0) * 6) * .5, sc = Math.max(W / IW, H / IH) * (1.035 + push * .05), w = IW * sc, h = IH * sc;
    const ox = (W - w) * .5, oy = (H - h) * .54 + this.hy * 9 + Math.sin(tms * .00017) * 2 * br;
    g.save(); // цвет уже «запечён» в кадры (Safari не всегда поддерживает ctx.filter)
    g.globalAlpha = a; g.drawImage(im, ox, oy, w, h);
    if (u > .004 && im1 !== im) { g.globalAlpha = a * u; g.drawImage(im1, ox, oy, w, h); }
    if (W < 701) { // на телефоне фонарь попадает ровно под строку «Своё небо…» — гасим его, чтобы буквы не терялись
      const R = 46 * sc; g.globalAlpha = a; g.translate(ox + 776 * sc, oy + 272 * sc); g.scale(1, .5);
      const L = g.createRadialGradient(0, 0, 0, 0, 0, R); L.addColorStop(0, 'rgba(66,112,99,.97)'); L.addColorStop(.62, 'rgba(66,112,99,.94)'); L.addColorStop(1, 'rgba(66,112,99,0)');
      g.fillStyle = L; g.fillRect(-R, -R, R * 2, R * 2);
    }
    g.restore(); return true;
  }
  loadSeq07() { if (this.seq) return; const N = 16, base = new URL('../plates/c07seq/', import.meta.url).href; this.seq = { N, im: [], ok: 0 };
    for (let i = 0; i < N; i++) { const im = new Image(); im.onload = () => this.seq.ok++; im.src = `${base}f${String(i).padStart(2, '0')}.jpg`; this.seq.im.push(im); } }
  drawSeq07(g, W, H, tms, a, reduced) {
    this.loadSeq07(); const S = this.seq, L = im => im && im.complete && im.naturalWidth > 0;
    if (!S.im.some(L)) return false;
    const pick = i => { if (L(S.im[i])) return S.im[i]; for (let d = 1; d < S.N; d++) for (const j of [i - d, i + d]) if (L(S.im[j])) return S.im[j]; };
    const C = window.cine07, pull = C && (window.take || 0) > 0 ? C.pull : 0;
    this.sp = (this.sp ?? pull) + (pull - (this.sp ?? pull)) * .12;
    const f = Math.min(S.N - 1, Math.max(0, this.sp * (S.N - 1))), i0 = Math.floor(f), i1 = Math.min(S.N - 1, i0 + 1), u = f - i0;
    const im = pick(i0), im1 = pick(i1), IW = im.naturalWidth, IH = im.naturalHeight, sc = Math.max(W / IW, H / IH) * 1.12, w = IW * sc, h = IH * sc;
    const br = reduced ? 0 : 1;
    let ox = (W - w) / 2 - (this.sx || 0) * 10 + Math.sin(tms * .00021) * 3 * br, oy = (H - h) / 2 + Math.sin(tms * .00017) * 2 * br;
    // камера кадра (та же, что в Blender): точка асфальта под стопами остаётся под стопами во всём проезде
    const t = f / (S.N - 1), L3 = (A, B) => A.map((v, k) => v + (B[k] - v) * t);
    const P = L3([.45, 8.9, 1.35], [.6, 7.5, 1.1]), T = L3([.05, 40, 2.3], [0, 50, 1.75]), lens = 33 + (28 - 33) * t;
    const sub = (A, B) => [A[0] - B[0], A[1] - B[1], A[2] - B[2]], dot = (A, B) => A[0] * B[0] + A[1] * B[1] + A[2] * B[2];
    const nrm = A => { const l = Math.hypot(...A); return A.map(v => v / l); }, crs = (A, B) => [A[1] * B[2] - A[2] * B[1], A[2] * B[0] - A[0] * B[2], A[0] * B[1] - A[1] * B[0]];
    const Fw = nrm(sub(T, P)), Rt = nrm(crs(Fw, [0, 0, 1])), Up = crs(Rt, Fw);
    const GF = window.girlFoot, lk = GF ? Math.min(1, Math.max(0, (GF.k - .02) / .15)) : 0;
    if (lk > 0 && GF) {
      if (!this.anchor) { // точка асфальта под стопами в момент, когда героиня встала
        const iu = (GF.x - ox) / w, iv = (GF.y - oy) / h; const d = [0, 1, 2].map(k => Rt[k] * (iu - .5) * 36 / lens + Up[k] * (.5 - iv) * 20.25 / lens + Fw[k]);
        const tt = d[2] < -1e-4 ? -P[2] / d[2] : 0; this.anchor = tt > 0 ? [P[0] + d[0] * tt, P[1] + d[1] * tt, 0] : null; }
      if (this.anchor) { const dv = sub(this.anchor, P), z = dot(dv, Fw); if (z > .1) {
        const iu = .5 + lens * dot(dv, Rt) / (z * 36), iv = .5 - lens * dot(dv, Up) / (z * 20.25);
        const dx = GF.x - (ox + iu * w), dy = GF.y - (oy + iv * h);
        ox = Math.min(0, Math.max(W - w, ox + dx * lk)); oy = Math.min(0, Math.max(H - h, oy + dy * lk)); } }
    } else this.anchor = null;
    g.save(); // цвет уже «запечён» в кадры (Safari не всегда поддерживает ctx.filter)
    g.globalAlpha = a; g.drawImage(im, ox, oy, w, h);
    if (u > .01 && im1 !== im) { g.globalAlpha = a * u; g.drawImage(im1, ox, oy, w, h); }
    g.restore(); return true;
  }
  draw(g, W, H, tms, px, py, st, reduced) {
    if (!this.ok) return false;
    // фон — только настоящие рендеры Blender (01: сетка ракурсов, 07: проезд камеры); старые «пластины» и фото больше не показываются
    if (!this.dk) { this.dk = Object.create(World3D.prototype); this.dk.sx = 0; this.dk.sy = 0; this.drawHeroGrid(g, W, H, tms, 0, 0, 0, 0, reduced); this.loadSeq07(); }
    {
      const w = st.w; let sw = 0; for (const k in w) sw += w[k] || 0;
      const tg = sw > .05 ? ((w.hero || 0) + (w.feel || 0) + (w.c07 || 0)) / sw : (this.sv ?? 1);
      const now = performance.now(), dt = Math.min(.25, this.svT ? (now - this.svT) / 1000 : .016); this.svT = now;
      this.sv = (this.sv ?? tg) + (tg - (this.sv ?? tg)) * (1 - Math.exp(-dt / .45)); const sv = this.sv; window.rainVis = sv;
      this.dk.sx += (px - this.dk.sx) * .04; this.dk.sy += (py - this.dk.sy) * .04;
      // световой столб — только во втором разделе; капли проявляются медленно
      const lt = sw > .05 ? (w.weather || 0) / sw : (this.lk ?? 0); this.lk = (this.lk ?? lt) + (lt - (this.lk ?? lt)) * (1 - Math.exp(-dt / .6));
      const dtg = sv < .5 ? 1 : 0; this.dkA = (this.dkA ?? 0) + (dtg - (this.dkA ?? 0)) * (1 - Math.exp(-dt / (dtg ? 1.6 : .4)));
      if (sv < .995) this.dk.drawDark(g, W, H, tms / 1000, 1, px, py, st.prog || 0, reduced, this.lk, this.dkA * (1 - sv));
      if (sv > .01) {
        const ws = { hero: w.hero || 0, c07: (w.feel || 0) + (w.c07 || 0) }, sw2 = ws.hero + ws.c07;
        const k07 = sw2 > .05 ? ws.c07 / sw2 : (this.k07 ?? 0);
        // пока улица скрыта за тёмными разделами (sv мал) — сразу нужный ракурс, иначе при входе в 07 на миг проступал первый экран
        this.k07 = sv < .25 ? k07 : (this.k07 ?? k07) + (k07 - (this.k07 ?? k07)) * .1;
        // пока кадр не загрузился — ровный тёмно-изумрудный тон, без вспышки старого фона
        const hold = () => { g.save(); g.globalAlpha = sv; g.fillStyle = '#1d3a31'; g.fillRect(0, 0, W, H); g.restore(); };
        if (this.k07 < .999 && !this.drawHeroGrid(g, W, H, tms, sv, px, py, st.prog || 0, reduced)) hold();
        if (this.k07 > .01 && !this.drawSeq07(g, W, H, tms, sv * this.k07, reduced)) { g.save(); g.globalAlpha = this.k07; hold(); g.restore(); }
        this.plateFx(g, W, H, tms, sv, H * (.55 + (.6 - .55) * this.k07));
      }
      window.plateA = 1; return true;
    }
    const L = this.look(st); if (!L) return false;
    const alpha = this.curA; if (alpha < .01) return false;
    const r = this.renderer, q = Math.min(1, (L.blur > 2 ? 760 : 1200) / Math.max(W, H)), cw = Math.round(W * q), ch = Math.round(H * q);
    if (this.canvas.width !== cw || this.canvas.height !== ch) { r.setPixelRatio(1); r.setSize(cw, ch, false); }
    this.sx += (px - this.sx) * .05; this.sy += (py - this.sy) * .05;
    const br = reduced ? 0 : 1, ts = tms / 1000;
    const cam = this.cam; cam.aspect = W / H; cam.fov = L.fov * (W / H < 1 ? 1.45 : 1); cam.updateProjectionMatrix();
    cam.position.set(L.pos[0] + this.sx * .9 + Math.sin(ts * .23) * .08 * br, L.pos[1] - this.sy * .35 + Math.sin(ts * .31) * .04 * br, L.pos[2] + (st.prog || 0) * -2 * ((st.w.hero || 0) > .5 ? 1 : 0));
    cam.lookAt(L.tgt[0], L.tgt[1], L.tgt[2]);
    this.skyU.c0.value.copy(L.sky0); this.skyU.c1.value.copy(L.sky1); this.scene.fog.color.copy(L.fog); this.scene.fog.density = L.fogD;
    this.hemi.intensity = L.hemi; this.sun.intensity = L.sun; r.toneMappingExposure = L.expo;
    for (const m of this.winMats) m.emissiveIntensity = m.userData.lit ? 1.4 * L.win : .15;
    for (const m of this.lampMats) m.emissiveIntensity = 2.5 * L.lamp;
    for (const m of this.vmMats) m.emissiveIntensity = .9 * L.vm;
    if (this.vmLight) this.vmLight.intensity = 5 * L.vm;
    for (const s of this.glows) { const kk = s.userData.kind === 'vm' ? L.vm : L.lamp; s.material.opacity = (s.userData.streak ? (s.userData.kind === 'vm' ? .22 : .4) : .9) * Math.min(1.4, kk); }
    r.render(this.scene, cam);
    g.save(); g.globalAlpha = Math.min(1, alpha);
    g.filter = `${L.blur > .3 ? `blur(${(L.blur * Math.min(W, 1600) / 1440).toFixed(1)}px) ` : ''}saturate(1.25) contrast(1.06)`;
    g.drawImage(this.canvas, 0, 0, W, H);
    // свечение огней: размытая яркая копия поверх
    g.globalCompositeOperation = 'screen'; g.globalAlpha = Math.min(1, alpha) * .4; g.filter = `blur(${Math.round(Math.min(W, H) / 60)}px) brightness(.9) contrast(3.2) saturate(1.3)`;
    g.drawImage(this.canvas, 0, 0, W, H); g.restore();
    return true;
  }
}
