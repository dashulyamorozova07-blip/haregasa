// памятка-гармошка: три створки настоящей бумаги с наклоном и светом, текст остаётся живым.
// Средняя створка летит от омамори, боковые раскрываются из-за неё на сгибах.
(() => {
  const css = `
#memoPaper.f3{background:none!important;border-color:transparent!important;box-shadow:none!important;overflow:visible!important}
#memoPaper.f3:before,#memoPaper.f3:after,#memoPaper.f3>.fold-shade,#memoPaper.f3>.memo-cover{display:none!important}
#memoPaper.f3>*:not(.f3w){opacity:0}
#memoPaper .f3w{position:absolute;inset:0;perspective:1900px;perspective-origin:50% 46%;pointer-events:none}
#memoPaper .f3p{position:absolute;left:0;top:0;height:100%;transform-origin:50% 50%;transform-style:preserve-3d}
#memoPaper .f3p>div{position:absolute;inset:0;overflow:hidden;backface-visibility:hidden;-webkit-backface-visibility:hidden;background:repeating-linear-gradient(0deg,#a18a6710 0 1px,transparent 1px 5px),#f1ebdc}
#memoPaper .f3p>.f3b{transform:rotateY(180deg);background-color:#dcd3be}
#memoPaper .f3i{position:absolute;top:0;box-sizing:border-box;height:100%}
#memoPaper .f3i:before{content:'';position:absolute;inset:9px;border:1px solid #9d8e7455}
#memoPaper .f3l{position:absolute;inset:0;mix-blend-mode:multiply}
#memoPaper .f3s{position:absolute;top:3%;bottom:-3%;border-radius:4px;background:#0a1a1470;filter:blur(20px)}
#memoPaper .f3s.b{top:1%;bottom:-1%;background:#0a1a1466;filter:blur(6px)}`;
  // свет слева: крайние створки повёрнуты к нему, средняя в мягкой тени, у сгибов тон глубже
  const LIGHT = ['linear-gradient(90deg,#fffdf6,#fbf5e8 62%,#e9dfca)', 'linear-gradient(90deg,#cfc5b0,#ddd4c1 14%,#e6decd 70%,#efe8d9)', 'linear-gradient(90deg,#fffcf4,#fdf8ec 45%,#efe6d4)'];
  let W, panels, inners, shadows, cover, pw = 0, ph = 0, flat = false;
  const E = (c, p) => { const e = document.createElement('div'); e.className = c; e.setAttribute('aria-hidden', 'true'); p.appendChild(e); return e; };
  function build(paper) {
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const src = [...paper.children].filter(e => !e.matches('.memo-cover,.fold-shade'));
    W = document.createElement('div'); W.className = 'f3w'; W.setAttribute('aria-hidden', 'true');
    shadows = [E('f3s', W), E('f3s b', W)]; panels = []; inners = [];
    for (let i = 0; i < 3; i++) {
      const p = E('f3p', W), f = E('f3f', p); E('f3b', p);
      const n = E('f3i', f); src.forEach(e => n.appendChild(e.cloneNode(true))); E('f3l', f).style.background = LIGHT[i];
      panels.push(p); inners.push(n);
    }
    cover = E('memo-cover', panels[1].firstChild); cover.style.cssText = 'left:0;width:100%'; cover.innerHTML = '<span>晴</span>';
    paper.appendChild(W);
  }
  function measure(paper) {
    pw = paper.offsetWidth; ph = paper.offsetHeight;
    const c = getComputedStyle(paper), pad = [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].join(' '), w = pw / 3;
    panels.forEach((p, i) => { p.style.width = (w + .6) + 'px'; inners[i].style.width = pw + 'px'; inners[i].style.left = (-w * i) + 'px'; inners[i].style.padding = pad; });
  }
  const R = Math.PI / 180, ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  // open: 0 — сложена втрое, 1 — раскрыта и чуть согнута на сгибах
  window.memoFold = (paper, open) => {
    if (!W) build(paper);
    if (paper.offsetWidth !== pw || paper.offsetHeight !== ph) {
      paper.classList.remove('f3'); W.style.display = 'none'; flat = paper.scrollHeight > paper.clientHeight + 2; // не влезает и прокручивается: остаётся плоский лист
      measure(paper);
    }
    paper.classList.toggle('f3', !flat); W.style.display = flat ? 'none' : ''; if (flat) return;
    paper.style.clipPath = 'none';
    const w = pw / 3, k = pw < 420 ? .75 : 1, rest = 15 * k;
    const m = -rest * ease(open * 1.2), r = 180 - (180 - rest) * ease(open / .86), l = -180 + (180 + rest) * ease((open - .14) / .86);
    // координаты сгибов: середина листа в нуле
    const c = Math.cos(m * R) * w / 2, s = -Math.sin(m * R) * w / 2, f = pw / (w * (Math.cos(m * R) + Math.cos(rest * R) * 2)), fit = 1 + (f - 1) * open;
    const put = (p, x, z, a) => { p.style.transform = `translate3d(${(pw / 2 - w / 2 + x).toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${a.toFixed(2)}deg)`; };
    put(panels[1], 0, 0, m);
    // правая створка держится за правый сгиб, левая за левый
    const rx = c + Math.cos(r * R) * w / 2, rz = s - Math.sin(r * R) * w / 2, lx = -c - Math.cos(l * R) * w / 2, lz = -s + Math.sin(l * R) * w / 2;
    put(panels[2], rx, rz - (r > 150 ? .6 : 0), r); put(panels[0], lx, lz - (l < -150 ? 1.2 : 0), l);
    panels[0].style.zIndex = 1; panels[1].style.zIndex = 2; panels[2].style.zIndex = r > 90 ? 1 : 3;
    W.style.transform = `scaleX(${fit.toFixed(4)})`;
    const x0 = Math.min(-w / 2, lx - w / 2 * Math.abs(Math.cos(l * R))), x1 = Math.max(w / 2, rx + w / 2 * Math.abs(Math.cos(r * R)));
    shadows.forEach((d, i) => { d.style.left = (pw / 2 + x0 + (i ? 3 : 12)) + 'px'; d.style.width = (x1 - x0) + 'px'; });
    cover.style.opacity = String(1 - ease(open / .22)); cover.style.display = open > .3 ? 'none' : '';
  };
})();
