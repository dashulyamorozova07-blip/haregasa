// HAREGASA — экран загрузки «Стекло». Улица первого экрана видна сквозь мокрое запотевшее стекло;
// по мере загрузки стекло проясняется, капли сохнут, и страница сама проявляется (без кнопок).
// Ждёт: шрифты, фон первого экрана (9 кадров), кадры улицы 07, модель девушки.
(() => {
  const SRC = document.currentScript && document.currentScript.src;
  const TINY = 'data:image/jpeg;base64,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';
  const css = `
  html.hg-loading,html.hg-loading body{overflow:hidden!important}
  #hg-loader{position:fixed;inset:0;z-index:1000;background:#13271e;overflow:hidden;color:#e8e9dc;font-family:Arial,Helvetica,sans-serif;
    transition:opacity 1.4s cubic-bezier(.4,0,.2,1),visibility 0s linear 1.45s}
  #hg-loader.out{opacity:0;visibility:hidden;pointer-events:none}
  #hg-loader .bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 54%;transform:scale(1.11);will-change:filter,transform}
  #hg-loader .bg.hi{opacity:0;transition:opacity 1s ease}
  #hg-loader .bg.hi.on{opacity:1}
  #hg-loader .fog{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 46%,#dbe7df 0%,#c9d9cf 60%,#b3c6ba 100%);pointer-events:none}
  #hg-loader canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
  #hg-loader .meta{position:absolute;left:clamp(24px,6vw,96px);right:clamp(24px,6vw,96px);bottom:calc(clamp(28px,7vh,72px) + env(safe-area-inset-bottom,0px));
    display:flex;justify-content:space-between;align-items:flex-end;transition:opacity .9s ease}
  #hg-loader .k{font:400 20px/1 'Hiragino Mincho ProN','Yu Mincho',Georgia,serif;letter-spacing:.3em;color:#e8e9dc;text-shadow:0 1px 12px #0f221966}
  #hg-loader .num{font-size:13px;letter-spacing:.24em;color:#dce8ce;font-variant-numeric:tabular-nums;text-shadow:0 1px 10px #0f221966}
  #hg-loader.done .meta{opacity:0}
  @media(max-width:700px){#hg-loader .k{font-size:15px}#hg-loader .num{font-size:11px}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  document.documentElement.classList.add('hg-loading');

  const el = document.createElement('div'); el.id = 'hg-loader'; el.setAttribute('aria-busy', 'true'); el.setAttribute('role', 'progressbar');
  el.setAttribute('aria-label', 'Загрузка'); el.setAttribute('aria-valuemin', '0'); el.setAttribute('aria-valuemax', '100');
  el.innerHTML = `<img class="bg lo" alt="" src="${TINY}"><img class="bg hi" alt=""><div class="fog"></div>
  <div class="meta" aria-hidden="true"><span class="k" lang="ja">晴れ傘</span><span class="num">00</span></div>`;
  // Важно: страница берёт первый <canvas> документа как свой 2D-слой, поэтому canvas капель
  // создаётся только после разбора документа, а сам экран загрузки переносится в конец <body>.
  const mount = () => { document.body.prepend(el); start(); };
  document.body ? mount() : document.addEventListener('DOMContentLoaded', mount);

  function start() {
    const lo = el.querySelector('.bg.lo'), hi = el.querySelector('.bg.hi'), fog = el.querySelector('.fog'), num = el.querySelector('.num');
    const hiImg = new Image(); hiImg.onload = () => { hi.src = hiImg.src; hi.classList.add('on'); };
    hiImg.src = SRC ? new URL('../plates/herogrid/h4.jpg', SRC).href : 'assets/plates/herogrid/h4.jpg';
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let cv = null, g = null, W = 0, H = 0, dpr = 1;
    const addCanvas = () => {
      document.body.appendChild(el); // в конец документа, после #view
      cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); el.insertBefore(cv, el.querySelector('.meta'));
      g = cv.getContext('2d'); resize();
    };
    const resize = () => { if (!cv) return; dpr = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); };
    addEventListener('resize', resize);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', addCanvas); else addCanvas();

    // капли на стекле: большинство неподвижны, часть медленно стекает и оставляет след
    const D = Array.from({ length: innerWidth < 701 ? 46 : 90 }, () => ({ x: Math.random(), y: Math.random(), r: .35 + Math.random() ** 2 * 1.3, v: Math.random() < .22 ? .015 + Math.random() * .045 : 0, tr: [], hold: Math.random() * 3 }));
    let raf = 0, shown = 0, t0 = performance.now(), last = t0, fontsOk = false, loadOk = false, finished = false;
    if (document.fonts) document.fonts.ready.then(() => fontsOk = true); else fontsOk = true;
    if (document.readyState === 'complete') loadOk = true; else addEventListener('load', () => loadOk = true);
    const lenisHold = setInterval(() => { if (window.lenisInstance) window.lenisInstance.stop(); }, 100);

    function real() {
      const B = window.HBD, S = window.HS;
      const hg = B && B.hg ? B.hg.ok / B.hg.N : 0, sq = B && B.seq ? B.seq.ok / B.seq.N : 0;
      const girl = (S && S.girl && S.girl.ready) || (performance.now() - t0 > 16000 && loadOk) ? 1 : 0; // не зависаем, если модель девушки долго грузится
      return .08 * fontsOk + .12 * loadOk + .3 * hg + .15 * sq + .35 * girl;
    }
    const sm = v => { v = Math.min(1, Math.max(0, v)); return v * v * (3 - 2 * v); };
    function frame(t) {
      const el_t = (t - t0) / 1000, dt = Math.min(.05, (t - last) / 1000); last = t;
      const r = real();
      const target = Math.max(r, Math.min(.92, r + .08), Math.min(.25, el_t * .06));
      const capped = el_t > 30 ? 1 : Math.min(target, r >= .999 ? 1 : .97);
      shown += (capped - shown) * .04;
      if (r >= .999 && el_t > 2.4 && shown > .985) shown = 1;
      const k = shown, e = sm(k) * .6 + k * .4;
      // стекло проясняется: размытие, туман и яркость уходят
      const blur = 16 * (1 - e) ** 1.2;
      const f = `blur(${blur.toFixed(1)}px) brightness(${(.62 + .38 * e).toFixed(3)}) saturate(${(.72 + .28 * e).toFixed(3)})`;
      lo.style.filter = f; hi.style.filter = f;
      const sc = (1.035 + .075 * (1 - e)).toFixed(4); lo.style.transform = hi.style.transform = `scale(${sc})`;
      fog.style.opacity = (.2 * (1 - e) ** 1.3).toFixed(3);
      num.textContent = String(Math.round(k * 100)).padStart(2, '0'); el.setAttribute('aria-valuenow', String(Math.round(k * 100)));
      if (g) {
        g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
        const s = Math.min(W, H) / 100, a = Math.max(0, 1 - e * 1.05);
        if (a > .01) for (const d of D) {
          if (d.v && !reduced) {
            if (d.hold > 0) d.hold -= dt; else { d.y += d.v * dt * (1 + d.r) * (.6 + .4 * Math.sin(t * .003 + d.x * 40) ** 2); d.tr.push([d.x, d.y]); if (d.tr.length > 46) d.tr.shift(); }
            if (d.y > 1.05) { d.y = -.04; d.x = Math.random(); d.tr = []; d.hold = Math.random() * 2; }
          }
          const x = d.x * W, y = d.y * H, rr = d.r * s * 1.5 * (1 - .35 * e);
          if (d.tr.length > 2) { g.strokeStyle = `rgba(222,236,228,${(.10 * a).toFixed(3)})`; g.lineWidth = rr * .6; g.lineCap = 'round'; g.beginPath(); d.tr.forEach(([px, py], i) => i ? g.lineTo(px * W, py * H) : g.moveTo(px * W, py * H)); g.stroke(); }
          const gr = g.createRadialGradient(x - rr * .3, y - rr * .35, rr * .08, x, y, rr);
          gr.addColorStop(0, `rgba(255,255,255,${(.5 * a).toFixed(3)})`); gr.addColorStop(.5, `rgba(196,220,208,${(.16 * a).toFixed(3)})`); gr.addColorStop(1, `rgba(18,38,30,${(.32 * a).toFixed(3)})`);
          g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, rr, rr * 1.12, 0, 0, 7); g.fill();
        }
      }
      if (shown >= 1 && !finished) { finished = true; el.classList.add('done'); el.setAttribute('aria-busy', 'false'); setTimeout(reveal, 450); }
      raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    function reveal() {
      if (el.classList.contains('out')) return;
      clearInterval(lenisHold);
      window.scrollTo(0, 0);
      document.documentElement.classList.remove('hg-loading');
      if (window.lenisInstance) { window.lenisInstance.scrollTo(0, { immediate: true }); window.lenisInstance.start(); }
      el.classList.add('out');
      setTimeout(() => { cancelAnimationFrame(raf); removeEventListener('resize', resize); el.remove(); }, 1600);
    }
  }
})();
