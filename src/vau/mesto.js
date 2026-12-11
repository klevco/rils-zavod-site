// Проба 5, вид А «Твоё место в ленте». Лента хитов едет, как на сайте. Когда финал входит в экран, лента мягко
// расступается, и посередине, над кнопкой оплаты, встаёт пустая карточка того же размера: тонкая светлая кромка,
// тихое дыхание света, подпись «Здесь будет твой ролик». Обложки, что проходят мимо, ныряют под неё и выходят
// с другой стороны; соседние чуть притушены. Свет от карточки спускается на кнопку оплаты.
// Движение только transform и opacity. Вне экрана всё стоит. Без движения (reduce): сразу готовый вид, лента стоит.
import './mesto.css';

const ss = (a, b, x) => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };
const RAMP = 1300; // как долго лента расступается, мс

export function init(el) {
  const belt = el.querySelector('.belt'), row = belt && belt.querySelector('.belt__row'), btn = el.querySelector('.btn--main');
  if (!row || !btn || el.classList.contains('vfa')) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const imgs = Array.from(row.querySelectorAll('img'));
  if (imgs.length < 4) return;

  // где лента стоит сейчас (на сайте она едет анимацией CSS): подхватываем с того же места, без скачка
  let shift = 0;
  try { shift = new DOMMatrixReadOnly(getComputedStyle(row).transform).m41 || 0; } catch (e) { shift = 0; }
  el.classList.add('vfa');

  const card = document.createElement('div');
  card.className = 'vfa__card';
  card.setAttribute('aria-hidden', 'true');
  card.innerHTML = '<i class="vfa__halo"></i><i class="vfa__glow"></i>' +
    '<span class="vfa__plus"><svg width="18" height="18"><use href="#i-plus"/></svg></span>' +
    '<span class="vfa__cap">Здесь будет твой ролик</span>';
  belt.appendChild(card);
  const beam = document.createElement('i');
  beam.className = 'vfa__beam';
  beam.setAttribute('aria-hidden', 'true');
  el.insertBefore(beam, el.firstChild);
  const sheen = document.createElement('i');
  sheen.className = 'vfa__sh';
  sheen.setAttribute('aria-hidden', 'true');
  btn.appendChild(sheen);

  // наклон и сдвиг каждой обложки как на сайте (нечётные чуть ниже и влево, чётные выше и вправо)
  const ty = imgs.map((_, i) => (i % 2 ? -4 : 10)), rot = imgs.map((_, i) => (i % 2 ? 1.5 : -1.5));
  const last = imgs.map(() => '');
  let W = 0, P = 0, half = 1, cx = 0, base = [];

  const geo = () => {
    W = imgs[0].offsetWidth;
    const H = imgs[0].offsetHeight;
    P = imgs[1].offsetLeft - imgs[0].offsetLeft;
    half = imgs[imgs.length / 2].offsetLeft - imgs[0].offsetLeft || 1;
    base = imgs.map((im) => im.offsetLeft + W / 2);
    cx = belt.clientWidth / 2;
    el.style.setProperty('--vw', W + 'px');
    el.style.setProperty('--vh', H + 'px');
    const top0 = row.offsetTop + imgs[0].offsetTop; // обложки меряются от ленты (у неё своё положение на сайте)
    el.style.setProperty('--vt', top0 + 'px');
    // свет от карточки до кнопки: от низа карточки до низа кнопки с запасом
    const e = el.getBoundingClientRect(), b = belt.getBoundingClientRect(), k = btn.getBoundingClientRect();
    const top = b.top - e.top + top0 + H * 0.72;
    el.style.setProperty('--by', top.toFixed(0) + 'px');
    el.style.setProperty('--bh', Math.max(80, k.bottom - e.top + 110 - top).toFixed(0) + 'px');
    el.style.setProperty('--bw', Math.round(Math.max(k.width + 120, W * 2.4)) + 'px');
  };

  let amp = reduce ? 1 : 0, tIn = 0, raf = 0, prev = 0, vis = false;
  // Лента расступается как веер: обложки у карточки становятся меньше (до SMIN) и идут теснее ровно настолько,
  // чтобы посередине открылось место. Каждая сжимается вместе со своим шагом, поэтому соседи не наезжают друг на друга.
  const SMIN = 0.72;
  const paint = () => {
    const G = W * 0.6, R = G / (0.5 * (1 - SMIN));
    for (let i = 0; i < imgs.length; i++) {
      const x = base[i] + shift - cx, ax = x < 0 ? -x : x;
      let d = 0, o = 1, k = 1;
      if (amp > 0 && ax < R) {
        const t = ax / R, f = G + SMIN * ax + (1 - SMIN) * R * (t * t * t - t * t * t * t / 2);
        d = (x < 0 ? -1 : 1) * (f - ax) * amp;
        k = 1 - (1 - (SMIN + (1 - SMIN) * t * t * (3 - 2 * t))) * amp;
        const under = ss(P * 0.08, P * 0.55, ax); // та, что проходит под карточкой, гаснет
        const near = 0.52 + 0.4 * ss(P * 0.5, R, ax); // соседи притушены, дальние как были
        o = 1 - (1 - under * near) * amp;
      }
      const tr = `translate3d(${d.toFixed(1)}px,${ty[i]}px,0) rotate(${rot[i]}deg) scale(${k.toFixed(3)})`, s = tr + o.toFixed(3);
      if (s === last[i]) continue;
      last[i] = s;
      imgs[i].style.transform = tr;
      imgs[i].style.opacity = o.toFixed(3);
    }
    row.style.transform = `translate3d(${shift.toFixed(1)}px,0,0)`;
  };

  const frame = (t) => {
    raf = 0;
    if (!vis) return;
    const dt = prev ? Math.min(50, t - prev) : 16;
    prev = t;
    shift -= (half / 120000) * dt; // как на сайте: половина ленты за 120 секунд
    if (shift <= -half) shift += half;
    if (tIn && amp < 1) { const p = Math.min(1, (t - tIn) / RAMP); amp = 1 - Math.pow(1 - p, 3); }
    paint();
    raf = requestAnimationFrame(frame);
  };
  const go = () => { if (!raf && vis && !reduce) { prev = 0; raf = requestAnimationFrame(frame); } };

  const enter = () => {
    if (el.classList.contains('vfa--in')) return;
    el.classList.add('vfa--in');
    tIn = performance.now();
    if (reduce) paint();
  };

  geo();
  paint();
  if (reduce) enter();

  new IntersectionObserver(([x]) => {
    vis = x.isIntersecting;
    el.classList.toggle('vfa--off', !vis);
    if (vis) go(); else if (raf) { cancelAnimationFrame(raf); raf = 0; }
  }).observe(el);
  // «входит в экран»: лента видна почти целиком
  new IntersectionObserver(([x]) => { if (x.intersectionRatio >= 0.6) enter(); }, { threshold: [0, 0.6] }).observe(belt);

  let rt = 0;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => { geo(); last.fill(''); paint(); }, 120);
  }, { passive: true });
}
