// Рилс-завод: поведение страницы. Без внешних библиотек.
// Движение сцен живёт в CSS: скрипт только включает его, когда сцена на экране, и ведёт ролики.

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- источник в ссылках покупки и отсчёт с подарком ----------
   Открыли страницу как /?s=kanal: во всех кнопках на бота и на страницу оплаты слово sajt в метке меняется на kanal
   (rz__sajt-sam -> rz__kanal-sam, v__scenarij__sajt -> v__scenarij__kanal, ?s=sajt -> ?s=kanal). Нет s: источник берём
   из utm_source, нет и его: из utm_campaign. Из метки остаются латиница и цифры (yt-shorts -> ytshorts), не длиннее
   15 знаков, чтобы влезла буква p; пусто: смотрим следующую, все пусты: sajt. Источник помнится 30 дней (rz_s в памяти
   браузера); новая метка в адресе заменяет старую. Та же логика в короткой копии на странице условий.
   Отсчёт с подарком: 12 часов с первого захода. Момент первого захода лежит в памяти браузера (rz_gift), ставит его
   строка в <head>; заново он не ставится. Пока отсчёт идёт, к источнику в кнопках покупки добавляется буква p
   (sajt -> sajtp, kanal -> kanalp): по ней потом находим тех, кому обещан подарок. Ссылка на бесплатный сценарий
   букву не получает. Срок вышел: строка пропадает, ссылки прежние. Память браузера закрыта: отсчёта нет вовсе. */
(function source() {
  const ok = (v) => /^[A-Za-z0-9]{1,16}$/.test(v);
  const clean = (v) => (v || '').replace(/[^A-Za-z0-9]/g, '').slice(0, 15);
  const D30 = 2592e6;
  let s = '';
  const p = new URLSearchParams(location.search);
  const q = clean(p.get('s')) || clean(p.get('utm_source')) || clean(p.get('utm_campaign'));
  try {
    if (q) { s = q; localStorage.setItem('rz_s', JSON.stringify({ v: s, t: Date.now() })); }
    else {
      const m = JSON.parse(localStorage.getItem('rz_s') || 'null');
      if (m && ok(m.v) && Date.now() - m.t < D30 && Date.now() >= m.t) s = m.v; else localStorage.removeItem('rz_s');
    }
  } catch (e) { s = q; /* память закрыта: метка живёт до перехода */ }
  if (!ok(s)) s = 'sajt';
  const bot = $$('a[href*="t.me/agents_7bot?start="]'), pay = $$('a[href*="pay.klevc.com/z/"]');
  const raw = new Map([...bot, ...pay].map((a) => [a, a.getAttribute('href')]));
  const mark = (gift) => {
    const m = s + (gift && s.length < 16 ? 'p' : ''); // метка длиннее 16 знаков ботом не читается
    bot.forEach((a) => { a.href = raw.get(a).replace('rz__sajt-', 'rz__' + m + '-').replace('v__scenarij__sajt', 'v__scenarij__' + s); });
    pay.forEach((a) => { a.href = raw.get(a).replace(/([?&]s=)sajt$/, '$1' + m); });
  };
  // страница условий получает ту же метку: её кнопка ведёт туда же с тем же источником
  if (s !== 'sajt') $$('a[href$="usloviya/"]').forEach((a) => { a.href = a.getAttribute('href') + '?s=' + s; });

  const root = document.documentElement, outs = $$('.gift__t'), H12 = 432e5;
  let t0 = 0;
  try {
    t0 = +localStorage.getItem('rz_gift') || 0;
    // первый заход: момент поставила строка в <head> на этой же загрузке. На медленной связи до этого места проходит
    // секунда-две, и отсчёт начинался бы с 11:59:58. Ставим момент заново, когда строку видно: она начинается с 12:00:00.
    if (t0 && t0 > performance.timeOrigin - 100 && root.classList.contains('gift-on')) { t0 = Date.now(); localStorage.setItem('rz_gift', t0); }
  } catch (e) { /* память закрыта: отсчёта нет */ }
  const left = () => t0 + H12 - Date.now();
  if (!root.classList.contains('gift-on') || !t0 || left() <= 0 || left() > H12 || !outs.length) {
    root.classList.remove('gift-on');
    mark(false);
    return;
  }
  const two = (n) => String(n).padStart(2, '0');
  let was = '', id = 0;
  const tick = () => {
    const ms = left();
    if (ms <= 0) { // срок вышел при открытой странице: строка гаснет, место остаётся до перезагрузки
      clearInterval(id);
      root.classList.remove('gift-run');
      mark(false);
      return;
    }
    const n = Math.ceil(ms / 1000), txt = two(Math.floor(n / 3600)) + ':' + two(Math.floor(n / 60) % 60) + ':' + two(n % 60);
    if (txt === was) return;
    was = txt;
    outs.forEach((el) => { el.textContent = txt; });
  };
  mark(true);
  tick();
  root.classList.add('gift-run');
  id = setInterval(tick, 250);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
})();

/* ---------- один звучащий ролик на странице ---------- */
const mutes = new Set();
const muteOthers = (me) => mutes.forEach((fn) => fn !== me && fn());
const bus = {}; // общий плеер кнопок «Послушать»: по нему идут слова и слои в блоке «Сборка»

/* ---------- 1. показ первого экрана ----------
   Один телефон, под ним лента карточек. Пока человек ничего не трогал, немые отрывки сменяются сами
   раз в 5,2 секунды, пока телефон на экране. После первого касания карточки или
   кнопки звука ролик идёт целиком, потом следующий. Звук: одна кнопка, правил выбора она не меняет. */
(function show() {
  const box = $('#show');
  if (!box) return;
  const cards = $$('.strip__c', box), strip = $('#strip'), ph = $('.demo__ph', box), scr = $('.phone__screen', ph);
  const img = $('#show-img'), tag = $('#show-tag'), btn = $('#show-snd');
  const n = cards.length;
  let cur = 0, user = false, sound = false, visible = true, started = false, touched = false;

  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
  v.disablePictureInPicture = true;
  scr.appendChild(v);
  // снимок последнего кадра: держит экран, пока новый ролик грузится, потом растворяется
  const fr = document.createElement('canvas');
  fr.className = 'show-fr'; fr.setAttribute('aria-hidden', 'true');
  scr.appendChild(fr);
  let pend = false, fallT = 0;
  const warm = new Set();
  const settle = () => {
    if (!pend) return;
    pend = false; clearTimeout(fallT);
    text(cur);
    ph.classList.add('is-playing');
    fr.classList.remove('on');
    if (!reduce) { ph.classList.remove('is-drop'); void ph.offsetWidth; ph.classList.add('is-drop'); }
    // следующий немой отрывок подтягиваем заранее, чтобы смена шла без ожидания
    const nx = cards[(cur + 1) % n].dataset.p;
    if (!user && !warm.has(nx) && window.fetch) { warm.add(nx); fetch(nx).catch(() => {}); }
  };
  v.addEventListener('playing', () => {
    if (!pend) { ph.classList.add('is-playing'); return; }
    if (v.requestVideoFrameCallback) v.requestVideoFrameCallback(() => settle());
    else setTimeout(settle, 60);
  });
  const text = (i) => {
    const c = cards[i];
    // одна строка в углу: число просмотров; у ролика без числа только ниша, у своих роликов без числа плашки нет
    const who = c.dataset.who === 'Мой блог' ? '' : c.dataset.who;
    tag.hidden = !c.dataset.num && !who;
    tag.firstElementChild.textContent = c.dataset.num || who;
    tag.lastElementChild.textContent = c.dataset.num ? ' просмотров' : '';
    if (!reduce && tag.animate) tag.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease-out' });
  };
  // застывший кадр: есть только у ролика, который уже шёл
  const freeze = () => {
    if (fr.classList.contains('on')) return true; // прошлая смена ещё не закончилась: снимок уже на экране
    if (!ph.classList.contains('is-playing') || v.readyState < 2 || !v.videoWidth) return false;
    try {
      fr.width = v.videoWidth; fr.height = v.videoHeight;
      fr.getContext('2d').drawImage(v, 0, 0, fr.width, fr.height);
    } catch (e) { return false; }
    fr.classList.add('on');
    return true;
  };

  const center = (c) => {
    if (touched && !user) return; // человек листает ленту сам: не выдёргиваем её из-под пальца
    if (strip.scrollWidth <= strip.clientWidth) return;
    strip.scrollTo({ left: c.offsetLeft - (strip.clientWidth - c.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
  };
  function load(i) {
    cur = i;
    const c = cards[i];
    cards.forEach((x, k) => { x.classList.toggle('is-on', k === i); x.setAttribute('aria-pressed', String(k === i)); });
    center(c);
    const go = started && !(reduce && !user);
    const held = go && freeze();
    img.src = c.dataset.img;
    img.alt = 'Ролик «' + c.dataset.ttl + '»';
    // у ролика без звуковой дорожки (data-mute на карточке) кнопки звука нет
    btn.hidden = 'mute' in c.dataset;
    if (!held) { ph.classList.remove('is-playing'); text(i); }
    if (!go) return;
    pend = held;
    clearTimeout(fallT);
    // сеть не дала ролик за 5 секунд: снимок уходит, под ним обложка нового ролика
    if (held) fallT = setTimeout(() => { if (!pend) return; pend = false; ph.classList.remove('is-playing'); fr.classList.remove('on'); text(cur); }, 5000);
    v.loop = !user; v.muted = !sound;
    v.src = user ? c.dataset.full : c.dataset.p;
    if (visible && !document.hidden) play();
  }
  // звук без жеста браузер может не дать: тогда ролик идёт дальше без звука
  const play = () => v.play().catch(() => { if (!v.muted) { ui(false); v.muted = true; v.play().catch(() => {}); } });
  const ui = (on) => {
    sound = on;
    btn.setAttribute('aria-pressed', String(on));
    btn.lastElementChild.textContent = on ? 'Выключить звук' : 'Включить звук';
    ph.classList.toggle('is-sound', on);
  };
  // нажали карточку, а телефон с роликом ушёл вверх за экран: подводим страницу, чтобы телефон и лента были видны вместе
  const reveal = () => {
    const p = ph.getBoundingClientRect(), s = strip.getBoundingClientRect();
    if (p.top >= 8) return;
    const bar = $('#bar'), free = innerHeight - (bar && bar.classList.contains('show') ? bar.offsetHeight + 20 : 0);
    const h = (s.top >= p.bottom - 1 ? s.bottom : p.bottom) - p.top;
    const gap = Math.max(10, Math.min(28, (free - h) / 2));
    window.scrollTo({ top: Math.max(0, scrollY + p.top - gap), behavior: reduce ? 'auto' : 'smooth' });
  };
  const takeOver = () => { user = true; started = true; box.classList.add('demo--user'); };

  setInterval(() => { if (!user && started && visible && !document.hidden) load((cur + 1) % n); }, 5200);
  v.addEventListener('ended', () => { if (user) load((cur + 1) % n); });

  strip.addEventListener('click', (e) => {
    const c = e.target.closest('.strip__c');
    if (!c) return;
    takeOver();
    // ролик выбрали нажатием: он идёт целиком и со звуком, остальные плееры молчат
    if (!sound) ui(true);
    muteOthers(muteMe);
    load(cards.indexOf(c));
    reveal();
  });
  ['pointerdown', 'wheel', 'touchstart'].forEach((t) => strip.addEventListener(t, () => { touched = true; }, { passive: true }));

  function setSound(on) {
    ui(on);
    if (on) {
      muteOthers(muteMe);
      if (!user) { takeOver(); load(cur); return; } // первый раз: тот же ролик с начала и целиком
      v.muted = false;
      if (v.paused && visible) play();
    } else v.muted = true;
  }
  const muteMe = () => sound && setSound(false);
  mutes.add(muteMe);
  btn.addEventListener('click', () => setSound(!sound));
  $('.phone', ph).addEventListener('click', () => { if (!btn.hidden) setSound(!sound); });

  // вне экрана показ стоит и молчит
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      box.classList.toggle('away', !visible);
      if (!visible) { if (sound) setSound(false); v.pause(); }
      else if (started && v.getAttribute('src') && !(reduce && !user)) play();
    }, { threshold: 0.12 }).observe(ph);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) v.pause();
    else if (visible && started && v.getAttribute('src') && !(reduce && !user)) play();
  });

  // видео только после первого кадра страницы
  const begin = () => { if (started) return; started = true; load(cur); };
  if (document.readyState === 'complete') setTimeout(begin, 300);
  else addEventListener('load', () => setTimeout(begin, 300), { once: true });
})();

/* ---------- мини-плееры в карточках ---------- */
$$('.vp').forEach((vp) => {
  const scr = $('.phone__screen', vp);
  let vid = null, snd = false, inView = false;
  const ensure = () => {
    if (vid) return vid;
    vid = document.createElement('video');
    vid.muted = true; vid.loop = true; vid.playsInline = true; vid.preload = 'none';
    vid.setAttribute('playsinline', ''); vid.setAttribute('muted', ''); vid.setAttribute('aria-hidden', 'true');
    vid.tabIndex = -1; vid.disablePictureInPicture = true;
    vid.addEventListener('playing', () => vp.classList.add('is-playing'));
    vid.addEventListener('ended', () => mute());
    scr.appendChild(vid);
    return vid;
  };
  const mute = () => {
    if (!snd) return;
    snd = false;
    vp.classList.remove('is-sound');
    vp.setAttribute('aria-pressed', 'false');
    vid.muted = true; vid.loop = true;
    if (reduce || !inView) { vid.pause(); if (reduce) vp.classList.remove('is-playing'); }
    else vid.play().catch(() => {});
  };
  mutes.add(mute);
  vp.setAttribute('aria-pressed', 'false');
  vp.addEventListener('click', () => {
    if (snd) return mute();
    muteOthers(mute);
    ensure();
    snd = true;
    vp.classList.add('is-sound');
    vp.setAttribute('aria-pressed', 'true');
    vid.loop = false; vid.src = vp.dataset.full; vid.muted = false;
    vid.play().catch(() => {});
  });
  new IntersectionObserver(([e]) => {
    inView = e.isIntersecting;
    if (!inView) { if (snd) mute(); if (vid) vid.pause(); return; }
    if (reduce) return;
    ensure();
    if (!vid.getAttribute('src')) vid.src = vp.dataset.p;
    vid.play().catch(() => {});
  }, { threshold: 0.6 }).observe(vp);
});

/* ---------- сцены: играют, пока на экране ---------- */
function type(el) {
  if (reduce || el._typing) return;
  const text = el._text || (el._text = el.textContent);
  el.style.minHeight = el.offsetHeight + 'px';
  el._typing = true;
  el.textContent = '';
  el.classList.add('typing');
  let i = 0;
  const id = setInterval(() => {
    i++;
    el.textContent = text.slice(0, i);
    if (i >= text.length) {
      clearInterval(id);
      el._typing = false;
      setTimeout(() => el.classList.remove('typing'), 1400);
    }
  }, 32);
}
(function scenes() {
  const els = $$('[data-s]');
  if (!('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('live')); return; }
  const io = new IntersectionObserver((list) => {
    list.forEach((e) => {
      e.target.classList.toggle('live', e.isIntersecting);
      if (!e.isIntersecting) return;
      const t = $('[data-type]', e.target);
      if (t) type(t);
    });
  }, { threshold: 0.3 });
  els.forEach((el) => io.observe(el));
})();

/* ---------- «Послушать»: голос ролика и звуки завода, только по нажатию ---------- */
(function hear() {
  const btns = $$('.hear');
  if (!btns.length) return;
  const a = new Audio();
  a.preload = 'none';
  bus.audio = a;
  let cur = null;
  const scope = (b) => b.closest('.v-voice') || (b.classList.contains('hear--t') && $('#asm'));
  const label = (b, on) => { const s = (b.classList.contains('hear--v') || b.classList.contains('hear--t')) && $('span', b); if (s) s.textContent = on ? 'Стоп' : 'Послушать'; };
  const stop = () => {
    if (!cur) return;
    a.pause();
    cur.classList.remove('is-on');
    cur.setAttribute('aria-pressed', 'false');
    label(cur, false);
    const w = scope(cur);
    if (w) w.classList.remove('is-play');
    cur = null;
  };
  mutes.add(stop);
  a.addEventListener('ended', stop);
  btns.forEach((b) => {
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => {
      if (cur === b) return stop();
      stop();
      muteOthers(stop);
      cur = b;
      a.src = b.dataset.a;
      a.play().catch(() => {});
      b.classList.add('is-on');
      b.setAttribute('aria-pressed', 'true');
      label(b, true);
      const w = scope(b);
      if (w) { void w.offsetWidth; w.classList.add('is-play'); }
    });
  });
})();

/* ---------- сборка ролика: шесть шагов ----------
   Телефон закреплён обычным sticky, страница листается как обычно: прокрутка не перехватывается.
   Состояние идёт за прокруткой: у каждого шага есть доля от 0 до 1 (насколько он уже вошёл), она
   считается из положения его карточки и сглаживается по кадрам, поэтому колесо с шагом, тачпад и палец
   дают одинаково ровный ход. Слои телефона лежат стопкой и проявляются поверх друг друга: экран между
   шагами не темнеет. Ролик следующего шага подгружается заранее. Меняются только opacity и transform.
   Аватар, стена, графика и титры это слои одного и того же отрезка ролика, собранные в один ролик-сетку:
   каждый слой рисуется из своей трети кадра, поэтому слои совпадают кадр в кадр и человек не прыгает.
   Стена берётся из готового кадра (его нижняя часть), поэтому она сразу во всю ширину.
   Графика прорисовывается сверху вниз, титры проявляются следом: оба по прокрутке внутри пятого шага.
   Без скрипта блок остаётся списком шагов. */
(function make() {
  const mk = $('#mk');
  if (!mk || !('IntersectionObserver' in window)) return;
  const sticky = window.CSS && CSS.supports && (CSS.supports('position', 'sticky') || CSS.supports('position', '-webkit-sticky'));
  if (!sticky) return;
  mk.classList.add('mk--on');
  const big = matchMedia('(min-width:1024px)');
  const steps = $$('.mk__step', mk), wins = $$('.mk__wins li', mk);
  // слой: шаг входа k, доля пятого шага r (для графики и титров), прозрачный ли он (clear), прорисовка сверху (wipe)
  const lays = $$('.ml', mk).map((el) => {
    const r = el.dataset.part ? el.dataset.part.split(',').map(Number) : null;
    const c = $('canvas', el);
    return { el, k: +el.dataset.in, r, c, x: c && c.getContext('2d'), q: +el.dataset.q || 0, clear: 'clear' in el.dataset || el.classList.contains('ml--wall'), wipe: el.classList.contains('ml--gfx'), txt: el.matches('.ml--topic,.ml--doc'), p: 0, out: 0, cov: false, soon: false, vis: false, ok: false };
  });
  // за слоем с текстом (тема, сценарий) идёт следующий непрозрачный слой; они не накладываются друг на друга
  lays.forEach((l) => { if (l.txt) l.nx = lays.find((u) => u.k > l.k && !u.clear) || null; });
  const src = $('.mk__src', mk);
  const txt = $('.ml__txt', mk), wave = $('.ml__wave', mk), tag = $('.mk__tag', mk), cnt = $('.ml__cnt b', mk);
  const N = steps.length;
  // A и F: куда прокрутка привела сейчас; a и f: что показано (догоняет по кадрам). Счёт шагов с единицы.
  const A = new Array(N + 2).fill(0), a = new Array(N + 2).fill(0), F = new Array(N + 2).fill(0), f = new Array(N + 2).fill(0);
  A[1] = a[1] = 1;
  let n = 0, seen = false, raf = 0, last = 0, dirty = true;
  const lim = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const ramp = (x, r) => lim((x - r[0]) / (r[1] - r[0]));

  const measure = () => {
    const vh = innerHeight, line = vh * (big.matches ? 0.56 : 0.62), w = vh * 0.16;
    const top = steps.map((s) => s.getBoundingClientRect().top);
    for (let i = 2; i <= N; i++) {
      const x = lim((line + w / 2 - top[i - 1]) / w);
      A[i] = reduce ? Math.round(x) : x;
    }
    for (let i = 1; i < N; i++) F[i] = lim((line - top[i - 1] - 34) / Math.max(1, top[i] - top[i - 1] - 34));
  };
  const paint = () => {
    for (let i = 1; i <= N; i++) {
      const v = a[i], nx = i < N ? a[i + 1] : 0, s = steps[i - 1].style, w = wins[i - 1].style;
      s.opacity = (0.4 + 0.6 * v - 0.38 * nx).toFixed(3);
      if (i < N) s.setProperty('--f', f[i].toFixed(3));
      w.opacity = v.toFixed(3);
      if (!reduce) w.transform = 'translate3d(' + ((v - 1) * 10).toFixed(2) + 'px,0,0)';
    }
    lays.forEach((l) => { l.p = l.r ? Math.min(a[l.k], ramp(f[l.k], l.r)) : a[l.k]; });
    // текст уходит в первой половине перехода (по цели прокрутки, без запаздывания), следующий слой приходит во второй:
    // к моменту, когда шаг становится текущим, прежнего текста уже нет, и двух слоёв друг на друге не бывает
    lays.forEach((l) => {
      l.out = 0;
      if (!l.nx) return;
      const k = l.nx.k;
      l.out = lim(2 * Math.max(a[k], A[k]));
      l.nx.p = Math.min(l.nx.p, lim(2 * a[k] - 1));
    });
    lays.forEach((l, j) => {
      // слой закрыт, если выше лежит непрозрачный слой целиком (у ролика: только когда он уже идёт)
      l.cov = lays.slice(j + 1).some((u) => !u.clear && u.p > 0.996 && (!u.c || u.ok));
      const pr = lays[j - 1];
      l.soon = !!(l.c && pr && pr.p > 0.004 && !pr.cov);
      const st = l.el.style;
      if (l.wipe) { st.opacity = l.p > 0.004 ? '1' : '0'; st.setProperty('--r', l.p.toFixed(3)); }
      else st.opacity = (l.p * (1 - l.out)).toFixed(3);
      const vis = !((l.p < 0.004 && !l.soon) || l.cov || l.out > 0.996);
      if (vis && !l.vis) fresh = true;
      l.vis = vis;
      st.visibility = vis ? 'visible' : 'hidden';
    });
    txt.style.opacity = (1 - 0.45 * a[3]).toFixed(3);
    wave.style.opacity = a[3].toFixed(3);
    tag.style.opacity = a[N].toFixed(3);
  };
  // ролик-сетка: пока виден хоть один слой, он идёт, и на каждом его кадре слои перерисовываются из своих третей
  let on = false, cb = 0, fresh = false;
  const draw = () => {
    fresh = false;
    if (src.readyState < 2) return;
    lays.forEach((l) => {
      if (!l.x || !l.vis) return;
      l.x.drawImage(src, l.q * 540, 0, 540, 960, 0, 0, 540, 960);
      if (!l.ok) { l.ok = true; l.el.classList.add('is-playing'); }
    });
  };
  const vfc = !!src.requestVideoFrameCallback;
  const tick = () => { cb = 0; draw(); if (on) loop(); };
  const loop = () => { if (!cb) cb = vfc ? src.requestVideoFrameCallback(tick) : requestAnimationFrame(tick); };
  ['loadeddata', 'seeked', 'playing'].forEach((e) => src.addEventListener(e, draw));
  const media = () => {
    const want = seen && !reduce && lays.some((l) => l.c && l.vis);
    // шаг 3 уже входит: ролик пора подгрузить, чтобы аватар не вскакивал с задержкой
    if (!reduce && seen && !src.getAttribute('src') && (want || A[3] > 0.01)) { src.preload = 'auto'; src.src = src.dataset.src; }
    if (want !== on) {
      on = want;
      if (on) { src.play().catch(() => {}); loop(); } else src.pause();
    }
    if (fresh) draw();
  };
  // шаг 6: счёт проверок от нуля, пока по ролику идёт полоса
  let ct = 0;
  const count = (go) => {
    cancelAnimationFrame(ct);
    if (!cnt) return;
    if (!go || reduce) { cnt.textContent = '260'; return; }
    const t0 = performance.now();
    const step = (t) => {
      const x = lim((t - t0) / 1500);
      cnt.textContent = String(Math.round(260 * (1 - Math.pow(1 - x, 3))));
      if (x < 1) ct = requestAnimationFrame(step);
    };
    cnt.textContent = '0';
    ct = requestAnimationFrame(step);
  };
  const mark = () => {
    let k = 1;
    for (let i = 2; i <= N; i++) if (A[i] >= 0.5) k = i;
    if (k === n) return;
    n = k;
    mk.dataset.n = k;
    count(k === N && seen);
    steps.forEach((s, i) => { s.classList.toggle('is-now', i + 1 === k); s.classList.toggle('is-done', i + 1 < k); });
  };
  const frame = (t) => {
    raf = 0;
    if (dirty) { measure(); dirty = false; }
    const dt = last ? Math.min(64, t - last) : 16.7, k = reduce ? 1 : 1 - Math.exp(-dt / 110);
    let moving = false;
    for (let i = 1; i <= N; i++) {
      let d = A[i] - a[i];
      if (Math.abs(d) > 0.002) { a[i] += d * k; moving = true; } else a[i] = A[i];
      d = F[i] - f[i];
      if (Math.abs(d) > 0.002) { f[i] += d * k; moving = true; } else f[i] = F[i];
    }
    paint(); media(); mark();
    if (moving && seen) { last = t; raf = requestAnimationFrame(frame); } else last = 0;
  };
  const kick = () => { dirty = true; if (!raf) raf = requestAnimationFrame(frame); };
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    mk.classList.toggle('mk--live', seen);
    if (seen) { addEventListener('scroll', kick, { passive: true }); addEventListener('resize', kick); }
    else { removeEventListener('scroll', kick); removeEventListener('resize', kick); }
    kick();
  }, { rootMargin: '160px 0px' }).observe(mk);
  paint(); mark();
})();

/* ---------- строка «для …» в заголовке: барабан, старое слово уезжает вверх, новое въезжает снизу ----------
   Оба слова едут одновременно и непрозрачными: пустого места между словами нет. Конечное состояние задаёт CSS
   (новое слово стоит на месте без всяких классов), анимаций с заливкой и отмены нет: раньше уехавшее слово
   держалось невидимым заливкой анимации, и браузер мог оставить его невидимым и после смены (слово мигало). */
(function rot() {
  const box = $('#rot'), first = box && $('.rot__w', box), wrap = box && $('.rot__in', box);
  if (!first || reduce) return;
  const words = (box.dataset.w || '').split('|').filter(Boolean).map((w) => 'для ' + w).concat(first.textContent);
  let i = -1, on = true, cur = first;
  const next = () => {
    if (!on || document.hidden) { setTimeout(next, 600); return; }
    i = (i + 1) % words.length;
    const old = cur, nw = document.createElement('span');
    nw.className = 'rot__w is-pre';
    nw.textContent = words[i];
    old.classList.add('is-out');
    wrap.insertBefore(nw, old);
    void nw.offsetWidth;
    nw.classList.remove('is-pre');
    cur = nw;
    setTimeout(() => old.remove(), 450);
    setTimeout(next, i === words.length - 1 ? 4000 : 2000);
  };
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { on = e.isIntersecting; }).observe(box);
  setTimeout(next, 1200);
})();

/* ---------- скрин статистики крупно ---------- */
(function zoom() {
  const d = $('#zoom');
  if (!d || !d.showModal) return;
  const img = $('img', d);
  $$('[data-zoom]').forEach((b) => b.addEventListener('click', () => {
    img.src = b.dataset.zoom;
    img.width = b.dataset.w;
    img.height = b.dataset.h;
    img.alt = ($('img', b) || {}).alt || '';
    d.showModal();
  }));
  d.addEventListener('click', (e) => { if (!e.target.closest('.zoom__in')) d.close(); });
})();

/* ---------- разведчик: запись его работы в окне ----------
   Круг идёт сам по времени: запрос, поиск, разбор хита, твой ролик. От прокрутки зависит только запуск.
   Ниша меняет запрос, строки, итог и разбор. Все числа лежат в разметке (rz-data), замер 4–5 декабря. */
(function scout() {
  const box = $('#rz'), src = $('#rz-data');
  if (!box || !src) return;
  let data;
  try { data = JSON.parse(src.textContent); } catch (e) { return; }
  const chips = $('.rz__chips', box), q = $('.rz__q', box), rows = $('.rz__rows', box), sum = $$('.rz__sum span', box);
  const hit = $$('.rz__hit b', box), dd = $$('.rz__dl dd', box), say = $('.rz__say', box), note = $('.rz__note', box), head = $('.rz__out small', box), vids = $$('.rz__v', box);
  const loud = () => $('.rz__tel .vp.is-sound', box);
  const st = $$('.rz__st button', box), win = $('.rz__win', box), arL = $('.rz__ar--l', box), arR = $('.rz__ar--r', box);
  const sp = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
  const pl = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const own = { note: note.textContent };
  const fill = (k) => {
    const d = data[k];
    q.innerHTML = ('Найди, что набирает ' + d[1]).split(' ').map((w, i) => '<i style="--c:' + i + '">' + esc(w) + '</i>').join(' ');
    rows.innerHTML = d[5].map((r, i) => '<li class="' + (r[1] === 2 ? 'm' : r[1] === 1 ? 'h' : '') + (r[0] === d[6] ? ' pk' : '') + '" style="--w:' + r[2] / 100 + ';--c:' + i + '"><i></i><b>' + sp(r[0]) + '</b></li>').join('');
    sum[0].innerHTML = '<b>' + d[2] + '</b> ' + pl(d[2], 'ролик нашёл', 'ролика нашёл', 'роликов нашёл');
    sum[1].innerHTML = '<b>' + d[3] + '</b> ' + pl(d[3], 'набрал', 'набрали', 'набрали') + ' от 100 000';
    sum[2].innerHTML = '<b>' + d[4] + '</b> больше миллиона';
    hit[0].textContent = sp(d[6]); hit[1].textContent = sp(d[7]);
    dd[0].textContent = d[8]; dd[1].textContent = d[9]; dd[2].textContent = d[10];
    const v = d[12];
    if (loud()) loud().click(); // ролик звучал: выключаем
    box.classList.toggle('rz--nr', v < 0);
    vids.forEach((e) => e.classList.toggle('on', +e.dataset.v === v));
    if (v >= 0) { head.textContent = d[14]; say.textContent = d[13]; note.textContent = own.note; return; }
    head.textContent = 'Твой ролик на этом приёме';
    say.innerHTML = esc(d[11]).replace(/\[([^\]]+)\]/g, '<span class="rz__ph">$1</span>');
    note.textContent = 'Это первая фраза по формуле хита. На жёлтые места завод ставит твою тему и твой опыт.';
  };

  /* круг */
  const live = !reduce && 'IntersectionObserver' in window;
  const dur = [0, 2300, 5300, 6000, 5000];
  let t = 0, on = false, cur = 0;
  const show = (n) => {
    clearTimeout(t);
    cur = n;
    if (box.dataset.k) { delete box.dataset.k; void box.offsetWidth; } // тот же шаг заново: анимации стартуют с нуля
    st.forEach((b, i) => { b.classList.toggle('ok', i < n - 1); b.classList.toggle('now', i === n - 1); b.setAttribute('aria-current', i === n - 1 ? 'step' : 'false'); });
    box.style.setProperty('--d', dur[n] + 'ms');
    box.dataset.k = n;
    t = setTimeout(next, dur[n]);
  };
  const next = () => {
    if (cur === 4 && loud()) { t = setTimeout(next, 600); return; } // ролик слушают: ждём
    show(cur === 4 ? 1 : cur + 1);
  };
  const stop = () => {
    clearTimeout(t); cur = 0;
    delete box.dataset.k;
    st.forEach((b) => { b.classList.add('ok'); b.classList.remove('now'); });
  };
  if (live) {
    stop();
    st.forEach((b, i) => b.addEventListener('click', () => { if (on) show(i + 1); }));
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting === on) return;
      on = e.isIntersecting;
      if (on) show(1); else stop();
    }, { threshold: 0.35 }).observe(win);
  }

  /* ниши: строка над окном, на широком экране со стрелками */
  chips.hidden = false;
  const edge = () => {
    const max = chips.scrollWidth - chips.clientWidth;
    arL.hidden = chips.scrollLeft < 8; arR.hidden = max < 8 || chips.scrollLeft > max - 8;
  };
  chips.addEventListener('scroll', edge, { passive: true });
  window.addEventListener('resize', edge, { passive: true });
  [arL, arR].forEach((a, i) => a.addEventListener('click', () => chips.scrollBy({ left: (i ? 1 : -1) * chips.clientWidth * 0.7, behavior: reduce ? 'auto' : 'smooth' })));
  edge();
  chips.addEventListener('click', (e) => {
    const b = e.target.closest('.rz__c');
    if (!b || b.classList.contains('is-on')) return;
    const k = +b.dataset.k;
    if (!data[k]) return;
    $$('.rz__c', chips).forEach((c) => { const y = c === b; c.classList.toggle('is-on', y); c.setAttribute('aria-pressed', String(y)); });
    fill(k);
    if (live && on) show(1);
    chips.scrollTo({ left: b.offsetLeft - (chips.clientWidth - b.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
  });
})();

/* ---------- 8 способов начать ролик: строка раскрывает пример первой фразы ---------- */
(function hooks() {
  const box = $('#hk');
  if (!box) return;
  box.classList.add('hk--js');
  const items = $$('.hk__i', box);
  box.addEventListener('click', (e) => {
    const b = e.target.closest('.hk__b');
    if (!b) return;
    const li = b.parentNode, open = !li.classList.contains('is-open');
    items.forEach((x) => { const on = x === li && open; x.classList.toggle('is-open', on); $('.hk__b', x).setAttribute('aria-expanded', String(on)); });
  });
})();

/* ---------- шесть стилей: у каждого свои экраны, подписи и ниша ----------
   Карточки и плитки живые: поверх картинки ролик-петля, который начинается с того же кадра. Ролик играет, только пока
   его видно. Пока человек не тронул, стиль меняется сам на стыке петли (только когда блок на экране). */
(function styles() {
  const box = $('#sty');
  if (!box) return;
  const tabs = $$('.sty__t', box), imgs = $$('.sty__f>img', box), caps = $$('.sty__f figcaption', box), view = $('#sty-view');
  const vids = $$('.sty__f>.sty__v', box), tvids = $$('.sty__tw>.sty__v', box);
  const ids = tabs.map((t) => t.dataset.st);
  const motion = !reduce && !(navigator.connection && navigator.connection.saveData);
  const url = (st, k) => imgs[k].getAttribute('src').replace(/sx-[a-z]+-(\d)\.webp/, 'sx-' + st + '-$1.webp');
  const vurl = (st, k) => '/media/sx-' + st + '-' + (k + 1) + '.mp4';
  const ready = {};
  const warm = (st) => ready[st] || (ready[st] = Promise.all(imgs.map((_, k) => new Promise((ok) => { const im = new Image(); im.onload = im.onerror = ok; im.fetchPriority = 'high'; im.src = url(st, k); }))));
  let cur = 0, auto = !reduce, seen = false, timer = 0, token = 0, started = false, played = false;
  // на медленной связи сначала главное: плитки ждут, пока пойдут видимые карточки (или 6 с)
  let gate = false;
  const open = () => { if (gate) return; gate = true; tvids.forEach(sync); };
  const mine = (v) => (v.getAttribute('src') || '').indexOf('sx-' + ids[cur] + '-') > -1;
  // ролик играет, пока его видно и вкладка открыта; проявляется, когда пошёл
  const sync = (v) => {
    const go = motion && seen && v._in && !document.hidden && v.getAttribute('src');
    if (go && v._tile && !gate) return;
    // плитки стартуют лесенкой, чтобы не пустели все разом
    if (go && v._wait) { if (!v._hold) v._hold = setTimeout(() => { v._wait = 0; v._hold = 0; sync(v); }, v._wait); return; }
    if (!go && v._hold) { clearTimeout(v._hold); v._hold = 0; }
    if (go) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
    else if (!v.paused) v.pause();
  };
  tvids.forEach((v, k) => { v._tile = true; v._wait = k * 950; v._hold = 0; });
  const setv = (v, src) => {
    if (!motion || v.getAttribute('src') === src) return sync(v);
    v.classList.remove('on');
    v._last = 0;
    v._run = 0;
    v._ok = false;
    v._al = 0;
    v.playbackRate = 1;
    v.src = src;
    sync(v);
  };
  const next = () => { if (auto && seen && !document.hidden) pick((cur + 1) % ids.length); };
  // сколько секунд стиль играет в самосмене: «Стекло» три петли по 7 с (пудра, шалфей, маркер; весь круг из пяти
  // расцветок 35 с), остальные одну петлю 6 с. Петля начинается с целой карточки, поэтому смена на стыке выходит без скачка.
  const RUN = (st) => (st === 'baza' ? 21 : 6);
  // четыре карточки идут кадр в кадр: общие часы на ролики текущего стиля. Первый пошедший ролик задаёт часы,
  // остальные подстраиваются (и после прокрутки на телефоне); не играет ни один, часы сбрасываются.
  // Разрыв до полсекунды карточка догоняет скоростью (до 15 %), не останавливаясь. Перескок только при большом разрыве,
  // не чаще раза в 4 с и с поправкой на то, сколько длился прошлый: опорные кадры в роликах редкие, перескок
  // на слабом компьютере идёт долго, и частые перескоки догоняли сами себя, карточка стояла (владелец 11.12).
  let clock = 0;
  const align = (v) => {
    const d = v.duration, now = performance.now();
    if (!mine(v) || v.paused || !d) return;
    if (!clock) { clock = now - v.currentTime * 1000; return; }
    if (v.seeking || v.readyState < 3) return;
    const t = ((now - clock) / 1000) % d;
    let e = v.currentTime - t;
    if (e > d / 2) e -= d; else if (e < -d / 2) e += d;
    if (Math.abs(e) > 0.5 && now - (v._al || 0) > 4000) {
      v._al = v._sk = now;
      v.playbackRate = 1;
      v.currentTime = (t + (v._lag || 0.15)) % d;
      return;
    }
    const r = Math.abs(e) < 0.03 ? 1 : 1 - Math.max(-0.15, Math.min(0.15, e * 0.6));
    if (Math.abs(v.playbackRate - r) > 0.005) v.playbackRate = r;
  };
  // запасные часы: пока ролики грузятся, ждём до 20 с; когда пошли, до конца петли с запасом.
  // Обычно смена приходит раньше, по времени самого ролика.
  const left = () => {
    if (!played) return 20;
    const r = Math.max(0, ...vids.map((v) => (v._ok && mine(v) ? v._run : 0)));
    return Math.max(1, RUN(ids[cur]) - r + 2.5);
  };
  const arm = () => { clearTimeout(timer); if (auto && seen && !document.hidden) timer = setTimeout(next, motion ? left() * 1000 : 4000); };
  vids.concat(tvids).forEach((v) => {
    v._in = false;
    v._last = 0;
    v._run = 0;
    v.addEventListener('playing', () => {
      v.classList.add('on');
      if (v._tile) return;
      v._ok = true;
      open();
      align(v);
      if (!played && mine(v)) { played = true; arm(); }
    });
  });
  vids.forEach((v) => v.addEventListener('pause', () => { if (vids.every((x) => x.paused || !mine(x))) clock = 0; }));
  // сколько длился перескок: следующий берёт его с запасом
  vids.forEach((v) => v.addEventListener('seeked', () => { if (v._sk) { v._lag = Math.min(3, (performance.now() - v._sk) / 1000 + 0.05); v._sk = 0; } }));
  vids.forEach((v) => v.addEventListener('timeupdate', () => {
    align(v);
    const t = v.currentTime, d = v.duration || 0;
    const dt = t >= v._last ? t - v._last : t + d - v._last;
    v._last = t;
    if (dt > 0 && dt < 1.5) v._run += dt;
    if (auto && v._run >= RUN(ids[cur]) - 0.12 && mine(v)) next();
  }));
  const pick = (i) => {
    const st = ids[i], my = ++token;
    cur = i;
    played = false;
    clock = 0;
    tabs.forEach((t, k) => { t.classList.toggle('is-on', k === i); t.setAttribute('aria-selected', String(k === i)); });
    // ролик прошлого стиля, который ещё грузится, бросаем: связь нужна новым картинкам
    vids.forEach((v) => {
      const b = v.buffered, d = v.duration;
      if (v.getAttribute('src') && !(d && b.length && b.end(b.length - 1) >= d - 0.25)) {
        v.classList.remove('on'); v.pause(); v.removeAttribute('src'); v.load(); v._ok = false;
      }
    });
    arm();
    warm(st).then(() => {
      if (my !== token) return;
      const cp = (tabs[i].dataset.cap || '').split('|'), nm = $('b', tabs[i]).textContent;
      imgs.forEach((im, k) => { im.src = url(st, k); im.alt = 'Экран в стиле «' + nm + '»: ' + (cp[k] || '').toLowerCase(); if (cp[k] && caps[k]) caps[k].textContent = cp[k]; });
      box.classList.remove('sw'); void box.offsetWidth; box.classList.add('sw');
      vids.forEach((v, k) => setv(v, vurl(st, k)));
      if (auto) warm(ids[(i + 1) % ids.length]);
    });
  };
  const stop = () => { auto = false; clearTimeout(timer); };
  $('.sty__tabs', box).addEventListener('click', (e) => {
    const t = e.target.closest('.sty__t');
    if (!t) return;
    stop();
    pick(tabs.indexOf(t));
  });
  ['pointerdown', 'touchstart', 'wheel'].forEach((t) => view.addEventListener(t, stop, { passive: true }));
  const all = () => vids.concat(tvids).forEach(sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      seen = e.isIntersecting;
      if (seen && !started) {
        started = true;
        if (motion) { vids.forEach((v, k) => setv(v, vurl(ids[cur], k))); tvids.forEach((v) => setv(v, v.dataset.src)); }
        setTimeout(open, 6000);
      }
      if (seen && auto) warm(ids[(cur + 1) % ids.length]);
      all();
      arm();
    }, { threshold: 0.2 }).observe(box);
    // каждый ролик отдельно: на телефоне карточки листаются вбок, играет только видимая.
    // Карточек не видно (плитки выше, на телефоне): плиткам ждать некого.
    const vio = new IntersectionObserver((es) => {
      es.forEach((e) => { e.target._in = e.isIntersecting; sync(e.target); });
      if (seen && !vids.some((x) => x._in)) open();
    }, { threshold: 0.2 });
    vids.concat(tvids).forEach((v) => vio.observe(v));
  }
  document.addEventListener('visibilitychange', () => { all(); arm(); });
})();

/* ---------- «что будет после оплаты»: сцена идёт сама, пока на экране. Первый шаг списка (бот присылает завод) идёт до сцены, подсветка начинается со второго ---------- */
(function setup() {
  const box = $('#setup');
  if (!box || reduce || !('IntersectionObserver' in window)) return;
  const st = $$('.su__st li', box), gl = $$('.guide li', box), qn = $('#su-q'), cn = $('#su-n');
  const off = Math.max(0, gl.length - st.length);
  const dur = [0, 3200, 2000, 2300, 2000, 1900, 1700, 3400];
  let t = 0, raf = 0, on = false;
  const count = (el, from, to, ms, delay) => {
    const t0 = performance.now() + delay;
    const f = (now) => {
      const p = clamp((now - t0) / ms, 0, 1);
      el.textContent = Math.round(from + (to - from) * p);
      if (p < 1 && on) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
  };
  const show = (n) => {
    // кадры 5, 6 и 7 (сценарий, голос, готовый ролик) это один пятый шаг списка
    const k = Math.min(n, 5), end = n === 7;
    box.dataset.k = n;
    st.forEach((s, i) => { s.classList.toggle('ok', i < k - 1 || end); s.classList.toggle('now', i === k - 1 && !end); });
    gl.forEach((g, i) => g.classList.toggle('now', i === k - 1 + off));
    if (n === 1) { qn.textContent = '1'; count(qn, 1, 7, 700, 2100); }
    if (n === 3) { cn.textContent = '0'; count(cn, 0, 20, 1800, 200); }
    t = setTimeout(() => show(end ? 1 : n + 1), dur[n]);
  };
  const stop = () => {
    clearTimeout(t); cancelAnimationFrame(raf);
    delete box.dataset.k;
    st.forEach((s) => { s.classList.add('ok'); s.classList.remove('now'); });
    gl.forEach((g) => g.classList.remove('now'));
    qn.textContent = '1'; cn.textContent = '20';
  };
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting === on) return;
    on = e.isIntersecting;
    if (on) show(1); else stop();
  }, { threshold: 0.4 }).observe($('.su', box));
})();

/* ---------- умения: на телефоне шесть и кнопка «Ещё 8» ---------- */
[['#skills-more', '#skills'], ['#faq-more', '#faq']].forEach(([bs, ls]) => {
  const b = $(bs), l = $(ls);
  if (!b || !l) return;
  b.hidden = false;
  b.addEventListener('click', () => { l.classList.add('open'); b.hidden = true; });
});

/* ---------- вопросы ---------- */
$$('.q button').forEach((b) => {
  b.addEventListener('click', () => {
    const open = b.getAttribute('aria-expanded') !== 'true';
    b.setAttribute('aria-expanded', String(open));
    b.closest('.q').classList.toggle('open', open);
  });
});

/* ---------- липкая полоса ---------- */
(function bar() {
  const bar = $('#bar'), a = $('#hero-cta'), z = $('#final-cta');
  if (!bar || !a || !z || !('IntersectionObserver' in window)) return;
  bar.hidden = false;
  let past = false, end = false;
  const seen = new Set(); // главные кнопки на экране: при них полоса не нужна
  const upd = () => {
    const show = past && !end && seen.size === 0;
    bar.classList.toggle('show', show);
    bar.inert = !show;
  };
  new IntersectionObserver(([e]) => { past = !e.isIntersecting && e.boundingClientRect.top < 0; upd(); }).observe(a);
  new IntersectionObserver(([e]) => { end = e.isIntersecting; upd(); }, { threshold: 0.2 }).observe(z);
  const io = new IntersectionObserver((list) => { list.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target))); upd(); }, { threshold: 0.6 });
  $$('.btn--main').filter((b) => !bar.contains(b) && !a.contains(b) && !z.contains(b)).forEach((b) => io.observe(b));
  upd();
})();
