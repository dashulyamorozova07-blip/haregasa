// HAREGASA — звук. Всё синтезируется в Web Audio, без файлов.
// По умолчанию выключен: браузеры разрешают звук только после нажатия, поэтому есть кнопка.
(() => {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;

  /* ---------- кнопка ---------- */
  const css = document.createElement('style');
  css.textContent = `
  .snd-toggle{position:fixed;left:24px;bottom:24px;z-index:60;width:44px;height:44px;min-height:44px;padding:0;border-radius:50%;
    border:1px solid #c5d5c655;background:#0f2219b3;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);color:#dce8ce;
    display:flex;align-items:center;justify-content:center;cursor:pointer}
  .snd-toggle svg{width:20px;height:20px;display:block}
  .snd-toggle .w{transition:opacity .4s ease}
  .snd-toggle[aria-pressed="false"] .w{opacity:0}
  .snd-toggle[aria-pressed="true"] .x{opacity:0}
  .snd-toggle .x{transition:opacity .4s ease}
  .snd-toggle.hint::after{content:'';position:absolute;inset:-1px;border-radius:50%;border:1px solid #dce8ce;animation:sndHint 2.4s ease-out 3}
  @keyframes sndHint{0%{transform:scale(1);opacity:.7}100%{transform:scale(1.7);opacity:0}}
  @media (prefers-reduced-motion: reduce){.snd-toggle.hint::after{animation:none}}
  .snd-tip{position:fixed;left:80px;bottom:24px;z-index:60;height:44px;display:flex;align-items:center;padding:0 18px;border-radius:999px;
    background:#0f2219b3;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);border:1px solid #c5d5c633;color:#dce8ce;
    font:16px/1.2 Arial,Helvetica,sans-serif;white-space:nowrap;opacity:0;transform:translateX(-8px);pointer-events:none;
    transition:opacity .9s ease,transform .9s ease}
  .snd-tip.on{opacity:1;transform:none}
  @media(max-width:700px){.snd-tip{left:76px;font-size:13px;padding:0 14px}}`;
  document.head.appendChild(css);
  const btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'snd-toggle';
  btn.setAttribute('aria-pressed', 'false'); btn.setAttribute('aria-label', 'Включить звук'); btn.title = 'Звук';
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    + '<path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z"/>'
    + '<path class="w" d="M15.5 9.2a4 4 0 0 1 0 5.6M18 6.8a7.5 7.5 0 0 1 0 10.4"/>'
    + '<path class="x" d="M16 10l4 4M20 10l-4 4"/></svg>';
  // подсказка на главной: появляется после загрузки, через несколько секунд исчезает сама
  const tip = document.createElement('div'); tip.className = 'snd-tip'; tip.setAttribute('aria-hidden', 'true');
  tip.textContent = 'Включите звук — на улице идёт дождь';
  let tipState = 0; // 0 ждём, 1 показана, 2 больше не показываем
  const hideTip = () => { if (tipState === 2) return; tipState = 2; tip.classList.remove('on'); };
  const tipWatch = setInterval(() => {
    if (tipState === 2) return clearInterval(tipWatch);
    const ready = !document.documentElement.classList.contains('hg-loading') && !document.getElementById('hg-loader');
    const onHero = (window.heroAlpha ?? 1) > .9 && scrollY < innerHeight * .3;
    if (tipState === 0 && ready && onHero) {
      tipState = 1; setTimeout(() => { if (tipState !== 1) return; tip.classList.add('on'); btn.classList.add('hint'); setTimeout(hideTip, 7000); }, 1200);
    } else if (tipState === 1 && !onHero) hideTip();
  }, 250);
  const mount = () => { document.body.appendChild(btn); document.body.appendChild(tip); };
  // в 08 и подвале звука нет — кнопку прячем, чтобы она не закрывала текст подвала на телефоне
  btn.style.transition = 'opacity .5s ease';
  setInterval(() => { const sEl = document.getElementById('story'); if (!sEl) return; const past = sEl.getBoundingClientRect().bottom < innerHeight * .5;
    btn.style.opacity = past ? '0' : ''; btn.style.pointerEvents = past ? 'none' : ''; btn.tabIndex = past ? -1 : 0; }, 300);
  document.body ? mount() : addEventListener('DOMContentLoaded', mount);

  /* ---------- утилиты ---------- */
  let ctx, out, on = false, built = false, timer = 0;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const sm = v => { v = clamp(v); return v * v * (3 - 2 * v); };
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = a => a[(Math.random() * a.length) | 0];
  const set = (p, v, tc = .45) => p.setTargetAtTime(v, ctx.currentTime, tc);

  function pinkBuffer(sec) {
    const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852;
        b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898;
        d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926;
      }
      const f = Math.floor(ctx.sampleRate * .25); // мягкая склейка петли
      for (let i = 0; i < f; i++) { const k = i / f; d[n - f + i] = d[n - f + i] * (1 - k) + d[i] * k; }
    }
    return b;
  }
  function whiteBuffer(sec) {
    const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  const loop = (buf, f = .25) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.loopEnd = buf.duration - f; s.start(0, rnd(0, buf.duration - 1)); return s; };
  const filt = (type, freq, Q = .7) => { const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = Q; return f; };
  const gain = (v = 0) => { const g = ctx.createGain(); g.gain.value = v; return g; };
  const pan = (p, dest) => { if (ctx.createStereoPanner) { const s = ctx.createStereoPanner(); s.pan.value = p; s.connect(dest); return s; } return dest; };
  const chain = (...n) => { for (let i = 0; i < n.length - 1; i++) n[i].connect(n[i + 1]); return n[n.length - 1]; };

  let PINK, WHITE; const L = {};

  /* короткий щелчок шума через полосовой фильтр — капля */
  function drop(bus, f0, f1, Q, dur, amp) {
    const t = ctx.currentTime + rnd(0, .05);
    const s = ctx.createBufferSource(); s.buffer = WHITE;
    const bp = filt('bandpass', rnd(f0, f1), Q), g = gain(0);
    chain(s, bp, g, pan(rnd(-.85, .85), bus));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + .003);
    g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.start(t, rnd(0, WHITE.duration - .3)); s.stop(t + dur + .05);
  }
  /* колокольчик: синус + негармонический обертон, долгий спад */
  function bell(freq, amp, dur = 2.2, p = rnd(-.6, .6), when = 0, att = .018, parts = [[1, 1], [2.76, .16], [5.4, .03]], bus) {
    if (window.__sndLog) window.__sndLog.push(['bell', freq, +(window.memoPhase || 0).toFixed(3), +(window.charge ?? 1).toFixed(2)]);
    const t = ctx.currentTime + .02 + when, dest = pan(p, bus || L.fx);
    parts.forEach(([m, a]) => {
      const o = ctx.createOscillator(), g = gain(0); o.type = 'sine'; o.frequency.value = freq * m;
      chain(o, g, dest);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp * a, t + att);
      g.gain.exponentialRampToValueAtTime(.0001, t + dur / m ** .4);
      o.start(t); o.stop(t + dur + .1);
    });
  }
  /* мягкая капля: синус с коротким подъёмом высоты (так звучит капля, упавшая в воду) */
  function plip(bus, f0, f1, amp, dur = rnd(.06, .12)) {
    const t = ctx.currentTime + rnd(0, .05), o = ctx.createOscillator(), g = gain(0), f = rnd(f0, f1);
    o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * rnd(1.25, 1.6), t + dur * .6);
    chain(o, g, pan(rnd(-.8, .8), bus));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.start(t); o.stop(t + dur + .03);
  }
  /* шелест дождя: очень короткий мягкий шумовой «тап» без высоты тона — из множества таких складывается живой дождь */
  function patter(bus, f0, f1, amp, dur = rnd(.018, .04)) {
    const t = ctx.currentTime + rnd(0, .09), s = ctx.createBufferSource(); s.buffer = PINK;
    const bp = filt('bandpass', rnd(f0, f1), .8), lp = filt('lowpass', 3200, .5), g = gain(0);
    chain(s, bp, lp, g, pan(rnd(-.9, .9), bus));
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.start(t, rnd(0, PINK.duration - .2)); s.stop(t + dur + .03);
  }
  /* «вжух»: мягкий порыв воздуха — шум через полосовой фильтр, частота плавно проходит вверх и вниз */
  function whoosh(amp, dur = .8, f0 = 260, f1 = 900, p0 = rnd(-.4, .4), p1 = -p0) {
    if (window.__sndLog) window.__sndLog.push(['whoosh', amp, +(window.take || 0).toFixed(3)]);
    const t = ctx.currentTime + .02, s = ctx.createBufferSource(); s.buffer = PINK;
    const bp = filt('bandpass', f0, 1.1), lp = filt('lowpass', 1800, .5), g = gain(0);
    let pn = null; if (ctx.createStereoPanner) { pn = ctx.createStereoPanner(); pn.pan.setValueAtTime(p0, t); pn.pan.linearRampToValueAtTime(p1, t + dur); pn.connect(L.fx); }
    chain(s, bp, lp, g); g.connect(pn || L.fx);
    bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur * .45); bp.frequency.exponentialRampToValueAtTime(f0 * .8, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + dur * .42); g.gain.linearRampToValueAtTime(0, t + dur);
    s.start(t, rnd(0, PINK.duration - dur - .2)); s.stop(t + dur + .05);
  }
  /* мягкий деревянный «ток»: рука берёт рукоять */
  function tock(amp) {
    if (window.__sndLog) window.__sndLog.push(['tock', +(window.memoPhase || 0).toFixed(3)]);
    const t = ctx.currentTime + .02;
    [[196, 1, .16], [392 * 1.01, .25, .08]].forEach(([f, a, d]) => {
      const o = ctx.createOscillator(), g = gain(0); o.type = 'sine'; o.frequency.setValueAtTime(f * 1.06, t); o.frequency.exponentialRampToValueAtTime(f, t + .03);
      chain(o, g, L.fx); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp * a, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d);
      o.start(t); o.stop(t + d + .05);
    });
  }
  /* птичка: короткие свисты с глиссандо */
  function chirp() {
    const n = 2 + (Math.random() * 2 | 0), base = rnd(2100, 2800), p = rnd(-.7, .7), dest = pan(p, L.sunFx);
    for (let i = 0; i < n; i++) {
      const t = ctx.currentTime + .05 + i * rnd(.16, .24), o = ctx.createOscillator(), g = gain(0), d = rnd(.1, .16);
      o.type = 'sine'; const f = base * rnd(.92, 1.1);
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * rnd(1.15, 1.4), t + d * .45);
      o.frequency.exponentialRampToValueAtTime(f * rnd(.85, .98), t + d);
      chain(o, g, dest);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.006, t + .04); g.gain.exponentialRampToValueAtTime(.0001, t + d + .06);
      o.start(t); o.stop(t + d + .06);
    }
  }
  function pad(freqs, type, lp, dest) {
    const f = filt('lowpass', lp, .5); f.connect(dest);
    freqs.forEach((fr, i) => { [-2, 2].forEach(c => { const o = ctx.createOscillator(), g = gain(.05 / freqs.length * 2); o.type = type; o.frequency.value = fr; o.detune.value = c + i; chain(o, g, f); o.start(); }); });
    return f;
  }
  /* шорох бумаги */
  function rustle() {
    if (window.__sndLog) window.__sndLog.push(['rustle', +(window.memoPhase || 0).toFixed(3)]);
    for (let i = 0; i < 9; i++) { const t = i * rnd(.05, .09); setTimeout(() => drop(L.fx, 1800, 5200, 1.1, rnd(.04, .1), rnd(.025, .05)), t * 1000); }
    setTimeout(() => drop(L.fx, 180, 420, .8, .25, .08), 420);
  }

  function build() {
    PINK = pinkBuffer(7); WHITE = whiteBuffer(3);
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = .02; comp.release.value = .3;
    out = gain(0); chain(out, comp, ctx.destination);
    L.fx = gain(1); L.fx.connect(out);

    // дождь: шум + низкий гул + отдельные капли
    L.rain = gain(0); chain(loop(PINK), filt('highpass', 160), filt('lowpass', 1100, .5), filt('lowpass', 1600, .5), L.rain, out);
    L.rainLow = gain(0); chain(loop(PINK), filt('lowpass', 200), L.rainLow, out);
    L.drops = gain(1); L.drops.connect(out);
    // капли по куполу зонта в 07
    L.canopy = gain(1); L.canopy.connect(out);
    // солнце: тёплый аккорд + птицы
    L.sun = gain(0); L.sun.connect(out); L.sunFx = gain(1); L.sunFx.connect(L.sun);
    // без расстройки (она давала «биения») — три чистых синуса, медленно «дышат»
    L.sunLP = filt('lowpass', 520, .5); L.sunBreath = gain(.7); chain(L.sunLP, L.sunBreath, L.sun);
    [[146.83, .05], [220, .035], [369.99, .018]].forEach(([fr, a]) => { const o = ctx.createOscillator(), g = gain(a); o.type = 'sine'; o.frequency.value = fr; chain(o, g, L.sunLP); o.start(); });
    // снег: тихий высокий шелест + колокольчики
    L.snow = gain(0); L.snow.connect(out);
    // снег: тихая «вата» — приглушённый тёплый шум и чистый аккорд без расстройки, медленно дышит
    chain(loop(PINK), filt('lowpass', 320, .5), gain(.18), L.snow);
    L.snowLP = filt('lowpass', 650, .5); L.snowBreath = gain(.7); chain(L.snowLP, L.snowBreath, L.snow);
    [[261.63, .04], [392, .026], [493.88, .012]].forEach(([fr, a]) => { const o = ctx.createOscillator(), g = gain(a); o.type = 'sine'; o.frequency.value = fr; chain(o, g, L.snowLP); o.start(); });
    L.snowFx = gain(1); L.snowFx.connect(L.snow);
    // тёплый дождь: мягкий, приглушённый, с тёплым аккордом
    L.warm = gain(0); L.warm.connect(out);
    chain(loop(PINK), filt('highpass', 160), filt('lowpass', 900, .5), gain(.45), L.warm);
    pad([110, 164.81, 246.94, 261.63], 'sine', 700, chain(gain(.6), L.warm));
    // ветер: полосовой шум с плавающей частотой
    L.wind = gain(0); L.wind.connect(out);
    // мягкий ветер: только тёплый низкий шум, без свиста
    L.windBP = filt('bandpass', 380, .7); L.windG = gain(.9); chain(loop(PINK), L.windBP, filt('lowpass', 900, .5), L.windG, L.wind);
    L.windBP2 = filt('lowpass', 500, .5); chain(loop(PINK), L.windBP2, gain(.25), L.wind);
    // калибровка и заряд: спокойный пэд, фильтр раскрывается с прогрессом
    L.cal = gain(0); L.cal.connect(out);
    L.calLP = filt('lowpass', 420, .5); L.calBreath = gain(.7); chain(L.calLP, L.calBreath, L.cal);
    [[196, .045], [293.66, .03], [392, .014]].forEach(([fr, a]) => { const o = ctx.createOscillator(), g = gain(a); o.type = 'sine'; o.frequency.value = fr; chain(o, g, L.calLP); o.start(); });
    L.aut = gain(0); L.aut.connect(out); pad([73.42, 110, 146.83], 'sine', 380, L.aut);
    // 07: далёкий город
    L.city = gain(0); chain(loop(PINK), filt('lowpass', 140), L.city, out);
    built = true;
  }

  /* ---------- состояние страницы ---------- */
  const st = { mode: '', part: '', status: '', unf: 0, memo: 0, take: 0, aut: 0, pull: 0, mph: 0, tx: 0, charm: 0, ex: 0, chg: 1 };
  const op = id => { const e = document.getElementById(id); if (!e) return 0; const v = parseFloat(e.style.opacity); return isNaN(v) ? 0 : v; };
  let lastChirp = 0, lastBell = 0, lastWindBell = 0, tAcc = 0;

  function tick() {
    if (!on || !built) return;
    const now = ctx.currentTime, story = document.getElementById('story');
    const r = story ? story.getBoundingClientRect() : { bottom: innerHeight };
    const inStory = sm((r.bottom - innerHeight * .35) / (innerHeight * .65));
    const rainV = clamp(window.rainVis ?? (window.heroAlpha ?? 1)) * inStory;
    const wa = clamp(window.weatherAlpha || 0) * inStory, ww = window.weatherWeights || [1, 0, 0, 0];
    const take = clamp(window.take || 0), memoA = clamp(window.memoAlpha || 0);
    const pCal = op('p2') * inStory, pAut = op('p3') * inStory, pAn = op('p1') * inStory;

    // дождь
    set(L.rain.gain, .12 * rainV); set(L.rainLow.gain, .1 * rainV);
    set(L.city.gain, .12 * sm(take) * inStory);
    // погода
    set(L.sun.gain, .55 * wa * ww[0]); set(L.snow.gain, .45 * wa * ww[1]); set(L.warm.gain, .3 * wa * ww[2]); set(L.wind.gain, .26 * wa * ww[3]);
    set(L.sunLP.frequency, 480 + 60 * Math.sin(now * .2)); set(L.snowBreath.gain, .6 + .3 * Math.sin(now * .37 + 1), 1.2); set(L.sunBreath.gain, .6 + .3 * Math.sin(now * .45), 1.2);
    const gust = .55 + .45 * Math.sin(now * .23) * Math.sin(now * .61 + 1.3);
    set(L.windBP.frequency, 280 + 260 * gust, 1.6); set(L.windG.gain, .55 + .35 * gust, 1.6); set(L.windBP2.frequency, 420 + 120 * gust, 1.6);
    // калибровка / заряд
    const tm = (document.getElementById('time') || {}).textContent || '00:00', sec = (+tm.slice(0, 2)) * 60 + (+tm.slice(3, 5));
    set(L.cal.gain, .4 * pCal); set(L.calLP.frequency, 380 + 260 * clamp(sec / 180), .8); set(L.calBreath.gain, .6 + .3 * Math.sin(now * .3 + 2), 1.2);
    set(L.aut.gain, .5 * pAut);

    // капли дождя (пуассон), по куполу в 07
    const dt = .1; tAcc += dt;
    if (Math.random() < 9 * rainV * dt) plip(L.drops, 900, 2100, rnd(.006, .018) * rainV);
    const can = sm((take - .25) / .35) * inStory;
    if (Math.random() < 6 * can * dt) plip(L.canopy, 700, 1400, rnd(.008, .02) * can, rnd(.05, .09));
    const warmV = wa * ww[2];
    if (Math.random() < 7 * warmV * dt) plip(L.warm, 700, 1600, rnd(.012, .026));
    // солнце — птицы; снег — колокольчики; ветер — редкие низкие колокольчики
    if (wa * ww[0] > .6 && now - lastChirp > rnd(14, 22)) { chirp(); lastChirp = now; }
    if (wa * ww[1] > .5 && now - lastBell > rnd(3, 5.5)) { const fr = pick([523.25, 587.33, 659.25, 783.99]); bell(fr, .012, 3.6, rnd(-.5, .5), 0, .14, [[1, 1]], L.snow); lastBell = now; }
    if (wa * ww[3] > .35 && gust > .8 && now - lastWindBell > 2.5) { bell(pick([523.25, 659.25, 783.99]), .01, 2.4, rnd(-.5, .5), 0, .06); lastWindBell = now; }

    // события интерфейса
    const mode = (document.querySelector('#modes button.active') || {}).dataset?.mode || '';
    if (mode !== st.mode) { if (st.mode && wa > .5) bell(1046.5, .018, 1.2, 0); st.mode = mode; }
    const part = (document.getElementById('partcount') || {}).textContent || '';
    if (part !== st.part) { if (st.part && pAn > .5) { const i = (parseInt(part, 10) || 1) - 1; whoosh(.07, .85, 240, 820); bell([523.25, 587.33, 659.25, 783.99, 880][i % 5], .018, 1.6, 0, .25); } st.part = part; }
    const status = (document.getElementById('status') || {}).textContent || '';
    if (status !== st.status) { if (st.status && pCal > .5) { bell(587.33, .014, 2.4, -.2, 0, .06, [[1, 1]]); bell(783.99, .01, 2.8, .2, .25, .06, [[1, 1]]); } st.status = status; }
    const unf = window.memoUnfold || 0;
    if (unf > .04 && st.unf <= .04) rustle();
    st.unf = unf;
    // «дилинь» — когда омамори проявляется (его собственная прозрачность), а не раньше
    const chEl = document.getElementById('charm3'), chA = chEl ? (parseFloat(chEl.style.opacity) || 0) * inStory : 0;
    if (chA > .25 && st.charm <= .25) whoosh(.1, 1.3, 240, 950, .3, -.2);
    st.charm = chA; st.memo = memoA;
    // памятка складывается и возвращается в мешочек
    const mph = window.memoPhase || 0;
    if (mph > .80 && st.mph <= .80) rustle();
    if (mph > .93 && st.mph <= .93) { whoosh(.06, .7, 300, 1000); bell(987.77, .012, 2.4, 0, .15, .04, [[1, 1]]); }
    st.mph = mph;
    // 04 → 05: камера летит к рукоятке — мягкий «вжух» в начале движения
    const ex = (window.extra || 0) * inStory;
    if (ex > .04 && st.ex <= .04) whoosh(.1, 1.5, 220, 900, -.3, .3);
    st.ex = ex;
    // 05: заряд закончился — тихий нисходящий мотив
    const chg = window.charge ?? 1;
    if (pAut > .5 && chg < .02 && st.chg >= .02) { bell(659.25, .012, 2.4, .1, 0, .07, [[1, 1]]); bell(493.88, .012, 3.2, -.1, .38, .07, [[1, 1]]); }
    st.chg = chg;
    // 07: девушка тянется к зонту (мягкий взмах) и берёт рукоять (тихий «ток»)
    const tk = take * inStory;
    // камера отдаляется от девушки — длинный мягкий «вжух»
    const pl = window.cine07 && isFinite(window.cine07.pull) ? window.cine07.pull * inStory : 0;
    const tx = window.cine07 && isFinite(window.cine07.text) ? window.cine07.text * inStory : 0;
    if (tx > .05 && st.tx <= .05) { whoosh(.14, 1.4, 360, 1500, -.3, .3); bell(659.25, .01, 2.2, .2, .5, .08, [[1, 1]]); }
    st.tx = tx;
    if (pl > .04 && st.pull <= .04) { whoosh(.22, 2.4, 280, 1300, .4, -.4); whoosh(.08, 2.8, 600, 2400, -.3, .3); }
    st.pull = pl;
    if (tk > .11 && st.take <= .11) whoosh(.06, 1.1, 200, 620, -.2, .1);
    if (tk > .265 && st.take <= .265) { tock(.05); whoosh(.035, .6, 300, 900, .1, -.1); }
    st.take = tk;
  }

  window.HSND = { get ctx() { return ctx; }, get out() { return out; }, L };
  async function enable() {
    if (!ctx) { ctx = new AC(); build(); }
    if (ctx.state !== 'running') await ctx.resume();
    on = true; set(out.gain, .9, .6);
    clearInterval(timer); timer = setInterval(tick, 100); tick();
  }
  function disable() {
    on = false; if (!ctx) return; set(out.gain, 0, .25);
    clearInterval(timer); setTimeout(() => { if (!on && ctx.state === 'running') ctx.suspend(); }, 900);
  }
  window.HSound = { enable() { if (btn.getAttribute('aria-pressed') !== 'true') btn.click(); } };
  btn.addEventListener('click', () => {
    btn.classList.remove('hint'); hideTip();
    const next = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', String(next)); btn.setAttribute('aria-label', next ? 'Выключить звук' : 'Включить звук');
    next ? enable() : disable();
  });
  // Кнопки «Войти» больше нет: звук включается при первом касании, клике или нажатии клавиши
  // (браузеры не дают запускать звук без жеста). Если человек сам нажал кнопку звука — не вмешиваемся.
  let touched = false; btn.addEventListener('pointerdown', () => { touched = true; }, true);
  const arm = e => {
    if (touched || (e.target && e.target.closest && e.target.closest('.snd-toggle'))) return disarm();
    if (document.documentElement.classList.contains('hg-loading')) return;
    disarm(); hideTip(); window.HSound.enable();
  };
  const evs = ['pointerdown', 'keydown', 'touchend'];
  const disarm = () => evs.forEach(n => removeEventListener(n, arm, true));
  evs.forEach(n => addEventListener(n, arm, true));
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend(); else if (on) ctx.resume();
  });
})();
