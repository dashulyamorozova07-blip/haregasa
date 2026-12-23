// HAREGASA — общая 3D-сцена лендинга: зонт, дождь, свет, героиня и режиссура раздела 07.
import * as THREE from 'three';
import { buildUmbrella, softSprite, canopyHeight } from './umbrella.js';
import { Heroine } from './girl.js';

const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const ease = x => { x = clamp(x); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const mix = (a, b, t) => a + (b - a) * t;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
// свет добавляется к цвету, не трогая альфу холста: свечение поверх страницы, без тёмных подложек
const ADD = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
// спрайты: цвет×альфа, альфа копится — пиксели остаются «честными» (premultiplied), иначе Safari выкидывает свечение вне стекла купола
const ADDS = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor };
// 3D-дождь и всплески: видны только поверх стекла купола (как было в Safari, она утвердила этот спокойный дождь)
const ONGLASS = { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.DstAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const PMA = 'vec4 pmA(vec3 c){ c *= 1.4; return vec4(c, clamp(max(c.r, max(c.g, c.b)), 0., 1.)); }\n';
const bez = (a, b, c, d, t) => { const u = 1 - t; return a.clone().multiplyScalar(u * u * u).addScaledVector(b, 3 * u * u * t).addScaledVector(c, 3 * u * t * t).addScaledVector(d, t * t * t); };

// ---------- окружение для отражений: дождливая улица в зелёной дымке ----------
function makeEnv(renderer) {
  const sc = new THREE.Scene();
  const geo = new THREE.SphereGeometry(10, 48, 24);
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying vec3 vP; void main(){ float y = vP.y;
      vec3 ground = vec3(.035,.06,.05), hor = vec3(.30,.38,.34), sky = vec3(.55,.62,.58);
      vec3 c = y < 0. ? mix(hor*.6, ground, smoothstep(0.,-.5,y)) : mix(hor, sky, smoothstep(0.,.6,y));
      gl_FragColor = vec4(c,1.); }` });
  sc.add(new THREE.Mesh(geo, mat));
  // мягкие «окна» света: небо над улицей, тёплые фонари, холодная витрина
  const box = (w, h, x, y, z, col, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); sc.add(m); };
  box(9, 3, 0, 7, -3, 0xdfeee6, 1.6); box(1.2, 1.2, -6, 1.4, -5, 0xffc98a, 3.2); box(.9, .9, 7, 1, -4, 0xffd7a0, 2.4); box(3, 2, 5, 2.5, 6, 0xbfe0d4, 1.4); box(6, 1.2, -4, 4, 6, 0xe8f2ec, 1.2);
  const pm = new THREE.PMREMGenerator(renderer); const rt = pm.fromScene(sc, .02); pm.dispose(); return rt.texture;
}

// ---------- объёмный дождь вокруг зонта (не попадает под купол) ----------
function makeRain(count) {
  const pos = new Float32Array(count * 6), seed = new Float32Array(count * 8), end = new Float32Array(count * 2);
  let r = 11; const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    const s = [R() * 9 - 4.5, R(), R() * 8 - 5, R(), R()];
    for (let k = 0; k < 2; k++) { const o = (i * 2 + k); seed.set([s[0], s[1], s[2], s[3]], o * 4); end[o] = k; }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4)); g.setAttribute('endp', new THREE.BufferAttribute(end, 1));
  const u = { uTime: { value: 0 }, uUmb: { value: new THREE.Matrix4() }, uAlpha: { value: .5 }, uFloor: { value: -9 }, uCenter: { value: V3() } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, ...ONGLASS,
    vertexShader: `attribute vec4 seed; attribute float endp; uniform float uTime; uniform mat4 uUmb; uniform vec3 uCenter; uniform float uFloor; varying float vA;
      void main(){
        float H = 8.0; float spd = 7.5 + 5.0 * seed.w;
        float y = uCenter.y + 4.0 - mod(seed.y * H + uTime * spd, H);
        float len = .16 + .22 * seed.w;
        vec3 p = vec3(uCenter.x + seed.x, y + endp * len, uCenter.z + seed.z);
        p.x += endp * len * .10;
        vec3 l = (uUmb * vec4(p, 1.)).xyz; float rr = length(l.xz);
        float under = (rr < 1.03 && l.y < 1.05 - .65 * min(rr*rr, 1.) + .02) ? 0. : 1.;   // купол — граница погоды
        float depth = smoothstep(4.5, 1.0, abs(seed.z)) * .7 + .3;
        vA = under * (1. - endp * .85) * depth * (.35 + .65 * seed.w) * step(uFloor, y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
      }`,
    fragmentShader: PMA + `uniform float uAlpha; varying float vA; void main(){ gl_FragColor = vec4(vec3(.78,.88,.84) * vA * uAlpha, 1.); }` });
  const lines = new THREE.LineSegments(g, m); lines.frustumCulled = false; lines.renderOrder = 9;
  return { lines, u };
}

// ---------- всплески на куполе ----------
function makeSplashes(n) {
  const g = new THREE.BufferGeometry(); const p = new Float32Array(n * 3), life = new Float32Array(n), sz = new Float32Array(n);
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('life', new THREE.BufferAttribute(life, 1)); g.setAttribute('sz', new THREE.BufferAttribute(sz, 1));
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 3; x.beginPath(); x.ellipse(32, 36, 22, 9, 0, 0, Math.PI * 2); x.stroke(); for (let i = 0; i < 7; i++) { const a = Math.PI + i / 6 * Math.PI; x.beginPath(); x.arc(32 + Math.cos(a) * 24, 30 + Math.sin(a) * 18, 2.2, 0, 7); x.fillStyle = 'rgba(255,255,255,.8)'; x.fill(); } return new THREE.CanvasTexture(c); })();
  const u = { uMap: { value: tex }, uPx: { value: 300 }, uAlpha: { value: 1 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, ...ONGLASS,
    vertexShader: `attribute float life; attribute float sz; uniform float uPx; varying float vL; void main(){ vL = life; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = life > 0. ? sz * (1.4 - life) * uPx * .01 / max(.3,-mv.z) : 0.; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: PMA + `uniform sampler2D uMap; uniform float uAlpha; varying float vL; void main(){ vec4 t = texture2D(uMap, gl_PointCoord); gl_FragColor = vec4(vec3(.85,.95,.9) * t.a * vL * .55 * uAlpha, 1.); }` });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 10;
  return { pts, u, g, i: 0, n };
}

// ---------- 2D-слои дальнего дождя (за сценой) ----------
function rainLayers() {
  let r = 3; const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const L = (n, len, spd, a, w, slant) => ({ drops: Array.from({ length: n }, () => ({ x: R(), y: R(), s: .7 + R() * .6, l: .6 + R() * .8 })), len, spd, a, w, slant });
  return [L(240, 11, .34, .085, .6, .06), L(110, 26, .72, .13, .8, .09), L(14, 120, 1.9, .045, 2.4, .12)];
}

export class Stage {
  constructor(afterEl, { mobile = false, modelUrl = 'assets/models/girl.vrm' } = {}) {
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, mobile ? 1.75 : 2)); renderer.setClearColor(0, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
    renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
    afterEl.after(renderer.domElement);
    this.renderer = renderer; this.mobile = mobile;
    const scene = new THREE.Scene(); this.scene = scene;
    const env = makeEnv(renderer); this.env = env;
    const camera = new THREE.PerspectiveCamera(45, 1, .05, 80); camera.position.z = 5; this.camera = camera;
    // свет: холодный рассеянный дневной + контровой; тёплый свет даёт сам купол
    scene.add(new THREE.HemisphereLight(0xcfe3da, 0x16261f, 1.15));
    const key = new THREE.DirectionalLight(0xe7f1ea, 1.5); key.position.set(-3, 5, 4); scene.add(key);
    const rim = new THREE.DirectionalLight(0xbcd9e6, 2.2); rim.position.set(4, 3, -5); scene.add(rim);
    this.root = new THREE.Group(); this.yaw = new THREE.Group(); this.shift = new THREE.Group();
    scene.add(this.root); this.root.add(this.yaw); this.yaw.add(this.shift);
    // фон для преломления
    this.bgCanvas = document.createElement('canvas'); this.bgCtx = this.bgCanvas.getContext('2d');
    this.bgTex = new THREE.CanvasTexture(this.bgCanvas); this.bgTex.colorSpace = THREE.SRGBColorSpace; this.bgTex.minFilter = THREE.LinearFilter;
    // зонт: pivot — точка хвата на ручке
    this.U = buildUmbrella({ env, bgTex: this.bgTex, droplets: mobile ? 420 : 760, quality: mobile ? .75 : 1 });
    this.umbPivot = new THREE.Group(); this.umbPivot.add(this.U.root); this.U.root.position.y = -this.U.gripY; this.umbPivot.position.y = this.U.gripY;
    this.shift.add(this.umbPivot);
    this.rain = makeRain(mobile ? 520 : 1100); this.shift.add(this.rain.lines);
    this.spl = makeSplashes(48); this.U.canopy.add(this.spl.pts);
    this.layers = rainLayers();
    // земля для сцены 07: мокрый асфальт, отражающий небо, контактная тень и пятно света
    const gtex = softSprite(256, [[0, 'rgba(255,255,255,1)'], [.55, 'rgba(255,255,255,.55)'], [1, 'rgba(255,255,255,0)']]);
    this.ground = new THREE.Mesh(new THREE.CircleGeometry(7, 64), new THREE.MeshPhysicalMaterial({ color: 0x081210, roughness: .32, metalness: .0, clearcoat: .8, clearcoatRoughness: .2, envMap: env, envMapIntensity: .22, transparent: true, alphaMap: gtex, depthWrite: false }));
    this.ground.rotation.x = -Math.PI / 2; this.ground.visible = false; this.shift.add(this.ground);
    this.shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.0), new THREE.MeshBasicMaterial({ map: softSprite(128, [[0, 'rgba(0,0,0,.75)'], [.6, 'rgba(0,0,0,.25)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }));
    this.shadow.rotation.x = -Math.PI / 2; this.shadow.visible = false; this.shift.add(this.shadow);
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: gtex, color: 0xffd9a0, transparent: true, opacity: .0, ...ADDS, depthWrite: false }));
    this.pool.rotation.x = -Math.PI / 2; this.pool.visible = false; this.shift.add(this.pool);
    // героиня
    this.girl = new Heroine(modelUrl); this.shift.add(this.girl.group);
    this.girlPos = V3(-.80, -3.0, -.12); this.girlStart = -2.7; this.girl.group.position.copy(this.girlPos);
    this.loading = this.girl.load(env).catch(e => console.warn('VRM', e));
    this.last = 0; this.react = 0; this.prevGrip = 0;
    this.streetBlur = null;
  }

  // ---------- режиссура раздела 07 (t — прогресс сцены 0..1) ----------
  // Порядок: зонт всплывает → девушка входит и берёт ручку → камера отъезжает →
  // она стоит, покачивается, оглядывается → только потом появляется текст.
  cine(t, mobile) {
    const w = smooth(t / .04);
    const lev = ease(t / .18), push = ease(t / .16), pull = ease((t - .44) / .30);
    const txt = smooth((t - .80) / .08);
    const gripLev = this.U.gripY + .86 * lev;
    let zoomEff = mix(mix(3.0, 3.5, push), mobile ? mix(1.42, 1.04 * Math.min(1.08, Math.max(.7, (390 / 844) * innerHeight / innerWidth)), txt) : .93, pull);
    const focusUmb = gripLev - .16;
    const focusFinal = this.girlPos.y + (mobile ? 2.36 : 2.28);
    const focus = mix(focusUmb, focusFinal, pull);
    const cx = mobile ? mix(mix(.5, .56, push), .5, pull) : mix(mix(.62, .47, push), mix(.5, .30, txt), pull);
    const cy = mobile ? mix(mix(.5, .5, push), mix(.5, .615, txt), pull) : .5;
    const angle = mix(mix(6.05, 6.12, push), 6.0, pull), pitch = mix(.04, .035, pull), tilt = .16 * (1 - push);
    return { w, aim: [angle, pitch, 3.0, focus, tilt], zoomEff, dolly: 3.0 / zoomEff, cx, cy, text: txt, lev, pull };
  }

  prepareStreet(img) {
    if (this.streetBlur || !img.complete || !img.naturalWidth) return;
    const s = document.createElement('canvas'); s.width = 180; s.height = Math.round(180 * img.naturalHeight / img.naturalWidth); s.getContext('2d').drawImage(img, 0, 0, s.width, s.height);
    const b = document.createElement('canvas'); b.width = 720; b.height = Math.round(720 * s.height / s.width); const bx = b.getContext('2d'); bx.imageSmoothingQuality = 'high'; bx.drawImage(s, 0, 0, b.width, b.height);
    this.streetBlur = b;
  }
  // задник города для 07: размытая дождливая улица, проявляется при отъезде камеры
  drawBackdrop(g, W, H, a) {
    if (!this.streetBlur || a < .003) return;
    const b = this.streetBlur, z = Math.max(W / b.width, H / b.height) * 1.08;
    g.save(); if (!(window.HBD && window.HBD.ok) && /photo/.test(location.hash)) { g.globalAlpha = a * .62; g.drawImage(b, (W - b.width * z) / 2, (H - b.height * z) / 2 - H * .03, b.width * z, b.height * z); }
    const v = g.createRadialGradient(W * .5, H * .45, H * .15, W * .5, H * .5, Math.max(W, H) * .75); v.addColorStop(0, 'rgba(16,39,30,.0)'); v.addColorStop(1, (window.HBD && window.HBD.ok) ? `rgba(10,26,20,${(.55 - .3 * (window.plateA || 0)).toFixed(3)})` : 'rgba(10,26,20,.85)');
    g.globalAlpha = a; g.fillStyle = v; g.fillRect(0, 0, W, H); g.restore();
  }
  // дальние слои дождя: тонкие, медленные, расфокусированные — не мешают тексту
  drawRain2D(g, W, H, tms, k = 1) {
    const t = tms * .001;
    for (const L of this.layers) {
      g.beginPath();
      for (const d of L.drops) {
        const y = ((d.y + t * L.spd * d.s) % 1) * (H + L.len * 2) - L.len, x = ((d.x + y / H * L.slant) % 1) * W;
        const l = L.len * d.l; g.moveTo(x, y); g.lineTo(x - l * L.slant * .6, y + l);
      }
      g.strokeStyle = `rgba(196,222,212,${L.a * k})`; g.lineWidth = L.w; g.stroke();
    }
  }

  render(st) {
    const { W, H, S } = st; const dt = Math.min(.05, this.last ? (st.t - this.last) / 1000 : .016); this.last = st.t;
    const r = this.renderer; const pr = r.getPixelRatio();
    if (this.w !== W || this.h !== H) { r.setSize(W, H, false); this.w = W; this.h = H; }
    // кадр для преломления
    if (st.src) {
      const bw = 360, bh = Math.max(2, Math.round(360 * H / W));
      if (this.bgCanvas.width !== bw || this.bgCanvas.height !== bh) { this.bgCanvas.width = bw; this.bgCanvas.height = bh; }
      this.bgCtx.drawImage(st.src, 0, 0, bw, bh); this.bgTex.needsUpdate = true;
      this.U.uniforms.glass.uRes.value.set(W * pr, H * pr);
    }
    if (window.DBGCAM) Object.assign(st, window.DBGCAM);
    // камера
    this.root.rotation.set(0, 0, 0); this.root.rotation.order = 'ZXY'; this.root.rotation.x = st.camPitch; this.root.rotation.z = -st.camTilt;
    this.yaw.rotation.y = -st.angle; this.shift.position.y = -st.camFocus;
    // в финале кадр центрируется на героине (сдвиг мира = движение камеры вбок)
    const pc = st.c7 ? st.c7.pull : 0; this.shift.position.x = -(this.girlPos.x + .12) * pc; this.shift.position.z = -(this.girlPos.z + .2) * pc;
    const cam = this.camera; cam.position.z = 5 * (st.dolly || 1); cam.aspect = W / H; cam.updateProjectionMatrix();
    const p = cam.projectionMatrix.elements; p[0] = 10 * S * st.camZoom / W; p[5] = 10 * S * st.camZoom / H; p[8] = 1 - 2 * st.centerX; p[9] = 2 * st.centerY - 1;
    cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    r.domElement.style.opacity = String((1 - .78 * st.blueprint) * (1 - (window.umbFade || 0)));

    const take = st.take || 0, c7 = st.c7;
    this.U.canopy.position.y = st.spread * .55;
    this.U.setCharge(Math.max(st.charge ?? 1, Math.min(1, (st.take || 0) * 5)), st.t); // в 07 зонт заряжен: батарея на ручке горит

    // ---------- зонт и героиня ----------
    const umb = this.umbPivot, girl = this.girl, tsec = st.t * .001;
    let gripPos = V3(0, this.U.gripY, 0), umbQ = new THREE.Quaternion();
    const reduced = st.reduced;
    if (take > 0 && c7) {
      const t = take;
      // 1. зонт медленно всплывает, пока виден текст
      gripPos.y = this.U.gripY + .86 * c7.lev + (reduced ? 0 : .018 * Math.sin(tsec * 1.1) * (1 - smooth((t - .22) / .06)));
      // 4. героиня притягивает зонт к себе и поднимает над головой
      const gp = this.girlPos, yawF = .22;
      const fin = V3(.38, 2.72, .46).applyAxisAngle(V3(0, 1, 0), yawF).add(gp);
      const head = V3(0, 3.98, -.02).applyAxisAngle(V3(0, 1, 0), yawF).add(gp);
      const move = ease((t - .46) / .24);
      if (move > 0) {
        const p0 = gripPos.clone();
        gripPos = bez(p0, p0.clone().add(V3(-.05, .34, 0)), fin.clone().add(V3(.25, .48, .05)), fin, move);
        const upF = V3((head.x - fin.x) * .38, 1.9, (head.z - fin.z) * .38 - .03).normalize();
        umbQ.setFromUnitVectors(V3(0, 1, 0), upF).slerp(new THREE.Quaternion(), 1 - move);
        umbQ.multiply(new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), -2.4 * move)); // крюк ручки разворачивается наружу, а не в корпус
      }
      // 3. зонт отзывается на прикосновение: короткое затухающее покачивание
      const gr = smooth((t - .22) / .08);
      if (gr > .85 && this.prevGrip <= .85) this.react = 1;
      this.prevGrip = gr;
      this.react = Math.max(0, this.react - dt / 1.6);
      const rk = this.react, wob = rk * rk * Math.sin((1 - rk) * 22) * .045;
      const sway = reduced ? 0 : smooth((t - .70) / .1) * (.014 * Math.sin(tsec * .63) + .007 * Math.sin(tsec * 1.37 + 1));
      umbQ.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(wob * .6 + sway * .7, 0, wob + sway)));
      // свечение отзывается на касание
      this.touchGlow = rk;
    } else { this.prevGrip = 0; this.react = 0; this.touchGlow = 0; }
    umb.position.copy(gripPos); umb.quaternion.copy(umbQ);

    // героиня
    const showGirl = girl.ready && take > .0005 && c7;
    girl.group.visible = !!showGirl;
    if (showGirl) {
      const t = take; const reach = ease((t - .10) / .16), gr = smooth((t - .22) / .08), pull = c7.pull; const idle = smooth((t - .70) / .1);
      // шаг навстречу зонту: ноги вне кадра, видно только плечо и руку
      const step = ease((t - .02) / .20);
      girl.group.position.set(mix(this.girlStart, this.girlPos.x, step), this.girlPos.y + .025 * Math.sin(step * Math.PI), this.girlPos.z);
      const RY = (window.DBGGRIP || {}).ry || [.75, 1.05]; girl.group.rotation.y = mix(mix(RY[0], RY[1], ease((t - .06) / .24)), .22, ease((t - .44) / .28));
      // после отъезда: спокойно смотрит по сторонам
      const around = reduced ? 0 : idle * (.55 * Math.sin(tsec * .42) + .2 * Math.sin(tsec * .97 + 1.3));
      girl.pose(tsec, { dt, lean: .55 * reach * (1 - pull), look: mix(.0, .7, reach) * (1 - pull) + around, sway: idle, reduced });
      girl.group.updateMatrixWorld(true);
      // хват: цель — точка ручки; ось зонта определяет ориентацию кисти
      this.shift.updateMatrixWorld(true); umb.updateMatrixWorld(true);
      const gripW = umb.localToWorld(V3(0, 0, 0)); const axis = V3(0, 1, 0).applyQuaternion(umb.getWorldQuaternion(new THREE.Quaternion())).normalize();
      const G = window.DBGGRIP || {}; const H = G.h || 'left', sg = H === 'right' ? 1 : -1; const sh = girl.N(H + 'UpperArm').getWorldPosition(V3());
      const A = gripW.clone().sub(sh); A.sub(axis.clone().multiplyScalar(A.dot(axis))).normalize();
      // кисть продолжает линию предплечья: пальцы смотрят туда же, куда рука, большой палец — вверх по ручке; ручка лежит в ладони
      const k = girl.scale / 2.48, R = this.U.gripR * this.umbScale();
      const palmLen = girl.N(H + 'MiddleProximal').getWorldPosition(V3()).distanceTo(girl.N(H + 'Hand').getWorldPosition(V3()));
      const F = A.clone(); const palm = V3();
      const place = () => { palm.crossVectors(F, axis).normalize().multiplyScalar(-sg * (G.ps ?? 1)); return gripW.clone().addScaledVector(palm, -(R + mix(.09, G.pa ?? .03, smooth(gr * 1.3)) * k)).addScaledVector(F, -palmLen * (G.pf ?? .8)).addScaledVector(axis, (G.pu ?? 0)); };
      const wrist = place();
      const hq = girl.handQuat(H, F, axis);
      // путь руки: из положения покоя — по дуге к ручке, подход сбоку
            girl.group.updateMatrixWorld(true);
      const rest = girl.handWorld(H), restQ = girl.N(H + 'Hand').getWorldQuaternion(new THREE.Quaternion());
      const target = reach >= 1 && gr >= 1 ? wrist : bez(rest, rest.clone().add(V3(.15, .45, .35)), wrist.clone().addScaledVector(A, -.32).add(V3(0, -.06, .12)), wrist, reach);
      const tq = restQ.clone().slerp(hq, smooth(reach * 1.15));
      const PL = G.pole || [-.2 * sg, -1.2, -.8]; const pole = sh.clone().add(V3(PL[0], PL[1], PL[2]));
      girl.armIK(H, target, tq, pole, smooth(reach * 4));
      if (window.DBGREACH) { girl.group.updateMatrixWorld(true); this.dbg = { short: girl.N(H + 'Hand').getWorldPosition(V3()).distanceTo(target), dist: target.distanceTo(sh), L: girl.rest[H + 'L1'] + girl.rest[H + 'L2'] }; }
      // пальцы: раскрываются при подходе, мягко обхватывают ручку
      const open = smooth(reach * 2) * (1 - gr);
      const c0 = .62 - .06 * open;
      girl.thumbAxis = G.ax || [0, 1, 0];
      girl.curlFingers(H, [[c0 * 1.02, c0 * 1.12, c0 * (.72 + .3 * open)], [c0 * 1.05, c0 * 1.12, c0 * (.74 + .3 * open)], [c0 * 1.04, c0 * 1.1, c0 * (.72 + .3 * open)], [c0, c0 * 1.08, c0 * (.7 + .3 * open)]], .1 * open, [.1, -.1, 0]);
      girl.thumbAxis = null;
      if (gr > 0 && !G.nohole) {
        const jp = n => girl.N(H + n).getWorldPosition(V3());
        const distAx = p => { const d = p.clone().sub(gripW); d.sub(axis.clone().multiplyScalar(d.dot(axis))); return d.length(); };
        const Lp = jp('MiddleProximal').distanceTo(jp('MiddleIntermediate'));
        const rT = R + Lp * (G.th ?? .36) + Lp * (G.gap ?? .1); // радиус касания: ручка + полтолщины пальца + небольшой зазор
        // 1) кисть: ручка лежит в ладони — под основаниями пальцев, на нужном расстоянии от них
        for (let it = 0; it < 3; it++) {
          girl.group.updateMatrixWorld(true);
          const fo = jp('Hand').sub(jp('LowerArm')); fo.sub(axis.clone().multiplyScalar(fo.dot(axis)));
          if (fo.lengthSq() > 1e-6) { F.lerp(fo.normalize(), gr * (G.fa ?? .8)).normalize(); const Ff = F.clone().applyAxisAngle(axis, (G.fl ?? 0) * (G.fls ?? -1) * gr); tq.slerp(girl.handQuat(H, Ff, axis), gr); girl.armIK(H, target, tq, pole, 1); girl.group.updateMatrixWorld(true); }
          const mp = girl.N(H + 'MiddleProximal'), z0 = mp.rotation.z;
          const a0 = jp('MiddleIntermediate'); mp.rotation.z = z0 + (H === 'left' ? 1 : -1) * .5; mp.updateMatrixWorld(true); const a1 = jp('MiddleIntermediate'); mp.rotation.z = z0; mp.updateMatrixWorld(true);
          const palmW = a1.sub(a0); const fq = F.clone(); palmW.sub(fq.multiplyScalar(palmW.dot(F))).normalize(); // куда сгибаются пальцы = сторона ладони
          const kn = jp('MiddleProximal').add(jp('RingProximal')).multiplyScalar(.5);
          const Q = kn.addScaledVector(palmW, rT * (G.qd ?? 1)).addScaledVector(F, Lp * (G.qf ?? .25));
          const err = gripW.clone().sub(Q); err.sub(axis.clone().multiplyScalar(err.dot(axis)));
          target.add(err.multiplyScalar(gr));
          girl.armIK(H, target, tq, pole, 1);
        }
        girl.group.updateMatrixWorld(true);
        // 2) каждый сустав сгибается, пока фаланга не коснётся ручки (с зазором), — как настоящая ладонь закрывается на предмете
        const sgn = H === 'left' ? 1 : -1;
        const close = (bones, tipOf, maxA, setA) => {
          for (let j = 0; j < bones.length; j++) {
            const b = bones[j], base = b.getWorldPosition(V3());
            let best = maxA;
            for (let a = 0; a <= maxA + 1e-6; a += .05) {
              setA(b, a); b.updateMatrixWorld(true);
              const nx = j + 1 < bones.length ? bones[j + 1].getWorldPosition(V3()) : tipOf();
              const mid = nx.clone().add(base).multiplyScalar(.5);
              if (Math.min(distAx(nx), distAx(mid)) <= rT) { best = Math.max(0, a - .05); break; }
            }
            setA(b, mix(b.userData.a0 ?? 0, best, gr)); b.updateMatrixWorld(true);
          }
        };
        for (const n of ['Index', 'Middle', 'Ring', 'Little']) {
          const bs = ['Proximal', 'Intermediate', 'Distal'].map(x => girl.N(H + n + x)); if (bs.some(x => !x)) continue;
          bs.forEach(x => { x.userData.a0 = Math.abs(x.rotation.z); });
          const tip = () => { const d = bs[2].getWorldPosition(V3()), m = bs[1].getWorldPosition(V3()); return d.clone().add(d.clone().sub(m).multiplyScalar(.85)); };
          close(bs, tip, 1.75, (b, a) => { b.rotation.z = sgn * a; });
        }
        // большой палец ложится поверх, тоже без проникания
        const tb = ['ThumbMetacarpal', 'ThumbProximal', 'ThumbDistal'].map(x => girl.N(H + x));
        if (tb.every(Boolean)) {
          const ax = G.ax || [0, 1, 0];
          tb.forEach(x => { x.userData.a0 = 0; });
          const ttip = () => { const d = tb[2].getWorldPosition(V3()), m = tb[1].getWorldPosition(V3()); return d.clone().add(d.clone().sub(m).multiplyScalar(.8)); };
          const setT = (b, a) => b.rotation.set(sgn * ax[0] * a, sgn * ax[1] * a, sgn * ax[2] * a);
          setT(tb[0], (G.t0 ?? .35) * gr); tb[0].updateMatrixWorld(true);
          close(tb.slice(1), ttip, 1.2, setT);
        }
      }
      girl.update(dt, { x: .45 + .25 * Math.sin(tsec * .4), y: 1 });
    }

    // ---------- погода, свет, дождь ----------
    const weights = st.weatherWeights || [1, 0, 0, 0];
    const colors = [new THREE.Color(0xffdca0), new THREE.Color(0xe4eeff), new THREE.Color(0xffe6c0), new THREE.Color(0xdff3e6)];
    const col = new THREE.Color(0, 0, 0); let ws = 0; weights.forEach((v, i) => { col.add(colors[i].clone().multiplyScalar(v)); ws += v; }); if (ws > 0) col.multiplyScalar(1 / ws);
    const gate = st.glow * (1 - st.blueprint);
    this.U.uniforms.glow.uColor.value.copy(col);
    this.U.uniforms.glow.uStrength.value = gate * (1 + .35 * (this.touchGlow || 0)) * (.85 + .15 * Math.sin(st.t * .0011));
    this.U.halo.material.color.copy(col); this.U.halo.material.opacity = .14 * gate;
    this.U.uniforms.glass.uWarm.value = gate * (.55 + .45 * (window.plateA || 0)); this.U.uniforms.glass.uWarmCol.value.copy(col).lerp(new THREE.Color(0xfff1d6), .35); this.U.light.color.copy(col); this.U.light.intensity = (.6 + 2.6 * gate) * (1 + .3 * (this.touchGlow || 0));
    const px = H * pr * (st.camZoom * S / 200) / (st.dolly || 1) * (this.mobile ? 1.4 : 1);
    this.U.update(st.t, { dt, rain: 1, weights, gate, px });
    // купол мокрый только под настоящим дождём (01 и 07): в остальных разделах капли и струйки высыхают
    { const rv = window.rainVis ?? 1, U = this.U; if (U.drops) { U.drops.material.opacity = .34 * rv; U.drops.visible = rv > .02; }
      if (U.run) U.run.visible = U.fall.visible = rv > .05; U.uniforms.glass.uWet.value = rv; }
    // дождь
    this.umbPivot.updateMatrix(); this.U.root.updateMatrix();
    const um = this.umbPivot.matrix.clone().multiply(this.U.root.matrix).invert();
    this.rain.u.uUmb.value.copy(um); this.rain.u.uTime.value = st.t * .001;
    this.rain.u.uCenter.value.set(gripPos.x * .5, mix(0, this.girlPos.y + 2.4, c7 ? c7.pull : 0) + (c7 ? 0 : -st.camFocus * 0), 0);
    this.rain.u.uFloor.value = c7 && c7.pull > 0 ? this.girlPos.y : -9;
    this.rain.u.uAlpha.value = (window.rainVis ?? 1) * (.32 + .25 * (c7 ? c7.pull : 0)) * (1 - st.blueprint) * (st.rainK ?? 1);
    // всплески капель на куполе
    const sp = this.spl; const lifeA = sp.g.attributes.life, posA = sp.g.attributes.position, szA = sp.g.attributes.sz;
    for (let i = 0; i < sp.n; i++) if (lifeA.array[i] > 0) lifeA.array[i] = Math.max(0, lifeA.array[i] - dt * 4.5);
    const rate = (window.rainVis ?? 1) * (st.rainK ?? 1) * 22 * dt;
    for (let k = 0; k < rate + (Math.random() < rate % 1 ? 1 : 0); k++) {
      const q = Math.sqrt(Math.random()) * .96, a = Math.random() * Math.PI * 2; const i = sp.i++ % sp.n;
      posA.setXYZ(i, q * Math.cos(a), canopyHeight(q) + .01, q * Math.sin(a)); lifeA.array[i] = 1; szA.array[i] = 3 + Math.random() * 5;
    }
    lifeA.needsUpdate = posA.needsUpdate = szA.needsUpdate = true; sp.u.uPx.value = px; sp.u.uAlpha.value = (1 - st.blueprint);

    // земля и тень в 07
    const pullV = c7 ? c7.pull : 0;
    const gv = showGirl && pullV > .001;
    this.ground.visible = false; this.shadow.visible = gv && !window.HG_NOSHADOW; this.pool.visible = false; // тёплый диск под ногами выглядел неестественно // диск земли убран — давал «обрез» на асфальте
    if (gv) {
      const gp = this.girlPos; this.ground.position.set(gp.x + .4, gp.y - .002, gp.z); this.ground.material.opacity = .5 * pullV;
      this.shadow.position.set(gp.x + .08, gp.y + .001, gp.z + .05); this.shadow.material.opacity = .8 * pullV;
      const gw = umb.localToWorld(V3(0, -this.U.gripY + .9, 0)); this.shift.worldToLocal(gw);
      this.pool.position.set(gw.x, gp.y + .003, gw.z); this.pool.material.opacity = .16 * gate * pullV;
    }
    // экранное положение купола — фон разделов светится вокруг зонта
    { this.scene.updateMatrixWorld(); const c = this.U.canopy.getWorldPosition(new THREE.Vector3()), e = c.clone().add(new THREE.Vector3(1, 0, 0));
      c.project(cam); e.project(cam); const cw = W, chh = H;
      const ux = (c.x * .5 + .5) * cw, uy = (-c.y * .5 + .5) * chh, ur = Math.abs(e.x - c.x) * .5 * cw;
      if (isFinite(ux + uy + ur)) { const o = (window.umbXY && isFinite(window.umbXY.x + window.umbXY.y + window.umbXY.r)) ? window.umbXY : (window.umbXY = { x: ux, y: uy, r: ur }); o.x += (ux - o.x) * .25; o.y += (uy - o.y) * .25; o.r += (ur - o.r) * .25; } }
    // где на экране стопы героини — фон 07 «приклеивается» к этой точке, чтобы ноги не скользили
    if (gv) { const f = this.girlPos.clone(); this.shift.localToWorld(f); f.project(cam); window.girlFoot = { x: (f.x * .5 + .5) * W, y: (-f.y * .5 + .5) * H, k: pullV }; } else window.girlFoot = null;
    // отражение героини и зонта в мокром асфальте — фигура стоит на улице, а не «наклеена» на фон
    if (gv && !st.reduced && !window.HG_NOREFL) this.renderReflection(r, cam, W, H, pr, pullV, st.t);
    else { r.autoClear = true; r.render(this.scene, cam); }
    return true;
  }
  renderReflection(r, cam, W, H, pr, k, t) {
    if (!this.refl) {
      const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
      const mat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false,
        uniforms: { uT: { value: rt.texture }, uFoot: { value: .1 }, uK: { value: 0 }, uTime: { value: 0 }, uPx: { value: new THREE.Vector2(1, 1) } },
        vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: `uniform sampler2D uT; uniform float uFoot, uK, uTime; uniform vec2 uPx; varying vec2 vUv;
          void main(){
            float d = uFoot - vUv.y; if (d < -.004) discard;
            // рябь от капель и размытие, растущее с расстоянием от ног
            vec2 uv = vUv + vec2(sin(vUv.y * 420. + uTime * 2.1) * .0016 + sin(vUv.y * 97. - uTime * 1.3) * .0022, 0.);
            float b = 1.5 + d * 60.;
            vec4 c = texture2D(uT, uv) * .4 + texture2D(uT, uv + vec2(uPx.x * b, 0.)) * .15 + texture2D(uT, uv - vec2(uPx.x * b, 0.)) * .15
                   + texture2D(uT, uv + vec2(0., uPx.y * b)) * .15 + texture2D(uT, uv - vec2(0., uPx.y * b)) * .15;
            float fade = smoothstep(-.004, .006, d) * (1. - smoothstep(0., .30, d));
            gl_FragColor = vec4(c.rgb * vec3(.72, .84, .82), c.a * fade * .55 * uK);
          }` });
      const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat); quad.frustumCulled = false;
      this.refl = { rt, mat, scene: new THREE.Scene().add(quad), cam: new THREE.Camera(), mirror: new THREE.Matrix4(), tmp: new THREE.Matrix4() };
    }
    const R = this.refl, w = Math.max(4, Math.round(W * pr * .5)), h = Math.max(4, Math.round(H * pr * .5));
    if (R.rt.width !== w || R.rt.height !== h) R.rt.setSize(w, h);
    // зеркалим сцену относительно плоскости асфальта (уровень стоп героини)
    const gy = this.girlPos.y, sh = this.shift; sh.updateMatrix();
    const saved = sh.matrix.clone();
    R.mirror.makeTranslation(0, gy, 0).multiply(R.tmp.makeScale(1, -1, 1)).multiply(new THREE.Matrix4().makeTranslation(0, -gy, 0));
    sh.matrixAutoUpdate = false; sh.matrix.copy(saved).multiply(R.mirror); sh.matrixWorldNeedsUpdate = true;
    const hide = [this.rain.lines, this.shadow, this.pool, this.spl.pts]; const vis = hide.map(o => o.visible); hide.forEach(o => o.visible = false);
    r.setRenderTarget(R.rt); r.setClearColor(0, 0); r.clear(); r.render(this.scene, cam); r.setRenderTarget(null);
    hide.forEach((o, i) => o.visible = vis[i]);
    sh.matrix.copy(saved); sh.matrixAutoUpdate = true; sh.updateMatrixWorld(true);
    // линия стоп на экране
    const f = this.girlPos.clone(); this.shift.localToWorld(f); f.project(cam);
    R.mat.uniforms.uFoot.value = f.y * .5 + .5; R.mat.uniforms.uK.value = k; R.mat.uniforms.uTime.value = t * .001; R.mat.uniforms.uPx.value.set(1 / w, 1 / h);
    r.autoClear = false; r.clear(); r.render(R.scene, R.cam); r.render(this.scene, cam); r.autoClear = true;
  }
  umbScale() { return 1; }
}
