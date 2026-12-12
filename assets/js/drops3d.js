// «Замерший дождь» для тёмных разделов: настоящие 3D-капли воды.
// Каждая капля — сфера, которая преломляет фон (перевёрнутое изображение, как у реальной капли),
// с тёмным краем полного отражения, бликом света и тёплой каустикой снизу.
import * as THREE from 'three';

const VS = /* glsl */`
  uniform float uFogNear, uFogFar;
  varying vec3 vN; varying vec3 vV; varying vec2 vC; varying float vR; varying float vFog;
  void main() {
    mat4 m = modelMatrix * instanceMatrix;
    vec4 wp = m * vec4(position, 1.);
    vec4 vp = viewMatrix * wp;
    vN = normalize(mat3(viewMatrix) * mat3(m) * normal);
    vV = normalize(-vp.xyz);
    vec4 c = projectionMatrix * viewMatrix * m * vec4(0., 0., 0., 1.);
    vC = c.xy / c.w * .5 + .5;
    float sc = length(m[1].xyz);
    vR = sc * projectionMatrix[1][1] / c.w * .5;
    vFog = smoothstep(uFogNear, uFogFar, -vp.z);
    gl_Position = projectionMatrix * vp;
  }`;
const FS = /* glsl */`
  uniform sampler2D uBg; uniform vec2 uAsp; uniform vec2 uL; uniform float uA;
  varying vec3 vN; varying vec3 vV; varying vec2 vC; varying float vR; varying float vFog;
  void main() {
    vec3 n = normalize(vN), v = normalize(vV);
    float ndv = clamp(dot(n, v), 0., 1.);
    // преломление: капля — широкоугольная линза, картинка за ней перевёрнута
    vec2 off = n.xy * vec2(1., uAsp.x) * vR;
    vec2 uvR = clamp(vC - off * 7.5, vec2(.002), vec2(.998));
    vec3 refr = texture2D(uBg, uvR).rgb;
    refr = refr * 1.35 + vec3(.012, .02, .018);
    // свет зонта: чем ближе капля к куполу, тем ярче она «ловит» тёплый свет
    float k = exp(-dot((vC - uL) * vec2(uAsp.y, 1.), (vC - uL) * vec2(uAsp.y, 1.)) * 5.);
    vec3 col = refr;
    // тёмный край — полное внутреннее отражение
    float edge = 1. - ndv;
    col *= mix(1., .22, smoothstep(.45, .92, edge));
    // тонкая светлая кайма сверху (отражение неба/светового столба)
    col += vec3(.62, .82, .76) * pow(edge, 4.) * smoothstep(-.1, .6, n.y) * .55;
    // тёплая каустика снизу — свет, собранный каплей
    col += vec3(1., .86, .62) * smoothstep(-.25, -.85, n.y) * pow(ndv, 1.5) * (.10 + .32 * k);
    // блики: холодный сверху-слева, тёплый со стороны зонта
    vec3 L1 = normalize(vec3(-.45, .75, .55)), L2 = normalize(vec3((uL.x - vC.x) * 2., (uL.y - vC.y) * 2. + .4, .6));
    float s1 = pow(max(dot(reflect(-L1, n), v), 0.), 160.) * 2.2;
    float s2 = pow(max(dot(reflect(-L2, n), v), 0.), 60.) * (.25 + 1.1 * k);
    col += vec3(.95, 1., .98) * s1 + vec3(1., .9, .72) * s2;
    float a = uA * mix(1., .25, vFog) * smoothstep(1., .94, edge + .0);
    gl_FragColor = vec4(col, a);
  }`;

export class Drops3D {
  constructor({ mobile = false } = {}) {
    this.ok = false;
    try {
      this.canvas = document.createElement('canvas');
      const r = this.r = new THREE.WebGLRenderer({ canvas: this.canvas, alpha: true, antialias: true, premultipliedAlpha: false });
      r.setClearColor(0x000000, 0);
    } catch (e) { console.warn('drops3d', e); return; }
    this.bgC = document.createElement('canvas'); this.bgC.width = 256; this.bgC.height = 144; this.bgX = this.bgC.getContext('2d');
    this.bgT = new THREE.CanvasTexture(this.bgC); this.bgT.colorSpace = THREE.NoColorSpace;
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(35, 1, .1, 60); this.cam.position.set(0, 0, 10);
    this.U = { uBg: { value: this.bgT }, uAsp: { value: new THREE.Vector2(1, 1) }, uL: { value: new THREE.Vector2(.5, .6) }, uA: { value: 1 }, uFogNear: { value: 9 }, uFogFar: { value: 22 } };
    const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: this.U, transparent: true, depthWrite: true });
    const n = mobile ? 28 : 55;
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 4), mat, n);
    this.mesh.frustumCulled = false; this.scene.add(this.mesh);
    let sd = 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    this.D = [];
    for (let i = 0; i < n; i++) {
      // глубина: несколько крупных капель совсем близко, остальные — дальше и мельче (уходят в дымку)
      const near = i % 9 === 0, dist = near ? 3.4 + rnd() * 2.6 : 4.5 + Math.pow(rnd(), .8) * 16; // расстояние от камеры
      const s = near ? .05 + .035 * rnd() : (.022 + .05 * Math.pow(rnd(), 2.2)) * (.7 + dist * .05);
      this.D.push({ x: rnd() - .5, y: rnd(), z: 10 - dist, s, el: 1.04 + rnd() * .12, ph: rnd() * 6.28, sp: .015 + rnd() * .03 });
    }
    this.m4 = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.e = new THREE.Euler(); this.p = new THREE.Vector3(); this.sc = new THREE.Vector3();
    this.ok = true;
  }
  // g — 2D-фон, на котором уже нарисован тёмный слой; капли преломляют именно его
  draw(g, W, H, ts, a, sx, sy, prog, reduced) {
    if (!this.ok || a < .01) return;
    const q = Math.min(1, 1400 / Math.max(W, H)) * Math.min(1.5, window.devicePixelRatio || 1), cw = Math.round(W * q), ch = Math.round(H * q);
    if (this.canvas.width !== cw || this.canvas.height !== ch) this.r.setSize(cw, ch, false);
    this.bgX.drawImage(g.canvas, 0, 0, this.bgC.width, this.bgC.height); this.bgT.needsUpdate = true;
    const asp = W / H, cam = this.cam; cam.aspect = asp; cam.fov = asp < 1 ? 52 : 35; cam.updateProjectionMatrix();
    const tanH = Math.tan(cam.fov * Math.PI / 360), br = reduced ? 0 : 1;
    // параллакс настоящей глубиной: камера чуть смещается от мыши и скролла
    const camY = -prog * 26 - sy * .25; cam.position.set(sx * .55, camY, 10); cam.lookAt(sx * .25, camY, 0);
    this.U.uAsp.value.set(1 / asp, asp);
    const U = window.umbXY; if (U && isFinite(U.x + U.y)) this.U.uL.value.set(Math.min(1.2, Math.max(-.2, U.x / W)), Math.min(1.3, Math.max(-.3, 1 - U.y / H)));
    this.U.uA.value = a;
    this.D.forEach((d, i) => {
      const dist = 10 - d.z, hh = dist * tanH * 1.25, hw = hh * Math.max(asp, .6) * 1.15;
      let y = d.y * 2 * hh - ts * d.sp * br;
      y = ((y - camY - hh) % (2 * hh) + 2 * hh) % (2 * hh) + camY - hh;
      const x = d.x * 2 * hw + Math.sin(ts * .25 * br + d.ph) * .02;
      this.p.set(x, y + Math.sin(ts * .35 * br + d.ph) * .03, d.z);
      this.e.set(Math.sin(ts * .2 + d.ph) * .1, 0, Math.sin(ts * .3 + d.ph) * .06); this.q.setFromEuler(this.e);
      this.sc.set(d.s, d.s * d.el, d.s);
      this.mesh.setMatrixAt(i, this.m4.compose(this.p, this.q, this.sc));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
    this.r.render(this.scene, cam);
    g.save(); g.globalAlpha = 1; g.drawImage(this.canvas, 0, 0, W, H); g.restore();
  }
}
