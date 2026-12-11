// Огонёк по воронке «Вся дорога от просмотра до клиента»: свет идёт по линии от первого шага к последнему
// вслед за прокруткой, шаги загораются, когда огонёк до них доходит. Назад прокрутил — огонёк вернулся.
// На телефоне линия вертикальная, на большом экране горизонтальная: берётся из того, как стоят шаги.
// Встроить: import('./vau/ogonek.js').then((m) => m.init(document.querySelector('#voronka .fn')))
import './ogonek.css';

export function init(el) {
  if (!el || el.dataset.vog) return;
  const steps = [...el.querySelectorAll('.fn__i')];
  const boxes = steps.map((s) => s.querySelector('.fn__s'));
  if (steps.length < 2 || boxes.some((b) => !b)) return;
  el.dataset.vog = '1';
  el.classList.add('vog');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    el.classList.add('vog--all');
    steps.forEach((s) => s.classList.add('is-on'));
    return;
  }

  const rail = document.createElement('span');
  rail.className = 'vog__rail';
  rail.setAttribute('aria-hidden', 'true');
  const fill = document.createElement('i');
  fill.className = 'vog__fill';
  rail.appendChild(fill);
  const dot = document.createElement('i');
  dot.className = 'vog__dot';
  dot.setAttribute('aria-hidden', 'true');
  el.append(rail, dot);

  let g = null, cur = -0.05, raf = 0, seen = false;

  function measure() {
    const er = el.getBoundingClientRect();
    const rs = boxes.map((b) => b.getBoundingClientRect());
    const ctr = (r) => ({ x: r.left - er.left + r.width / 2, y: r.top - er.top + r.height / 2 });
    const a = ctr(rs[0]), b = ctr(rs[rs.length - 1]);
    const h = Math.abs(b.x - a.x) > Math.abs(b.y - a.y);
    const len = h ? b.x - a.x : b.y - a.y;
    if (len <= 0) return;
    g = {
      h, len, a,
      // где огонёк входит в шаг и где выходит, в долях линии
      at: rs.map((r) => h
        ? [(r.left - er.left - a.x) / len, (r.right - er.left - a.x) / len]
        : [(r.top - er.top - a.y) / len, (r.bottom - er.top - a.y) / len]),
    };
    el.classList.toggle('vog--h', h);
    rail.style.left = a.x + 'px';
    rail.style.top = a.y + 'px';
    rail.style.width = h ? len + 'px' : '';
    rail.style.height = h ? '' : len + 'px';
    go();
  }

  // куда огонёк должен прийти при нынешней прокрутке
  function aim() {
    const vh = innerHeight;
    const top = el.getBoundingClientRect().top;
    if (g.h) return (vh * 0.82 - top) / (vh * 0.42);
    return (vh * 0.62 - (top + g.a.y)) / g.len; // огонёк держится на линии чтения, чуть ниже середины экрана
  }

  let last = 0;
  function tick(t) {
    raf = 0;
    if (!g) return;
    const want = Math.max(-0.05, Math.min(1, aim()));
    const dt = Math.min(48, t - (last || t)) || 16.7;
    last = t;
    cur += (want - cur) * (1 - Math.pow(1 - 0.14, dt / 16.7));
    if (Math.abs(want - cur) < 0.0008) cur = want;
    const p = Math.max(0, cur);
    fill.style.transform = g.h ? 'scaleX(' + p.toFixed(4) + ')' : 'scaleY(' + p.toFixed(4) + ')';
    const off = p * g.len;
    dot.style.transform = 'translate3d(' + (g.a.x + (g.h ? off : 0)).toFixed(1) + 'px,' + (g.a.y + (g.h ? 0 : off)).toFixed(1) + 'px,0)';
    dot.style.opacity = cur <= 0 ? '0' : '1';
    let hot = -1;
    g.at.forEach((r, i) => {
      const on = cur > 0 && p >= r[0] - 0.01;
      steps[i].classList.toggle('is-on', on);
      if (cur > 0 && p >= r[0] && p <= r[1]) hot = i;
      steps[i].classList.toggle('is-hot', hot === i);
    });
    el.classList.toggle('vog--in', hot >= 0);
    if (cur !== want && seen) go();
    else last = 0;
  }
  const go = () => { if (!raf) raf = requestAnimationFrame(tick); };

  new IntersectionObserver((es) => { seen = es[0].isIntersecting; if (seen) go(); }, { rootMargin: '10% 0px' }).observe(el);
  addEventListener('scroll', () => { if (seen) go(); }, { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(() => measure()).observe(el);
  else addEventListener('resize', measure);
  measure();
}
