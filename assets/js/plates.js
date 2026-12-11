// Живой фон из Blender: на каждый раздел — кадр улицы + карта глубины.
// Планы разъезжаются по глубине (мышь, скролл, лёгкое «дыхание» камеры), между планами плывёт туман,
// при смене раздела камера мягко «проходит» вперёд к новому месту (наезд по глубине + перекрёстное растворение).
const VS = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const FS = `precision highp float;varying vec2 v;
uniform sampler2D img,dep;uniform vec2 res,isz,off,vp;uniform float t,zoom,push,fogA,reduced;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+17.;a*=.5;}return s;}
void main(){
  vec2 sc=vec2(v.x,1.-v.y);
  float ra=res.x/res.y, ia=isz.x/isz.y; vec2 k=ra>ia?vec2(1.,ia/ra):vec2(ra/ia,1.);
  vec2 uv0=(sc-.5)*k/zoom+.5;
  vec2 uv=uv0;
  // параллакс по карте глубины (1 — близко, 0 — далеко); push — шаг камеры в глубину улицы
  for(int i=0;i<5;i++){float d=texture2D(dep,uv).r;uv=uv0-off*(d-.35)-(uv0-vp)*push*d*.16;}
  float d=texture2D(dep,uv).r;
  vec3 c=texture2D(img,clamp(uv,.002,.998)).rgb;
  // туман между планами: гуще вдали, медленно дрейфует
  float tt=t*(1.-reduced);
  float fg=fbm(vec2(uv.x*3.4-tt*.02*(1.2-d),uv.y*6.5+tt*.005));
  float fg2=fbm(vec2(uv.x*7.-tt*.04,uv.y*12.)+3.1);
  vec3 fogC=vec3(.50,.66,.62);
  c=mix(c,fogC,(1.-d)*fogA*smoothstep(.3,.85,fg));
  c=mix(c,fogC*.95,smoothstep(.35,.7,d)*(1.-smoothstep(.85,1.,d))*.12*fogA*smoothstep(.45,.9,fg2));
  // мягкое зерно, чтобы кадр не выглядел «фотографией на стене»
  c+=(h(sc*res+fract(tt)*91.)-.5)*.02;
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`;

export const PLATE_KEYS = ['hero', 'c07']; // запасные кадры, пока грузятся настоящие рендеры (остальные разделы — тёмный фон)
// точка схода (куда «идёт» камера) и линия горизонта для брызг — по кадру
const META = {
  hero: { vp: [.5, .54], hor: .55 }, weather: { vp: [.52, .56], hor: .58 }, anatomy: { vp: [.7, .6], hor: .9 },
  calib: { vp: [.6, .62], hor: .95 }, autonomy: { vp: [.42, .62], hor: .64 }, feel: { vp: [.8, .62], hor: .95 },
  memo: { vp: [.1, .6], hor: .9 }, c07: { vp: [.52, .58], hor: .6 },
};

export class Plates {
  constructor(base) {
    this.ok = false; this.ready = false;
    const cv = this.canvas = document.createElement('canvas');
    const gl = this.gl = cv.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false, alpha: false });
    if (!gl) return;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {}; for (const k of ['img', 'dep', 'res', 'isz', 'off', 'vp', 't', 'zoom', 'push', 'fogA', 'reduced']) this.u[k] = gl.getUniformLocation(pr, k);
    gl.uniform1i(this.u.img, 0); gl.uniform1i(this.u.dep, 1);
    this.P = {}; let left = PLATE_KEYS.length * 2;
    const load = (src, cb) => { const im = new Image(); im.onload = () => { const tx = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tx); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v); cb(tx, im); if (--left === 0) this.ready = true; }; im.src = src; };
    for (const k of PLATE_KEYS) { const P = this.P[k] = { w: 0, arrive: 1 }; load(`${base}${k}.jpg`, (tx, im) => { P.img = tx; P.size = [im.naturalWidth, im.naturalHeight]; }); load(`${base}${k}_d.jpg`, tx => { P.dep = tx; }); }
    this.sx = 0; this.sy = 0; this.ok = true;
  }
  // w — веса разделов; возвращает веса после сглаживания (для брызг/горизонта)
  draw(g, W, H, tms, px, py, st, reduced) {
    if (!this.ready) return false;
    const gl = this.gl, q = Math.min(1, 1280 / Math.max(W, H)), cw = Math.round(W * q), ch = Math.round(H * q);
    if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; }
    gl.viewport(0, 0, cw, ch);
    const w = st.w; let sw = 0; for (const k of PLATE_KEYS) sw += w[k] || 0;
    // держим последний кадр, если веса разделов на мгновение проседают
    for (const k of PLATE_KEYS) { const P = this.P[k]; const target = sw > .05 ? (w[k] || 0) / sw : P.w; const prev = P.w; P.w += (target - P.w) * .09; if (P.w > prev + .001) P.arrive = Math.max(0, P.arrive - .02); else if (P.w < .01) P.arrive = 1; P.arrive *= .985; }
    let tot = 0; for (const k of PLATE_KEYS) tot += this.P[k].w; if (tot < 1e-3) return false;
    this.sx += (px - this.sx) * .04; this.sy += (py - this.sy) * .04;
    const ts = tms / 1000, br = reduced ? 0 : 1;
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE);
    gl.uniform2f(this.u.res, cw, ch); gl.uniform1f(this.u.t, ts); gl.uniform1f(this.u.reduced, reduced ? 1 : 0);
    const mobile = W / H < 1;
    for (const k of PLATE_KEYS) {
      const P = this.P[k]; const a = P.w / tot; if (a < .004) continue;
      const M = META[k];
      gl.blendColor(0, 0, 0, a);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, P.img); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, P.dep);
      gl.uniform2f(this.u.isz, P.size[0], P.size[1]);
      // лёгкое «дыхание» камеры + мышь; на телефоне кадр сдвигаем к центру улицы
      const ox = (this.sx * .028 + Math.sin(ts * .21) * .006 * br) * (mobile ? .6 : 1), oy = (-this.sy * .016 + Math.sin(ts * .17) * .004 * br);
      gl.uniform2f(this.u.off, ox, oy);
      gl.uniform2f(this.u.vp, M.vp[0], M.vp[1]);
      // шаг в улицу: при появлении кадра камера «доходит» до места; на первом экране ещё и наезд при скролле
      const push = P.arrive * .9 + (k === 'hero' ? Math.min(1, (st.prog || 0) * 6) * .5 : 0) + Math.sin(ts * .12) * .05 * br;
      gl.uniform1f(this.u.push, push);
      gl.uniform1f(this.u.zoom, 1.05 + .02 * P.arrive);
      gl.uniform1f(this.u.fogA, .55);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    g.save(); g.globalAlpha = st.alpha ?? 1; g.filter = 'saturate(1.08) brightness(1.04)'; g.drawImage(this.canvas, 0, 0, W, H); g.restore();
    // горизонт для брызг — взвешенно по кадрам
    let hor = 0; for (const k of PLATE_KEYS) hor += META[k].hor * this.P[k].w / tot;
    this.hor = hor;
    return true;
  }
}
