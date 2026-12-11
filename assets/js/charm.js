// HAREGASA — омамори: парчовая ткань с вышивкой гладью, швы, витой шнур с узлом,
// мягкие складки у горловины. Памятка физически выходит из мешочка.
import * as THREE from 'three';

const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// силуэт: исходные пропорции оберега, верх — собранная горловина
const PROFILE = [[0, .05, .03], [.025, .66, .55], [.07, .91, .86], [.16, 1, 1], [.64, 1, 1], [.75, .93, .88], [.86, .74, .62], [.95, .56, .4], [1, .48, .3]];
function prof(v, k) { let i = 0; while (i < PROFILE.length - 2 && v > PROFILE[i + 1][0]) i++; const a = PROFILE[i], b = PROFILE[i + 1]; let f = (v - a[0]) / (b[0] - a[0]); f = f * f * (3 - 2 * f); return a[k] + (b[k] - a[k]) * f; }

function fabricTextures() {
  const W = 2048, H = 1024;
  const col = document.createElement('canvas'); col.width = W; col.height = H; const c = col.getContext('2d');
  const bmp = document.createElement('canvas'); bmp.width = W; bmp.height = H; const b = bmp.getContext('2d');
  // основа: лиловая парча с ромбами (хиси) и саржевым переплетением
  c.fillStyle = '#76608f'; c.fillRect(0, 0, W, H); b.fillStyle = '#808080'; b.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 3) { c.fillStyle = y % 6 ? '#ffffff08' : '#1a102808'; c.fillRect(0, y, W, 1); b.fillStyle = y % 6 ? '#8a8a8a' : '#747474'; b.fillRect(0, y, W, 1); }
  for (let x = 0; x < W; x += 4) { c.fillStyle = (x / 4) % 2 ? '#ffffff06' : '#00000008'; c.fillRect(x, 0, 2, H); }
  const D = 46;
  for (let y = -D; y < H + D; y += D) for (let x = -D; x < W + D; x += D) {
    const ox = ((y / D) % 2) * D / 2, px = x + ox, py = y;
    c.strokeStyle = '#a593c033'; c.lineWidth = 2; c.beginPath(); c.moveTo(px, py - D * .32); c.lineTo(px + D * .32, py); c.lineTo(px, py + D * .32); c.lineTo(px - D * .32, py); c.closePath(); c.stroke();
    c.fillStyle = '#4a3a6122'; c.beginPath(); c.moveTo(px, py - D * .12); c.lineTo(px + D * .12, py); c.lineTo(px, py + D * .12); c.lineTo(px - D * .12, py); c.closePath(); c.fill();
    b.strokeStyle = '#9a9a9a'; b.lineWidth = 2; b.beginPath(); b.moveTo(px, py - D * .32); b.lineTo(px + D * .32, py); b.lineTo(px, py + D * .32); b.lineTo(px - D * .32, py); b.closePath(); b.stroke();
  }
  // вышивка гладью: символы заполнены косыми стежками, с рельефом
  function satin(ctx, isBump, x, chars, size, y0, gap) {
    const m = document.createElement('canvas'); m.width = 600; m.height = 900; const mx = m.getContext('2d');
    mx.font = `600 ${size}px "Hiragino Mincho ProN","Yu Mincho","Noto Serif JP",serif`; mx.textAlign = 'center'; mx.textBaseline = 'middle'; mx.fillStyle = '#fff';
    chars.forEach((ch, i) => mx.fillText(ch, 300, y0 + i * gap));
    const st = document.createElement('canvas'); st.width = 600; st.height = 900; const sx = st.getContext('2d');
    sx.fillStyle = isBump ? '#d8d8d8' : '#e9d9b6'; sx.fillRect(0, 0, 600, 900);
    for (let k = -900; k < 900; k += 5) { sx.strokeStyle = isBump ? (k % 10 ? '#ffffff' : '#bdbdbd') : (k % 10 ? '#f7ead0' : '#b99f74'); sx.lineWidth = 2.2; sx.beginPath(); sx.moveTo(k, 0); sx.lineTo(k + 520, 900); sx.stroke(); }
    sx.globalCompositeOperation = 'destination-in'; sx.drawImage(m, 0, 0);
    // контур — нить обводки
    ctx.save(); ctx.translate(x - 300, 0);
    ctx.shadowColor = isBump ? '#404040' : '#2a1d3a'; ctx.shadowBlur = isBump ? 6 : 4; ctx.shadowOffsetY = 2; ctx.drawImage(st, 0, 0); ctx.restore();
  }
  function frame(ctx, isBump, x) {
    ctx.save(); ctx.translate(x, 0);
    ctx.strokeStyle = isBump ? '#c8c8c8' : '#d9c6a3'; ctx.lineWidth = 4; ctx.setLineDash([12, 8]); ctx.beginPath(); ctx.roundRect(-282, 170, 564, 800, 96); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = isBump ? '#b8b8b8' : '#e4d3b0'; ctx.lineWidth = 5; ctx.beginPath(); ctx.roundRect(-110, 280, 220, 480, 110); ctx.stroke();
    ctx.restore();
  }
  for (const [ctx, isB] of [[c, false], [b, true]]) {
    frame(ctx, isB, 512); frame(ctx, isB, 1536);
    satin(ctx, isB, 512, ['晴', 'れ', '守'], 118, 360, 130);
    satin(ctx, isB, 1536, ['晴'], 150, 520, 0);
  }
  // кромка у шва темнее — ткань заворачивается
  for (const ctx of [c]) { const g = ctx.createLinearGradient(0, 0, 1024, 0); g.addColorStop(0, '#1c122c55'); g.addColorStop(.06, '#0000'); g.addColorStop(.94, '#0000'); g.addColorStop(1, '#1c122c55'); ctx.fillStyle = g; ctx.fillRect(0, 0, 1024, H); ctx.save(); ctx.translate(1024, 0); ctx.fillRect(0, 0, 1024, H); ctx.restore(); }
  const map = new THREE.CanvasTexture(col); map.colorSpace = THREE.SRGBColorSpace;
  const bump = new THREE.CanvasTexture(bmp);
  return { map, bump };
}

export function buildPouch({ env, detail = 1 } = {}) {
  const group = new THREE.Group();
  const { map, bump } = fabricTextures();
  const fabric = new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 6, roughness: .82, sheen: 1, sheenRoughness: .45, sheenColor: new THREE.Color(0xcdb8ec), envMap: env, envMapIntensity: .45, side: THREE.DoubleSide });
  const N = Math.round(70 * detail), M = Math.round(96 * detail), pos = [], uv = [], idx = [];
  // две стороны: лицевая (u 0..0.5) и тыльная (0.5..1), сходятся в шов на кромке — без разрывов
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let j = 0; j <= M; j++) {
      const v = j / M, w = prof(v, 1), d = prof(v, 2);
      for (let i = 0; i <= N; i++) {
        const s = i / N * 2 - 1; const x = .56 * w * s;
        const bulge = Math.pow(Math.max(0, 1 - s * s), .62) * Math.pow(Math.sin(Math.PI * Math.min(1, v * 1.04)) + .02, .35);
        let z = .17 * d * bulge;
        // мягкие складки: собранная горловина и диагональные заломы ткани
        const top = smooth((v - .7) / .3);
        z += top * (.018 * Math.sin(s * 15 + 1.1) + .008 * Math.sin(s * 31)) * bulge;
        z += (1 - top) * .006 * Math.sin(s * 5 + v * 11 + side) * bulge;
        const y = -.78 + v * 1.56 - top * .02 * Math.cos(s * 15);
        pos.push(x * (side > 0 ? 1 : 1), y, z * side);
        uv.push(side > 0 ? (s + 1) / 2 * .5 : .5 + (1 - (s + 1) / 2) * .5, v);
        if (i < N && j < M) { const q = base + j * (N + 1) + i; if (side > 0) idx.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); else idx.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); }
      }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const pouch = new THREE.Mesh(g, fabric); group.add(pouch);
  // шов-окантовка по кромке (боковины и низ)
  const seamPts = [];
  for (let j = 0; j <= 60; j++) { const v = j / 60 * .995; seamPts.push(V3(-.56 * prof(v, 1), -.78 + v * 1.56, 0)); }
  const bottom = []; for (let i = 0; i <= 30; i++) { const s = i / 30 * 2 - 1; bottom.push(V3(.56 * prof(0, 1) * s, -.78, 0)); }
  for (let j = 60; j >= 0; j--) { const v = j / 60 * .995; seamPts.push(V3(.56 * prof(v, 1), -.78 + v * 1.56, 0)); }
  const piping = new THREE.MeshPhysicalMaterial({ color: 0x5c4776, roughness: .7, sheen: 1, sheenColor: new THREE.Color(0xb9a3d6), envMap: env, envMapIntensity: .3 });
  group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seamPts), 160, .011, 6, false), piping));
  // витой шнур: петля, проходящая через горловину, и декоративный узел
  const cordMat = new THREE.MeshPhysicalMaterial({ color: 0xcbb8de, roughness: .55, sheen: 1, sheenColor: new THREE.Color(0xf2e6ff), envMap: env, envMapIntensity: .5 });
  const loop = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 2; loop.push(V3(.14 * Math.sin(a), 1.0 + .23 * Math.cos(a) - .03, .02 * Math.sin(a * 2))); }
  const curve = new THREE.CatmullRomCurve3(loop, true); const frames = curve.computeFrenetFrames(300, true);
  for (let k = 0; k < 2; k++) {
    const pts = []; for (let i = 0; i <= 300; i++) { const t = i / 300, p = curve.getPointAt(t), th = t * 70 + k * Math.PI; pts.push(p.clone().addScaledVector(frames.normals[i], Math.cos(th) * .0095).addScaledVector(frames.binormals[i], Math.sin(th) * .0095)); }
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 600, .0105, 7, true), cordMat));
  }
  const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(.034, .012, 96, 10, 2, 5), cordMat); knot.position.set(0, .755, .01); knot.scale.set(1, .8, .7); group.add(knot);
  // перетяжка горловины
  const tie = new THREE.Mesh(new THREE.TorusGeometry(.10, .012, 8, 40), cordMat); tie.position.y = .70; tie.rotation.x = Math.PI / 2; tie.scale.set(1.75, .55, 1); group.add(tie);
  return { group, pouch, fabric };
}

function paperTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 640; const g = c.getContext('2d');
  g.fillStyle = '#efe7d6'; g.fillRect(0, 0, 256, 640);
  for (let y = 0; y < 640; y += 5) { g.fillStyle = '#a18a6712'; g.fillRect(0, y, 256, 1); }
  // сгибы гармошкой
  for (const y of [213, 426]) { const gr = g.createLinearGradient(0, y - 18, 0, y + 18); gr.addColorStop(0, '#0000'); gr.addColorStop(.48, '#7a6a5030'); gr.addColorStop(.52, '#fff8e870'); gr.addColorStop(1, '#0000'); g.fillStyle = gr; g.fillRect(0, y - 18, 256, 36); }
  g.fillStyle = '#a3484888'; g.font = '44px serif'; g.textAlign = 'center'; g.fillText('晴', 128, 90);
  g.strokeStyle = '#9d8e7455'; g.strokeRect(10, 10, 236, 620);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export class Charm {
  constructor(host) {
    this.host = host;
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true }); r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setClearColor(0, 0);
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.1;
    r.domElement.className = 'charm-webgl'; host.appendChild(r.domElement); this.r = r;
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 20); this.cam.position.set(0, 0, 6);
    const pm = new THREE.PMREMGenerator(r); const env = pm.fromScene(new THREE.Scene().add(new THREE.HemisphereLight(0xfff0e6, 0x3b3050, 3)), .04).texture;
    this.scene.add(new THREE.HemisphereLight(0xfff1e4, 0x3a2f4d, 1.0));
    const key = new THREE.DirectionalLight(0xffe6d3, 3.2); key.position.set(-4, 3, 3); this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xb9c9ff, 1.8); rim.position.set(3, 1, -3); this.scene.add(rim);
    const graz = new THREE.DirectionalLight(0xfff4e0, 1.1); graz.position.set(4, -1, 2); this.scene.add(graz); // скользящий свет — проявляет рельеф вышивки
    this.group = new THREE.Group(); this.scene.add(this.group);
    const P = buildPouch({ env }); this.group.add(P.group); this.pouch = P;
    // памятка внутри мешочка: сложенная гармошкой полоска бумаги
    this.slip = new THREE.Mesh(new THREE.BoxGeometry(.25, .64, .006), new THREE.MeshStandardMaterial({ map: paperTexture(), roughness: .9, transparent: true }));
    this.slip.position.set(0, .05, 0); this.group.add(this.slip);
    this.slipFade = 1; this.w = 0; this.h = 0;
    host.classList.add('mesh-ready');
  }
  render(t, mt, mu, ma) {
    const host = this.host; const w = Math.round(host.offsetWidth * 1.36), h = Math.round(host.offsetHeight * 1.45);
    if (w !== this.w || h !== this.h) { this.r.setSize(w, h, false); const half = 1.13; this.cam.left = -half * w / h; this.cam.right = half * w / h; this.cam.top = half; this.cam.bottom = -half; this.cam.updateProjectionMatrix(); this.w = w; this.h = h; }
    const g = this.group; g.position.y = .12;
    g.rotation.y = -.32 + .65 * mt - .42 * smooth(mu / .3) + .08 * Math.sin(t * .0012);
    g.rotation.x = .07 * Math.sin(mt * Math.PI);
    // памятка поднимается из горловины мешочка
    // полоска поднимается из горловины, но не выше края холста (иначе её срезает); пропорции — как у сложенного листа на странице
    const out = smooth((mu - .02) / .20);
    this.slip.position.y = .05 + .62 * out;
    this.slip.scale.x = this.slipAspect ? Math.min(1.6, Math.max(.4, this.slipAspect * .64 / .25)) : 1;
    this.slip.rotation.z = .05 * Math.sin(out * Math.PI);
    this.slip.material.opacity = this.slipFade; this.slip.material.transparent = this.slipFade < .999; this.slip.visible = this.slipFade > .01 && out > .001;
    this.r.render(this.scene, this.cam);
  }
  // экранный прямоугольник выступающей части памятки (центр и размер в px)
  slipRect() {
    if (!this.w) return null;
    this.group.updateMatrixWorld(true);
    const s = this.slip, hw = .125, top = .32; // вся полоска целиком
    const a = V3(-hw, top, 0).applyMatrix4(s.matrixWorld).project(this.cam), b = V3(hw, -top, 0).applyMatrix4(s.matrixWorld).project(this.cam);
    const rc = this.r.domElement.getBoundingClientRect();
    const X = v => rc.left + (v.x * .5 + .5) * rc.width, Y = v => rc.top + (-v.y * .5 + .5) * rc.height;
    return { x: (X(a) + X(b)) / 2, y: (Y(a) + Y(b)) / 2, w: Math.abs(X(b) - X(a)), h: Math.abs(Y(b) - Y(a)) };
  }
}
