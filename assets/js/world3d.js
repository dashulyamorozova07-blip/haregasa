// Настоящая 3D-улица из Blender (assets/models/street.glb) — живой фон всего лендинга.
// Камера ходит по улице: у каждого раздела своё место (те же ракурсы, что в Blender), мышь и скролл
// слегка смещают камеру, туман и свет окон/фонарей считаются в реальном времени.
import * as THREE from 'three';
import { Drops3D } from './drops3d.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { DRACOLoader } from '../vendor/DRACOLoader.js';

const C = h => new THREE.Color(h);
// ракурсы из Blender (x, y, z — Z вверх) → three (x, z, −y); lens в мм при кадре 36 мм
const VIEWS = {
  hero: [[0.35, -2.4, 0.62], [0.6, 60, 2.6], 30], weather: [[0, 6, 1.25], [0, 70, 2.4], 32],
  anatomy: [[1.2, 3.5, 1.4], [-6, 10, 1.6], 28], calib: [[0.4, 12, 1.0], [-0.5, 40, 9], 24],
  autonomy: [[-0.6, 22, 0.5], [0.8, 90, 2.2], 40], feel: [[-1.6, -1.4, 1.0], [-3.5, 3, 0.9], 35],
  memo: [[-1.0, 30, 1.5], [6, 40, 1.5], 30], c07: [[0.6, 7.5, 1.55], [0, 50, 1.9], 28],
};
const B2T = p => [p[0], p[2], -p[1]];
const vfov = (lens, aspect) => { const h = 2 * Math.atan(18 / lens); return THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(h / 2) / Math.max(1, aspect))) ; };
// настроение разделов: густота тумана, экспозиция, свет окон
const MOOD = {
  // улица видна: главный и последний разделы
  hero: { fogD: .05, fog: '#4f7a70', expo: .92, win: 1.1, hemi: 1 }, c07: { fogD: .05, fog: '#4f7a70', expo: 1.0, win: 1.1, hemi: 1 },
  weather: { dim: .2, fogD: .085, fog: '#3f665d', expo: .9, win: 1, hemi: .85 }, feel: { dim: .12, fogD: .07, fog: '#44695f', expo: .95, win: 1.1, hemi: .9 },
  // «студия» и «ночь»: улица растворяется в густом изумрудном тумане, остаются отражения и тёплые огни
  anatomy: { dim: .72, fogD: .26, fog: '#17312b', expo: .8, win: .7, hemi: .45 }, calib: { dim: .6, fogD: .22, fog: '#1d3a32', expo: .85, win: .9, hemi: .5 },
  autonomy: { dim: .8, fogD: .3, fog: '#0f221d', expo: .75, win: 1.5, hemi: .3 }, memo: { dim: .7, fogD: .24, fog: '#183129', expo: .8, win: 1.3, hemi: .4 },
};

// материалы по именам из Blender: приглушённые, живописные, без пластика
const MAT = {
  asphalt: { color: '#27312f', roughness: .16, metalness: .15, envMapIntensity: 1.5 },
  road_line: { color: '#c9cdc2', roughness: .5 }, curb: { color: '#7d837e', roughness: .85 }, concrete: { color: '#8d918a', roughness: .9 },
  block_wall: { color: '#7f857c', roughness: .95 }, grate: { color: '#2a302f', roughness: .6, metalness: .4 },
  wall_0: { color: '#b4b3a3', roughness: .92 }, wall_1: { color: '#a9aea3', roughness: .92 }, wall_2: { color: '#c0b8a6', roughness: .92 },
  wall_3: { color: '#9fa69d', roughness: .92 }, wall_4: { color: '#b8b2a2', roughness: .92 }, wall_5: { color: '#a3a698', roughness: .92 },
  wall_6: { color: '#aeab9c', roughness: .92 }, old_plaster: { color: '#a9a38f', roughness: .95 }, white_paint: { color: '#d4d5cb', roughness: .6 },
  roof_0: { color: '#36403f', roughness: .5, metalness: .25 }, roof_1: { color: '#2d3534', roughness: .5, metalness: .25 }, roof_2: { color: '#3f4440', roughness: .55, metalness: .2 },
  roof_3: { color: '#33403c', roughness: .5, metalness: .25 }, roof_4: { color: '#3c3a35', roughness: .55, metalness: .2 },
  alu_dark: { color: '#353c3c', roughness: .4, metalness: .6 }, aluminium: { color: '#8f9796', roughness: .35, metalness: .7 }, steel: { color: '#454b4b', roughness: .45, metalness: .6 },
  glass_dark: { color: '#18221f', roughness: .08, metalness: .3, envMapIntensity: 1.2 },
  wood: { color: '#5e4b39', roughness: .8 }, dark_wood: { color: '#33281f', roughness: .8 }, bark: { color: '#332b24', roughness: .9 },
  pole_concrete: { color: '#7c817b', roughness: .9 },
  leaf: { color: '#3d6544', roughness: .8 }, leaf_dark: { color: '#25452f', roughness: .85 },
  hyd_blue: { color: '#6a86cf', roughness: .7 }, hyd_pale: { color: '#a9b8e2', roughness: .7 }, hyd_pink: { color: '#b787b5', roughness: .7 }, hyd_violet: { color: '#836bbd', roughness: .7 },
  window_warm: { color: '#3a2e1e', emissive: '#ffc983', emissiveIntensity: 1.7, roughness: .2, win: 1 },
  window_soft: { color: '#3a3226', emissive: '#f2d4a2', emissiveIntensity: 1.1, roughness: .2, win: 1 },
  shoji_glow: { color: '#3a3226', emissive: '#ffd59a', emissiveIntensity: 1.5, roughness: .5, win: 1 },
  lamp_glow: { color: '#ffffff', emissive: '#fff1d6', emissiveIntensity: 3.5, lamp: 1 },
  far_lamp_glow: { color: '#ffffff', emissive: '#ffc27a', emissiveIntensity: 3.5, lamp: 1 },
};
// фонари улицы (из Blender): тёплые пятна света на мокром асфальте
const LAMPS = [[-2.5, 23, 5.7], [-2.5, 75, 5.7], [2.5, 9, 5.7], [2.5, 61, 5.7]];
const FAR = [[-2.2, 78, 2], [-1.2, 78, 2], [1.9, 64, 2]];

function glowTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.2, 'rgba(255,255,255,.45)'); r.addColorStop(.55, 'rgba(255,255,255,.08)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function streakTex() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d');
  const r = g.createLinearGradient(0, 0, 0, 256); r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(.12, 'rgba(255,255,255,.85)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 256); const s = g.getImageData(0, 0, 64, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 64; x++) { const k = Math.exp(-Math.pow((x - 32) / 9, 2)); s.data[(y * 64 + x) * 4 + 3] *= k; } g.putImageData(s, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}


// ---------- проекция рендеров Blender на геометрию ----------
// Каждый раздел снят в Blender с той же камеры. Кадр проецируется обратно на 3D-улицу:
// вблизи ракурса улица выглядит как рендер, а при движении камеры остаётся объёмной.
// Карта глубины отсекает то, что из ракурса не видно, — там работает обычный свет и туман.
const PROJ = {
  uTexA: { value: null }, uDepA: { value: null }, uVA: { value: new THREE.Matrix4() }, uPA: { value: new THREE.Matrix4() }, uWA: { value: 0 },
  uTexB: { value: null }, uDepB: { value: null }, uVB: { value: new THREE.Matrix4() }, uPB: { value: new THREE.Matrix4() }, uWB: { value: 0 },
  uDimC: { value: new THREE.Color(0, 0, 0) }, uDim: { value: 0 },
};
function addProj(m) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, PROJ);
    if (!/varying vec3 vW;/.test(sh.vertexShader)) sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;');
    if (!/varying vec3 vW;/.test(sh.fragmentShader)) sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `
      uniform sampler2D uTexA, uDepA, uTexB, uDepB; uniform mat4 uVA, uPA, uVB, uPB; uniform float uWA, uWB, uDim; uniform vec3 uDimC;
      vec4 projS(sampler2D tx, sampler2D dp, mat4 V, mat4 P){
        vec4 vp = V * vec4(vW, 1.); float z = -vp.z; if (z < .05) return vec4(0.);
        vec4 cp = P * vp; vec2 uv = cp.xy / cp.w * .5 + .5;
        if (uv.x < .002 || uv.x > .998 || uv.y < .002 || uv.y > .998) return vec4(0.);
        float d = texture2D(dp, uv).r; float zs = 70. * (1. - pow(max(d, 1e-4), 1. / 2.2));
        float ok = d < .03 ? step(55., z) : 1. - smoothstep(.12 * z + .35, .2 * z + .7, abs(z - zs));
        float edge = smoothstep(.0, .04, uv.x) * smoothstep(1., .96, uv.x) * smoothstep(.0, .04, uv.y) * smoothstep(1., .96, uv.y);
        return vec4(texture2D(tx, uv).rgb, ok * edge);
      }
      void main() {`)
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      vec4 pa = uWA > .001 ? projS(uTexA, uDepA, uVA, uPA) : vec4(0.); vec4 pb = uWB > .001 ? projS(uTexB, uDepB, uVB, uPB) : vec4(0.);
      float wa = uWA * pa.a, wb = uWB * pb.a; float ws = wa + wb;
      if (ws > .001) { vec3 pc = (pa.rgb * wa + pb.rgb * wb) / ws; gl_FragColor.rgb = mix(gl_FragColor.rgb, pc, clamp(ws / max(.001, uWA + uWB), 0., 1.)); }
      gl_FragColor.rgb = mix(gl_FragColor.rgb, uDimC, uDim);`);
  };
  m.customProgramCacheKey = () => 'proj' + (prev ? '1' : '0');
}

export class World3D {
  constructor(url, { mobile = false } = {}) {
    this.ok = false; this.ready = false; this.mobile = mobile;
    const cv = this.canvas = document.createElement('canvas');
    let r; try { r = this.renderer = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' }); } catch (e) { return; }
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1;
    const sc = this.scene = new THREE.Scene();
    this.fogC = C('#4f7a70'); sc.background = this.fogC.clone(); sc.fog = new THREE.FogExp2(this.fogC.getHex(), .05);
    this.cam = new THREE.PerspectiveCamera(38, 16 / 9, 1.1, 300);
    sc.add(this.hemi = new THREE.HemisphereLight(0xa9cbbf, 0x182a26, 1.0));
    const sun = new THREE.DirectionalLight(0xe9f4ee, .45); sun.position.set(-12, 30, 8); sc.add(sun);
    this.winMats = []; this.lampMats = []; this.glows = [];
    const gT = glowTex(), sT = streakTex();
    for (const p of LAMPS) {
      const L = new THREE.PointLight(0xffd49a, 38, 16, 1.7); L.position.set(...B2T([p[0] * .8, p[1], p[2] - .3])); sc.add(L);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gT, color: 0xffe2b0, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .8, fog: true })); s.position.set(...B2T([p[0] * .9, p[1], p[2] - .1])); s.scale.setScalar(1.6); sc.add(s); this.glows.push(s);
      // отражение фонаря на мокром асфальте — вытянутый блик
      const st = new THREE.Mesh(new THREE.PlaneGeometry(.7, 5.5), new THREE.MeshBasicMaterial({ map: sT, color: 0xffcf8f, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .35, fog: true }));
      st.rotation.x = -Math.PI / 2; st.position.set(...B2T([p[0] * .7, p[1] - 3.2, .012])); sc.add(st); this.glows.push(st);
    }
    for (const p of FAR) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gT, color: 0xffc27a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .9, fog: false })); s.position.set(...B2T(p)); s.scale.setScalar(2.2); sc.add(s); this.glows.push(s); }
    const draco = new DRACOLoader(); draco.setDecoderPath(new URL('../vendor/draco/', import.meta.url).href); draco.setDecoderConfig({ type: 'js' });
    const loader = new GLTFLoader(); loader.setDRACOLoader(draco);
    loader.load(url, gl => { this.setup(gl.scene); }, undefined, e => console.warn('street.glb', e));
    // кадры и глубина из Blender для проекции
    const tl = new THREE.TextureLoader(); this.PV = {};
    const base = new URL('../plates/', import.meta.url).href;
    for (const k in VIEWS) {
      const t = tl.load(`${base}${k}.jpg`); t.colorSpace = THREE.NoColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
      const d = tl.load(`${base}${k}_d.jpg`); d.colorSpace = THREE.NoColorSpace; d.generateMipmaps = false; d.minFilter = THREE.LinearFilter; d.magFilter = THREE.NearestFilter;
      const v = VIEWS[k], c = new THREE.PerspectiveCamera(vfov(v[2], 16 / 9), 16 / 9, .1, 400);
      c.position.set(...B2T(v[0])); c.lookAt(new THREE.Vector3(...B2T(v[1]))); c.updateMatrixWorld(); c.updateProjectionMatrix();
      this.PV[k] = { tex: t, dep: d, V: c.matrixWorldInverse.clone(), P: c.projectionMatrix.clone(), w: 0 };
    }
    this.sx = 0; this.sy = 0; this.cur = null; this.ok = true;
  }
  setup(root) {
    root.traverse(o => {
      if (!o.isMesh) return; const nm = (o.material && o.material.name) || o.name.replace(/^x_/, '');
      const d = MAT[nm] || { color: '#7a807a', roughness: .85 };
      const m = new THREE.MeshStandardMaterial({ color: C(d.color), roughness: d.roughness ?? .8, metalness: d.metalness ?? 0, envMapIntensity: d.envMapIntensity ?? .6 });
      if (d.emissive) { m.emissive = C(d.emissive); m.emissiveIntensity = d.emissiveIntensity; m.userData.base = d.emissiveIntensity; (d.lamp ? this.lampMats : this.winMats).push(m); }
      if (/leaf|hyd|wire/.test(nm)) m.side = THREE.DoubleSide;
      if (nm === 'wire') { m.color = C('#151b1b'); m.roughness = 1; }
      // штукатурка: лёгкие потёки и пятна сырости по мировым координатам — стены не плоские
      if (/wall_|plaster|block|concrete/.test(nm)) m.onBeforeCompile = sh => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvW = (modelMatrix * vec4(transformed, 1.)).xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 vW; float hh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
          float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+1.),f.x),f.y);}`)
          .replace('#include <color_fragment>', `#include <color_fragment>
          vec2 wp = vec2(vW.x + vW.z, vW.y);
          float streak = nn(vec2(wp.x * 6., wp.y * .35)) * smoothstep(3.5, .0, fract(vW.y / 3.) * 3.);
          float damp = smoothstep(.9, .0, vW.y) * .5 + nn(wp * .8) * .25;
          diffuseColor.rgb *= 1. - .22 * streak - .18 * damp;`);
      };
      addProj(m); o.material = m; o.frustumCulled = true;
    });
    this.scene.add(root); this.root = root;
    const skyM = new THREE.MeshBasicMaterial({ color: this.fogC, side: THREE.BackSide, fog: true }); addProj(skyM);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(240, 48, 24), skyM); sky.position.set(0, 0, -30); this.scene.add(sky);
    // отражения: один раз снимаем окружение с уровня дороги — окна и фонари отражаются в лужах
    const pm = new THREE.PMREMGenerator(this.renderer);
    const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType }); const cc = new THREE.CubeCamera(.1, 200, cubeRT);
    cc.position.set(0, 1.2, -20); this.scene.add(cc); cc.update(this.renderer, this.scene);
    this.scene.environment = pm.fromCubemap(cubeRT.texture).texture; this.scene.remove(cc);
    this.ready = true;
  }
  look(st) {
    const w = st.w; let sw = 0; const pos = [0, 0, 0], tgt = [0, 0, 0]; let fov = 0, fogD = 0, expo = 0, win = 0, hemi = 0, dim = 0; const fog = [0, 0, 0];
    for (const k in VIEWS) sw += w[k] || 0;
    if (sw < .05) return this.cur;
    for (const k in VIEWS) {
      const a = (w[k] || 0) / sw; if (a <= 0) continue; const v = VIEWS[k], M = MOOD[k];
      B2T(v[0]).forEach((x, i) => pos[i] += x * a); B2T(v[1]).forEach((x, i) => tgt[i] += x * a);
      fov += v[2] * a; fogD += M.fogD * a; expo += M.expo * a; win += M.win * a; hemi += M.hemi * a; dim += (M.dim || 0) * a; const fc = C(M.fog); fog[0] += fc.r * a; fog[1] += fc.g * a; fog[2] += fc.b * a;
    }
    const T = { pos, tgt, lens: fov, fogD, expo, win, hemi, fog, dim };
    const now = performance.now(), dt = Math.min(.5, this.lastT ? (now - this.lastT) / 1000 : .016); this.lastT = now;
    if (!this.cur) { this.cur = JSON.parse(JSON.stringify(T)); return this.cur; }
    const k = 1 - Math.exp(-dt / .7), P = this.cur;    // камера «идёт» к новому месту, а не прыгает
    for (const f in T) { if (Array.isArray(T[f])) P[f] = P[f].map((x, i) => x + (T[f][i] - x) * k); else P[f] += (T[f] - P[f]) * k; }
    return P;
  }
  // тёмный фон средних разделов: глубокий изумруд, медленная дымка, мягкий свет сверху — без улицы и без дождя
  // ---------- тёмный фон средних разделов: асаноха в свете зонта + «замерший дождь» + васи ----------
  darkInit() {
    const D = this.D = {};
    // плитка асанохи (конопляный лист — оберег): треугольная сетка + линии от центров к вершинам
    const s = 64, h = s * Math.sqrt(3), t = document.createElement('canvas'); t.width = s; t.height = Math.round(h);
    const c = t.getContext('2d'); c.strokeStyle = 'rgba(178,222,201,1)'; c.lineWidth = 1; c.lineCap = 'round';
    const L = (x1, y1, x2, y2) => { c.moveTo(x1, y1); c.lineTo(x2, y2); };
    c.beginPath();
    for (let row = -2; row <= 3; row++) for (let col = -2; col <= 3; col++) {
      const y0 = row * h / 2, x0 = col * s + (row & 1 ? s / 2 : 0);
      const up = [[x0, y0 + h / 2], [x0 + s, y0 + h / 2], [x0 + s / 2, y0]], dn = [[x0 + s / 2, y0], [x0 + s * 1.5, y0], [x0 + s, y0 + h / 2]];
      for (const T of [up, dn]) { const cx = (T[0][0] + T[1][0] + T[2][0]) / 3, cy = (T[0][1] + T[1][1] + T[2][1]) / 3;
        for (let i = 0; i < 3; i++) { L(T[i][0], T[i][1], T[(i + 1) % 3][0], T[(i + 1) % 3][1]); L(cx, cy, T[i][0], T[i][1]); } }
    }
    c.stroke(); D.tile = t;
    D.pk = document.createElement('canvas'); D.pc = D.pk.getContext('2d');
    // капля: прозрачная сфера с ободком, бликом и тёплой каустикой снизу
    const mk = (blur) => { const n = 96, cv = document.createElement('canvas'); cv.width = cv.height = n; const x = cv.getContext('2d'); const r = n * .34, o = n / 2;
      if (blur) x.filter = `blur(${blur}px)`;
      let gr = x.createRadialGradient(o, o, r * .55, o, o, r); gr.addColorStop(0, 'rgba(190,235,215,0)'); gr.addColorStop(.8, 'rgba(190,235,215,.16)'); gr.addColorStop(1, 'rgba(210,245,228,.55)');
      x.fillStyle = gr; x.beginPath(); x.arc(o, o, r, 0, 7); x.fill();
      gr = x.createRadialGradient(o + r * .1, o + r * .55, 0, o + r * .1, o + r * .55, r * .5); gr.addColorStop(0, 'rgba(255,236,196,.75)'); gr.addColorStop(1, 'rgba(255,236,196,0)');
      x.fillStyle = gr; x.beginPath(); x.arc(o, o, r * .98, 0, 7); x.fill();
      gr = x.createRadialGradient(o - r * .36, o - r * .4, 0, o - r * .36, o - r * .4, r * .22); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.fillRect(0, 0, n, n); return cv; };
    D.drop = mk(0); D.bokeh = mk(5);
    // три слоя глубины
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    D.drops = []; const mob = innerWidth < 701;
    for (const [z, n, s0, s1] of [[.25, mob ? 40 : 80, 2.6, 5], [.6, mob ? 26 : 48, 5.5, 10], [1.15, mob ? 6 : 12, 16, 32]])
      for (let i = 0; i < n; i++) D.drops.push({ x: rnd(), y: rnd(), z, s: s0 + (s1 - s0) * rnd() ** 2, ph: rnd() * 6.28, el: 1 + rnd() * .25 });
    // фактура васи: волокна + зерно
    // фактура васи в двойном разрешении — чтобы на ретине волокна были чёткими, а не размытыми
    const w = document.createElement('canvas'); w.width = w.height = 512; const q = w.getContext('2d');
    for (let i = 0; i < 9000; i++) { q.fillStyle = `rgba(${rnd() < .5 ? '210,240,225' : '0,10,8'},${.05 + rnd() * .07})`; q.fillRect(rnd() * 512, rnd() * 512, 1, 1); }
    q.scale(2, 2); q.lineCap = 'round';
    for (let i = 0; i < 110; i++) { const x = rnd() * 256, y = rnd() * 256, a = rnd() * 6.28, l = 6 + rnd() * 26; q.strokeStyle = `rgba(205,238,222,${.07 + rnd() * .08})`; q.lineWidth = .45 + rnd() * .4;
      q.beginPath(); q.moveTo(x, y); q.quadraticCurveTo(x + Math.cos(a + .6) * l * .5, y + Math.sin(a + .6) * l * .5, x + Math.cos(a) * l, y + Math.sin(a) * l); q.stroke(); }
    D.washi = w;
  }
  drawDark(g, W, H, ts, a, px = 0, py = 0, prog = 0, reduced = false, lightK = 1, dropsK = 1) {
    if (!this.D) this.darkInit(); const D = this.D, br = reduced ? 0 : 1;
    g.save(); g.globalAlpha = a;
    const bg = g.createRadialGradient(W * .62, H * .38, 0, W * .55, H * .5, Math.max(W, H) * .8);
    bg.addColorStop(0, '#1d3a32'); bg.addColorStop(.55, '#12261f'); bg.addColorStop(1, '#0a1713'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
    // тушевой туман — медленные слои
    g.globalCompositeOperation = 'screen';
    // дымка всегда видна: размытые изумрудные пятна медленно плывут (её референс — светлее справа и внизу)
    for (let i = 0; i < 4; i++) {
      const x = W * (i === 0 ? .78 + .12 * Math.sin(ts * .022 * br) : .3 + .42 * Math.sin(ts * .03 * br + i * 2.1)), y = H * (i === 0 ? .72 + .12 * Math.cos(ts * .018 * br) : .55 + .22 * Math.cos(ts * .025 * br + i * 1.7)), r = Math.max(W, H) * (i === 0 ? .42 : .3 + .08 * i);
      const al = i === 0 ? .56 : .17;
      const m = g.createRadialGradient(x, y, 0, x, y, r); m.addColorStop(0, `rgba(72,132,108,${al})`); m.addColorStop(.55, `rgba(70,126,104,${al * .5})`); m.addColorStop(1, 'rgba(70,120,104,0)'); g.fillStyle = m; g.fillRect(0, 0, W, H);
    }
    // где зонт — там свет
    let U = window.umbXY; if (!U || !isFinite(U.x + U.y + U.r)) U = { x: W * .5, y: H * .42, r: Math.min(W, H) * .2 };
    const ux = Math.min(W * 1.1, Math.max(-W * .1, U.x)), uy = Math.min(H * 1.1, Math.max(-H * .3, U.y)), R = Math.max(Math.min(W, H) * .42, Math.min(U.r * 2.8, Math.max(W, H) * .7));
    let wg = g.createRadialGradient(ux, uy + R * .15, 0, ux, uy + R * .15, R * 1.25); wg.addColorStop(0, 'rgba(255,228,184,.085)'); wg.addColorStop(.5, 'rgba(214,236,206,.04)'); wg.addColorStop(1, 'rgba(214,236,206,0)');
    g.fillStyle = wg; g.fillRect(0, 0, W, H);
    // фактура бумаги
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = a * .55; { const pat = g.createPattern(D.washi, 'repeat'); if (pat.setTransform) pat.setTransform(new DOMMatrix().scale(.5)); g.fillStyle = pat; } g.fillRect(0, 0, W, H);
    // мягкий световой столб сверху — витринный свет над предметом
    g.globalAlpha = a * lightK;
    const lx = W * .5 + Math.sin(ts * .05 * br) * W * .02; const lg = g.createLinearGradient(0, 0, 0, H); lg.addColorStop(0, 'rgba(190,230,210,.075)'); lg.addColorStop(1, 'rgba(190,230,210,0)');
    g.fillStyle = lg; g.beginPath(); const wk = W < H * .9 ? 2.3 : 1.45; g.moveTo(lx - W * .08 * wk, 0); g.lineTo(lx + W * .08 * wk, 0); g.lineTo(lx + W * .3 * wk, H); g.lineTo(lx - W * .3 * wk, H); g.fill();
    // виньетка — края уходят в глубину
    const vg = g.createRadialGradient(W * .5, H * .5, Math.min(W, H) * .35, W * .5, H * .5, Math.max(W, H) * .75); vg.addColorStop(0, 'rgba(4,12,10,0)'); vg.addColorStop(1, 'rgba(4,12,10,.45)');
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = a; g.fillStyle = vg; g.fillRect(0, 0, W, H);
    g.restore();
    // «замерший дождь» — настоящие 3D-капли, преломляют этот фон
    if (this.drops3 === undefined) { try { this.drops3 = new Drops3D({ mobile: W < 701 }); if (!this.drops3.ok) this.drops3 = null; } catch (e) { console.warn('drops3d', e); this.drops3 = null; } }
    if (this.drops3 && dropsK > .01) this.drops3.draw(g, W, H, ts, a * dropsK, this.sx, this.sy, prog, reduced);
  }
  draw(g, W, H, tms, px, py, st, reduced) {
    if (!this.ready) return false;
    // улица видна только на первом и последнем экране
    { const w = st.w; let sw = 0; for (const k in VIEWS) sw += w[k] || 0; const tg = sw > .05 ? ((w.hero || 0) + (w.feel || 0) + (w.c07 || 0)) / sw : (this.sv ?? 1); const now = performance.now(), dt = Math.min(.25, this.svT ? (now - this.svT) / 1000 : .016); this.svT = now; this.sv = (this.sv ?? tg) + (tg - (this.sv ?? tg)) * (1 - Math.exp(-dt / .45)); window.rainVis = this.sv; }
    this.sx += (px - this.sx) * .04; this.sy += (py - this.sy) * .04;
    const sv = this.sv; if (sv < .995) this.drawDark(g, W, H, tms / 1000, 1, px, py, st.prog || 0, reduced);
    if (sv < .01) { this.hor = .55; return true; }
    const L = this.look(st); if (!L) return true;
    const r = this.renderer, q = Math.min(1, 1100 / Math.max(W, H)), cw = Math.round(W * q), ch = Math.round(H * q);
    if (this.canvas.width !== cw || this.canvas.height !== ch) { r.setPixelRatio(1); r.setSize(cw, ch, false); }
    const br = reduced ? 0 : 1, ts = tms / 1000, cam = this.cam, aspect = W / H;
    cam.aspect = aspect; cam.fov = vfov(L.lens, aspect) * (aspect < 1 ? 1.25 : 1); cam.updateProjectionMatrix();
    // мышь, лёгкое «дыхание» и шаг вперёд при скролле первого экрана
    const fwd = new THREE.Vector3(...L.tgt).sub(new THREE.Vector3(...L.pos)).normalize();
    const side = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize();
    const p = new THREE.Vector3(...L.pos).addScaledVector(side, this.sx * .35 + Math.sin(ts * .21) * .05 * br).add(new THREE.Vector3(0, -this.sy * .12 + Math.sin(ts * .17) * .03 * br, 0))
      .addScaledVector(fwd, (st.w.hero || 0) * Math.min(1, (st.prog || 0) * 6) * 1.2);
    cam.position.copy(p); cam.lookAt(new THREE.Vector3(...L.tgt).addScaledVector(side, this.sx * .6));
    this.scene.fog.density = L.fogD; r.toneMappingExposure = L.expo; this.scene.fog.color.setRGB(...L.fog); this.scene.background.setRGB(...L.fog); this.hemi.intensity = L.hemi;
    for (const m of this.winMats) m.emissiveIntensity = m.userData.base * L.win;
    // проекции: два самых «весомых» раздела, веса сглажены — переход между местами плавный
    { const w = st.w; let sw = 0; for (const k in VIEWS) sw += w[k] || 0;
      for (const k in VIEWS) { const P = this.PV[k]; const tg = sw > .05 ? (w[k] || 0) / sw : P.w; P.w += (tg - P.w) * .08; }
      const ks = Object.keys(VIEWS).sort((a, b) => this.PV[b].w - this.PV[a].w); const A = this.PV[ks[0]], Bv = this.PV[ks[1]];
      // проекция ослабевает, когда камера ушла далеко от точки съёмки (мышь двигает чуть-чуть — это нормально)
      PROJ.uTexA.value = A.tex; PROJ.uDepA.value = A.dep; PROJ.uVA.value.copy(A.V); PROJ.uPA.value.copy(A.P); PROJ.uWA.value = A.w;
      PROJ.uTexB.value = Bv.tex; PROJ.uDepB.value = Bv.dep; PROJ.uVB.value.copy(Bv.V); PROJ.uPB.value.copy(Bv.P); PROJ.uWB.value = Bv.w > .02 ? Bv.w : 0;
      PROJ.uDim.value = L.dim; PROJ.uDimC.value.setRGB(...L.fog).convertLinearToSRGB(); }
    r.render(this.scene, cam);
    g.save(); g.globalAlpha = sv; g.filter = 'saturate(1.08) contrast(1.04)'; g.drawImage(this.canvas, 0, 0, W, H);
    // мягкое свечение огней — размытая яркая копия поверх (не bloom-пятна, а ореол в тумане)
    g.globalCompositeOperation = 'screen'; g.globalAlpha = .22 * sv; g.filter = `blur(${Math.round(Math.min(W, H) / 70)}px) brightness(.85) contrast(2.6)`;
    g.drawImage(this.canvas, 0, 0, W, H); g.restore();
    this.hor = .55;
    return true;
  }
}
