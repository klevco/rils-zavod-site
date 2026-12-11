// Чат вместо списка вопросов. Проба «вау» для сайта «Рилс-завода».
// Встроить: import('./vau/chat.js').then((m) => m.init(document.getElementById('voprosy')))
// Вопросы и ответы чат берёт из обычного списка .faq внутри блока (или из data-src="#id"), поэтому тексты совпадают
// с сайтом слово в слово. Список остаётся в HTML: без скрипта он виден как прежняя гармошка, со скриптом прячется.
// Ответы записаны заранее, сервера и нейросети нет: человек нажимает кнопки-вопросы.
// Вид: data-vid="tg" (окно как в Telegram) или "big" (крупный Богдан слева, на телефоне сверху).
import './chat.css';

const PAY = 'https://pay.klevc.com/z/sam?s=sajt';
const BOT = 'https://t.me/agents_7bot?start=rz__sajt-sam';
const HELLO = 'Привет. Спроси про завод, отвечу сразу.';
const MAIN = 6; // сколько вопросов показывать сразу (на телефоне меньше: только те, что входят в окно целиком)

// «спроси ещё» по смыслу: кусок вопроса -> куски вопросов, которые логично задать следом
const NEXT = [
  ['программист', ['сколько времени', 'нужен компьютер', 'сломается']],
  ['технике', ['сколько времени', 'нужен компьютер', 'сломается']],
  ['набирать', ['как у всех', 'под мою нишу', 'сколько времени']],
  ['сколько времени', ['ещё нужно оплачивать', 'моим голосом', 'попадает в instagram']],
  ['нужен компьютер', ['ещё нужно оплачивать', 'как я получу', 'сколько времени']],
  ['ещё нужно оплачивать', ['подписка', 'как оплатить', 'чем «сам»']],
  ['попадает в instagram', ['как у всех', 'делали за меня', 'сколько времени']],
  ['чем «сам»', ['с аватаром', 'делали за меня', 'под мою нишу']],
  ['с аватаром', ['моим голосом', 'чем «сам»', 'ещё нужно оплачивать']],
  ['делали за меня', ['чем «сам»', 'под мою нишу', 'как я получу']],
  ['под мою нишу', ['набирать', 'как у всех', 'чем «сам»']],
  ['как я получу', ['как оплатить', 'подписка', 'нужен компьютер']],
  ['как оплатить', ['подписка', 'как я получу', 'ещё нужно оплачивать']],
  ['подписка', ['ещё нужно оплачивать', 'как я получу', 'сломается']],
  ['сломается', ['сколько времени', 'чем «сам»', 'как я получу']],
  ['как у всех', ['моим голосом', 'набирать', 'под мою нишу']],
  ['моим голосом', ['с аватаром', 'как у всех', 'сколько времени']],
];

const ICON = {
  check: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M4.5 10.5l3.5 3.5 7.5-8" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  plus: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M10 4v12M4 10h12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  tick: '<svg viewBox="0 0 24 16" width="18" height="12"><path d="M1.5 8.5l4 4 8-9M9.5 12.5l1 0 8-9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  arrow: '<svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true"><path d="M4 10h12m-5-5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
};

// Длинный ответ бьём на два пузыря по границе предложений, ближайшей к середине. Границу внутри ссылки не трогаем.
function split(html) {
  const plain = html.replace(/<[^>]+>/g, '');
  if (plain.length < 120) return [html];
  const cuts = [];
  let depth = 0;
  for (let i = 0; i < html.length; i++) {
    if (html.startsWith('<a', i)) depth++;
    else if (html.startsWith('</a>', i)) depth--;
    else if (depth === 0 && /[.!?]/.test(html[i]) && html[i + 1] === ' ' && /[А-ЯЁA-Z<«]/.test(html[i + 2] || '')) cuts.push(i + 1);
  }
  if (!cuts.length) return [html];
  const len = (s) => s.replace(/<[^>]+>/g, '').length;
  let best = cuts[0], gap = Infinity;
  for (const c of cuts) {
    const d = Math.abs(len(html.slice(0, c)) - len(html.slice(c)));
    if (d < gap) { gap = d; best = c; }
  }
  const a = html.slice(0, best).trim(), b = html.slice(best).trim();
  return len(a) < 30 || len(b) < 30 ? [html] : [a, b];
}

function read(src) {
  return [...src.querySelectorAll('.q')].map((q, i) => {
    const btn = q.querySelector('button');
    const ask = (btn ? btn.textContent : '').trim();
    const ps = [...q.querySelectorAll('.a p')];
    const parts = ps.flatMap((p) => split(p.innerHTML.trim()));
    return { i, ask, key: ask.toLowerCase(), parts, done: false };
  }).filter((x) => x.ask && x.parts.length);
}

export function init(el) {
  if (!el || el.dataset.vchat) return;
  const src = (el.dataset.src && document.querySelector(el.dataset.src)) || el.querySelector('.faq');
  if (!src) return;
  const QS = read(src);
  if (!QS.length) return;
  el.dataset.vchat = '1';
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const vid = el.dataset.vid === 'big' ? 'big' : 'tg';

  // ссылки покупки и бота берём с самой страницы в момент нажатия: на них уже стоит метка источника (?s=…)
  const live = (re, fall) => {
    const a = [...document.querySelectorAll('a[href]')].find((x) => !x.closest('.vchat') && re.test(x.href));
    return a ? a.href : fall;
  };
  const link = (cls, html, re, fall) => {
    const a = document.createElement('a');
    a.className = cls;
    a.href = live(re, fall);
    a.innerHTML = html;
    a.addEventListener('click', () => { a.href = live(re, fall); });
    return a;
  };

  // ---------- разметка ----------
  const root = document.createElement('div');
  root.className = 'vchat vchat--' + vid;
  root.innerHTML =
    (vid === 'big' ? '<div class="vchat__me" aria-hidden="true"><i class="vchat__halo"></i><img src="/img/bogdan-v-s.webp" srcset="/img/bogdan-v-s.webp 480w, /img/bogdan-v.webp 800w" sizes="(min-width:1024px) 420px, 60vw" width="480" height="666" alt="" loading="lazy" decoding="async"></div>' : '') +
    '<div class="vchat__win">' +
      '<div class="vchat__top">' +
        '<span class="vchat__ava" aria-hidden="true"><i class="vchat__ring"></i><img src="/img/bogdan.webp" width="320" height="320" alt="" loading="lazy" decoding="async"><b class="vchat__dot"></b></span>' +
        '<span class="vchat__who"><b>Богдан</b><small class="vchat__st">автор завода</small></span>' +
      '</div>' +
      '<div class="vchat__log" role="log" aria-live="polite" aria-label="Ответы на вопросы о заводе" tabindex="0"></div>' +
    '</div>';
  if (el.contains(src)) src.before(root); else el.appendChild(root);
  el.classList.add('vchat-on');
  const win = root.querySelector('.vchat__win');
  const log = root.querySelector('.vchat__log');
  const st = root.querySelector('.vchat__st');

  // окно растёт вместе с лентой до постоянной высоты и обратно не сжимается (кнопки-вопросы уходят, высота стоит)
  let minH = 0;
  const grow = () => {
    const h = win.offsetHeight;
    if (h > minH) { minH = h; win.style.minHeight = h + 'px'; }
    win.classList.toggle('is-full', log.scrollHeight > log.clientHeight + 1);
  };

  // ---------- лента ----------
  let kb = null, answered = 0, ctaShown = false, busy = false, lastMe = null;

  // лента крутится только внутри окна: страницу не двигаем никогда
  // место узла внутри ленты (кнопки сидят в блоке с анимацией, у него своя точка отсчёта)
  const oy = (n) => { let y = 0; while (n && n !== log) { y += n.offsetTop; n = n.offsetParent; } return y; };
  const target = (node) => Math.max(0, Math.min(oy(node) - 16, log.scrollHeight - log.clientHeight));
  // snap: нижний край окна не режет кнопку-вопрос пополам, такая кнопка уходит под край целиком
  const scrollTo = (node, snap) => {
    let top = target(node);
    if (snap) {
      const edge = top + log.clientHeight - 22;
      const cut = [...log.querySelectorAll('.vchat__kb .vchat__c')].find((c) => oy(c) < edge && oy(c) + c.offsetHeight > edge);
      if (cut) top = Math.max(0, top - (edge - oy(cut)) - 4);
    }
    if (reduce) log.scrollTop = top;
    else log.scrollTo({ top, behavior: 'smooth' });
  };

  const msg = (who, html) => {
    const d = document.createElement('div');
    d.className = 'vchat__m vchat__m--' + who + (reduce ? '' : ' is-new');
    d.innerHTML = html;
    log.appendChild(d);
    grow();
    return d;
  };

  const typing = (on) => {
    root.classList.toggle('is-typing', on);
    st.textContent = on ? 'печатает…' : 'автор завода';
  };

  // пауза «печатает»: min(1400, 400 + длина × 9) мс
  const pause = (html) => (reduce ? 0 : Math.min(1400, 400 + html.replace(/<[^>]+>/g, '').length * 9));

  // очередь шагов: вне экрана стоит и ждёт
  let visible = false, wake = null;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const seen = () => (visible ? Promise.resolve() : new Promise((r) => { wake = r; }));

  async function say(parts, anchor) {
    for (let k = 0; k < parts.length; k++) {
      await seen();
      const dots = reduce ? null : msg('bo', '<span class="vchat__dots" aria-hidden="true"><i></i><i></i><i></i></span>');
      if (dots) dots.classList.add('vchat__m--dots');
      typing(true);
      if (dots) scrollTo(anchor || dots);
      await sleep(k ? pause(parts[k]) * 0.6 : pause(parts[k]));
      await seen();
      if (dots) dots.remove();
      const m = msg('bo', parts[k]);
      if (!anchor) anchor = m;
      typing(false);
      scrollTo(anchor);
    }
    return anchor;
  }

  const dropKb = (now) => {
    if (!kb) return;
    const old = kb;
    kb = null;
    if (reduce || now) { old.remove(); return; }
    old.classList.add('is-gone');
    setTimeout(() => old.remove(), 260);
  };

  const chip = (q) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'vchat__c' + (q.done ? ' is-done' : '');
    b.innerHTML = (q.done ? ICON.check : '') + '<span></span>';
    b.lastChild.textContent = q.ask;
    b.addEventListener('click', (e) => ask(q, e.detail === 0));
    return b;
  };

  // клавиатура под последним ответом: mode 'start' (главные), 'next' (по смыслу), 'all' (все)
  function keyboard(mode, last, focus) {
    dropKb(true);
    const box = document.createElement('div');
    box.className = 'vchat__kb' + (reduce ? '' : ' is-new');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Выбери вопрос');
    const open = QS.filter((q) => !q.done), shut = QS.filter((q) => q.done);
    let list = [], more = false;
    if (mode === 'start') {
      list = open.slice(0, MAIN);
      more = open.length > MAIN;
    } else if (mode === 'next') {
      const rel = (NEXT.find(([k]) => last.key.includes(k)) || [0, []])[1];
      rel.forEach((k) => {
        const q = QS.find((x) => x.key.includes(k));
        if (q && !q.done && !list.includes(q) && list.length < 3) list.push(q);
      });
      for (const q of open) { if (list.length >= 2) break; if (!list.includes(q)) list.push(q); }
      more = open.length > list.length || shut.length > 0;
    } else {
      list = open.concat(shut); // заданные с галочкой уходят в конец
    }
    list.forEach((q) => box.appendChild(chip(q)));
    let moreBtn = null;
    const addMore = () => {
      const m = document.createElement('button');
      m.type = 'button';
      m.className = 'vchat__c vchat__c--more';
      m.innerHTML = ICON.plus + '<span>' + (mode === 'start' ? 'Ещё вопросы' : 'Все вопросы') + '</span>';
      m.addEventListener('click', (e) => keyboard('all', last, e.detail === 0));
      box.appendChild(m);
      moreBtn = m;
    };
    if (more) addMore();
    if (mode !== 'next') box.appendChild(link('vchat__c vchat__c--bot', '<span>Другой вопрос: спросить в боте</span>' + ICON.arrow, /t\.me\/agents_7bot\?start=rz__[A-Za-z0-9]+-sam$/, BOT));
    log.appendChild(box);
    kb = box;
    grow();
    if (mode === 'all') { scrollTo(box, true); }
    else {
      // в окне только кнопки, которые входят целиком: лишние вопросы уходят в «Ещё вопросы»
      const top = lastMe ? target(lastMe) : log.scrollTop;
      const bottom = () => top + log.clientHeight - 22;
      let qs = [...box.querySelectorAll('.vchat__c:not(.vchat__c--more):not(.vchat__c--bot)')];
      while (qs.length > 1 && oy(box) + box.offsetHeight > bottom()) {
        qs.pop().remove();
        if (!moreBtn) { addMore(); const b = box.querySelector('.vchat__c--bot'); if (b) box.appendChild(b); }
        qs = [...box.querySelectorAll('.vchat__c:not(.vchat__c--more):not(.vchat__c--bot)')];
      }
      win.classList.toggle('is-full', log.scrollHeight > log.clientHeight + 1);
    }
    if (focus) { const f = box.querySelector('button'); if (f) f.focus({ preventScroll: true }); }
  }

  async function ask(q, byKey) {
    if (busy) return;
    busy = true;
    dropKb();
    const me = msg('me', '<span></span><i class="vchat__tick" aria-hidden="true">' + ICON.tick + '</i>');
    me.firstChild.textContent = q.ask;
    lastMe = me;
    scrollTo(me);
    q.done = true;
    QS.push(...QS.splice(QS.indexOf(q), 1)); // заданный уходит в конец
    if (!reduce) await sleep(260);
    me.classList.add('is-read'); // две галочки: прочитано
    await say(q.parts, me);
    answered++;
    if (answered === 2 && !ctaShown) {
      ctaShown = true;
      await seen();
      const row = document.createElement('div');
      row.className = 'vchat__buy' + (reduce ? '' : ' is-new');
      row.appendChild(link('vchat__pay', '<span>Забрать завод за 4&nbsp;900&nbsp;₽</span>' + ICON.arrow, /pay\.klevc\.com\/z\/sam\?s=/, PAY));
      log.appendChild(row);
      grow();
    }
    keyboard('next', q, byKey);
    scrollTo(me, true);
    busy = false;
  }

  // приветствие стоит в окне сразу, без ожидания и без пустого тёмного окна
  const hi = msg('bo', HELLO);
  hi.classList.remove('is-new');

  async function start() {
    if (!reduce) await sleep(650);
    // чат сам задаёт главный страх и отвечает: сразу видно, как он работает
    const q0 = QS[0];
    await ask(q0);
    lastMe = log.querySelector('.vchat__m--me');
    keyboard('start', q0);
    scrollTo(lastMe, true);
  }

  let started = false;
  const io = new IntersectionObserver((es) => {
    es.forEach((e) => {
      visible = e.isIntersecting;
      root.classList.toggle('is-off', !visible);
      if (visible && wake) { const w = wake; wake = null; w(); }
      if (visible && !started) { started = true; start(); }
    });
  }, { threshold: 0.35 });
  io.observe(root);
}
