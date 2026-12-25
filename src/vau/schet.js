// Число-барабан: когда число входит в экран, каждая цифра прокручивается барабаном до настоящего значения. Один раз.
// Число берётся из разметки самого элемента (288 000, 1 762 929, 29 000, 260), итог тоже разметка: когда барабан
// доехал, элементу возвращается его исходный HTML, поэтому число стоит в своём кегле, цвете и с разрядным пробелом.
//
// Почему в пробе числа зависали мелкими: лента цифр собиралась из <span>, а у сайта есть правила вида
// «.big6 .big span{font-size:17px}» (это кегль подписи под числом), и они сильнее правил барабана, так что цифры
// становились 17px. А ленту ставили в число сразу при загрузке модуля, прокрутку же запускали позже по двойному
// кадру: в фоновой вкладке, при быстрой прокрутке мимо или при прерванном переходе число оставалось лентой,
// недокрученной и мелкой, и ничто его не возвращало. Здесь лента из <i> (правила сайта для span её не трогают),
// ставится только в момент запуска, и в конце число в любом случае возвращается в исходный вид.
// Без анимаций в системе, без IntersectionObserver и если число так и не показалось на экране: стоит готовым.
import './schet.css';

const isD = (c) => c >= '0' && c <= '9';
const ROLL = 1900, STEP = 80; // сколько едет одна колонка и задержка между колонками, мс
let io = null;
const run = new WeakMap();

function roll(el) {
  const orig = el.innerHTML;
  const chars = [...el.textContent];
  const digits = chars.filter(isD).length;
  if (!digits || document.hidden) return;
  let k = 0;
  const cols = [];
  const html = chars.map((c) => {
    if (!isD(c)) return '<i class="vsch__s">' + (/\s/.test(c) ? '&nbsp;' : c) + '</i>';
    const d = +c, pos = digits - 1 - k++;
    const turns = Math.min(2, pos); // младшие разряды крутятся дольше старших, как у настоящего счётчика
    let strip = '', n = 0;
    for (let t = 0; t < turns; t++) for (let i = 0; i < 10; i++, n++) strip += '<i>' + i + '</i>';
    for (let i = 0; i <= d; i++, n++) strip += '<i>' + i + '</i>';
    cols.push({ idx: n - 1, delay: (digits - 1 - pos) * STEP });
    return '<i class="vsch__c"><i class="vsch__r">' + strip + '</i></i>';
  }).join('');

  let ended = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    el.innerHTML = orig;
    el.classList.remove('vsch', 'is-roll');
    document.removeEventListener('visibilitychange', away);
  };
  const away = () => { if (document.hidden) finish(); };

  el.classList.add('vsch');
  el.innerHTML = '<i class="vsch__sr">' + orig + '</i><i class="vsch__v" aria-hidden="true">' + html + '</i>';
  const rs = [...el.querySelectorAll('.vsch__r')];
  void el.offsetWidth; // зафиксировать начальное положение лент
  el.classList.add('is-roll');
  rs.forEach((r, i) => {
    r.style.transitionDelay = cols[i].delay + 'ms';
    r.style.transform = 'translate3d(0,' + (-cols[i].idx) + 'em,0)';
  });
  // конец по самой длинной колонке; запасной таймер на случай, если переход не дошёл (вкладка ушла в фон и т.п.)
  const lastR = rs[rs.length - 1]; // у последней колонки самая большая задержка: она доезжает последней
  if (lastR) lastR.addEventListener('transitionend', finish, { once: true });
  setTimeout(finish, ROLL + (digits - 1) * STEP + 250);
  document.addEventListener('visibilitychange', away);
}

export function init(el) {
  if (!el || el.dataset.vsch) return;
  el.dataset.vsch = '1';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  if (![...el.textContent].some(isD)) return;
  run.set(el, () => roll(el));
  io = io || new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    io.unobserve(e.target);
    const f = run.get(e.target);
    run.delete(e.target);
    if (f) f();
  }), { threshold: 0.6 });
  io.observe(el);
}
