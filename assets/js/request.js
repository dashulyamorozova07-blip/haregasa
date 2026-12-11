// HAREGASA — раздел 08: тот же зонт, но сложенный, ручкой вверх — как готовый к покупке предмет.
import * as THREE from 'three';
import { buildUmbrella } from './umbrella.js';
import { RoomEnvironment } from '../vendor/RoomEnvironment.js';

export class RequestScene {
  constructor(host) {
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true }); r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setClearColor(0, 0);
    r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.0;
    host.appendChild(r.domElement);
    // мягкая тень на светлом фоне — зонт отделяется от подложки
    r.domElement.style.filter = 'drop-shadow(14px 26px 22px rgba(28,52,42,.30)) drop-shadow(2px 4px 4px rgba(28,52,42,.18))';
    const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(33, 1, .1, 100); cam.position.set(0, .35, 6.8); cam.lookAt(0, 0, 0);
    const pm = new THREE.PMREMGenerator(r); const env = pm.fromScene(new RoomEnvironment(), .04).texture;
    scene.add(new THREE.HemisphereLight(0xfff9e8, 0x71877b, 1.6));
    const light = new THREE.DirectionalLight(0xfff7dc, 2.4); light.position.set(-3, 5, 4); scene.add(light);
    const rim = new THREE.DirectionalLight(0xe4f6ff, 1.6); rim.position.set(4, 2, -3); scene.add(rim);
    const root = new THREE.Group(); scene.add(root);
    const U = buildUmbrella({ env, droplets: 12, quality: .8 });
    U.volume.visible = false; U.halo.visible = false; U.weather.points.visible = false; U.light.intensity = 0;
    U.uniforms.glass.uHasBg.value = 0; U.setCharge(1);
    // зонт сложен: купол и спицы раскрытого зонта прячем, собираем сложенный купол вокруг стержня
    U.canopy.visible = false; U.frame.children.forEach(o => o.visible = false);
    const C = buildClosed(env); U.root.add(C);
    // ручкой вверх: переворачиваем и центрируем по длине
    const tilt = new THREE.Group(); tilt.add(U.root); root.add(tilt);
    U.root.rotation.z = Math.PI; U.root.position.y = .06; tilt.scale.setScalar(1.5);
    // поза зонта в каждый момент покачивания — камера подбирается так, чтобы ни одна поза не выходила за кадр
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const pose = t => {
      root.rotation.y = .5 + (reduced ? 0 : .55 * Math.sin(t * .00045)); root.rotation.x = .08; root.rotation.z = -.2 + (reduced ? 0 : .035 * Math.sin(t * .0007));
      root.position.y = reduced ? 0 : .04 * Math.sin(t * .0009);
    };
    // облако точек всех поз: углы точных габаритов видимых мешей
    const pts = [], v = new THREE.Vector3(), bb = new THREE.Box3(), all = new THREE.Box3();
    const sway = reduced ? [0] : Array.from({ length: 24 }, (_, i) => i * 600);
    for (const t of sway) {
      pose(t); scene.updateMatrixWorld(true); bb.makeEmpty();
      root.traverseVisible(o => { const pa = o.isMesh && o.geometry && o.geometry.attributes.position; if (!pa) return; for (let i = 0; i < pa.count; i += 3) bb.expandByPoint(v.fromBufferAttribute(pa, i).applyMatrix4(o.matrixWorld)); });
      for (let k = 0; k < 8; k++) pts.push(new THREE.Vector3(k & 1 ? bb.max.x : bb.min.x, k & 2 ? bb.max.y : bb.min.y, k & 4 ? bb.max.z : bb.min.z));
      all.union(bb);
    }
    const ctr = all.getCenter(new THREE.Vector3());
    const fits = z => { cam.position.set(ctr.x, ctr.y + .35, ctr.z + z); cam.lookAt(ctr); cam.updateMatrixWorld(true); cam.updateProjectionMatrix(); return pts.every(p => { v.copy(p).project(cam); return Math.abs(v.x) < .9 && Math.abs(v.y) < .88; }); };
    const resize = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; r.setSize(w, h, false); cam.aspect = w / h; let z = Math.max(6.8, 5.4 / cam.aspect); while (!fits(z) && z < 30) z += .1; };
    new ResizeObserver(resize).observe(host); resize();
    let visible = true; new IntersectionObserver(e => visible = e[0].isIntersecting).observe(host);
    let last = 0;
    const draw = t => {
      requestAnimationFrame(draw); if (!visible) return;
      const dt = Math.min(.05, last ? (t - last) / 1000 : .016); last = t;
      pose(t);
      U.update(t, { dt, rain: .4, weights: [1, 0, 0, 0], gate: 0, px: 300 });
      r.render(scene, cam); host.classList.add('ready');
    };
    requestAnimationFrame(draw);
  }
}

// сложенный прозрачный купол: 12 складок, лёгкая закрутка, спицы по рёбрам складок, наконечники спиц и хомут
function buildClosed(env) {
  const g = new THREE.Group();
  const yT = 1.03, yB = -.16, NA = 120, NY = 90, TAU = Math.PI * 2;
  const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const R = t => .014 + .094 * sm(0, .45, t) - .06 * sm(.58, 1, t);
  const surf = (t, a) => { const tw = a + t * .9, f = Math.abs(Math.cos(6 * tw)), r = R(t) * (.78 + .34 * Math.pow(f, .6)); return new THREE.Vector3(r * Math.cos(a), yT - t * (yT - yB), r * Math.sin(a)); };
  const pos = [], uv = [], idx = [];
  for (let j = 0; j <= NY; j++) for (let i = 0; i <= NA; i++) { const p = surf(j / NY, i / NA * TAU); pos.push(p.x, p.y, p.z); uv.push(i / NA, j / NY); }
  for (let j = 0; j < NY; j++) for (let i = 0; i < NA; i++) { const A = j * (NA + 1) + i, B = A + 1, C2 = A + NA + 1, D = C2 + 1; idx.push(A, C2, B, B, C2, D); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xb4d3c1, roughness: .12, metalness: 0, transparent: true, opacity: .7, side: THREE.DoubleSide, depthWrite: false,
    envMap: env, envMapIntensity: 1.1, clearcoat: 1, clearcoatRoughness: .05, specularIntensity: 1, ior: 1.49, sheen: .4, sheenColor: new THREE.Color(0xe8fff2) });
  // складки темнее в глубине и светлее на гребнях — объём читается даже на светлом фоне
  glass.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <uv_pars_vertex>', '#include <uv_pars_vertex>\nvarying vec2 vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvU = uv;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vU;')
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
        float f = abs(cos(6. * (vU.x * 6.2831853 + vU.y * .9)));
        gl_FragColor.rgb *= mix(.78, 1.06, pow(f, .7));
        gl_FragColor.a = clamp(gl_FragColor.a * mix(1.25, .8, f), 0., 1.);`);
  };
  const can = new THREE.Mesh(geo, glass); can.renderOrder = 5; g.add(can);
  // спицы — по гребням складок
  const ivory = new THREE.MeshPhysicalMaterial({ color: 0xf1f3ee, roughness: .3, clearcoat: .7, envMap: env, envMapIntensity: .9 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xa9b4ae, metalness: .9, roughness: .3, envMap: env, envMapIntensity: 1.1 });
  for (let k = 0; k < 12; k++) {
    const pts = []; for (let j = 0; j <= 30; j++) { const t = .03 + j / 30 * .95; const a = k / 12 * TAU - t * .9; const p = surf(t, a); p.multiplyScalar(1); pts.push(new THREE.Vector3(p.x * 1.01, p.y, p.z * 1.01)); }
    const rib = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, .0028, 6), ivory); rib.renderOrder = 6; g.add(rib);
    const tp = pts[pts.length - 1]; const cap = new THREE.Mesh(new THREE.SphereGeometry(.0085, 10, 8), ivory); cap.position.copy(tp).add(new THREE.Vector3(0, -.006, 0)); g.add(cap);
  }
  // белый стержень: от наконечника до ручки
  const sh1 = new THREE.Mesh(new THREE.CylinderGeometry(.0115, .0115, 1.9, 16), ivory); sh1.position.y = .15; g.add(sh1);
  const tip = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.0105, 0], [.0095, .12], [.012, .13], [.012, .16], [.006, .175], [0, .178]].map(([x, y]) => new THREE.Vector2(x, y)), 16), ivory); tip.position.y = 1.04; g.add(tip);
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(.016, .02, .03, 16), steel); ferrule.position.y = yT + .005; g.add(ferrule);
  // хомут-лента с кнопкой, держит складки
  const strapY = .55, sr = R((yT - strapY) / (yT - yB)) * 1.02 + .004;
  const strap = new THREE.Mesh(new THREE.CylinderGeometry(sr, sr, .055, 48, 1, true), new THREE.MeshPhysicalMaterial({ color: 0x8fb79e, roughness: .4, clearcoat: .5, envMap: env, envMapIntensity: .8, side: THREE.DoubleSide }));
  strap.position.y = strapY; g.add(strap);
  const snap = new THREE.Mesh(new THREE.CylinderGeometry(.013, .013, .008, 20), new THREE.MeshStandardMaterial({ color: 0xc9a45c, metalness: .95, roughness: .25, envMap: env })); snap.rotation.x = Math.PI / 2; snap.position.set(0, strapY, sr + .003); g.add(snap);
  return g;
}
