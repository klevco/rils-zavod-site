// Проба 4: рубильник в финале «Завод уже собран. Осталось включить».
// Тянешь рычаг (или нажимаешь) и завод включается: блок из приглушённого становится ярким, лента роликов едет,
// кнопка оплаты загорается. До включения кнопка видна и работает, только спокойнее. Включил, так и остаётся. Без звука.
// Движение только transform и opacity. Без движения (reduce): блок сразу включён и стоит.
import './rubilnik.css';

const lim = (v, a, b) => (v < a ? a : v > b ? b : v);
const OFF = -38, ON = 38;

export function init(el) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const inn = el.querySelector('.fin__in'), cta = el.querySelector('.cta');
  const btn = cta && cta.querySelector('.btn--main'), belt = el.querySelector('.belt'), row = el.querySelector('.belt__row');
  if (!inn || !btn) return;

  // рычаг
  const ctl = document.createElement('div');
  ctl.className = 'vrb__ctl';
  const sparks = Array.from({ length: 11 }, (_, i) => `<i style="--a:${(-150 + i * 22 + (i % 2) * 7).toFixed(0)}deg;--d:${30 + (i % 3) * 14}px"></i>`).join('');
  ctl.innerHTML =
    '<button class="vrb__sw" type="button" role="switch" aria-checked="false" aria-label="Включить завод">' +
    '<span class="vrb__led" aria-hidden="true"><i></i></span>' +
    '<span class="vrb__lb vrb__lb--off" aria-hidden="true">выкл</span><span class="vrb__lb vrb__lb--on" aria-hidden="true">вкл</span>' +
    '<span class="vrb__arm" aria-hidden="true"><span class="vrb__hand"><i class="vrb__rod"></i><b class="vrb__knob"><i></i></b></span></span>' +
    '<span class="vrb__pv" aria-hidden="true"></span>' +
    '<span class="vrb__sp" aria-hidden="true">' + sparks + '</span>' +
    '</button><p class="vrb__hint" aria-hidden="true">Потяни рычаг</p>';
  inn.insertBefore(ctl, cta);
  const sw = ctl.querySelector('.vrb__sw'), arm = ctl.querySelector('.vrb__arm');

  // кнопка оплаты: та же ссылка, вокруг неё только свет и кольцо
  const bw = document.createElement('span');
  bw.className = 'vrb__bw';
  btn.parentNode.insertBefore(bw, btn);
  bw.appendChild(btn);
  bw.insertAdjacentHTML('afterbegin', '<i class="vrb__bglow" aria-hidden="true"></i>');
  bw.insertAdjacentHTML('beforeend', '<i class="vrb__ring" aria-hidden="true"></i>');
  btn.insertAdjacentHTML('beforeend', '<i class="vrb__dim" aria-hidden="true"></i>');

  // лента: шторка и рельс конвейера
  let rail = null;
  if (belt) {
    belt.insertAdjacentHTML('beforeend', '<i class="vrb__veil" aria-hidden="true"></i><i class="vrb__rail" aria-hidden="true"><i></i></i>');
    rail = belt.querySelector('.vrb__rail i');
  }
  el.insertAdjacentHTML('afterbegin', '<i class="vrb__glow" aria-hidden="true"></i><i class="vrb__flash" aria-hidden="true"></i>');
  el.classList.add('vrb');

  // лента едет из JS: разгоняется с нуля, как запущенный конвейер, и стоит, когда блок не на экране
  let x = 0, v = 0, V = 0, half = 0, raf = 0, last = 0, vis = false, on = false;
  const geo = () => { if (row) { half = row.scrollWidth / 2; V = half / 34; } };
  const tick = (t) => {
    raf = 0;
    const dt = last ? Math.min(50, t - last) / 1000 : 1 / 60;
    last = t;
    v += (V - v) * (1 - Math.exp(-dt / 0.8));
    x -= v * dt;
    if (half && x <= -half) x += half;
    row.style.transform = 'translate3d(' + x.toFixed(2) + 'px,0,0)';
    if (rail) rail.style.transform = 'translate3d(' + (x % 28).toFixed(2) + 'px,0,0)';
    if (vis && on) raf = requestAnimationFrame(tick); else last = 0;
  };
  const run = () => { if (!raf && vis && on && row && !reduce) raf = requestAnimationFrame(tick); };

  const setA = (a, anim) => { arm.style.transition = anim ? '' : 'none'; arm.style.transform = 'rotate(' + a.toFixed(2) + 'deg)'; };
  const turnOn = (instant) => {
    if (on) return;
    on = true;
    sw.setAttribute('aria-checked', 'true');
    sw.setAttribute('aria-label', 'Завод включён');
    sw.classList.add('is-on');
    setA(ON, !instant);
    el.classList.add(instant ? 'vrb--now' : 'vrb--go', 'vrb--on');
    geo();
    run();
  };

  // тянуть рычаг: только по горизонтали, вертикальный жест остаётся странице
  let drag = null, cur = OFF, skip = false;
  sw.addEventListener('pointerdown', (e) => {
    if (on || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const r = sw.getBoundingClientRect();
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, cx: r.left + r.width / 2, cy: r.top + r.height * 0.8, moved: false };
  });
  sw.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved) {
      if (Math.abs(dx) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) { drag = null; return; }
      drag.moved = true;
      try { sw.setPointerCapture(e.pointerId); } catch (_) {}
      sw.classList.add('is-drag');
    }
    cur = lim((Math.atan2(e.clientX - drag.cx, drag.cy - e.clientY) * 180) / Math.PI, OFF, ON);
    setA(cur, false);
  });
  const up = (e, cancel) => {
    if (!drag || e.pointerId !== drag.id) return;
    const moved = drag.moved;
    drag = null;
    if (!moved) return;
    sw.classList.remove('is-drag');
    skip = true;
    setTimeout(() => { skip = false; }, 350);
    if (!cancel && cur > 6) turnOn(false); else { cur = OFF; setA(OFF, true); }
  };
  sw.addEventListener('pointerup', (e) => up(e, false));
  sw.addEventListener('pointercancel', (e) => up(e, true));
  // нажатие, Enter, пробел
  sw.addEventListener('click', () => { if (skip) { skip = false; return; } turnOn(false); });

  setA(OFF, false);
  if (reduce) turnOn(true);

  new IntersectionObserver(([x2]) => {
    vis = x2.isIntersecting;
    el.classList.toggle('is-vis', vis);
    if (vis) run(); else { cancelAnimationFrame(raf); raf = 0; last = 0; }
  }).observe(el);
  addEventListener('resize', geo, { passive: true });
}
