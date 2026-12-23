// HAREGASA — героиня сцены «07 / Ощущение».
// VRM-модель: материалы переведены из мультяшного MToon в физически корректные,
// добавлены пальто до колен, вязаный шарф, скелетная анимация, IK руки и хват пальцев.
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils } from '../vendor/three-vrm.module.min.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;

// ---------- процедурные текстуры ----------
function knitTexture(size = 512, base = '#bdb6a8') {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  g.fillStyle = base; g.fillRect(0, 0, size, size);
  const cols = 16, rows = 22, cw = size / cols, rh = size / rows;
  for (let r = -1; r <= rows; r++) for (let k = 0; k < cols; k++) {
    for (const side of [-1, 1]) {
      const x = k * cw + cw / 2 + side * cw * .22, y = r * rh + rh / 2;
      const gr = g.createLinearGradient(x - cw * .3, y, x + cw * .3, y + rh);
      gr.addColorStop(0, '#ece6d8'); gr.addColorStop(.55, base); gr.addColorStop(1, '#7c766b');
      g.fillStyle = gr; g.save(); g.translate(x, y); g.rotate(side * .55);
      g.beginPath(); g.ellipse(0, 0, cw * .2, rh * .62, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
  }
  // пушистость пряжи
  const id = g.getImageData(0, 0, size, size), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 26; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t;
}
function bumpFromCanvas(tex) { const t = tex.clone(); t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; }
function woolTexture(size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const id = g.createImageData(size, size), d = id.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = (y * size + x) * 4; const v = 128 + (Math.random() - .5) * 60 + Math.sin((x + y) * .9) * 10 + Math.sin((x - y) * .9) * 10;
    d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// ---------- шарф ----------
function buildScarf(wind) {
  const map = knitTexture(); const bump = bumpFromCanvas(map);
  const mat = new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.2, roughness: .96, color: 0xffffff });
  mat.onBeforeCompile = sh => {
    sh.uniforms.uWind = wind;
    sh.vertexShader = 'uniform vec3 uWind;\nattribute float sway;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      `#include <begin_vertex>
       float w = sway*sway;
       transformed.x += w*(uWind.x*0.020 + sin(uWind.z*1.7+position.y*9.0)*0.006*uWind.y);
       transformed.z += w*(sin(uWind.z*1.3+1.0)*0.010*uWind.y + 0.006*uWind.y);`);
  };
  const group = new THREE.Group();
  // объёмная намотка вокруг шеи — несколько витков с разной толщиной
  const wraps = [
    { r: .088, y: -.022, th: .05, tilt: .10, ph: 0 },
    { r: .092, y: .030, th: .042, tilt: -.14, ph: 1.7 },
    { r: .080, y: .066, th: .036, tilt: .06, ph: 3.1 },
  ];
  for (const w of wraps) {
    const pts = [];
    for (let i = 0; i <= 64; i++) {
      const a = i / 64 * Math.PI * 2; const bulge = 1.16 + .08 * Math.sin(a * 2 + w.ph) + .10 * Math.cos(a) + .14 * Math.max(0, -Math.cos(a)) + .10 * Math.abs(Math.sin(a));
      pts.push(V3(Math.sin(a) * w.r * 1.08 * bulge, w.y + Math.sin(a + w.ph) * .010 + w.tilt * Math.cos(a) * .05, Math.cos(a) * w.r * bulge + .006));
    }
    const curve = new THREE.CatmullRomCurve3(pts, true);
    const geo = new THREE.TubeGeometry(curve, 96, w.th, 14, true);
    // сплющиваем трубку — вязаное полотно, а не шланг
    const p = geo.attributes.position, sway = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      const v = V3(p.getX(i), p.getY(i), p.getZ(i)); const t = (i / (15)) | 0; const c = curve.getPointAt(Math.min(1, t / 96));
      const off = v.clone().sub(c); off.y *= 1.35; const rr = Math.hypot(off.x, off.z); const k = .78;
      off.x *= k; off.z *= k; v.copy(c).add(off); p.setXYZ(i, v.x, v.y, v.z); sway[i] = 0;
    }
    geo.setAttribute('sway', new THREE.BufferAttribute(sway, 1));
    geo.computeVertexNormals();
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 7, uv.getY(i) * 1.3);
    group.add(new THREE.Mesh(geo, mat));
  }
  // свисающие концы с бахромой
  const tails = [
    { x: .045, z: .095, len: .36, wid: .070, ang: .10 },
    { x: -.010, z: .105, len: .27, wid: .064, ang: -.08 },
  ];
  for (const tl of tails) {
    const segU = 8, segV = 24, pos = [], uvs = [], idx = [], sw = [];
    for (let j = 0; j <= segV; j++) {
      const v = j / segV; const y = -.01 - v * tl.len; const zc = tl.z + .03 * Math.sin(v * Math.PI) - .01 * v; const xc = tl.x + tl.ang * v * tl.len;
      for (let i = 0; i <= segU; i++) {
        const u = i / segU - .5; const th = .022 * (1 - .25 * v) * Math.cos(u * Math.PI);
        for (const s of [1]) { pos.push(xc + u * tl.wid, y + Math.sin(u * 6 + v * 8) * .003, zc + th + .008 * Math.sin(u * 9 + v * 5)); uvs.push((u + .5) * 2.2, v * 4); sw.push(v); }
        if (i < segU && j < segV) { const a = j * (segU + 1) + i; idx.push(a, a + segU + 1, a + 1, a + 1, a + segU + 1, a + segU + 2); }
      }
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); geo.setAttribute('sway', new THREE.Float32BufferAttribute(sw, 1)); geo.setIndex(idx); geo.computeVertexNormals();
    // толщина полотна: задняя сторона
    const back = geo.clone(); const bp = back.attributes.position; for (let i = 0; i < bp.count; i++) bp.setZ(i, bp.getZ(i) - .02); back.computeVertexNormals();
    const m1 = new THREE.Mesh(geo, mat), m2 = new THREE.Mesh(back, mat); mat.side = THREE.DoubleSide; group.add(m1, m2);
    // бахрома
    const fr = new THREE.CylinderGeometry(.0028, .0018, .045, 5, 3); fr.translate(0, -.0225, 0);
    const n = 11; const inst = new THREE.InstancedMesh(fr, mat, n); const sws = new Float32Array(fr.attributes.position.count).fill(1); fr.setAttribute('sway', new THREE.BufferAttribute(sws, 1));
    const m = new THREE.Matrix4();
    for (let k = 0; k < n; k++) { const u = k / (n - 1) - .5; m.makeRotationZ((Math.random() - .5) * .25); m.setPosition(tl.x + tl.ang * tl.len + u * tl.wid * .92, -.01 - tl.len + .004, tl.z + .012 + .006 * Math.sin(k)); inst.setMatrixAt(k, m); }
    group.add(inst);
  }
  return group;
}

// ---------- пальто: верх (куртка модели) + полы, подогнанные под её подол, + деревянные «тоглы» дафлкота ----------
function topsInfo(vrm, re = /Tops/) {
  // вершины верха (материал Tops) в позе покоя, в мировых координатах
  const pts = []; const v = V3();
  vrm.scene.updateMatrixWorld(true);
  vrm.scene.traverse(o => {
    if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material];
    const ti = ms.findIndex(m => re.test(m?.name || '')); if (ti < 0) return;
    const g = o.geometry, P = g.attributes.position, I = g.index; if (!P) return;
    const groups = g.groups.length ? g.groups : [{ start: 0, count: I ? I.count : P.count, materialIndex: 0 }];
    const seen = new Set();
    for (const gr of groups) { if ((gr.materialIndex || 0) !== ti && ms.length > 1) continue;
      for (let k = gr.start; k < gr.start + gr.count; k++) { const vi = I ? I.getX(k) : k; if (seen.has(vi)) continue; seen.add(vi);
        v.fromBufferAttribute(P, vi).applyMatrix4(o.matrixWorld); pts.push(v.clone()); } }
  });
  return pts;
}

// ---------- родная юбка VRoid, удлинённая до колен ----------
// работаем в пространстве привязки (bindMatrix · позиция), там же берём колени из обратных матриц костей
function stretchSkirt(vrm) {
  const hum = vrm.humanoid, lLL = hum.getRawBoneNode('leftLowerLeg'), rLL = hum.getRawBoneNode('rightLowerLeg');
  const bindPosOf = bone => { let out = null; vrm.scene.traverse(o => { if (out || !o.isSkinnedMesh) return; const i = o.skeleton.bones.indexOf(bone); if (i >= 0) out = new THREE.Vector3().setFromMatrixPosition(o.skeleton.boneInverses[i].clone().invert()); }); return out; };
  const kL = bindPosOf(lLL), kR = bindPosOf(rLL); if (!kL || !kR) return;
  const kneeY = (kL.y + kR.y) / 2;
  vrm.scene.traverse(o => {
    if (!o.isSkinnedMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material];
    const bi = ms.findIndex(m => /Bottoms/.test(m?.name || '')); if (bi < 0) return;
    const g = o.geometry, P = g.attributes.position, I = g.index;
    const groups = g.groups.length ? g.groups : [{ start: 0, count: I ? I.count : P.count, materialIndex: 0 }];
    const ids = new Set(); for (const gr of groups) { if ((gr.materialIndex || 0) !== bi && ms.length > 1) continue; for (let k = gr.start; k < gr.start + gr.count; k++) ids.add(I ? I.getX(k) : k); }
    const B = o.bindMatrix.clone(), Bi = B.clone().invert(), v = new THREE.Vector3();
    let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const i of ids) { v.fromBufferAttribute(P, i).applyMatrix4(B); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); }
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const yP = y0 + .6 * (y1 - y0); let target = kneeY - .02 * (y1 - y0); if (target >= y0) return;
    const sc = (yP - target) / (yP - y0);
    for (const i of ids) { v.fromBufferAttribute(P, i).applyMatrix4(B); if (v.y >= yP) continue;
      const ny = yP - (yP - v.y) * sc, f = 1 + .16 * Math.pow((yP - ny) / (yP - target), 1.2);
      v.set(cx + (v.x - cx) * f, ny, cz + (v.z - cz) * f).applyMatrix4(Bi); P.setXYZ(i, v.x, v.y, v.z); }
    P.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere(); o.frustumCulled = false;
  });
}

// ---------- юбка до колен: продолжение родной плиссированной юбки VRoid ----------
function buildKneeSkirt(vrm, env) {
  const hum = vrm.humanoid, K = vrm.scene.scale.x;
  const hips = hum.getRawBoneNode('hips'), lUL = hum.getRawBoneNode('leftUpperLeg'), rUL = hum.getRawBoneNode('rightUpperLeg');
  const lLL = hum.getRawBoneNode('leftLowerLeg'), rLL = hum.getRawBoneNode('rightLowerLeg');
  vrm.scene.updateMatrixWorld(true);
  const hipW = hips.getWorldPosition(V3()), kneeY = (lLL.getWorldPosition(V3()).y + rLL.getWorldPosition(V3()).y) / 2;
  const B = topsInfo(vrm, /Bottoms/); if (!B.length) return null;
  let hemY = Infinity; for (const p of B) hemY = Math.min(hemY, p.y);
  // форма — по ногам (вершины юбки VRoid в позе покоя смещены относительно костей, поэтому опираемся на кости)
  const uL = lUL.getWorldPosition(V3()), uR = rUL.getWorldPosition(V3());
  const cx = (uL.x + uR.x) / 2, cz = (uL.z + uR.z) / 2 + .01 * K, half = Math.abs(uL.x - uR.x) / 2;
  const rx = half + .115 * K, rz = .84 * rx;
  hipW.x = cx; hipW.z = cz;
  const rAt = a => { const s = Math.sin(a), c = Math.cos(a); return 1 / Math.sqrt(s * s / (rx * rx) + c * c / (rz * rz)); };
  const top = hemY + .07 * K, bottom = kneeY - .015 * K; // перекрывает подол родной юбки и заканчивается на колене
  const segA = 192, segV = 40, pos = [], uv = [], idx = [], si = [], sw = [];
  const tri = x => { const f = x - Math.floor(x); return Math.abs(f * 2 - 1); }; // складки
  for (let j = 0; j <= segV; j++) {
    const v = j / segV, y = mix(top, bottom, v);
    for (let i = 0; i <= segA; i++) {
      const a = i / segA * Math.PI * 2 - Math.PI;
      const flare = 1 + .22 * Math.pow(Math.max(0, (hemY - y) / (hemY - bottom)), .9);
      const pleat = 1 + .035 * (tri(a / (Math.PI * 2) * 24 + .25) - .5);
      const rr = (rAt(a) * 1.0) * flare * pleat;
      const x = hipW.x + Math.sin(a) * rr, z = hipW.z + Math.cos(a) * rr;
      pos.push(x, y, z); uv.push(i / segA * 6, v);
      const side = x > hipW.x ? 1 : 2, lw = (window.DBGSK ?? .45) * smooth(v), kw = 0;
      si.push(0, side, side + 2, 0); sw.push(1 - lw, lw * (1 - kw), lw * kw, 0);
      if (i < segA && j < segV) { const q = j * (segA + 1) + i; idx.push(q, q + 1, q + segA + 1, q + 1, q + segA + 2, q + segA + 1); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); geo.setIndex(idx);
  geo.applyMatrix4(vrm.scene.matrixWorld.clone().invert()); geo.computeVertexNormals();
  // цвет — как у родной юбки (средний тон её текстуры)
  let col = new THREE.Color(0x1d1f22);
  vrm.scene.traverse(o => { if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material]; for (const m of ms) if (/Bottoms/.test(m?.name || '') && m.map && m.map.image) { try { const im = m.map.image, c = document.createElement('canvas'); c.width = c.height = 16; const g = c.getContext('2d'); g.drawImage(im, 0, 0, 16, 16); const d = g.getImageData(0, 0, 16, 16).data; let r = 0, gg = 0, b = 0; for (let k = 0; k < d.length; k += 4) { r += d[k]; gg += d[k + 1]; b += d[k + 2]; } const n = d.length / 4; col = new THREE.Color().setRGB(r / n / 255, gg / n / 255, b / n / 255, THREE.SRGBColorSpace); if (m.color) col.multiply(m.color); } catch (e) {} } });
  const mat = new THREE.MeshStandardMaterial({ color: col, roughness: .9, envMap: env, envMapIntensity: .3, side: THREE.DoubleSide });
  const mesh = new THREE.SkinnedMesh(geo, mat); mesh.frustumCulled = false; mesh.name = 'KneeSkirt';
  vrm.scene.add(mesh); vrm.scene.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton([hips, lUL, rUL, lLL, rLL]));
  return mesh;
}
function buildCoat(vrm, mat, toggleMat, cordMat) {
  const hum = vrm.humanoid, K = vrm.scene.scale.x;
  const hips = hum.getRawBoneNode('hips'), lUL = hum.getRawBoneNode('leftUpperLeg'), rUL = hum.getRawBoneNode('rightUpperLeg');
  const lLL = hum.getRawBoneNode('leftLowerLeg'), rLL = hum.getRawBoneNode('rightLowerLeg');
  const chest = hum.getRawBoneNode('upperChest') || hum.getRawBoneNode('chest'), spine = hum.getRawBoneNode('spine');
  vrm.scene.updateMatrixWorld(true);
  const hipW = hips.getWorldPosition(V3()), kneeL = lLL.getWorldPosition(V3()), kneeR = rLL.getWorldPosition(V3());
  const neckW = hum.getRawBoneNode('neck').getWorldPosition(V3());
  // подол верха и его контур по кругу
  const T = topsInfo(vrm).filter(p => Math.abs(p.x - hipW.x) < .24 * K); // без рукавов
  let hemY = hipW.y; if (T.length) { hemY = Infinity; for (const p of T) hemY = Math.min(hemY, p.y); }
  // пальто с поясом: полы начинаются на талии и ложатся ПОВЕРХ низа куртки, шов прячет пояс
  const chestW = chest.getWorldPosition(V3()), waistY = hipW.y + .45 * (chestW.y - hipW.y);
  const NB = 48;
  const prof = (y0, y1) => { const B = Array.from({ length: NB }, () => []);
    for (const p of T) if (p.y >= y0 && p.y <= y1) { const a = Math.atan2(p.x - hipW.x, p.z - hipW.z); const bi = ((Math.round(a / (Math.PI * 2) * NB) % NB) + NB) % NB; B[bi].push(Math.hypot(p.x - hipW.x, p.z - hipW.z)); }
    const R = B.map(b => { if (!b.length) return 0; b.sort((x, y) => x - y); return b[Math.floor((b.length - 1) * .85)]; });
    for (let i = 0; i < NB; i++) if (!R[i]) R[i] = .16 * K;
    const Rs = R.map((_, i) => (R[(i + NB - 2) % NB] + 2 * R[(i + NB - 1) % NB] + 3 * R[i] + 2 * R[(i + 1) % NB] + R[(i + 2) % NB]) / 9);
    return a => { const f = ((a / (Math.PI * 2)) * NB % NB + NB) % NB, i0 = Math.floor(f), u = f - i0; return mix(Rs[i0], Rs[(i0 + 1) % NB], u); }; };
  const rW = prof(waistY - .04 * K, waistY + .04 * K), rL = prof(hemY - .01 * K, waistY), rAt = rL;
  const top = waistY + .05 * K, bottom = (kneeL.y + kneeR.y) / 2 - .12 * K;
  const segA = 120, segV = 60, pos = [], uv = [], idx = [], si = [], sw = [];
  for (let j = 0; j <= segV; j++) {
    const v = j / segV, y = mix(top, bottom, v), below = clamp((hemY - y) / (hemY - bottom)), hip = clamp((top - y) / (top - hemY));
    for (let i = 0; i <= segA; i++) {
      let a = i / segA * Math.PI * 2 - Math.PI; // a=0 — центр переда
      // от пояса — по фигуре поверх куртки, ниже подола — мягкая А-линия
      const tuck = y > waistY ? mix(1.0, .94, (y - waistY) / (top - waistY)) : 1, hb = y <= waistY ? clamp((waistY - y) / Math.max(1e-4, waistY - hemY)) : 0;
      const belt = smooth((waistY - .004 * K - y) / (.008 * K)) * smooth((y - (waistY - .058 * K)) / (.008 * K)) * .0075 * K; // пояс — часть полы, двигается вместе с ней
      const r0 = (y > hemY ? (y > waistY ? rW(a) * tuck : mix(rW(a), rL(a), smooth(hb))) : rL(a) * mix(1.0, 1.34, Math.pow(below, .9))) + belt;
      // мягкие складки шерсти: крупные, глубже книзу, сзади — встречная складка
      const fold = 1 + below * (.03 * Math.sin(a * 6 + .8) + .016 * Math.sin(a * 11 + 2.1) + .05 * Math.exp(-Math.pow((Math.abs(a) - Math.PI) * 3, 2)));
      // перед: борт запахнут, правая пола ложится на левую
      const front = Math.exp(-a * a * 40), lap = a > 0 && a < .22 ? (1 - a / .22) * .012 * K * below : 0;
      let rr = r0 * fold + lap, x = hipW.x + Math.sin(a) * rr, z = hipW.z + Math.cos(a) * rr * (1 + .06 * below);
      z -= front * .004 * K * below;
      pos.push(x, y, z); uv.push(i / segA * 4, v * 2.6);
      const side = x > hipW.x ? 1 : 2, lw = smooth((v - .05) / .6), kw = smooth((v - .82) / .3) * .3;
      si.push(0, side, side + 2, 0); sw.push(1 - lw, lw * (1 - kw), lw * kw, 0);
      if (i < segA && j < segV) { const q = j * (segA + 1) + i; idx.push(q, q + 1, q + segA + 1, q + 1, q + segA + 2, q + segA + 1); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  geo.setIndex(idx);
  const inv = vrm.scene.matrixWorld.clone().invert(); geo.applyMatrix4(inv); geo.computeVertexNormals();
  const mesh = new THREE.SkinnedMesh(geo, mat); mesh.frustumCulled = false; mesh.castShadow = true;
  vrm.scene.add(mesh); vrm.scene.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton([hips, lUL, rUL, lLL, rLL]));
  // тоглы: рог-палочка + петля из шнура; на груди — к груди, ниже — к тазу
  const tog = new THREE.CapsuleGeometry(.0075 * K, .036 * K, 4, 10); tog.rotateZ(Math.PI / 2 + .12);
  const loop = new THREE.TorusGeometry(.012 * K, .0022 * K, 6, 18, Math.PI * 1.25); loop.rotateZ(-Math.PI * .62);
  const frontZ = (y, dx) => { let best = -Infinity; for (const p of T) if (Math.abs(p.y - y) < .025 * K && Math.abs(p.x - (hipW.x + dx)) < .03 * K) best = Math.max(best, p.z); return best; };
  const out = [];
  const place = (y, dx, bone, zz) => {
    const z = zz ?? frontZ(y, dx); if (!isFinite(z)) return;
    const g = new THREE.Group(); const t = new THREE.Mesh(tog, toggleMat), l = new THREE.Mesh(loop, cordMat);
    l.position.set(-.024 * K, .002 * K, -.002 * K); g.add(t, l);
    g.position.set(hipW.x + dx, y, z + .008 * K); g.updateMatrixWorld(true); bone.updateWorldMatrix(true, false); bone.attach(g); out.push(g); // мировые координаты → кость
  };
  const H = neckW.y - waistY;
  place(waistY + H * .72, .012 * K, chest); place(waistY + H * .40, .012 * K, chest);
  // деревянная пряжка на поясе (в тон застёжкам)
  { const ka = -.32, kr = rW(ka) + .016 * K, g = new THREE.Group();
    const fr = new THREE.Shape(); const w = .05 * K, h = .045 * K, t = .008 * K; fr.moveTo(-w / 2, -h / 2); fr.lineTo(w / 2, -h / 2); fr.lineTo(w / 2, h / 2); fr.lineTo(-w / 2, h / 2); fr.lineTo(-w / 2, -h / 2);
    const hole = new THREE.Path(); hole.moveTo(-w / 2 + t, -h / 2 + t); hole.lineTo(-w / 2 + t, h / 2 - t); hole.lineTo(w / 2 - t, h / 2 - t); hole.lineTo(w / 2 - t, -h / 2 + t); fr.holes.push(hole);
    const bk = new THREE.Mesh(new THREE.ExtrudeGeometry(fr, { depth: .006 * K, bevelEnabled: true, bevelThickness: .002 * K, bevelSize: .002 * K, bevelSegments: 2 }), toggleMat);
    g.add(bk); g.position.set(hipW.x + Math.sin(ka) * kr, waistY - .031 * K, hipW.z + Math.cos(ka) * kr); g.rotation.y = ka;
    g.updateMatrixWorld(true); hips.updateWorldMatrix(true, false); hips.attach(g); out.push(g); }
  return { mesh, toggles: out };
}

// ---------- объём девушки: рефлексы и мягкие тени (только материалы девушки) ----------
const GFX = { uWarmK: { value: 1 }, uCoolK: { value: 1 }, uWarmCol: { value: new THREE.Color(1.0, .70, .40) }, uCoolCol: { value: new THREE.Color(.26, .58, .46) } };
function volumeFx(mat, { warm = .2, cool = .28, lift = 0, extra = '', under = 0, floor = 0 } = {}) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, GFX);
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'uniform float uWarmK; uniform float uCoolK; uniform vec3 uWarmCol; uniform vec3 uCoolCol;\nvoid main() {')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 gN = normalize(normal); vec3 gV = normalize(vViewPosition);
          float gF = pow(1.0 - clamp(dot(gN, gV), 0.0, 1.0), 2.4);
          vec3 gUp = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);
          float gU = clamp(dot(gN, gUp) * .6 + .4, 0., 1.); gU *= gU;
          // тёплый рефлекс от зонта сверху, мягко приподнятые тени, холодный зеленоватый контур по краю силуэта
          reflectedLight.indirectDiffuse += diffuseColor.rgb * (uWarmCol * gU * ${warm.toFixed(3)} * uWarmK + vec3(${lift.toFixed(3)}));
          totalEmissiveRadiance += uCoolCol * gF * ${cool.toFixed(3)} * uCoolK * .22;
          // контактные тени: нижние стороны (подбородок, под волосами, воротник, низ складок) темнее; «пол» убирает провалы в абсолютный чёрный
          float gDn = clamp(-dot(gN, gUp), 0.0, 1.0);
          reflectedLight.directDiffuse *= 1.0 - ${under.toFixed(3)} * gDn; reflectedLight.indirectDiffuse *= 1.0 - ${under.toFixed(3)} * gDn * .8;
          totalEmissiveRadiance += vec3(.9, 1.0, .95) * ${floor.toFixed(4)} * (.55 + .45 * gU);
          ${extra} }`);
  };
  mat.customProgramCacheKey = () => 'gfx' + warm + cool + lift + extra + under + floor;
  return mat;
}
function foldTexture(size = 256) { // низкочастотные мягкие складки + ворс
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); const id = g.createImageData(size, size), d = id.data;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const u = x / size * 6.2832, v = y / size * 6.2832;
    const f = Math.sin(u * 2 + Math.sin(v * 1.3) * 1.4) * .5 + Math.sin(v * 3 + u * .7 + 1.7) * .35 + Math.sin((u + v) * 2.3) * .25, n = (Math.random() - .5) * .18;
    const i = (y * size + x) * 4; d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(255, 128 + (f + n) * 55)); d[i + 3] = 255; }
  g.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
function skinNoise(size = 256) { // еле заметная пористость, убирает «пластик»
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); const id = g.createImageData(size, size), d = id.data;
  for (let i = 0; i < size * size; i++) { const v = 128 + (Math.random() - .5) * 70; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
  g.putImageData(id, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

// ---------- материалы ----------
function convertMaterials(vrm, env) {
  const woolBump = woolTexture();
  woolBump.repeat.set(10, 10);
  const conv = (m, meshName) => {
    if (!m) return m;
    if (m.isOutline || /outline/i.test(m.name || '')) { const x = new THREE.MeshBasicMaterial(); x.visible = false; return x; }
    const name = (m.name || '');
    const map = m.map || (m.uniforms && m.uniforms.map && m.uniforms.map.value) || null;
    const transparent = !!m.transparent; const alphaTest = m.alphaTest || (/CLOTH|SKIN|HAIR/.test(name) ? .5 : 0);
    const col = (m.color && m.color.isColor) ? m.color.clone() : new THREE.Color(1, 1, 1);
    const base = { map, color: col, transparent, alphaTest, side: m.side, depthWrite: m.depthWrite !== false, envMap: env, envMapIntensity: .55 };
    let out;
    if (/Face_00_SKIN|Body_00_SKIN/.test(name)) {
      const sb = skinNoise(); sb.repeat.set(26, 26);
      out = new THREE.MeshPhysicalMaterial({ ...base, color: new THREE.Color(0xe9d3c6), roughness: .52, sheen: .5, sheenRoughness: .5, sheenColor: new THREE.Color(0xffc9b4), envMapIntensity: .38, bumpMap: sb, bumpScale: .12 });
      volumeFx(out, { warm: .4, cool: .5, lift: .085, under: .16, extra: 'reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.16, 0.065, 0.045) * (1.0 - abs(dot(gN, gV))); reflectedLight.directSpecular *= .7;' }); // подповерхностное рассеяние на терминаторе
    } else if (/HAIR_02/.test(name)) { out = new THREE.MeshBasicMaterial(); out.visible = false; }
    else if (/HAIR/.test(name)) {
      out = new THREE.MeshPhysicalMaterial({ ...base, color: 0x2e2623, roughness: .56, sheen: .35, sheenRoughness: .5, sheenColor: new THREE.Color(0x5a4c44), envMapIntensity: .42 });
      volumeFx(out, { warm: .45, cool: .45, lift: .03, under: .22, floor: .010, extra: `
            // мягкий «пряди-по-направлению» блик вдоль волос и глубина между прядями
            float hs = .62 + .38 * sin(vMapUv.x * 520.0 + vMapUv.y * 38.0); float hs2 = .8 + .2 * sin(vMapUv.x * 210.0 - vMapUv.y * 17.0);
            float ring = smoothstep(.15, .48, gU) * smoothstep(.95, .62, gU);
            totalEmissiveRadiance += vec3(.9, .72, .55) * ring * hs * hs2 * .05;
            reflectedLight.indirectDiffuse *= .86 + .14 * hs; reflectedLight.directDiffuse *= .9 + .1 * hs2;` });
    } else if (/Tops/.test(name)) {
      const fb = foldTexture(); fb.repeat.set(3, 3); out = new THREE.MeshPhysicalMaterial({ ...base, roughness: .9, envMapIntensity: .32, bumpMap: fb, bumpScale: 1.7, sheen: .8, sheenRoughness: .55, sheenColor: new THREE.Color(0x56625f) }); volumeFx(out, { warm: .6, cool: .8, lift: .04, under: .2, floor: .011 }); // родная толстовка VRoid (пальто убрано по просьбе Дарьи)
    } else if (/Bottoms/.test(name)) {
      const sbm = foldTexture(); sbm.repeat.set(2, 3); out = new THREE.MeshPhysicalMaterial({ ...base, map: null, color: new THREE.Color(0x111213), roughness: .88, envMapIntensity: .3, bumpMap: sbm, bumpScale: 2.0, sheen: 1.0, sheenRoughness: .5, sheenColor: new THREE.Color(0x56625f) }); volumeFx(out, { warm: .85, cool: .8, lift: .05, under: .3, floor: .013 }); // родной низ VRoid: сплошной чёрный, без светлой полосы по подолу (просьба Дарьи)
    } else if (/Shoes/.test(name)) {
      out = new THREE.MeshStandardMaterial({ ...base, roughness: .5, envMapIntensity: .6 });
    } else if (/EYE|FACE/.test(name)) {
      out = new THREE.MeshBasicMaterial({ map, transparent, alphaTest: m.alphaTest || 0, depthWrite: m.depthWrite !== false, side: m.side, color: col.clone().multiply(new THREE.Color(/EyeWhite/.test(name) ? 0xc9c4bf : /Highlight/.test(name) ? 0xd2d2d2 : 0xd8d0ca)) });
    } else out = new THREE.MeshStandardMaterial({ ...base, roughness: .8 });
    out.name = name; return out;
  };
  vrm.scene.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    if (Array.isArray(o.material)) o.material = o.material.map(m => conv(m, o.name)); else o.material = conv(o.material, o.name);
  });
}

// ---------- IK ----------
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = V3(), _v2 = V3(), _m = new THREE.Matrix4();
function worldQuat(node) { node.updateWorldMatrix(true, false); return node.getWorldQuaternion(new THREE.Quaternion()); }
function worldPos(node) { node.updateWorldMatrix(true, false); return node.getWorldPosition(V3()); }
function aimBone(node, restDir, worldDir) {
  // повернуть кость так, чтобы её ось (restDir в локальных осях покоя) смотрела в worldDir
  const pq = worldQuat(node.parent);
  const local = worldDir.clone().applyQuaternion(pq.clone().invert()).normalize();
  node.quaternion.setFromUnitVectors(restDir, local);
}
function setWorldQuat(node, q) { const pq = worldQuat(node.parent); node.quaternion.copy(pq.invert().multiply(q)); }

export class Heroine {
  constructor(url, { scale = 2.48 } = {}) {
    this.url = url; this.scale = scale; this.ready = false; this.group = new THREE.Group(); this.group.visible = false;
    this.wind = { value: V3(0, 1, 0) };
    this.blinkT = 2; this.blinkV = 0; this.time = 0;
  }
  load(env, onProgress) {
    const loader = new GLTFLoader(); loader.register(p => new VRMLoaderPlugin(p));
    return new Promise((res, rej) => loader.load(this.url, gltf => {
      const vrm = gltf.userData.vrm; this.vrm = vrm;
      VRMUtils.removeUnnecessaryVertices(gltf.scene); VRMUtils.removeUnnecessaryJoints(gltf.scene);
      VRMUtils.rotateVRM0(vrm);
      try { convertMaterials(vrm, env); } catch (err) { console.warn('girl materials', err); }
      vrm.scene.scale.setScalar(this.scale);
      this.group.add(vrm.scene);
      const hum = vrm.humanoid; this.hum = hum;
      const N = n => hum.getNormalizedBoneNode(n); this.N = N;
      // направления костей в позе покоя (нормализованные кости выровнены с миром)
      vrm.scene.updateMatrixWorld(true);
      const wp = n => worldPos(N(n));
      this.rest = {}; const qs = vrm.scene.getWorldQuaternion(new THREE.Quaternion()); this.qScene = qs.clone(); const qsi = qs.clone().invert();
      for (const s of ['left', 'right']) {
        this.rest[s + 'Upper'] = wp(s + 'LowerArm').sub(wp(s + 'UpperArm')).normalize().applyQuaternion(qsi);
        this.rest[s + 'Lower'] = wp(s + 'Hand').sub(wp(s + 'LowerArm')).normalize().applyQuaternion(qsi);
        // базис кисти в покое (мир): пальцы, ладонь, большой палец
        const F = wp(s + 'MiddleProximal').sub(wp(s + 'Hand')).normalize();
        let T = wp(s + 'ThumbProximal').sub(wp(s + 'Hand')); T.sub(F.clone().multiplyScalar(T.dot(F))).normalize();
        const P = new THREE.Vector3().crossVectors(T, F).normalize(); // нормаль ладони (проверяется ниже)
        this.rest[s + 'Basis'] = { F, T, P };
        this.rest[s + 'L1'] = wp(s + 'LowerArm').distanceTo(wp(s + 'UpperArm'));
        this.rest[s + 'L2'] = wp(s + 'Hand').distanceTo(wp(s + 'LowerArm'));
      }
      // без пальто и шарфа — родная одежда модели (решение Дарьи)
      stretchSkirt(vrm); // родная юбка удлинена до колен (просьба Дарьи)
      // шарфа нет — только пальто (решение Дарьи)
      // поза покоя
      this.ready = true; this.group.visible = false;
      res(this);
    }, e => onProgress && e.total && onProgress(e.loaded / e.total), rej));
  }
  // базовая поза + дыхание/покачивание. t — секунды; lean — наклон к зонту (0..1)
  pose(t, p) {
    const N = this.N; const reduce = p.reduced ? 0 : 1;
    for (const n of Object.keys(this.hum.humanBones)) { const b = N(n); if (b) b.quaternion.identity(); }
    const br = Math.sin(t * 2 * Math.PI / 4.6) * reduce;                // дыхание ~13 вдохов в минуту
    const sway = Math.sin(t * 2 * Math.PI / 7.3) * reduce * (1 + 1.4 * (p.sway || 0));               // покачивание
    const shift = 0;        // ноги стоят прямо и неподвижно (просьба Дарьи): без переноса веса
    const lean = p.lean || 0;
    const hips = N('hips'); if (!this.hip0) this.hip0 = hips.position.clone();
    hips.position.set(this.hip0.x + .010 * shift + .02 * lean, this.hip0.y - .004 * Math.abs(shift), this.hip0.z);
    hips.rotation.set(0, .05 * lean, 0); // таз не качается: ноги неподвижны
    N('spine').rotation.set(.012 * br - .02 * lean, .06 * lean, .009 * sway + .05 * lean);
    N('chest').rotation.set(.018 * br, .04 * lean, .006 * sway);
    const uc = N('upperChest'); if (uc) uc.rotation.set(.012 * br, 0, 0);
    N('neck').rotation.set(-.02 * br + .06 * lean, .10 * lean + p.look * .12, -.02 * sway);
    N('head').rotation.set(.05 + .05 * lean - .01 * br, .14 * lean + p.look * .2 + .03 * Math.sin(t * .31), .02 * sway - .05 * lean);
    // ноги: компенсация переноса веса — стопы остаются на месте
    const legComp = -.010 * shift / .78;
    N('leftUpperLeg').rotation.set(-.02, 0, legComp + .012 * shift);
    N('rightUpperLeg').rotation.set(.02, 0, legComp + .012 * shift);
    N('leftLowerLeg').rotation.set(.03 + .02 * Math.max(0, -shift), 0, 0);
    N('rightLowerLeg').rotation.set(.03 + .02 * Math.max(0, shift), 0, 0);
    N('leftFoot').rotation.set(-.01, 0, -legComp);
    N('rightFoot').rotation.set(-.01, 0, -legComp);
    // плечи слегка поднимаются на вдохе
    N('leftShoulder').rotation.set(0, 0, .015 * br);
    N('rightShoulder').rotation.set(0, 0, -.015 * br);
    // свободная правая рука — вдоль тела, кисть расслаблена
    N('rightUpperArm').rotation.set(.06, -.08, -1.23 + .01 * br);
    N('rightLowerArm').rotation.set(0, .25, -.12);
    N('rightHand').rotation.set(-.05, 0, -.12);
    this.curlFingers('right', .32, .1);
    // левая рука в покое, если IK выключен
    N('leftUpperArm').rotation.set(.06, .08, 1.23 - .01 * br);
    N('leftLowerArm').rotation.set(0, -.25, .12);
    N('leftHand').rotation.set(-.05, 0, .12);
    this.curlFingers('left', .30, .1);
    // моргание
    this.blinkT -= p.dt; if (this.blinkT < 0) { this.blinkV = 1; this.blinkT = 2.2 + Math.random() * 3.8 + (Math.random() < .15 ? -1.9 : 0); }
    if (this.blinkV > 0) this.blinkV = Math.max(0, this.blinkV - p.dt / .17);
    const bl = this.blinkV > 0 ? Math.sin((1 - this.blinkV) * Math.PI) : 0;
    const em = this.vrm.expressionManager; if (em) { em.setValue('blink', bl * reduce); em.setValue('relaxed', 0); em.setValue('sad', .18); }
  }
  // сгибание пальцев (curl: 0..1.2 рад на фалангу), spread — разведение
  curlFingers(side, curl, spread, thumb = null) {
    const N = this.N, sg = side === 'left' ? 1 : -1;
    const f = ['Index', 'Middle', 'Ring', 'Little'];
    f.forEach((n, i) => {
      const c = Array.isArray(curl) ? curl[i] : [curl, curl * 1.1, curl * .8];
      const k = Array.isArray(curl) ? c : c;
      const s = (i - 1.2) * spread * .12;
      const pr = N(side + n + 'Proximal'), im = N(side + n + 'Intermediate'), di = N(side + n + 'Distal');
      if (pr) pr.rotation.set(0, s * sg, sg * k[0]);
      if (im) im.rotation.set(0, 0, sg * k[1]);
      if (di) di.rotation.set(0, 0, sg * k[2]);
    });
    const th = thumb || [.25, .15, .1];
    const tp = N(side + 'ThumbMetacarpal'), ti = N(side + 'ThumbProximal'), td = N(side + 'ThumbDistal');
    const ax = this.thumbAxis || [0, 1, 0];
    if (tp) tp.rotation.set(sg * ax[0] * th[0], sg * ax[1] * th[0], sg * ax[2] * th[0]);
    if (ti) ti.rotation.set(sg * ax[0] * th[1], sg * ax[1] * th[1], sg * ax[2] * th[1]);
    if (td) td.rotation.set(sg * ax[0] * th[2], sg * ax[1] * th[2], sg * ax[2] * th[2]);
  }
  // двухзвенный IK левой руки: цель — позиция запястья и ориентация кисти (мир)
  armIK(side, target, handQ, pole, weight = 1) {
    if (weight <= 0) return;
    const N = this.N, up = N(side + 'UpperArm'), lo = N(side + 'LowerArm'), ha = N(side + 'Hand');
    const qUp0 = up.quaternion.clone(), qLo0 = lo.quaternion.clone(), qHa0 = ha.quaternion.clone();
    const S = worldPos(up); const sc = this.scale; const l1 = this.rest[side + 'L1'], l2 = this.rest[side + 'L2'];
    const toT = target.clone().sub(S); let d = toT.length(); d = Math.max(.02, Math.min(l1 + l2 - .002, d));
    const dir = toT.normalize();
    const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
    const pv = pole.clone().sub(S); pv.sub(dir.clone().multiplyScalar(pv.dot(dir))).normalize();
    const E = S.clone().add(dir.clone().multiplyScalar(a)).add(pv.multiplyScalar(h));
    aimBone(up, this.rest[side + 'Upper'], E.clone().sub(S).normalize());
    const T2 = S.clone().add(dir.clone().multiplyScalar(d));
    aimBone(lo, this.rest[side + 'Lower'], T2.sub(E).normalize());
    if (handQ) {
      setWorldQuat(ha, handQ);
      // часть скручивания кисти передаём предплечью (внутри рукава), чтобы запястье не «выворачивалось»
      const tw = window.DBGGRIP?.tw ?? .6;
      if (tw > 0) {
        const ax = this.rest[side + 'Lower'], q = ha.quaternion, d = q.x * ax.x + q.y * ax.y + q.z * ax.z;
        const twist = new THREE.Quaternion(ax.x * d, ax.y * d, ax.z * d, q.w);
        if (twist.lengthSq() > 1e-8) { twist.normalize(); lo.quaternion.multiply(new THREE.Quaternion().slerp(twist, tw)); setWorldQuat(ha, handQ); }
      }
    }
    if (weight < 1) { up.quaternion.slerpQuaternions(qUp0, up.quaternion.clone(), weight); lo.quaternion.slerpQuaternions(qLo0, lo.quaternion.clone(), weight); ha.quaternion.slerpQuaternions(qHa0, ha.quaternion.clone(), weight); }
  }
  // мировая ориентация кисти: пальцы -> F, большой палец -> T
  handQuat(side, F, T) {
    const b = this.rest[side + 'Basis']; const f = F.clone().normalize(); const t = T.clone().sub(f.clone().multiplyScalar(T.dot(f))).normalize();
    const p = new THREE.Vector3().crossVectors(t, f);
    const Mr = new THREE.Matrix4().makeBasis(b.F, b.T, b.P), Mt = new THREE.Matrix4().makeBasis(f, t, p);
    const R = new THREE.Quaternion().setFromRotationMatrix(Mt.multiply(Mr.transpose()));
    return R.multiply(this.qScene.clone());
  }
  palmNormal(side) { return this.rest[side + 'Basis'].P.clone(); }
  handWorld(side) { return worldPos(this.N(side + 'Hand')); }
  update(dt, windVec) {
    this.time += dt;
    this.wind.value.set(windVec.x, windVec.y, this.time);
    // ветер для пружинных костей волос
    const sbm = this.vrm.springBoneManager;
    if (sbm) {
      const gx = windVec.x * .35, gz = .15 * Math.sin(this.time * .9) * windVec.y;
      sbm.joints.forEach(j => { if (!j._w) { j._w = 1; j._g0 = j.settings.gravityPower; } j.settings.gravityDir.set(gx, -1, gz).normalize(); j.settings.gravityPower = j._g0 + .06 + .05 * windVec.y * (.5 + .5 * Math.sin(this.time * 1.7 + j.bone.id)); });
    }
    this.vrm.update(dt);
  }
}

function woolColor() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#2a2e31'; g.fillRect(0, 0, 256, 256);
  const id = g.getImageData(0, 0, 256, 256), d = id.data;
  for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - .5) * 14; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 3); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// шерстяное сукно дафлкота: тёмно-графитовый с холодным отливом, ворс (sheen) читает форму в сумерках
function coatMaterial(env) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  const id = g.createImageData(S, S), d = id.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4, tw = Math.sin((x + y) * Math.PI / 3) * .5 + .5; // саржевый рубчик по диагонали
    const v = 128 + (tw - .5) * 38 + (Math.random() - .5) * 46; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  const bump = new THREE.CanvasTexture(c); bump.wrapS = bump.wrapT = THREE.RepeatWrapping; bump.repeat.set(9, 9); bump.anisotropy = 4;
  const base = { color: new THREE.Color(0x343c45), roughness: .88, metalness: 0, sheen: 1, sheenRoughness: .45, sheenColor: new THREE.Color(0x7d8c98),
    bumpMap: bump, bumpScale: .9, envMap: env, envMapIntensity: .35 };
  const top = new THREE.MeshPhysicalMaterial({ ...base, side: THREE.FrontSide }); top.name = 'Tops_coat';
  const skirtBump = bump.clone(); skirtBump.repeat.set(14, 9); skirtBump.needsUpdate = true;
  const skirt = new THREE.MeshPhysicalMaterial({ ...base, bumpMap: skirtBump, side: THREE.DoubleSide });
  const toggle = new THREE.MeshPhysicalMaterial({ color: 0xb48a5c, roughness: .42, clearcoat: .6, clearcoatRoughness: .35, envMap: env, envMapIntensity: .6 });
  const cord = new THREE.MeshStandardMaterial({ color: 0x8a6e4f, roughness: .9, envMap: env, envMapIntensity: .3 });
  return { top, skirt, toggle, cord };
}
