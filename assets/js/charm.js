// HAREGASA — омамори: парчовая ткань с вышивкой гладью, швы, витой шнур с узлом,
// мягкие складки у горловины. Памятка физически выходит из мешочка.
import * as THREE from 'three';

const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// силуэт: та же форма, что в рендере презентации — круглые нижние углы, гладкие бока, собранная горловина
const PR = [[0, .62, .10], [.012, .78, .30], [.045, .92, .66], [.13, 1, 1], [.64, 1, 1], [.75, .93, .88], [.86, .74, .62], [.95, .56, .4], [1, .48, .3]];
function spline(k) { // монотонный кубический сплайн: без изломов между точками
  const X = PR.map(p => p[0]), Y = PR.map(p => p[k]), n = X.length, D = [];
  for (let i = 0; i < n - 1; i++) D.push((Y[i + 1] - Y[i]) / (X[i + 1] - X[i]));
  const m = [D[0]]; for (let i = 1; i < n - 1; i++) m.push(D[i - 1] * D[i] <= 0 ? 0 : 2 * D[i - 1] * D[i] / (D[i - 1] + D[i])); m.push(D[n - 2]);
  return x => { let i = 0; while (i < n - 2 && x >= X[i + 1]) i++; const h = X[i + 1] - X[i], t = (x - X[i]) / h, a = t * t, b = a * t;
    return (2 * b - 3 * a + 1) * Y[i] + (b - 2 * a + t) * h * m[i] + (-2 * b + 3 * a) * Y[i + 1] + (b - a) * h * m[i + 1]; };
}
const SP = { 1: spline(1), 2: spline(2) };
function prof(v, k) { if (k === 1 && v < .13) { const t = Math.max(0, v / .13); return .76 + .24 * Math.pow(1 - Math.pow(1 - t, 2.3), 1 / 2.3); } return SP[k](v); }
const bulge = (s, v) => Math.pow(Math.max(0, 1 - s * s), .62) * Math.pow(Math.max(0, Math.sin(Math.PI * Math.min(1, v * 1.04))) + .02, .35);

// ткань и вышивка сняты в текстуру, чтобы омамори выглядело одинаково на любом устройстве
function fabricTextures() {
  const L = new THREE.TextureLoader(), at = f => new URL('../models/' + f, import.meta.url).href;
  const map = L.load(at('omamori_col.jpg')); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const bump = L.load(at('omamori_bmp.jpg')); bump.anisotropy = 8;
  return { map, bump };
}

export function buildPouch({ env, detail = 1 } = {}) {
  const group = new THREE.Group();
  const { map, bump } = fabricTextures();
  const fabric = new THREE.MeshPhysicalMaterial({ map, bumpMap: bump, bumpScale: 2.2, roughness: .8, sheen: .35, sheenRoughness: .5, sheenColor: new THREE.Color(0xcdb8ec), envMap: env, envMapIntensity: .3, side: THREE.DoubleSide });
  const N = Math.round(120 * detail), M = Math.round(170 * detail), pos = [], uv = [], idx = [];
  // две стороны: лицевая (u 0..0.5) и тыльная (0.5..1), сходятся в шов на кромке — без разрывов
  for (const side of [1, -1]) {
    const base = pos.length / 3;
    for (let j = 0; j <= M; j++) {
      const v = Math.pow(j / M, 1.35), w = prof(v, 1), d = prof(v, 2);
      for (let i = 0; i <= N; i++) {
        const s = i / N * 2 - 1, bu = bulge(s, v), top = smooth((v - .7) / .3);
        let z = .17 * d * bu;
        z += top * (.018 * Math.sin(s * 15 + 1.1) + .008 * Math.sin(s * 31)) * bu;            // складки горловины
        z += (1 - top) * .006 * Math.sin(s * 5 + v * 11 + side) * bu;
        z += .016 * Math.exp(-Math.pow((v - .70) / .12, 2)) * Math.sin(s * 15 + .6) * bu;      // натяжения ткани от перетяжки
        pos.push(.56 * w * s, -.78 + v * 1.56 - top * .02 * Math.cos(s * 15), z * side);
        uv.push(side > 0 ? (s + 1) / 4 : .5 + (1 - (s + 1) / 2) * .5, v);
        if (i < N && j < M) { const q = base + j * (N + 1) + i; if (side > 0) idx.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); else idx.push(q, q + N + 1, q + 1, q + 1, q + N + 1, q + N + 2); }
      }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const pouch = new THREE.Mesh(g, fabric); group.add(pouch);
  const tube = (P, r, m, closed, seg) => { const q = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P, closed), seg || P.length * 2, r, 8, closed), m); group.add(q); return q; };
  // шов-окантовка по кромке (боковины и низ)
  const piping = new THREE.MeshPhysicalMaterial({ color: 0x5c4776, roughness: .7, sheen: .3, sheenColor: new THREE.Color(0xb9a3d6), envMap: env, envMapIntensity: .3 });
  const seam = []; for (let j = 0; j <= 120; j++) { const v = Math.pow(j / 120, 1.6) * .995; seam.push(V3(-.56 * prof(v, 1), -.78 + v * 1.56, 0)); }
  tube(seam, .013, piping, false, 360); tube(seam.map(p => V3(-p.x, p.y, 0)), .013, piping, false, 360);
  tube([-1, -.5, 0, .5, 1].map(q => V3(.56 * .76 * q, -.78, 0)), .013, piping, false, 12);
  // витой шнур: петля, узел и двойная перетяжка поверх ткани
  const cordMat = new THREE.MeshPhysicalMaterial({ color: 0xcbb8de, roughness: .6, sheen: .4, sheenColor: new THREE.Color(0xf2e6ff), envMap: env, envMapIntensity: .4 });
  const LN = 360, loop = []; for (let i = 0; i < LN; i++) { const a = i / LN * Math.PI * 2; loop.push(V3(.14 * Math.sin(a), .97 + .23 * Math.cos(a), .02 * Math.sin(2 * a))); }
  for (let k = 0; k < 2; k++) tube(loop.map((p, i) => {
    const t = loop[(i + 1) % LN].clone().sub(loop[(i + LN - 1) % LN]).normalize(), n = t.clone().cross(V3(0, 0, 1)).normalize(), b = t.clone().cross(n), th = i / LN * Math.PI * 22 + k * Math.PI;
    return p.clone().addScaledVector(n, Math.cos(th) * .0095).addScaledVector(b, Math.sin(th) * .0095); }), .0108, cordMat, true, 720);
  const knot = []; for (let i = 0; i < 150; i++) { const u = i / 150 * 4 * Math.PI, q = 2.5 * u, r = .034 * (2 + Math.cos(q)) * .5; knot.push(V3(r * Math.cos(u), .755 + .8 * r * Math.sin(u), .075 + .7 * .034 * Math.sin(q) * .5)); }
  tube(knot, .0115, cordMat, true, 420);
  const vt = (.70 + .78) / 1.56;
  for (const y of [.70, .678]) { const P = []; for (let i = 0; i < 120; i++) { const a = i / 120 * 2 * Math.PI, s = Math.cos(a) * .999; P.push(V3(.56 * prof(vt, 1) * s * 1.01, y, (.17 * prof(vt, 2) * bulge(s, vt) + .012) * (Math.sin(a) >= 0 ? 1 : -1))); } tube(P, .012, cordMat, true, 300); }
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
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.NoToneMapping; // цвет ткани без сдвига в розовый
    r.domElement.className = 'charm-webgl'; host.appendChild(r.domElement); this.r = r;
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 20); this.cam.position.set(0, 0, 6);
    const pm = new THREE.PMREMGenerator(r); const env = pm.fromScene(new THREE.Scene().add(new THREE.HemisphereLight(0xfff0e6, 0x5b5570, 2)), .04).texture;
    this.scene.add(new THREE.HemisphereLight(0xf2f7ee, 0x9a94ae, 1.5));
    const lamp = (c, i, x, y, z) => { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); this.scene.add(l); };
    lamp(0xf7f4f2, 3.1, -3.6, 2.6, 2.2); lamp(0xdcf2e6, .8, 3.6, .6, 1.4); lamp(0xffffff, .8, 1.5, 2.2, -3); // ключевой слева, мягкий справа, контровой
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
    if (w !== this.w || h !== this.h) { this.r.setSize(w, h, false); const half = 1.13; this.cam.left = -half * w / h; this.cam.right = half * w / h; this.cam.top = half + .27; this.cam.bottom = -half + .27; /* петля шнура целиком в кадре */ this.cam.updateProjectionMatrix(); this.w = w; this.h = h; }
    const g = this.group; g.position.y = .12;
    g.rotation.y = -.32 + .65 * mt - .42 * smooth(mu / .3) + .08 * Math.sin(t * .0012);
    g.rotation.x = .07 + .07 * Math.sin(mt * Math.PI);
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
