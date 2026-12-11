// Число-барабан: при появлении на экране каждая цифра прокручивается барабаном до настоящего значения. Один раз.
// Встроить: import('./vau/schet.js').then((m) => els.forEach((el) => m.init(el)))
// Число берётся из текста самого элемента (288 000, 901 618, 29 000, 260); итог тот же текст.
// Ширина не прыгает: цифры одной ширины, колонки стоят на месте, едет только лента внутри колонки.
import './schet.css';

let io = null;
const run = new WeakMap();
const isD = (c) => c >= '0' && c <= '9';

function build(el) {
  const txt = el.textContent;
  const chars = [...txt];
  const digits = chars.filter(isD).length;
  if (!digits) return null;
  let k = 0;
  const cols = [];
  const html = chars.map((c) => {
    if (!isD(c)) return '<span class="vsch__s">' + (/\s/.test(c) ? '&nbsp;' : c) + '</span>';
    const d = +c, pos = digits - 1 - k++;
    // младшие разряды крутятся дольше старших, как у настоящего счётчика
    const turns = 1 + Math.min(2, pos);
    let strip = '';
    let n = 0;
    for (let t = 0; t < turns; t++) for (let i = 0; i < 10; i++, n++) strip += '<i>' + i + '</i>';
    for (let i = 0; i <= d; i++, n++) strip += '<i>' + i + '</i>';
    cols.push({ idx: n - 1, delay: (digits - 1 - pos) * 80 });
    return '<span class="vsch__c"><span class="vsch__r">' + strip + '</span></span>';
  }).join('');
  el.classList.add('vsch');
  el.innerHTML = '<span class="vsch__sr">' + txt + '</span><span class="vsch__v" aria-hidden="true">' + html + '</span>';
  const rs = [...el.querySelectorAll('.vsch__r')];
  return () => {
    el.classList.add('is-roll');
    rs.forEach((r, i) => {
      r.style.transitionDelay = cols[i].delay + 'ms';
      r.style.transform = 'translateY(' + (-cols[i].idx * 1.08) + 'em)';
    });
    setTimeout(() => el.classList.remove('is-roll'), 2600 + digits * 80);
  };
}

export function init(el) {
  if (!el || el.dataset.vsch) return;
  el.dataset.vsch = '1';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  const go = build(el);
  if (!go) return;
  run.set(el, go);
  io = io || new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    const f = run.get(e.target);
    if (f) requestAnimationFrame(() => requestAnimationFrame(f));
  }), { threshold: 0.9 });
  io.observe(el);
}
