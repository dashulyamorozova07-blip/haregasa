// Объёмный фон первого экрана: фото улицы + карта глубины → параллакс по планам,
// дрейфующий туман между планами, лучи света и цветокор в духе аниме-кино.
const VS = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
const FS = `precision highp float;varying vec2 v;
uniform sampler2D img,dep;uniform vec2 res,isz,off,cen;uniform float t,zoom,push,reduced,blur,expo,sat,rays,lamps,fogA,win;uniform vec3 tint,rayC,spill;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+17.;a*=.5;}return s;}
void main(){
  vec2 sc=vec2(v.x,1.-v.y);
  float ra=res.x/res.y, ia=isz.x/isz.y; vec2 k=ra>ia?vec2(1.,ia/ra):vec2(ra/ia,1.);
  vec2 uv0=(sc-.5)*k/zoom+cen;
  vec2 vp=vec2(.49,.71);
  vec2 uv=uv0;
  // параллакс: 4 итерации по карте глубины; «наезд» камеры в улицу при скролле
  for(int i=0;i<4;i++){float d=texture2D(dep,uv).r;uv=uv0-off*(d-.32)-(uv0-vp)*push*d*.10;}
  float d=texture2D(dep,uv).r;
  vec3 c=vec3(0.);float ws=0.;
  if(blur>.0005){for(int i=0;i<20;i++){float fi=float(i);float r=sqrt((fi+.5)/20.)*blur;float a=fi*2.39996;vec3 sm=texture2D(img,clamp(uv+vec2(cos(a),sin(a))*r*vec2(1.,isz.x/isz.y),.001,.999)).rgb;float w=1.+6.*smoothstep(.45,.85,dot(sm,vec3(.33)));c+=sm*w;ws+=w;}c/=ws;}
  else c=texture2D(img,clamp(uv,.001,.999)).rgb;
  // цветокор: контраст, насыщенность, бирюзовые тени, тёплые света
  float l=dot(c,vec3(.299,.587,.114));
  c=mix(vec3(l),c,sat); c=(c-.5)*1.13+.5+.02;
  c=mix(c*vec3(.86,1.02,1.08)+vec3(-.01,.015,.03),c*vec3(1.05,1.02,.95),smoothstep(.25,.75,l));
  // туман между планами: сильнее вдали, медленно дрейфует
  float tt=t*(1.-reduced);
  float fg=fbm(vec2(uv.x*3.2-tt*.018*(1.3-d),uv.y*7.+tt*.004));
  float fg2=fbm(vec2(uv.x*6.-tt*.035,uv.y*11.)+3.1);
  vec3 fogC=vec3(.62,.75,.74);
  c=mix(c,fogC,(1.-d)*fogA*smoothstep(.35,.8,fg));
  c=mix(c,fogC*.9,smoothstep(.55,.95,d)*(1.-smoothstep(.95,1.,d))*.10*smoothstep(.45,.85,fg2));
  // лучи из верхнего правого угла, за передним планом
  vec2 L=vec2(.86,-.14); vec2 q=sc-L; float ang=atan(q.x,q.y); float dist=length(q*vec2(ra,1.));
  float ray=fbm(vec2(ang*9.,tt*.03))*fbm(vec2(ang*23.+4.,tt*.05));
  ray=smoothstep(.18,.5,ray)*smoothstep(1.5,.2,dist)*(1.-smoothstep(.55,.9,d));
  c+=rayC*ray*rays;
  c*=tint*expo;
  c+=win*smoothstep(.5,.8,l)*smoothstep(.35,.6,d)*vec3(1.,.82,.5)*.35;
  c+=spill*smoothstep(.7,1.,d)*smoothstep(.62,1.,sc.y)*exp(-pow((sc.x-.5)*2.6,2.))*.5;
  // фонари вдали
  vec2 lp[3];lp[0]=vec2(.234,.703);lp[1]=vec2(.258,.703);lp[2]=vec2(.572,.655);
  for(int i=0;i<3;i++){vec2 e=(uv-lp[i])*vec2(isz.x/isz.y,1.);float g=exp(-dot(e,e)*900.)*.55+exp(-dot(e,e)*90.)*.12;c+=vec3(1.,.82,.55)*g*lamps*(.85+.15*sin(tt*1.3+float(i)*2.));}
  // мягкое зерно
  c+= (h(sc*res+fract(tt)*91.)-.5)*.025;
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
}`;

export class Backdrop {
  constructor(src = 'assets/img0.jpg', depthSrc = 'assets/img0_depth.png') {
    this.ok = false;
    const cv = this.canvas = document.createElement('canvas');
    const gl = this.gl = cv.getContext('webgl', { premultipliedAlpha: false, preserveDrawingBuffer: true, antialias: false });
    if (!gl) return;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = this.pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = {}; for (const k of ['img', 'dep', 'res', 'isz', 'off', 't', 'zoom', 'push', 'reduced', 'cen', 'blur', 'expo', 'sat', 'rays', 'lamps', 'fogA', 'win', 'tint', 'rayC', 'spill']) this.u[k] = gl.getUniformLocation(pr, k);
    let left = 2; const done = () => { if (--left === 0) this.ok = true; };
    this.tex = [src, depthSrc].map((s, i) => { const tx = gl.createTexture(); const im = new Image(); im.onload = () => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); for (const [p, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, p, v); if (i === 0) this.isz = [im.naturalWidth, im.naturalHeight]; done(); }; im.src = s; return tx; });
    this.sx = 0; this.sy = 0;
  }
  // g — 2D-контекст сцены; px,py — указатель (−.5….5); st — веса экранов истории
  draw(g, W, H, tms, px, py, st, reduced) {
    if (!this.ok) return false;
    const w = st.w, keys = Object.keys(w); let sw = 0; for (const k of keys) sw += w[k];
    if (sw < .003 && !this.lastL) return false;
    let L = {}; let alpha = 0;
    for (const k of keys) { const wk = w[k]; if (wk <= 0) continue; const lk = LOOKS[k]; alpha += wk * lk.a; for (const f in lk) { if (f === 'a') continue; const v = lk[f]; if (Array.isArray(v)) { L[f] = L[f] || [0, 0, 0]; v.forEach((x, i) => L[f][i] += x * wk / sw); } else L[f] = (L[f] || 0) + v * wk / sw; } }
    alpha = Math.min(1, alpha / Math.max(sw, 1e-4));
    // в переходах между экранами держим предыдущее настроение, чтобы фон не проваливался
    const hold = Math.min(1, sw / .35);
    if (this.lastL && hold < 1) { const P = this.lastL; const m = (a, b) => Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * hold) : a + (b - a) * hold; const M = {}; for (const f in P) M[f] = L[f] === undefined ? P[f] : m(P[f], L[f]); L = M; alpha = this.lastA + (alpha - this.lastA) * hold; }
    if (sw >= .35) { this.lastL = L; this.lastA = alpha; }
    // погода под куполом отражается на мокром асфальте
    const ww = st.ww || [0, 0, 0, 0], we = sw > 1e-4 ? (w.weather || 0) / sw : 0, spill = [0, 1, 2].map(i => we * (ww[0] * [.55, .4, .18][i] + ww[1] * [.3, .38, .5][i] + ww[2] * [.2, .38, .26][i] + ww[3] * [.22, .3, .3][i]));
    if (alpha < .003) return false;
    const gl = this.gl, cv = this.canvas, q = Math.min(1, (L.blur > .004 ? 720 : 1100) / Math.max(W, H)) * Math.min(devicePixelRatio || 1, 1.5);
    const cw = Math.max(2, Math.round(W * q)), chh = Math.max(2, Math.round(H * q));
    if (cv.width !== cw || cv.height !== chh) { cv.width = cw; cv.height = chh; }
    const breathe = reduced ? 0 : 1;
    this.sx += (px - this.sx) * .06; this.sy += (py - this.sy) * .06;
    const ox = this.sx * .030 + .006 * Math.sin(tms * .00023) * breathe, oy = this.sy * .018 + .004 * Math.sin(tms * .00017 + 1) * breathe;
    gl.viewport(0, 0, cw, chh); gl.useProgram(this.pr);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.tex[0]); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, this.tex[1]);
    const u = this.u; gl.uniform1i(u.img, 0); gl.uniform1i(u.dep, 1);
    gl.uniform2f(u.res, W, H); gl.uniform2f(u.isz, this.isz[0], this.isz[1]); gl.uniform2f(u.off, ox, oy);
    gl.uniform1f(u.t, tms / 1000); gl.uniform1f(u.zoom, L.zoom + (st.prog || 0) * .04); gl.uniform1f(u.push, Math.min(1, (st.prog || 0) * 5) * ((w.hero || 0) / sw)); gl.uniform1f(u.reduced, reduced ? 1 : 0);
    gl.uniform2f(u.cen, L.cen[0], L.cen[1]); for (const f of ['blur', 'expo', 'sat', 'rays', 'lamps', 'fogA', 'win']) gl.uniform1f(u[f], L[f]);
    gl.uniform3fv(u.tint, L.tint); gl.uniform3fv(u.rayC, L.rayC); gl.uniform3fv(u.spill, spill);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    g.save(); g.globalAlpha = alpha; g.imageSmoothingQuality = 'high'; g.drawImage(cv, 0, 0, W, H); g.restore();
    return true;
  }
}
// настроение каждого экрана: одна улица, разное время и фокус
const LOOKS = {
  hero:    { a: .92, zoom: 1.06, cen: [.5, .5],  blur: 0,    expo: 1,   sat: 1.5, rays: .22, rayC: [1, .93, .78], lamps: 1,   fogA: .22, win: 0,   tint: [1, 1, 1] },
  weather: { a: .78, zoom: 1.55, cen: [.5, .6],  blur: .009, expo: .78, sat: 1.35, rays: .07, rayC: [1, .93, .78], lamps: .9, fogA: .35, win: .5, tint: [.92, 1.02, 1.02] },
  anatomy: { a: .62, zoom: 1.3,  cen: [.68, .5], blur: .016, expo: .52, sat: 1.15, rays: 0,  rayC: [.7, .9, 1],   lamps: 1.2, fogA: .28, win: .3, tint: [.72, .95, 1.06] },
  calib:   { a: .82, zoom: 1.16, cen: [.7, .48], blur: .006, expo: .66, sat: 1.45, rays: .05, rayC: [.7, .8, 1],   lamps: 1.3, fogA: .3, win: 1.6, tint: [.74, .88, 1.18] },
  autonomy:{ a: .78, zoom: 1.25, cen: [.78, .42], blur: .008, expo: .6, sat: 1.3, rays: 0, rayC: [.7, .8, 1], lamps: .4, fogA: .3, win: 1.3, tint: [.8, .9, 1.1] },
  feel:    { a: .8,  zoom: 1.1,  cen: [.5, .52], blur: .004, expo: .8,  sat: 1.4, rays: .14, rayC: [1, .88, .7],  lamps: 1.6, fogA: .3, win: .6,  tint: [.95, .98, 1.02] },
  memo:    { a: .55, zoom: 2.1,  cen: [.13, .5], blur: .013, expo: .62, sat: 1.35, rays: .08, rayC: [1, .9, .75],  lamps: 0,   fogA: .2, win: .4,  tint: [1.02, .96, 1.02] },
  c07:     { a: .7,  zoom: 1.12, cen: [.5, .54], blur: .010, expo: .68, sat: 1.35, rays: .1, rayC: [1, .9, .74],  lamps: 2.2, fogA: .32, win: .9, tint: [.9, .97, 1.05] },
};
