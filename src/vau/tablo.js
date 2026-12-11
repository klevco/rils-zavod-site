// Табло для слова ниши в заголовке первого экрана («для риелтора», «для тренера»...).
// Как механическое табло вылетов: буквы старого слова по одной откидываются вверх и уходят,
// только потом по одной падают буквы нового. Два слова вместе на экране не бывают.
// Ширина строки не прыгает: место под слово равно самому длинному слову, меняется только полоска под ним.
// Заменяет прежний барабан rot() из main.js. Классы состояния свои (vtb-out, vtb-pre): у сайта на .rot__w.is-out
// стоит «уехать вверх целиком», и в пробе слово уезжало вместе с откидыванием букв.
import './tablo.css';

const HOLD0 = 3200; // первое слово «для твоего дела» стоит дольше
const HOLD = 1700;

export function init(el) {
  if (!el || el.dataset.vtb) return;
  const inn = el.querySelector('.rot__in');
  const w = el.querySelector('.rot__w');
  const bar = el.querySelector('.rot__b');
  if (!inn || !w || !el.dataset.w) return;
  el.dataset.vtb = '1';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const words = [w.textContent.trim(), ...el.dataset.w.split('|').map((s) => 'для ' + s.trim())];
  const split = (t) => [...t].map((c, i) => '<span class="vtb__ch" style="--k:' + i + '">' + (c === ' ' ? '&nbsp;' : c) + '</span>').join('');
  el.classList.add('vtb');

  // мерило: то же слово тем же шрифтом, невидимо
  const ms = document.createElement('span');
  ms.className = 'rot__w vtb__ms';
  ms.setAttribute('aria-hidden', 'true');
  inn.appendChild(ms);
  let widths = [], box = 0, cur = 0;
  const measure = () => {
    widths = words.map((t) => { ms.innerHTML = split(t); return ms.getBoundingClientRect().width; });
    const room = el.clientWidth || Infinity;
    box = Math.min(Math.max(...widths), room);
    inn.style.width = Math.ceil(box) + 'px';
    setBar(cur);
  };
  const setBar = (i) => { if (bar && box) bar.style.transform = 'scaleX(' + Math.min(1, widths[i] / box).toFixed(4) + ')'; };

  w.innerHTML = split(words[0]);
  measure();
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(measure, 150); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);

  const wait = (ms2) => new Promise((r) => setTimeout(r, ms2));
  const step = (n) => Math.min(26, 380 / Math.max(1, n)); // шаг между буквами: длинное слово не тянется вечно
  let busy = false, seen = false, timer = 0;

  async function flip() {
    if (busy) return;
    busy = true;
    const old = words[cur].length;
    w.style.setProperty('--st', step(old) + 'ms');
    w.classList.add('vtb-out');
    await wait(240 + step(old) * (old - 1));
    cur = (cur + 1) % words.length;
    const n = words[cur].length;
    w.classList.remove('vtb-out');
    w.classList.add('vtb-pre');
    w.innerHTML = split(words[cur]);
    w.style.setProperty('--st', step(n) + 'ms');
    void w.offsetWidth; // зафиксировать стартовое положение букв
    w.classList.remove('vtb-pre');
    setBar(cur);
    await wait(340 + step(n) * (n - 1));
    busy = false;
    plan();
  }
  function plan() {
    clearTimeout(timer);
    if (!seen || document.hidden) return;
    timer = setTimeout(flip, cur === 0 ? HOLD0 : HOLD);
  }
  // за экраном и в фоновой вкладке табло стоит
  new IntersectionObserver((es) => { seen = es[0].isIntersecting; if (seen) plan(); else clearTimeout(timer); }).observe(el);
  document.addEventListener('visibilitychange', plan);
}
