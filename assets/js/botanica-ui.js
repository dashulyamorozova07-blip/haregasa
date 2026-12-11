// HAREGASA — графический язык интерфейса из ботанической гравюры купола:
// иконки погоды, веточки-метки разделов, разделители, цветочек-печать и гравюрные виньетки.
// Ничего не меняет в тексте, раскладке и логике — только добавляет детали.
import { leaf, floret, hydrangea, twig, rng } from './botanica.js';

const S = (body, vb = '0 0 24 24') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const petal = 'M12 12C10.3 9.6 10.2 6.6 12 4.6C13.8 6.6 13.7 9.6 12 12Z';
const FLORET = S(`${[0, 90, 180, 270].map(r => `<path transform="rotate(${r} 12 12)" d="${petal}"/><path transform="rotate(${r} 12 12)" d="M12 10.6V7.4" stroke-width=".7"/>`).join('')}<circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/>`);
const SPRIG = S(`<path d="M4 20C8.5 15.5 13 11 19.5 4.5"/><path d="M8.6 15.4C5.8 14.6 4.6 11.8 5.2 9.4C7.6 10 9.3 12.6 8.6 15.4Z"/><path d="M8.4 15.2L6 11.4" stroke-width=".7"/><path d="M12.6 11.4C13 8.6 15.6 7 18 7.4C17.6 9.8 15.4 11.6 12.6 11.4Z"/><path d="M12.8 11.2L16.6 8.4" stroke-width=".7"/>${[0, 90, 180, 270].map(r => `<ellipse transform="rotate(${r + 20} 20 4)" cx="20" cy="2.6" rx=".9" ry="1.5"/>`).join('')}`);
const HEADMARK = S(`${[0, 90, 180, 270].map(r => `<path transform="rotate(${r} 24 8)" d="M24 8C22.9 6.4 22.8 4.4 24 3C25.2 4.4 25.1 6.4 24 8Z"/>`).join('')}<circle cx="24" cy="8" r=".8" fill="currentColor" stroke="none"/><path d="M16.5 8C14.6 6.2 11.8 6 9.6 7.4C11.6 9.4 14.6 9.6 16.5 8Z"/><path d="M31.5 8C33.4 6.2 36.2 6 38.4 7.4C36.4 9.4 33.4 9.6 31.5 8Z"/>`, '0 0 48 16');
export const ICONS = {
  sun: S(`<circle cx="12" cy="12" r="3.3"/>${[0, 45, 90, 135, 180, 225, 270, 315].map(r => `<path transform="rotate(${r} 12 12)" d="M12 6.2V2.6"/><path transform="rotate(${r + 22.5} 12 12)" d="M12 6.8V5" stroke-width=".7"/>`).join('')}<path d="M10.6 11.2l1.4 1.4m.4-2.2l.9.9" stroke-width=".6"/>`),
  snow: S(`${[0, 60, 120, 180, 240, 300].map(r => `<g transform="rotate(${r} 12 12)"><path d="M12 12V3"/><path d="M12 7.4L10 5.6M12 7.4L14 5.6" stroke-width=".8"/><circle cx="12" cy="2.6" r=".7"/></g>`).join('')}<circle cx="12" cy="12" r="1.3"/>`),
  rain: S(`<path d="M5 15C5 9 9.5 5 16.5 4.2C17 10.6 13 15.6 6.6 16.4"/><path d="M5.6 16.6L14.6 6.8" stroke-width=".8"/><path d="M8.4 13.4l-.2-2.4m2.4-.2l-.4-2.2m2.2-.2l-.2-1.8M8.4 13.4l2.4.2m-.2-2.6l2.2.4m-.2-2.4l1.8.2" stroke-width=".6"/><path d="M18 14.2c1.2 1.7 1.8 2.8 1.8 3.6a1.8 1.8 0 0 1-3.6 0c0-.8.6-1.9 1.8-3.6Z"/>`),
  wind: S(`<path d="M3 9.4h9.6c2.8 0 4.4-1.4 4.4-3.1 0-1.4-1-2.3-2.3-2.3-1.2 0-2 .8-2 1.9"/><path d="M3 14h13.4c2.2 0 3.6 1.2 3.6 2.8 0 1.3-.9 2.2-2.1 2.2-1 0-1.8-.7-1.8-1.6"/><path d="M5.5 18.6C7.4 17 9.8 17 11.4 18.4C9.6 19.8 7.2 20 5.5 18.6Z" stroke-width=".9"/>`),
  arrow: S(`<path d="M12 2.5V20.5"/><path d="M12 7.4C9.6 6.8 8.6 4.8 9 3C11 3.6 12.2 5.4 12 7.4Z" stroke-width=".85"/><path d="M12 12.2C14.4 11.6 15.4 9.6 15 7.8C13 8.4 11.8 10.2 12 12.2Z" stroke-width=".85"/><path d="M8 16.6L12 20.8L16 16.6"/>`),
  floret: FLORET, sprig: SPRIG,
};
const uri = svg => `url("data:image/svg+xml,${encodeURIComponent(svg.replace('currentColor', '#000').replaceAll('currentColor', '#000'))}")`;

// гравюрная виньетка тем же «пером», что и купол (холст → картинка)
function vignette(w = 1800, h = 1400, seed = 5, color = '#ffffff') {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); const R = rng(seed);
  g.strokeStyle = color; g.fillStyle = color; g.lineJoin = 'round'; const lw = 3.2;
  const P = twig(g, [[w * .98, h * .1], [w * .7, h * .22], [w * .48, h * .42], [w * .2, h * .58]], lw, R, 5);
  // соцветия на коротких цветоножках от ветки; листья растут из ветки и не пересекают соцветия
  const stalk = (t, x, y) => { const p = P(t); g.lineWidth = lw * .8; g.beginPath(); g.moveTo(p[0], p[1]); g.quadraticCurveTo((p[0] + x) / 2 + w * .02, (p[1] + y) / 2, x, y); g.stroke(); };
  stalk(.66, w * .35, h * .3); stalk(.4, w * .79, h * .38);
  hydrangea(g, w * .33, h * .2, w * .12, lw, R, 30); hydrangea(g, w * .8, h * .42, w * .075, lw * .9, R, 16);
  const at = (t, len, ang, o) => { const p = P(t); leaf(g, p[0], p[1], len, ang, lw, R, o); };
  at(.16, w * .18, -2.75, { w: .4 }); at(.5, w * .21, 1.45); at(.56, w * .19, 2.85, { w: .38 }); at(.86, w * .17, 1.95);
  for (let i = 0; i < 6; i++) floret(g, w * (.15 + R() * .7), h * (.55 + R() * .35), w * (.014 + .012 * R()), R() * 6.3, lw * .8, R);
  return c.toDataURL('image/png');
}

export function applyBotanicalUI() {
  if (document.documentElement.dataset.botanica) return; document.documentElement.dataset.botanica = '1';
  const css = `
  .eyebrow::before{content:'';display:inline-block;width:1.25em;height:1.25em;margin-right:.75em;vertical-align:-.28em;background:currentColor;-webkit-mask:${uri(SPRIG)} center/contain no-repeat;mask:${uri(SPRIG)} center/contain no-repeat;opacity:.9}
  header::after{content:'';position:absolute;left:50%;bottom:-8px;width:48px;height:16px;transform:translateX(-50%);background:#cfe0cf;opacity:.75;-webkit-mask:${uri(HEADMARK)} center/contain no-repeat;mask:${uri(HEADMARK)} center/contain no-repeat}
  .progressline::after{content:'';position:absolute;right:-6px;top:-5px;width:12px;height:12px;background:#d5e6bd;-webkit-mask:${uri(FLORET)} center/contain no-repeat;mask:${uri(FLORET)} center/contain no-repeat}
  .modes button .bi{display:inline-block;width:1.35em;height:1.35em;vertical-align:-.36em;margin-right:.45em;transition:transform .6s cubic-bezier(.2,.8,.2,1)}
  .modes button.active .bi{transform:rotate(-12deg) scale(1.08)} .modes button:hover .bi{transform:rotate(8deg)}
  .modes button .bi svg{width:100%;height:100%;display:block}
  .hero-scroll:after{width:14px!important;height:26px!important;background:#c5d5c6!important;-webkit-mask:${uri(ICONS.arrow)} center/contain no-repeat;mask:${uri(ICONS.arrow)} center/contain no-repeat}
  .footer-kicker::before{content:'';display:inline-block;width:1.3em;height:1.3em;margin-right:.7em;vertical-align:-.3em;background:currentColor;-webkit-mask:${uri(SPRIG)} center/contain no-repeat;mask:${uri(SPRIG)} center/contain no-repeat}
  .bt-divider{display:flex;align-items:center;gap:12px;color:#a6bba8;opacity:.75;margin:0 auto}.bt-divider i{flex:1;height:1px;background:currentColor;opacity:.45}.bt-divider span{width:48px;height:16px;flex:none}.bt-divider span svg{width:100%;height:100%;display:block}
  #memo .memohead .bt-divider{width:min(240px,50vw);margin-top:14px}
  .project-footer{overflow:hidden}.project-footer .bt-vignette{position:absolute;right:-7%;top:-8%;width:min(520px,60vw);aspect-ratio:9/7;background-size:contain;background-repeat:no-repeat;opacity:.12;pointer-events:none}
  #request .bt-vignette{position:absolute;left:-4%;bottom:-8%;width:min(560px,70vw);aspect-ratio:9/7;background-size:contain;background-repeat:no-repeat;opacity:.2;pointer-events:none;transform:scaleX(-1);z-index:0}
  .bt-vignette{clip-path:inset(0 100% 0 0);transition:clip-path 2.6s cubic-bezier(.45,.05,.25,1),opacity 2.6s ease}
  .bt-vignette.bt-in{clip-path:inset(0 0 0 0)}
  .project-footer .bt-vignette.bt-in{animation:btSwayF 11s ease-in-out 2.6s infinite;transform-origin:85% 30%}
  #request .bt-vignette{clip-path:inset(0 0 0 100%)}#request .bt-vignette.bt-in{clip-path:inset(0 0 0 0);animation:btSwayR 12s ease-in-out 2.6s infinite;transform-origin:50% 85%}
  @keyframes btSwayF{0%,100%{transform:rotate(0) translate(0,0)}50%{transform:rotate(-1.6deg) translate(-6px,4px)}}
  @keyframes btSwayR{0%,100%{transform:scaleX(-1) rotate(0) translate(0,0)}50%{transform:scaleX(-1) rotate(1.4deg) translate(5px,-4px)}}
  @media (prefers-reduced-motion: reduce){.bt-vignette{transition:none;clip-path:none!important;animation:none!important}}
  .footer-bottom{position:relative}.footer-bottom .bt-divider{position:absolute;left:0;right:0;top:-9px;width:100%;pointer-events:none}.footer-bottom .bt-divider i{opacity:0}
  `;
  const st = document.createElement('style'); st.id = 'botanica-ui'; st.textContent = css; document.head.appendChild(st);
  // иконки погоды вместо типографских значков
  const map = { sun: ICONS.sun, snow: ICONS.snow, rain: ICONS.rain, wind: ICONS.wind };
  document.querySelectorAll('.modes button[data-mode]').forEach(b => {
    const ic = map[b.dataset.mode]; if (!ic || b.querySelector('.bi')) return;
    const t = b.firstChild; if (t && t.nodeType === 3) t.nodeValue = t.nodeValue.replace(/^\s*[☼❄♧≋]\s*/, '');
    const s = document.createElement('span'); s.className = 'bi'; s.setAttribute('aria-hidden', 'true'); s.innerHTML = ic; b.prepend(s);
  });
  // стрелка «листайте» — веточка с листьями
  document.querySelectorAll('.hero-scroll svg').forEach(sv => { if (sv.dataset.bt) return; sv.dataset.bt = 1; sv.setAttribute('viewBox', '0 0 24 24'); sv.setAttribute('width', '22'); sv.setAttribute('height', '28'); sv.style.width = '22px'; sv.style.height = '28px';
    sv.innerHTML = ICONS.arrow.replace(/^<svg[^>]*>|<\/svg>$/g, ''); sv.setAttribute('stroke', 'currentColor'); sv.setAttribute('stroke-linecap', 'round'); sv.setAttribute('stroke-linejoin', 'round'); sv.setAttribute('stroke-width', '1.1'); });
  // разделители-веточки
  const divider = () => { const d = document.createElement('div'); d.className = 'bt-divider'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = `<i></i><span>${HEADMARK}</span><i></i>`; return d; };
  // раздел 06: без разделителя под текстом (по просьбе автора)
  const fb = document.querySelector('.footer-bottom'); if (fb && !fb.querySelector('.bt-divider')) fb.prepend(divider());
  // гравюрные виньетки (тем же пером, что и орнамент купола)
  const add = (sel, col, seed) => { const el = document.querySelector(sel); if (!el || el.querySelector(':scope > .bt-vignette')) return; const v = document.createElement('div'); v.className = 'bt-vignette'; v.setAttribute('aria-hidden', 'true'); v.style.backgroundImage = `url(${vignette(1800, 1400, seed, col)})`; el.prepend(v);
    // рисунок «прорисовывается», когда раздел попадает в кадр, затем мягко покачивается
    if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { v.classList.add('bt-in'); io.disconnect(); } }), { threshold: .25 }); io.observe(el); } else v.classList.add('bt-in'); };
  const idle = window.requestIdleCallback || (f => setTimeout(f, 400));
  idle(() => { add('.project-footer', '#e8e9dc', 5); add('#request', '#2f5245', 9); }, { timeout: 1500 });
  // фавикон — цветочек гортензии
  // иконка вкладки задаётся в index.html (3D-зонт на зелёном круге)
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', applyBotanicalUI); else applyBotanicalUI();
