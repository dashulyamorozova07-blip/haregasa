// HAREGASA — физический прозрачный японский зонт.
// Единый купол без разрывов, сварные швы, металлические спицы и распорки, бегунок,
// наконечник, зелёная J-ручка со световым индикатором, капли и стекающая вода.
import * as THREE from 'three';
import { canopyPattern } from './botanica.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// свет добавляется к цвету, не трогая альфу холста: свечение поверх страницы, без тёмных подложек
const ADD = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
// спрайты: цвет×альфа, альфа копится — пиксели остаются «честными» (premultiplied), иначе Safari выкидывает свечение вне стекла купола
const ADDS = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
// погода: honest premultiplied «over» — золотое солнце остаётся золотым на зелёном фоне, а не белеет, как при сложении
const OVER = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor };
const PMA = 'vec4 pmA(vec3 c){ c *= 1.4; return vec4(c, clamp(max(c.r, max(c.g, c.b)), 0., 1.)); }\n';
const TAU = Math.PI * 2, RIBS = 12, SECT = TAU / RIBS;

// форма купола: исходные пропорции сайта (радиус 1, вершина 1.05, провис .65)
export function domePoint(q, a, out = V3()) {
  const f = ((a % SECT) + SECT) % SECT / SECT, s = Math.sin(Math.PI * f);
  const qq = q * (1 - .032 * s * Math.pow(q, 4));          // фестоны кромки между спицами
  const sag = .018 * s * q * (1 - .35 * q);                 // ткань натянута между спицами — чуть ниже дуги спицы
  return out.set(qq * Math.cos(a), 1.05 - .65 * qq * qq - sag, qq * Math.sin(a));
}
export const canopyHeight = r => 1.05 - .65 * r * r;
function domeNormal(q, a) {
  if (q < .003) return V3(0, 1, 0);
  const e = .002, p = domePoint(q, a), pa = domePoint(q, a + e).sub(p), pq = domePoint(Math.max(0, q - e), a).sub(p).negate();
  const n = new THREE.Vector3().crossVectors(pa, pq).normalize(); if (n.y < 0) n.negate(); return n;
}
export { domeNormal };

function tube(points, r, mat, seg = 64, radial = 8, closed = false) {
  return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, closed), seg, r, radial, closed), mat);
}

// мягкая круглая текстура для свечений
export function softSprite(size = 128, stops = [[0, 'rgba(255,255,255,1)'], [.35, 'rgba(255,255,255,.35)'], [1, 'rgba(255,255,255,0)']]) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); stops.forEach(s => gr.addColorStop(s[0], s[1]));
  g.fillStyle = gr; g.fillRect(0, 0, size, size); const t = new THREE.CanvasTexture(c); return t;
}

// объём материалов зонта: контактные тени в местах стыков, мягкий терминатор, передние спицы светлее задних
function depthFx(mat, { ys = [], w = .03, k = .35, depth = false, edge = 0 } = {}) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = sh => {
    if (prev) prev(sh);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vOY; varying float vDz;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOY = position.y; vDz = -(modelViewMatrix * vec4(position, 1.)).z + (modelViewMatrix * vec4(0., .3, 0., 1.)).z;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vOY; varying float vDz;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { float cAO = 1.0;
          ${ys.map(y => `cAO *= 1.0 - ${k.toFixed(3)} * exp(-pow((vOY - (${y.toFixed(4)})) / ${w.toFixed(4)}, 2.0));`).join('\n')}
          float gE = ${edge.toFixed(3)} > 0.0 ? mix(1.0 - ${edge.toFixed(3)}, 1.0, smoothstep(0.0, 0.85, abs(dot(normalize(normal), normalize(vViewPosition))))) : 1.0;
          float gD = ${depth ? '1.0' : '0.0'} > 0.5 ? 1.08 - .30 * smoothstep(-.45, .75, vDz) : 1.0;
          float gM = cAO * gE * gD;
          reflectedLight.directDiffuse *= mix(1.0, gM, .8); reflectedLight.indirectDiffuse *= gM;
          reflectedLight.directSpecular *= mix(1.0, gM, .6); reflectedLight.indirectSpecular *= mix(1.0, gM, .85); }`);
  };
  mat.customProgramCacheKey = () => 'dfx' + ys.join(',') + w + k + depth + edge;
  return mat;
}

export function buildUmbrella({ env, bgTex = null, droplets = 700, quality = 1 } = {}) {
  const root = new THREE.Group();          // локальные координаты зонта (как в исходной модели)
  const canopy = new THREE.Group(), frame = new THREE.Group(), handle = new THREE.Group();
  root.add(canopy, frame, handle);
  const U = { root, canopy, frame, handle, uniforms: {} };

  // ---------- купол: одна непрерывная поверхность ----------
  const NA = RIBS * Math.round(14 * quality), NQ = Math.round(46 * quality);
  const pos = [], nor = [], uv = [], idx = [];
  for (let j = 0; j <= NQ; j++) {
    const q = Math.pow(j / NQ, .85);
    for (let i = 0; i <= NA; i++) { // шов развёртки по спице: колонка дублируется, чтобы орнамент не «схлопывался»
      const a = i / NA * TAU; const p = domePoint(q, a); pos.push(p.x, p.y, p.z); uv.push(i / NA * RIBS, q);
      if (j < NQ && i < NA) { const W = NA + 1, A = j * W + i, B = j * W + i + 1, C = (j + 1) * W + i, D = (j + 1) * W + i + 1; idx.push(A, C, B, B, C, D); }
    }
  }
  const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); cg.setIndex(idx); cg.computeVertexNormals();
  const glassU = { uPat: { value: canopyPattern() }, uInk: { value: new THREE.Color(0x2d6650) }, uBg: { value: bgTex }, uRes: { value: new THREE.Vector2(1, 1) }, uHasBg: { value: bgTex ? 1 : 0 }, uWet: { value: 1 }, uTime: { value: 0 }, uWarm: { value: 0 }, uWarmCol: { value: new THREE.Color(0xffe6b8) } };
  U.uniforms.glass = glassU;
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xdcede4, metalness: 0, roughness: .075, transparent: true, side: THREE.DoubleSide, depthWrite: false,
    envMap: env, envMapIntensity: .9, clearcoat: .75, clearcoatRoughness: .04, specularIntensity: .8, ior: 1.49,
  });
  glass.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, glassU);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vUvG;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvUvG = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D uPat; uniform vec3 uInk; uniform sampler2D uBg; uniform vec2 uRes; uniform float uHasBg; uniform float uWet; uniform float uTime; uniform float uWarm; uniform vec3 uWarmCol; varying vec2 vUvG;`)
      .replace('#include <opaque_fragment>', `
      vec3 Vd = normalize(vViewPosition);
      float ndv = abs(dot(normalize(normal), Vd));
      float fres = pow(1.0 - ndv, 2.6);
      // сварные швы и лёгкая мутность ПВХ ближе к кромке
      float seam = smoothstep(0.035, 0.0, abs(fract(vUvG.x) - 0.5) - 0.465);
      float haze = 0.02 + 0.04 * smoothstep(0.55, 1.0, vUvG.y);
      vec3 col = outgoingLight * vec3(.52, .6, .56);   // без молочной заливки: цвет даёт фон, отражения и блики
      float alpha = clamp(haze + 0.5 * fres + 0.16 * seam, 0.0, 0.85);
      if (uHasBg > 0.5) {
        // преломление: фон сдвигается по нормали — купол работает как линза
        vec2 suv = gl_FragCoord.xy / uRes;
        vec2 off = normal.xy * (0.028 + 0.05 * fres);
        vec3 bg = vec3(texture2D(uBg, suv + off * 1.03).r, texture2D(uBg, suv + off).g, texture2D(uBg, suv + off * 0.97).b);
        float refr = 0.16 + 0.26 * fres;
        col = mix(col, bg * vec3(0.93, 1.0, 0.96) * 1.04, refr * (1.0 - fres * 0.5));
        alpha = max(alpha, refr);
      }
      // мягкие блики по изгибу каждой секции купола и усиленное отражение по краю (Френель)
      { vec3 Nn = normalize(normal); if (!gl_FrontFacing) Nn = -Nn;
        vec3 Rv = reflect(-Vd, Nn);                                   // отражение меняется вместе с углом обзора
        float front = gl_FrontFacing ? 1.0 : 0.42;                    // дальняя стенка мягче и менее контрастная
        float secB = smoothstep(.12, .5, fract(vUvG.x)) * smoothstep(.88, .5, fract(vUvG.x)); float curv = 1.0 - vUvG.y * .55;
        float skyT = smoothstep(-.25, .95, Rv.y); vec3 skyC = mix(vec3(.30, .48, .43), vec3(.88, .97, .93), skyT);   // зеленоватый низ → светлое небо
        float sb = pow(max(dot(Rv, normalize(vec3(.35, .82, .45))), 0.), 16.0), sb2 = pow(max(dot(Rv, normalize(vec3(-.55, .55, .62))), 0.), 28.0);
        float hl = (sb * .22 + sb2 * .13) * (.45 + .55 * secB) * front;  // вытянутые блики, повторяющие изгиб секций
        col += skyC * pow(fres, 1.7) * .34 * front;                    // Френель: отражение по краям
        col += vec3(.90, .98, .94) * hl;
        col += vec3(.80, .92, .86) * secB * curv * (.04 + .06 * pow(1.0 - ndv, 2.0)) * front;
        col += vec3(.45, .76, .66) * pow(fres, 1.8) * .10 * front;      // холодный зеленоватый рефлекс окружения снаружи
        if (!gl_FrontFacing) col += uWarmCol * uWarm * .12 * (.6 + .4 * ndv);   // тёплый отсвет на внутренней стороне
        float gray = dot(col, vec3(.333)); col = mix(col, vec3(gray) * vec3(.94, 1.0, .97), gl_FrontFacing ? 0.0 : .22);
        alpha = clamp(alpha + hl * .55 + pow(fres, 1.7) * .08 * front, 0.0, 0.9); }
      col += seam * vec3(0.10, 0.12, 0.11);
      // солнце под куполом: матовый ПВХ светится изнутри тёплым, ярче к центру, мягче к кромке
      float inner = uWarm * (0.85 - 0.35 * smoothstep(0.0, 1.0, vUvG.y)) * (0.8 + 0.2 * ndv);
      col = mix(col, uWarmCol, clamp(inner, 0.0, 0.8));
      alpha = max(alpha, clamp(inner * 0.85, 0.0, 0.7));
      // ботаническая гравюра по краю купола: нефритовая краска на винире (в тон рукоятке), матовая, ловит свет и блик
      float pat = texture2D(uPat, vec2(vUvG.x * 0.5, vUvG.y), -0.7).a;
      vec3 inkLit = uInk * (0.72 + 0.4 * ndv) + vec3(0.9, 1.0, 0.95) * pow(fres, 3.0) * 0.25;
      col = mix(col, inkLit, pat * 0.95);
      alpha = max(alpha, pat * 0.92);
      gl_FragColor = vec4(col, alpha * diffuseColor.a);`);
  };
  const dome = new THREE.Mesh(cg, glass); dome.renderOrder = 5; canopy.add(dome); U.dome = dome;

  // швы и подвёрнутая кромка (прозрачный ПВХ, чуть плотнее купола)
  const seamMat = new THREE.MeshPhysicalMaterial({ color: 0xf0f7f1, transparent: true, opacity: .38, roughness: .2, envMap: env, envMapIntensity: 1, depthWrite: false });
  for (let k = 0; k < RIBS; k++) {
    const a = k * SECT, pts = [];
    for (let j = 0; j <= 30; j++) { const q = j / 30; const p = domePoint(q, a + 1e-4), n = domeNormal(Math.max(.02, q), a + 1e-4); pts.push(p.add(n.multiplyScalar(.0035))); }
    const m = tube(pts, .0042, seamMat, 48, 5); m.renderOrder = 6; canopy.add(m);
  }
  const rimPts = []; for (let i = 0; i <= 240; i++) { const a = i / 240 * TAU; rimPts.push(domePoint(.998, a)); }
  const rim = tube(rimPts, .0065, seamMat, 360, 6, true); rim.renderOrder = 6; canopy.add(rim);

  // ---------- каркас ----------
  const steel = new THREE.MeshStandardMaterial({ color: 0xa7b3ad, metalness: .92, roughness: .28, envMap: env, envMapIntensity: 1.2 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x6f7b76, metalness: .9, roughness: .34, envMap: env, envMapIntensity: 1 });
  const ivory = new THREE.MeshPhysicalMaterial({ color: 0xe8eee6, roughness: .3, clearcoat: .6, envMap: env, envMapIntensity: .9 });
  depthFx(steel, { depth: true }); depthFx(darkSteel, { depth: true }); depthFx(ivory, { depth: true });
  const runnerY = .34;
  for (let k = 0; k < RIBS; k++) {
    const a = k * SECT, pts = [];
    for (let j = 1; j <= 34; j++) { const q = j / 34 * .995; const p = domePoint(q, a + 1e-4), n = domeNormal(q, a + 1e-4); pts.push(p.sub(n.multiplyScalar(.011))); }
    // спица: U-профиль имитируем трубкой + тонкое ребро
    frame.add(tube(pts, .0058, steel, 64, 6));
    // наконечник спицы
    const tipP = domePoint(.997, a + 1e-4); const tipG = new THREE.CapsuleGeometry(.0085, .03, 4, 8); const tip = new THREE.Mesh(tipG, ivory);
    tip.position.copy(tipP).add(V3(0, -.012, 0)); const dir = domePoint(.997, a).sub(domePoint(.95, a)).normalize(); tip.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); frame.add(tip);
    // распорка от бегунка к спице + шарнир
    const joint = domePoint(.56, a + 1e-4).sub(domeNormal(.56, a).multiplyScalar(.017));
    frame.add(tube([V3(.024 * Math.cos(a), runnerY + .02, .024 * Math.sin(a)), joint], .0046, darkSteel, 12, 6));
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(.0085, .0085, .016, 10), darkSteel); hinge.position.copy(joint); hinge.rotation.set(0, -a, Math.PI / 2); frame.add(hinge);
  }
  // бегунок, верхняя втулка, наконечник
  const lathe = (pts, mat, y = 0) => { const m = new THREE.Mesh(new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 32), mat); m.position.y = y; return m; };
  frame.add(lathe([[0, -.06], [.020, -.06], [.026, -.05], [.026, .04], [.022, .055], [.0125, .06]], darkSteel, runnerY));
  frame.add(lathe([[0, -.03], [.03, -.03], [.034, -.02], [.034, .02], [.012, .03]], darkSteel, 1.015));
  frame.add(lathe([[0, 0], [.036, 0], [.036, .006], [.014, .014], [.011, .02]], ivory, 1.052));
  frame.add(lathe([[0, 0], [.0105, 0], [.0095, .12], [.012, .13], [.012, .16], [.006, .175], [0, .178]], ivory, 1.06));
  // стержень (телескопический: два диаметра)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(.0105, .0105, 1.06, 16), steel); shaft.position.y = 1.05 - .53; frame.add(shaft);
  const shaft2 = new THREE.Mesh(new THREE.CylinderGeometry(.0122, .0122, .76, 16), steel); shaft2.position.y = -.25; frame.add(shaft2);
  const ferrule = lathe([[.0122, 0], [.0145, .004], [.0145, .02], [.0108, .024]], darkSteel, -.01); frame.add(ferrule);

  // ---------- ручка: нефрит, ореховая вставка, латунь ----------
  const jadeTex = (() => {
    const W = 512, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const id = g.createImageData(W, H), d = id.data;
    const n2 = (x, y) => { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
    const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      return (n2(xi, yi) * (1 - u) + n2(xi + 1, yi) * u) * (1 - v) + (n2(xi, yi + 1) * (1 - u) + n2(xi + 1, yi + 1) * u) * v; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const X = x / W * 18, Y = y / H * 4.5; // шов по окружности — бесшовно по y не нужно: мелкий масштаб
      let f = 0, a = .5, k = 1; for (let o = 0; o < 5; o++) { f += a * vn(X * k + 3.1, Y * k); a *= .5; k *= 2.1; }
      const vein = Math.pow(1 - Math.abs(Math.sin((X * .9 + f * 3.2) * 1.3)), 9) * .55;
      const cloud = f;
      const i = (y * W + x) * 4;
      const r = 120 + cloud * 46 + vein * 70, gg = 160 + cloud * 46 + vein * 60, bb = 120 + cloud * 30 + vein * 55;
      d[i] = r; d[i + 1] = gg; d[i + 2] = bb; d[i + 3] = 255;
    }
    g.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  })();
  const jade = new THREE.MeshPhysicalMaterial({ map: jadeTex, color: 0xc4ddc6, roughness: .22, clearcoat: 1, clearcoatRoughness: .08, sheen: .5, sheenColor: new THREE.Color(0xd8f2dc), envMap: env, envMapIntensity: 1.0, specularIntensity: .8 });
  // мягкое «подповерхностное» свечение камня: края светлее
  jade.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      float rimJ = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0);
      reflectedLight.indirectDiffuse += diffuseColor.rgb * (0.10 + 0.22 * rimJ) * vec3(0.75, 1.0, 0.8);`); };
  const wood = (() => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#7a4a26'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) { const x = Math.random() * 256; g.strokeStyle = `rgba(${40 + Math.random() * 40},${20 + Math.random() * 20},10,${.15 + Math.random() * .25})`; g.lineWidth = .6 + Math.random() * 2; g.beginPath(); g.moveTo(x, 0); for (let y = 0; y <= 256; y += 16) g.lineTo(x + Math.sin(y * .03 + i) * 4, y); g.stroke(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  })();
  const walnut = new THREE.MeshPhysicalMaterial({ map: wood, roughness: .42, clearcoat: .8, clearcoatRoughness: .25, envMap: env, envMapIntensity: .6 });
  depthFx(walnut, { ys: [.08, -.08], w: .022, k: .42, edge: .2 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd2b06a, metalness: 1, roughness: .26, envMap: env, envMapIntensity: 1.3 });
  depthFx(brass, { edge: .1 });
  U.brass = brass;
  const gripR = .046;
  // ореховая вставка между латунными кольцами
  const coll = new THREE.Mesh(new THREE.CylinderGeometry(.044, .044, .16, 40, 1), walnut); coll.position.y = -.70; handle.add(coll);
  for (const y of [-.62, -.78]) { handle.add(lathe([[.0125, -.008], [.047, -.008], [.049, -.004], [.049, .004], [.047, .008], [.0125, .008]], brass, y)); }
  // нефритовая ручка — одна непрерывная трубка: прямой участок и J-изгиб, со скруглённым торцом
  depthFx(jade, { ys: [-.786], w: .03, k: .32, edge: .12 });
  const hook = [V3(0, -.786, 0), V3(0, -.86, 0), V3(0, -.94, 0), V3(0, -1.01, 0)];
  for (let i = 1; i <= 40; i++) { const a = i / 40 * Math.PI; hook.push(V3(-.19 + .19 * Math.cos(a), -1.06 - .23 * Math.sin(a) + .0, 0)); }
  hook.splice(4, 0, V3(0, -1.045, 0));
  const hc = new THREE.CatmullRomCurve3(hook, false, 'centripetal');
  const TS = 220, RS = 28; const hg = new THREE.TubeGeometry(hc, TS, gripR, RS, false);
  { const P = hg.attributes.position, fr = hc.computeFrenetFrames(TS, false), L = hc.getLength();
    for (let i = 0; i <= TS; i++) {
      const u = i / TS, c0 = hc.getPointAt(u); const s = (1 - u) * L; const capL = gripR * 1.05;
      const k = s < capL ? Math.sqrt(Math.max(0, 1 - Math.pow(1 - s / capL, 2))) : 1;     // полусферический торец
      const tg = hc.getTangentAt(u);
      for (let j = 0; j <= RS; j++) {
        const id = i * (RS + 1) + j; const v = V3(P.getX(id), P.getY(id), P.getZ(id)).sub(c0);
        v.multiplyScalar(k); const tip = s < capL ? (capL - s) * .0 : 0; P.setXYZ(id, c0.x + v.x + tg.x * tip, c0.y + v.y + tg.y * tip, c0.z + v.z + tg.z * tip);
      }
    }
    hg.computeVertexNormals(); const uv = hg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3, uv.getY(i)); }
  handle.add(new THREE.Mesh(hg, jade));
  U.gripR = gripR; U.gripY = -.90; U.hook = hook;
  const enamel = new THREE.MeshPhysicalMaterial({ color: 0xf1efe8, roughness: .32, metalness: 0, clearcoat: .8, clearcoatRoughness: .18, envMap: env, envMapIntensity: .9 });
  U.enamel = enamel; shaft.material = depthFx(enamel.clone(), { ys: [.53, -.53], w: .05, k: .3, depth: true, edge: .16 }); shaft2.material = depthFx(enamel.clone(), { ys: [.38, -.38], w: .05, k: .3, depth: true, edge: .16 }); ferrule.material = enamel;
  // световой индикатор — тонкая инкрустированная полоска на внешней стороне дуги
  const ledOn = new THREE.MeshStandardMaterial({ color: 0xf4fae6, emissive: 0xe6f6c4, emissiveIntensity: 1.6, roughness: .3 });
  const ledOff = new THREE.MeshStandardMaterial({ color: 0x9bb89f, emissive: 0x0, roughness: .35 });
  U.leds = []; U.ledGlows = [];
  const glowTex = softSprite(64);
  for (let i = 0; i < 14; i++) {
    const a = (3 + i * 1.02) / 40 * Math.PI; const c = V3(-.19 + .19 * Math.cos(a), -1.06 - .23 * Math.sin(a), 0);
    const tang = V3(-Math.sin(a) * .19, -Math.cos(a) * .23, 0).normalize();
    const out = V3(0, 0, 1);
    const led = new THREE.Mesh(new THREE.CapsuleGeometry(.0026, .009, 3, 8), ledOn); led.position.copy(c).addScaledVector(out, gripR - .0012); led.quaternion.setFromUnitVectors(V3(0, 1, 0), tang); handle.add(led);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xe2f4c0, transparent: true, opacity: .35, ...ADDS, depthWrite: false }));
    sp.scale.setScalar(.05); sp.position.copy(led.position).addScaledVector(out, .006); handle.add(sp);
    U.leds.push(led); U.ledGlows.push(sp);
  }
  U.setCharge = (c, t = 0) => {
    const n = c * 14;
    U.leds.forEach((l, i) => {
      const on = clamp01(n - i); l.material = on > .02 ? ledOn : ledOff;
      U.ledGlows[i].material.opacity = .32 * on * (.85 + .15 * Math.sin(t * .003 + i * .5));
      U.ledGlows[i].visible = on > .02;
    });
  };

  // ---------- капли воды на куполе ----------
  if (droplets) {
    const dropMat = new THREE.MeshPhysicalMaterial({ color: 0xf4fbf6, roughness: .02, metalness: 0, transparent: true, opacity: .4, envMap: env, envMapIntensity: 2.2, clearcoat: 1, depthWrite: false, specularIntensity: 1 });
    dropMat.onBeforeCompile = sh => { sh.uniforms.uBg = glassU.uBg; sh.uniforms.uRes = glassU.uRes; sh.uniforms.uHasBg = glassU.uHasBg; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uBg; uniform vec2 uRes; uniform float uHasBg;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if (uHasBg > .5) { vec2 dUv = gl_FragCoord.xy / uRes; vec3 dBg = texture2D(uBg, dUv - normalize(normal).xy * .045).rgb; totalEmissiveRadiance += dBg * .38; } // линза: перевёрнутое, чуть искажённое окружение
      { vec3 dN = normalize(normal); float dF = pow(1.0 - abs(dot(dN, normalize(vViewPosition))), 2.4); float dB = clamp(-dN.y, 0.0, 1.0);
        reflectedLight.indirectDiffuse *= 1.0 - .22 * dB;                              // тёмный нижний край — преломление
        reflectedLight.indirectSpecular += vec3(.55, .72, .66) * dF * .30;             // мягкий ободок
        reflectedLight.directSpecular += vec3(.7, .85, .78) * dB * (.4 + dF) * .09; }`); };
    const dg = new THREE.SphereGeometry(1, 10, 6, 0, TAU, 0, Math.PI / 2);
    const inst = new THREE.InstancedMesh(dg, dropMat, droplets); inst.renderOrder = 7;
    const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), s4 = V3();
    let rnd = 1; const R = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < droplets; i++) {
      const q = Math.sqrt(.004 + R() * .99) * .985, a = R() * TAU; const p = domePoint(q, a), n = domeNormal(Math.max(q, .02), a);
      const big = R(); const r = .0035 + Math.pow(big, 3.2) * .016;
      q4.setFromUnitVectors(V3(0, 1, 0), n); s4.set(r * (1 + R() * .35), r * .42, r);
      // капли на крутом склоне вытягиваются вниз
      p.addScaledVector(n, r * .05); m4.compose(p, q4, s4); inst.setMatrixAt(i, m4);
    }
    canopy.add(inst); U.drops = inst;
    // стекающие капли
    const runN = 16, runG = new THREE.SphereGeometry(1, 10, 8);
    const run = new THREE.InstancedMesh(runG, dropMat, runN); run.renderOrder = 8; canopy.add(run);
    const fall = new THREE.InstancedMesh(runG, dropMat, runN); fall.renderOrder = 8; frame.add(fall);
    U.runners = Array.from({ length: runN }, (_, i) => ({ a: (Math.floor(R() * RIBS) + .25 + R() * .5) * SECT, q: R(), v: 0, wait: R() * 4, fy: 0, fv: 0, fx: 0, fz: 0, falling: false, size: .007 + R() * .006 }));
    U.run = run; U.fall = fall;
  }

  // ---------- погодный объём под куполом: мягкое рассеянное свечение ----------
  const glowU = { uColor: { value: new THREE.Color(0xffe2a8) }, uStrength: { value: 1 }, uTime: { value: 0 } };
  U.uniforms.glow = glowU;
  const glowMat = new THREE.ShaderMaterial({
    uniforms: glowU, transparent: true, depthWrite: false, ...ADD, side: THREE.BackSide,
    vertexShader: `varying vec3 vL; varying vec3 vN; varying vec3 vV;
      void main(){ vL = position; vec4 mv = modelViewMatrix*vec4(position,1.); vV = -mv.xyz; vN = normalMatrix*normal; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: PMA + `uniform vec3 uColor; uniform float uStrength; uniform float uTime; varying vec3 vL; varying vec3 vN; varying vec3 vV;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,45.164)))*43758.5453); }
      float n3(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        float facing = abs(dot(normalize(vN), normalize(vV)));
        float body = pow(facing, 1.6);                         // толща объёма: в центре плотнее, к краям растворяется
        float top = smoothstep(-1.05, .75, vL.y);              // свет рождается у купола и мягко тает вниз
        float n = n3(vL*2.3 + vec3(0., -uTime*.05, uTime*.03))*.55 + n3(vL*5.1 + uTime*.07)*.45;
        float a = body * top * (.72 + .5*n) * uStrength;
        gl_FragColor = pmA(uColor * a * .34);
      }`,
  });
  const vol = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), glowMat); vol.scale.set(.86, .98, .86); vol.position.y = .02; vol.renderOrder = 3; root.add(vol); U.volume = vol;
  // тёплая «подкупольная» подсветка — освещает спицы, руку и лицо
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: softSprite(128, [[0, 'rgba(255,255,255,.9)'], [.4, 'rgba(255,255,255,.25)'], [1, 'rgba(255,255,255,0)']]), color: 0xffe2a8, transparent: true, ...ADDS, depthWrite: false, opacity: .5 }));
  halo.position.set(0, .72, 0); halo.scale.set(1.25, .62, 1); root.add(halo); U.halo = halo;
  const light = new THREE.PointLight(0xffdfae, 2.2, 7, 1.6); light.position.set(0, .62, .05); root.add(light); U.light = light;

  // ---------- частицы погоды под куполом ----------
  U.weather = buildWeather();
  root.add(U.weather.points);

  U.update = (tms, st) => {
    const t = tms * .001; glowU.uTime.value = t; glassU.uTime.value = t;
    if (U.runners) updateRunners(U, st.dt, st.rain);
    U.weather.update(t, st);
  };
  return U;
}
const clamp01 = x => Math.max(0, Math.min(1, x));

function updateRunners(U, dt, rain) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = V3(), up = V3(0, 1, 0);
  U.runners.forEach((r, i) => {
    if (!r.falling) {
      if (r.wait > 0) { r.wait -= dt; s.set(0, 0, 0); m.compose(V3(), q, s); U.run.setMatrixAt(i, m); }
      else {
        // капля скатывается по склону с ускорением, подтормаживая на сухих участках
        const slope = .25 + 1.3 * r.q; r.v = Math.min(.55, r.v + dt * slope * (.5 + .5 * Math.sin(r.q * 40 + i)) * .9);
        r.q += r.v * dt * .55;
        const p = domePoint(Math.min(.997, r.q), r.a), n = domeNormal(Math.max(.03, Math.min(.99, r.q)), r.a);
        const d = domePoint(Math.min(.999, r.q + .01), r.a).sub(domePoint(Math.min(.997, r.q), r.a)).normalize();
        q.setFromUnitVectors(up, d); const stretch = 1 + r.v * 3.5; s.set(r.size * .8, r.size * stretch, r.size * .45);
        p.addScaledVector(n, r.size * .2); m.compose(p, q, s); U.run.setMatrixAt(i, m);
        if (r.q >= .997) { // срывается с кромки
          r.falling = true; const e = domePoint(.999, r.a); r.fx = e.x; r.fy = e.y - .02; r.fz = e.z; r.fv = 0;
        }
      }
    }
    if (r.falling) {
      r.fv += dt * 9.8 * .4; r.fy -= r.fv * dt;
      s.set(r.size * .7, r.size * (1.2 + r.fv * .6), r.size * .7); m.compose(V3(r.fx, r.fy, r.fz), q.identity(), s); U.fall.setMatrixAt(i, m);
      if (r.fy < -3.2) { r.falling = false; r.q = .15 + Math.random() * .4; r.v = 0; r.wait = 1 + Math.random() * 5 / Math.max(.2, rain); s.set(0, 0, 0); m.compose(V3(), q, s); U.fall.setMatrixAt(i, m); }
    } else { s.set(0, 0, 0); m.compose(V3(), q, s); U.fall.setMatrixAt(i, m); }
  });
  U.run.instanceMatrix.needsUpdate = true; U.fall.instanceMatrix.needsUpdate = true;
}

// Погода под куполом: солнце (пылинки), снег, тёплый дождь, ветер.
function buildWeather() {
  const N = 900; const seed = new Float32Array(N * 4); const kind = new Float32Array(N);
  let rnd = 7; const R = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) { seed[i * 4] = R(); seed[i * 4 + 1] = R(); seed[i * 4 + 2] = R(); seed[i * 4 + 3] = R(); kind[i] = i % 4; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4)); g.setAttribute('kind', new THREE.BufferAttribute(kind, 1));
  const u = { uTime: { value: 0 }, uW: { value: new THREE.Vector4(1, 0, 0, 0) }, uAlpha: { value: 1 }, uPx: { value: 300 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, ...OVER,
    vertexShader: `attribute vec4 seed; attribute float kind; uniform float uTime; uniform vec4 uW; uniform float uPx; uniform float uAlpha;
      varying float vA; varying float vK; varying float vRot;
      void main(){
        float w = kind < .5 ? uW.x : kind < 1.5 ? uW.y : kind < 2.5 ? uW.z : uW.w;
        vK = kind; vRot = 0.;
        float r = sqrt(seed.x) * .86; float a = seed.y * 6.2832; float y; float sz;
        if (kind < .5) {           // солнечные пылинки: медленный дрейф и мерцание
          a += uTime * .04 * (seed.w - .5); y = .82 - fract(seed.z + uTime * .006) * 3.1 + .04 * sin(uTime * .7 + seed.w * 9.); r *= 1. + max(0., -y) * .32;
          sz = 1.9 + 2.8 * seed.w; w *= .55 + .45 * sin(uTime * (1.5 + seed.w * 2.) + seed.x * 30.);
        } else if (kind < 1.5) {   // снег: мягкие хлопья с покачиванием
          y = .8 - fract(seed.z + uTime * (.045 + .03 * seed.w)) * 1.95; r += .03 * sin(uTime * 1.1 + seed.w * 12.); a += .25 * sin(uTime * .3 + seed.z * 6.);
          sz = 3.0 + 5.0 * seed.w * seed.w;
        } else if (kind < 2.5) {   // тёплый дождь: редкие тонкие капли
          y = .8 - fract(seed.z + uTime * (.38 + .2 * seed.w)) * 1.95; sz = 9. + 6. * seed.w;
        } else {                   // ветер: струи по спирали
          a += uTime * (.55 + .5 * seed.w); y = .75 - fract(seed.z + uTime * .03) * 1.85 + .06 * sin(a * 2. + uTime); r = .25 + .6 * seed.x; sz = 10. + 6. * seed.w; vRot = a;
        }
        vec3 p = vec3(cos(a) * r, y, sin(a) * r);
        float top = 1.05 - .65 * r * r - .06;
        float edge = kind < .5 ? smoothstep(1.55, .9, r) * smoothstep(-2.3, -1.4, y) * smoothstep(top, top - .14, y) : smoothstep(.95, .62, r) * smoothstep(-1.08, -.72, y) * smoothstep(top, top - .14, y);
        vA = w * edge * uAlpha;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_PointSize = sz * uPx / max(.3, -mv.z) * .01;
        gl_Position = projectionMatrix * mv;
        if (vA < .002) gl_PointSize = 0.;
      }`,
    fragmentShader: PMA + `varying float vA; varying float vK; varying float vRot;
      void main(){
        vec2 p = gl_PointCoord - .5; float a;
        if (vK < .5) { a = smoothstep(.5, .0, length(p)); a = a * a; gl_FragColor = pmA(vec3(1., .68, .24) * a * vA * 1.1); return; }
        if (vK < 1.5) { a = smoothstep(.5, .15, length(p)); gl_FragColor = pmA(vec3(.92, .96, 1.) * a * vA * .9); return; }
        if (vK < 2.5) { a = smoothstep(.06, .0, abs(p.x)) * smoothstep(.5, .1, abs(p.y)); gl_FragColor = pmA(vec3(1., .9, .72) * a * vA * .75); return; }
        vec2 q = vec2(p.x * cos(vRot) - p.y * sin(vRot), p.x * sin(vRot) + p.y * cos(vRot));
        a = smoothstep(.05, .0, abs(q.y + .08 * sin(q.x * 6.))) * smoothstep(.5, .05, abs(q.x));
        gl_FragColor = pmA(vec3(.86, .96, .9) * a * vA * .7);
      }`,
  });
  const points = new THREE.Points(g, mat); points.frustumCulled = false; points.renderOrder = 4;
  return {
    points, u,
    update(t, st) { u.uTime.value = t; const w = st.weights || [1, 0, 0, 0]; u.uW.value.set(w[0], w[1], w[2], w[3]); u.uAlpha.value = st.gate; u.uPx.value = st.px; }
  };
}
