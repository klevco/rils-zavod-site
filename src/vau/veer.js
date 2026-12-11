// Веер роликов: ближний ролик крупно по центру, соседи уходят вглубь по сторонам.
// Листается пальцем или мышью, отпускаешь — встаёт ровно на ролик. Нажатие на ролик ставит его в центр.
// Кнопки роликов остаются кнопками сайта: обычный клик доходит до обработчика сайта как раньше.
// Когда веер встал на новый ролик после листания, на ленте событие 'veer' с этим роликом (detail).
// Встроить: import('./vau/veer.js').then((m) => m.init(document.getElementById('strip')))
import './veer.css';

export function init(el) {
  if (!el || el.dataset.vveer) return;
  const cards = [...el.querySelectorAll('.strip__c')];
  const N = cards.length;
  if (N < 3) return;
  el.dataset.vveer = '1';
  el.classList.add('vveer');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const imgs = cards.map((c) => c.querySelector('img'));
  const caps = cards.map((c) => c.querySelector('.strip__t'));

  let pos = Math.max(0, cards.findIndex((c) => c.classList.contains('is-on')));
  let target = pos, W = 0, raf = 0, last = 0, mid = -1, settled = pos, seen = true;
  const step = () => W * 0.74;
  const MAXG = 3; // один жест листает не больше трёх роликов, какой бы быстрый он ни был
  const near = (p, from) => Math.max(Math.round(from) - MAXG, Math.min(Math.round(from) + MAXG, p));

  function geo() {
    W = cards[0].offsetWidth || 120;
    el.style.height = Math.ceil(cards[0].offsetHeight * 1 + 14) + 'px';
    layout();
  }

  function layout() {
    for (let i = 0; i < N; i++) {
      const c = cards[i], d = i - pos, a = Math.abs(d), s = d < 0 ? -1 : 1;
      if (a > 4.2) { if (!c._h) { c.style.visibility = 'hidden'; c._h = 1; } continue; }
      if (c._h) { c.style.visibility = ''; c._h = 0; }
      const x = s * W * (Math.min(a, 1) * 0.74 + Math.max(0, a - 1) * 0.47);
      const sc = 1 - 0.15 * Math.min(a, 3);
      const ry = -s * Math.min(a, 1.4) * 22;
      c.style.transform = 'translate3d(' + x.toFixed(1) + 'px,0,0) rotateY(' + ry.toFixed(2) + 'deg) scale(' + sc.toFixed(4) + ')';
      c.style.zIndex = String(60 - Math.round(a * 12));
      c.style.opacity = a > 3 ? Math.max(0, 1 - (a - 3) * 0.9).toFixed(3) : '1';
      if (imgs[i]) imgs[i].style.opacity = (1 - 0.24 * Math.min(a, 2)).toFixed(3);
      if (caps[i]) caps[i].style.opacity = Math.max(0, 1 - a * 1.3).toFixed(3); // подпись только у ближнего, у соседей не налезает
    }
    const m = Math.round(pos);
    if (m !== mid) {
      if (cards[mid]) cards[mid].classList.remove('is-mid');
      mid = m;
      cards[mid].classList.add('is-mid');
    }
  }

  function tick(t) {
    raf = 0;
    const dt = Math.min(48, t - (last || t));
    last = t;
    if (drag) { layout(); return; }
    const k = 1 - Math.pow(1 - 0.17, dt / 16.7 || 1);
    pos += (target - pos) * k;
    if (Math.abs(target - pos) < 0.0015) pos = target;
    layout();
    if (pos !== target) go();
    else { last = 0; if (settled !== target) { settled = target; el.dispatchEvent(new CustomEvent('veer', { detail: cards[target] })); } }
  }
  const go = () => { if (!raf && seen) raf = requestAnimationFrame(tick); };
  const to = (i) => {
    target = Math.max(0, Math.min(N - 1, i));
    if (reduce) { pos = target; layout(); settled = target; return; }
    go();
  };

  // листание пальцем и мышью; вертикальный жест остаётся странице (touch-action: pan-y в стилях)
  let drag = null, moved = false;
  el.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    drag = { x0: e.clientX, y0: e.clientY, p0: pos, id: e.pointerId, h: [[e.timeStamp, e.clientX]], cap: false };
    moved = false;
  });
  el.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    if (!drag.cap) {
      if (Math.abs(dx) < 7) return;
      if (Math.abs(e.clientY - drag.y0) > Math.abs(dx)) { drag = null; return; }
      drag.cap = true; moved = true;
      try { el.setPointerCapture(e.pointerId); } catch (_) { /* нет захвата: листаем без него */ }
      el.classList.add('is-drag');
    }
    let p = drag.p0 - dx / step();
    const lo = Math.round(drag.p0) - MAXG, hi = Math.round(drag.p0) + MAXG; // дальше трёх роликов палец тянет туго
    if (p < lo) p = lo - Math.pow(lo - p, 0.6) * 0.4;
    if (p > hi) p = hi + Math.pow(p - hi, 0.6) * 0.4;
    if (p < 0) p = -Math.pow(-p, 0.6) * 0.5; // упругий край
    if (p > N - 1) p = N - 1 + Math.pow(p - N + 1, 0.6) * 0.5;
    pos = p;
    drag.h.push([e.timeStamp, e.clientX]);
    if (drag.h.length > 6) drag.h.shift();
    go();
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const h = drag.h, a = h[0], b = h[h.length - 1];
    const v = b[0] > a[0] ? (b[1] - a[1]) / (b[0] - a[0]) : 0; // px/ms
    const was = drag.cap, p0 = drag.p0;
    drag = null;
    el.classList.remove('is-drag');
    if (was) to(near(Math.round(pos - (v * 180) / step()), p0));
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  // после листания клик по ролику не считается выбором
  el.addEventListener('click', (e) => {
    if (moved) { e.preventDefault(); e.stopImmediatePropagation(); moved = false; return; }
    const c = e.target.closest('.strip__c');
    if (c) to(cards.indexOf(c));
  }, true);
  // тачпад: горизонтальная прокрутка двигает веер, по остановке встаёт на ролик
  let wt = 0, w0 = null;
  el.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (w0 === null) w0 = Math.round(pos);
    pos = Math.max(-0.3, Math.min(N - 0.7, pos + e.deltaX / step() * 0.9));
    pos = Math.max(w0 - MAXG - 0.3, Math.min(w0 + MAXG + 0.3, pos));
    target = pos;
    layout();
    clearTimeout(wt);
    wt = setTimeout(() => { to(near(Math.round(pos), w0)); w0 = null; }, 110);
  }, { passive: false });
  // клавиатура
  el.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    to(target + d);
    cards[target].focus({ preventScroll: true });
  });
  el.addEventListener('focusin', (e) => { const c = e.target.closest('.strip__c'); if (c && !drag) to(cards.indexOf(c)); });

  // за экраном веер не считает кадры
  new IntersectionObserver((es) => { seen = es[0].isIntersecting; if (seen && pos !== target) go(); }).observe(el);
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(geo, 120); });
  geo();
}
