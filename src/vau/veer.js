// Веер роликов на месте ленты #strip первого экрана (проба 2, ветка vau; на сайт поручением 17).
// Ближний ролик крупно по центру, соседи уходят вглубь по сторонам. Листается пальцем, мышью и тачпадом;
// отпустил: веер доезжает до ролика пружиной с той же скоростью, с какой его отпустили (без рывка).
// Кнопки роликов остаются кнопками сайта: обычный клик доходит до обработчика сайта (main.js) как раньше.
// Когда человек сам долистал веер до ролика, на ленте событие 'veer' с этим роликом (detail);
// когда веер двигает сайт (автосмена роликов), события нет. Сайт двигает веер через el._veer.to(i).
// Размер веера и раскладка до запуска скрипта заданы в veer.css, скрипт с первого кадра ставит то же самое.
// Без анимаций (prefers-reduced-motion) веер не включается: остаётся обычная лента.
import './veer.css';

export function init(el) {
  if (!el || el.dataset.vveer) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const cards = [...el.querySelectorAll('.strip__c')];
  const N = cards.length;
  if (N < 3) return;
  el.dataset.vveer = '1';
  el.classList.add('vveer');
  const imgs = cards.map((c) => c.querySelector('img'));
  const caps = cards.map((c) => c.querySelector('.strip__t'));

  let pos = Math.max(0, cards.findIndex((c) => c.classList.contains('is-on')));
  let target = pos, vel = 0, W = 0, raf = 0, last = 0, mid = -1, seen = true, mine = false;
  const step = () => W * 0.74;
  const MAXG = 3; // один жест листает не больше трёх роликов, какой бы быстрый он ни был
  const near = (p, from) => Math.max(Math.round(from) - MAXG, Math.min(Math.round(from) + MAXG, p));
  const vis = new Array(N).fill(-1); // 0 нет в раскладке, 1 скрыт, но картинка уже грузится, 2 виден

  function layout() {
    for (let i = 0; i < N; i++) {
      const c = cards[i], d = i - pos, a = Math.abs(d), s = d < 0 ? -1 : 1;
      // дальние ролики не рисуются; на два шага за краем картинка подгружается заранее, чтобы не вспыхнуть
      const v = a > 6.2 ? 0 : a > 4.2 ? 1 : 2;
      if (v !== vis[i]) { vis[i] = v; c.style.display = v ? 'grid' : 'none'; c.style.visibility = v === 1 ? 'hidden' : 'visible'; }
      if (v < 2) continue;
      const x = s * W * (Math.min(a, 1) * 0.74 + Math.max(0, a - 1) * 0.47);
      const sc = 1 - 0.15 * Math.min(a, 3);
      const ry = -s * Math.min(a, 1.4) * 22;
      c.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0) rotateY(' + ry.toFixed(2) + 'deg) scale(' + sc.toFixed(4) + ')';
      c.style.zIndex = String(60 - Math.round(a * 12));
      c.style.opacity = a > 3 ? Math.max(0, 1 - (a - 3) * 0.9).toFixed(3) : '1';
      if (imgs[i]) imgs[i].style.opacity = (1 - 0.24 * Math.min(a, 2)).toFixed(3);
      if (caps[i]) caps[i].style.opacity = Math.max(0, 1 - a * 1.3).toFixed(3); // подпись только у ближнего
    }
    const m = Math.max(0, Math.min(N - 1, Math.round(pos)));
    if (m !== mid) {
      if (cards[mid]) cards[mid].classList.remove('is-mid');
      mid = m;
      cards[mid].classList.add('is-mid');
    }
  }

  // пружина без перелёта: с места веер разгоняется плавно и плавно встаёт; после броска пальцем
  // начинает с его скорости. W0: жёсткость в 1/мс, около 0,4 с до полной остановки.
  const W0 = 0.0125;
  function tick(t) {
    raf = 0;
    let dt = Math.min(64, t - (last || t - 16.7));
    last = t;
    if (drag) { layout(); return; }
    while (dt > 0) {
      const h = Math.min(8, dt);
      dt -= h;
      vel += (W0 * W0 * (target - pos) - 2 * W0 * vel) * h;
      pos += vel * h;
    }
    if (Math.abs(target - pos) < 0.0008 && Math.abs(vel) < 0.00004) { pos = target; vel = 0; }
    layout();
    if (pos !== target || vel) go();
    else {
      last = 0;
      if (mine) { mine = false; el.dispatchEvent(new CustomEvent('veer', { detail: cards[target] })); }
    }
  }
  const go = () => { if (!raf && seen) raf = requestAnimationFrame(tick); };
  const to = (i, byUser) => {
    target = Math.max(0, Math.min(N - 1, i));
    mine = !!byUser;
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
      vel = 0;
    }
    let p = drag.p0 - dx / step();
    const lo = Math.round(drag.p0) - MAXG, hi = Math.round(drag.p0) + MAXG; // дальше трёх роликов палец тянет туго
    if (p < lo) p = lo - Math.pow(lo - p, 0.6) * 0.4;
    if (p > hi) p = hi + Math.pow(p - hi, 0.6) * 0.4;
    if (p < 0) p = -Math.pow(-p, 0.6) * 0.5; // упругий край
    if (p > N - 1) p = N - 1 + Math.pow(p - N + 1, 0.6) * 0.5;
    pos = p;
    drag.h.push([e.timeStamp, e.clientX]);
    if (drag.h.length > 8) drag.h.shift();
    go();
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    // скорость пальца за последние 100 мс; палец замер перед отпусканием: скорости нет
    const h = drag.h.filter((q) => e.timeStamp - q[0] < 100);
    let v = 0;
    if (h.length > 1 && e.timeStamp - h[h.length - 1][0] < 60) {
      const a = h[0], b = h[h.length - 1];
      if (b[0] > a[0]) v = (b[1] - a[1]) / (b[0] - a[0]); // px/мс
    }
    const was = drag.cap, p0 = drag.p0;
    drag = null;
    el.classList.remove('is-drag');
    if (!was) return;
    // клик сразу после броска мышью гасим (ниже), а следующий клик уже настоящий: после касания пальцем клика нет вовсе
    setTimeout(() => { moved = false; }, 0);
    vel = -v / step();
    // первый шаг пружины считаем от последнего кадра под пальцем: иначе в момент отпускания скорость проседает на кадр
    last = Math.max(last, performance.now() - 34);
    to(near(Math.round(pos - (v * 180) / step()), p0), true);
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);
  // после листания клик по ролику не считается выбором
  el.addEventListener('click', (e) => {
    if (moved) { e.preventDefault(); e.stopImmediatePropagation(); moved = false; return; }
    const c = e.target.closest('.strip__c');
    if (c) to(cards.indexOf(c));
  }, true);
  // тачпад: горизонтальная прокрутка двигает веер, по остановке встаёт на ролик с той же скоростью
  let wt = 0, w0 = null, wheeling = false, wl = 0;
  el.addEventListener('wheel', (e) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (w0 === null) { w0 = Math.round(pos); vel = 0; }
    wheeling = true;
    const np = Math.max(w0 - MAXG - 0.3, Math.min(w0 + MAXG + 0.3, Math.max(-0.3, Math.min(N - 0.7, pos + (e.deltaX / step()) * 0.9))));
    const dt = wl ? Math.max(8, Math.min(50, e.timeStamp - wl)) : 16;
    vel = (np - pos) / dt;
    wl = e.timeStamp;
    pos = target = np;
    layout();
    clearTimeout(wt);
    wt = setTimeout(() => { wheeling = false; wl = 0; last = performance.now() - 16.7; to(near(Math.round(pos + vel * 120), w0), true); w0 = null; }, 110);
  }, { passive: false });
  // клавиатура
  el.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    to(target + d, true);
    cards[target].focus({ preventScroll: true });
  });
  el.addEventListener('focusin', (e) => { const c = e.target.closest('.strip__c'); if (c && !drag) to(cards.indexOf(c)); });

  // сайт двигает веер (автосмена роликов): пока человек держит веер пальцем или листает тачпадом, не вмешиваемся
  el._veer = { to: (i) => { if (!drag && !wheeling) to(i); } };

  // за экраном веер не считает кадры
  new IntersectionObserver((es) => { seen = es[0].isIntersecting; if (seen && (pos !== target || vel)) go(); }).observe(el);
  const geo = () => { W = cards[0].offsetWidth || 120; layout(); };
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(geo, 120); });
  geo();
}
