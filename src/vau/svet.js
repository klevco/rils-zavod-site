// Свет на карточках ступеней: мягкое пятно идёт за пальцем или курсором.
// На большом экране с мышью карточка чуть наклоняется к курсору (до 4°).
// У «С продюсером» живая рамка: по краю бежит блик.
// Встроить: import('./vau/svet.js').then((m) => m.init(document.querySelector('#stupeni .tiers')))
import './svet.css';

const MAX = 4; // наклон, градусы

export function init(el) {
  if (!el || el.dataset.vsv) return;
  el.dataset.vsv = '1';
  el.classList.add('vsv');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tiltMq = matchMedia('(hover:hover) and (pointer:fine) and (min-width:1024px)');
  const cards = [...el.querySelectorAll('.tier')];

  cards.forEach((c) => {
    const cl = document.createElement('span');
    cl.className = 'vsv__cl';
    cl.setAttribute('aria-hidden', 'true');
    const l = document.createElement('i');
    l.className = 'vsv__l';
    cl.appendChild(l);
    c.prepend(cl);
    if (c.classList.contains('tier--rec')) rim(c, reduce);
    if (reduce) return;

    let x = 0, y = 0, raf = 0, r = null, out = 0;
    const paint = () => {
      raf = 0;
      l.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      if (tiltMq.matches && r) {
        const nx = (x / r.width - 0.5) * 2, ny = (y / r.height - 0.5) * 2;
        const a = Math.min(1, Math.hypot(nx, ny)) * MAX;
        c.style.rotate = a > 0.05 ? (-ny).toFixed(3) + ' ' + nx.toFixed(3) + ' 0 ' + a.toFixed(2) + 'deg' : '';
      }
    };
    const at = (cx, cy) => {
      r = c.getBoundingClientRect();
      x = cx - r.left; y = cy - r.top;
      if (!raf) raf = requestAnimationFrame(paint);
    };
    const show = () => { clearTimeout(out); c.classList.add('vsv-on'); };
    const hide = (d) => { clearTimeout(out); out = setTimeout(() => { c.classList.remove('vsv-on'); c.style.rotate = ''; }, d); };

    c.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { at(e.clientX, e.clientY); show(); } });
    c.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') at(e.clientX, e.clientY); });
    c.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(0); });
    // палец: свет встаёт под палец и идёт за ним, страница при этом листается как обычно
    c.addEventListener('touchstart', (e) => { const t = e.touches[0]; at(t.clientX, t.clientY); show(); }, { passive: true });
    c.addEventListener('touchmove', (e) => { const t = e.touches[0]; at(t.clientX, t.clientY); }, { passive: true });
    c.addEventListener('touchend', () => hide(700), { passive: true });
    c.addEventListener('touchcancel', () => hide(700), { passive: true });
  });
}

// Живая рамка: кольцо по краю карточки, внутри крутится конус света. Двигается только поворот.
function rim(c, reduce) {
  const ring = document.createElement('span');
  ring.className = 'vsv__rim';
  ring.setAttribute('aria-hidden', 'true');
  const spin = document.createElement('i');
  spin.className = 'vsv__spin';
  ring.appendChild(spin);
  c.appendChild(ring);
  const size = () => { const s = Math.ceil(Math.hypot(c.offsetWidth, c.offsetHeight)) + 8; spin.style.width = spin.style.height = s + 'px'; spin.style.margin = (-s / 2) + 'px 0 0 ' + (-s / 2) + 'px'; };
  size();
  if ('ResizeObserver' in window) new ResizeObserver(size).observe(c);
  if (reduce) return;
  // за экраном рамка стоит
  new IntersectionObserver((es) => ring.classList.toggle('is-run', es[0].isIntersecting)).observe(c);
}
