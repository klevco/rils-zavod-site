// Рилс-завод: поведение страницы. Без внешних библиотек.
// Движение сцен живёт в CSS: скрипт только включает его, когда сцена на экране, и ведёт ролики.

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- источник в ссылках на бота ----------
   Открыли страницу как /?s=kanal: во всех кнопках на бота слово sajt в метке меняется на kanal
   (rz__sajt-sam -> rz__kanal-sam, v__scenarij__sajt -> v__scenarij__kanal). Только латиница и цифры,
   до 16 знаков; иначе остаётся sajt. Источник помнится на время визита. */
(function source() {
  const ok = (v) => /^[A-Za-z0-9]{1,16}$/.test(v);
  let s = '';
  try {
    const q = new URLSearchParams(location.search).get('s') || '';
    if (ok(q)) { s = q; sessionStorage.setItem('rz_s', s); }
    else s = sessionStorage.getItem('rz_s') || '';
  } catch (e) { /* хранилище закрыто: работаем без памяти */ }
  if (!ok(s) || s === 'sajt') return;
  $$('a[href*="t.me/agents_7bot?start="]').forEach((a) => {
    a.href = a.href.replace('rz__sajt-', 'rz__' + s + '-').replace('v__scenarij__sajt', 'v__scenarij__' + s);
  });
  // страница условий получает ту же метку: её кнопка ведёт в бота с тем же источником
  $$('a[href$="usloviya/"]').forEach((a) => { a.href = a.getAttribute('href') + '?s=' + s; });
})();

/* ---------- один звучащий ролик на странице ---------- */
const mutes = new Set();
const muteOthers = (me) => mutes.forEach((fn) => fn !== me && fn());
const bus = {}; // общий плеер кнопок «Послушать»: по нему идут слова и слои в блоке «Сборка»

/* ---------- 1. цех первого экрана ----------
   Жетоны едут по ленте на CSS. Каждый раз, когда жетон первой ленты доезжает до конца,
   из воронки выходит новый готовый ролик, а прежние сдвигаются влево. */
(function plant() {
  const plant = $('#plant'), out = $('#out');
  if (!plant || !out) return;
  const items = $$('.out__i', out);
  const btn = $('#snd'), hop = $('.hop', plant), lane = $('.lane', plant);
  const n = items.length;
  let head = 0, next = 3 % n, visible = true, started = false, sound = null;

  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
  v.disablePictureInPicture = true;

  const setK = (el, k) => { el.dataset.k = k; el.style.setProperty('--k', k); };
  const clear = () => items.forEach((i) => i.classList.remove('is-playing'));

  // немой отрывок в телефоне el
  function show(el) {
    clear();
    v.pause();
    $('.phone__screen', el).appendChild(v);
    if (reduce || !started) return;
    v.muted = true; v.loop = true;
    v.src = el.dataset.p;
    if (visible && !document.hidden) v.play().catch(() => {});
  }
  v.addEventListener('playing', () => { const el = v.closest('.out__i'); if (el) el.classList.add('is-playing'); });
  v.addEventListener('ended', () => sound && setSound(null));

  function step() {
    if (sound || !visible || document.hidden) return;
    items.forEach((el) => { const k = +el.dataset.k; if (k >= 0) setK(el, k >= 3 ? -1 : k + 1); });
    const el = items[next];
    setK(el, -1);
    void el.offsetWidth; // новый ролик стартует из воронки
    setK(el, 0);
    head = next; next = (next + 1) % n;
    if (hop) { hop.classList.remove('drop'); void hop.offsetWidth; hop.classList.add('drop'); }
    show(el);
  }
  plant.addEventListener('animationiteration', (e) => {
    if (e.animationName === 'tk-run' && e.target.parentNode === lane) step();
  });

  function setSound(el) {
    if (sound) sound.classList.remove('is-sound');
    sound = el;
    btn.setAttribute('aria-pressed', String(!!el));
    btn.setAttribute('aria-label', el ? 'Выключить звук ролика' : 'Включить звук ролика');
    plant.classList.toggle('hold', !!el); // пока ролик звучит, лента стоит
    if (el) {
      muteOthers(muteMe);
      started = true;
      clear();
      $('.phone__screen', el).appendChild(v);
      el.classList.add('is-sound');
      v.loop = false; v.src = el.dataset.full; v.muted = false;
      v.play().catch(() => {});
    } else {
      v.muted = true;
      show(items[head]);
    }
  }
  const muteMe = () => sound && setSound(null);
  mutes.add(muteMe);

  out.addEventListener('click', (e) => {
    const el = e.target.closest('.out__i');
    if (!el || +el.dataset.k < 0 || +el.dataset.k > 2) return;
    setSound(sound === el ? null : el);
  });
  btn.addEventListener('click', () => setSound(sound ? null : items[head]));

  // вне экрана цех и ролик стоят
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      plant.classList.toggle('away', !visible);
      if (!visible) { if (sound) setSound(null); v.pause(); }
      else if (!reduce && started && v.getAttribute('src')) v.play().catch(() => {});
    }, { threshold: 0.12 }).observe(plant);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) v.pause();
    else if (visible && !reduce && started && v.getAttribute('src')) v.play().catch(() => {});
  });

  // видео только после первого кадра страницы
  const begin = () => { if (started) return; started = true; if (!sound) show(items[head]); };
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

/* ---------- 4. сборка ролика по слоям ----------
   Телефон закреплён обычным sticky, страница листается как обычно: колесо не перехватывается.
   Скрипт только смотрит, какой этап дошёл до линии, и открывает его слой шторкой.
   Без движения и без sticky блок остаётся списком этапов с кадрами. */
(function assembly() {
  const asm = $('#asm');
  if (!asm) return;
  const sticky = window.CSS && CSS.supports && (CSS.supports('position', 'sticky') || CSS.supports('position', '-webkit-sticky'));
  if (reduce || !sticky || !('IntersectionObserver' in window)) return;
  asm.classList.add('asm--on');
  const big = matchMedia('(min-width:1024px)');
  const steps = $$('.asm__step', asm), layers = $$('.ly', asm), sheets = $$('.sheet', asm), dots = $$('.asm__rail li', asm);
  const stage = $('.asm__stage', asm), FADE = 120;
  const scene = $('.asm__scene', asm), ph = $('.asm__ph', asm), btn = $('.asm__snd', asm), scan = $('.asm__scan', asm);
  const ins = layers.map((l) => +l.dataset.in);
  const clear = layers.map((l) => l.hasAttribute('data-clear')); // прозрачный слой: под ним виден предыдущий
  const vids = layers.map((l) => $('video', l));
  const full = vids[vids.length - 1];
  const LAST = steps.length;
  let n = 0, near = false, seen = false, q = 0, snd = false, timer = 0, timer2 = 0, cur = null;

  // голос: слова и волна идут по настоящему времени. Нажали «Послушать»: по звуку, иначе по своим часам
  const words = $$('.asm__txt span', asm).map((e) => ({ e, t: +e.dataset.t })), voice = $('.ly--voice', asm);
  const D = 5.567, LOOP = 6.7;
  let kt0 = 0, kq = 0, kw = -2;
  const kar = () => {
    kq = 0;
    if (n !== 4 || !seen) return;
    const t = asm.classList.contains('is-play') ? bus.audio.currentTime : ((performance.now() - kt0) / 1000) % LOOP;
    let w = -1;
    if (t > D) w = words.length;
    else for (let i = 0; i < words.length; i++) if (t >= words[i].t) w = i;
    if (w !== kw) { kw = w; words.forEach((x, i) => { x.e.classList.toggle('said', i < w); x.e.classList.toggle('now', i === w); }); }
    voice.style.setProperty('--p', Math.max(0, Math.min(1, t / D)).toFixed(3));
    kq = requestAnimationFrame(kar);
  };
  const want = (v) => { if (v && !v.getAttribute('src')) { v.preload = 'auto'; v.src = v.dataset.src; } };

  // какие слои видны на этапе k: верхний и всё, что просвечивает под прозрачными
  const shown = (k) => {
    const r = [];
    let i = ins.length - 1;
    while (i >= 0 && ins[i] > k) i--;
    for (; i >= 0; i--) { r.push(i); if (!clear[i]) break; }
    return r;
  };
  const vidOf = (k) => { for (const i of shown(k)) if (vids[i]) return vids[i]; return null; };
  const start = (v, from) => {
    if (!v) return;
    want(v);
    // слои одного отрезка идут кадр в кадр, а пока звучит голос, идут по нему: губы попадают в слова
    if ('seg' in v.dataset) {
      const t = asm.classList.contains('is-play') ? bus.audio.currentTime : from && from !== v && 'seg' in from.dataset ? from.currentTime : 0;
      if (t) { try { v.currentTime = t; } catch (e) { /* ещё не готово: начнёт с начала */ } }
    }
    if (seen) v.play().catch(() => {});
  };

  const mute = () => {
    if (!snd) return;
    snd = false;
    ph.classList.remove('is-sound');
    btn.setAttribute('aria-pressed', 'false');
    btn.setAttribute('aria-label', 'Включить звук ролика');
    full.muted = true; full.loop = true;
    full.src = full.dataset.src;
    if (seen && n === LAST) full.play().catch(() => {});
  };
  mutes.add(mute);
  full.addEventListener('ended', mute);
  btn.addEventListener('click', () => {
    if (snd) return mute();
    muteOthers(mute);
    snd = true;
    ph.classList.add('is-sound');
    btn.setAttribute('aria-pressed', 'true');
    btn.setAttribute('aria-label', 'Выключить звук ролика');
    full.loop = false; full.src = full.dataset.full; full.muted = false;
    full.play().catch(() => {});
  });

  const set = (k) => {
    if (k === n) return;
    const was = n, up = k < n;
    n = k;
    asm.dataset.n = k;
    const vis = shown(k), old = was ? shown(was) : [];
    layers.forEach((l, i) => {
      l.classList.toggle('on', ins[i] <= k);
      if (vis.includes(i) || old.includes(i)) l.classList.remove('under');
    });
    sheets.forEach((s) => s.classList.toggle('in', k >= +s.dataset.at));
    dots.forEach((d, i) => d.classList.toggle('on', i < k));
    steps.forEach((s, i) => s.classList.toggle('is-cur', i === k - 1));
    if (was) { scan.classList.remove('go', 'go-up'); void scan.offsetWidth; scan.classList.add(up ? 'go-up' : 'go'); }
    if (snd && k !== LAST) mute();
    btn.hidden = k !== LAST;
    const v = vidOf(k);
    // слой с задержкой (человек поверх графики): сначала шторка открывает графику, вторым проходом человека
    const late = !up && vis.length > 0 && 'late' in layers[vis[0]].dataset && was < ins[vis[0]];
    if (late) start(vids[vis[0] - 1], cur);
    if (v !== cur) { start(v, cur); cur = v; }
    clearTimeout(timer2);
    if (late) timer2 = setTimeout(() => { scan.classList.remove('go', 'go-up'); void scan.offsetWidth; scan.classList.add('go'); }, 1150);
    // следующий слой подгружаем заранее, чтобы шторка открывала уже идущее видео
    layers.forEach((l, i) => { if (ins[i] === k + 1) want(vids[i]); });
    if (k === 4) { kt0 = performance.now() + 700; kw = -2; if (!kq) kq = requestAnimationFrame(kar); }
    // когда шторка прошла, всё закрытое верхним слоем гасим: не рисуется и не играет
    clearTimeout(timer);
    timer = setTimeout(() => {
      const keep = shown(n);
      layers.forEach((l, i) => l.classList.toggle('under', ins[i] <= n && !keep.includes(i)));
      vids.forEach((x) => { if (x && x !== cur) x.pause(); });
    }, late ? 1950 : 780);
  };

  // какой этап сейчас: на большом экране по карточкам, на телефоне по дорожке под закреплённой сценой
  const run = () => {
    q = 0;
    const vh = innerHeight;
    let k = 1;
    if (big.matches) {
      // карточка, чья середина дошла до линии; у краёв экрана её строки плавно гаснут, а не режутся
      steps.forEach((s, i) => {
        const r = s.getBoundingClientRect();
        if (r.top + r.height / 2 <= vh * 0.68) k = i + 1;
        const edge = r.bottom > 0 && r.top < vh && (r.top < FADE || r.bottom > vh - FADE);
        if (edge) { s.style.setProperty('--a', Math.round(-r.top) + 'px'); s.style.setProperty('--c', Math.round(vh - r.top) + 'px'); }
        s.classList.toggle('edge', edge);
      });
    } else {
      // телефон: сцена закреплена на весь экран, этап считается по пройденной части дорожки
      const r = stage.getBoundingClientRect(), trk = r.height - scene.offsetHeight;
      if (trk > 0) k = clamp(Math.round((-r.top / trk) * (LAST - 1)) + 1, 1, LAST);
      // пока сцена не встала на место, подпись этапа не показываем: иначе она лежит под нижней плашкой
      asm.classList.toggle('asm--pin', r.top < 48);
    }
    set(k);
  };
  const kick = () => { if (near && !q) q = requestAnimationFrame(run); };
  new IntersectionObserver(([e]) => { near = e.isIntersecting; if (near && !asm.classList.contains('asm--near')) { $$('.ly__m[data-pst]', asm).forEach((m) => m.style.setProperty('--pst', 'url("' + new URL(m.dataset.pst, document.baseURI).href + '")')); asm.classList.add('asm--near'); } kick(); }, { rootMargin: '30% 0px' }).observe(asm);
  new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    if (!seen) { if (snd) mute(); vids.forEach((x) => x && x.pause()); }
    else { if (cur) cur.play().catch(() => {}); if (n === 4 && !kq) kq = requestAnimationFrame(kar); }
  }, { threshold: 0.05 }).observe(scene);
  addEventListener('scroll', kick, { passive: true });
  addEventListener('resize', kick, { passive: true });
  set(1);
})();

/* ---------- строка «для …» в заголовке: барабан, старое слово уезжает вверх, новое приезжает снизу ---------- */
(function rot() {
  const box = $('#rot'), el = box && $('.rot__w', box), bar = box && $('.rot__b', box);
  if (!el || reduce || !el.animate) return;
  const words = (box.dataset.w || '').split('|').filter(Boolean).map((w) => 'для ' + w).concat(el.textContent);
  const E = 'cubic-bezier(.2,.8,.2,1)';
  let i = -1, on = true;
  const next = () => {
    if (!on || document.hidden) { setTimeout(next, 600); return; }
    i = (i + 1) % words.length;
    const old = el.cloneNode(true);
    old.classList.add('rot__w--out');
    el.parentNode.insertBefore(old, el);
    el.textContent = words[i];
    old.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateY(-110%)', opacity: 0 }], { duration: 340, easing: E }).onfinish = () => old.remove();
    el.animate([{ transform: 'translateY(110%)', opacity: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 400, easing: E });
    if (bar) bar.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 560, easing: E });
    setTimeout(next, i === words.length - 1 ? 4000 : 1800);
  };
  if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { on = e.isIntersecting; }).observe(box);
  setTimeout(next, 800);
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

/* ---------- цифры ниши: фишка меняет карточку и плитки ---------- */
(function niches() {
  const box = $('#nz'), src = $('#nz-data');
  if (!box || !src) return;
  let data;
  try { data = JSON.parse(src.textContent); } catch (e) { return; }
  const chips = $('.nz__chips', box), name = $('.nz__name', box), nb = $$('.nz__nums b', box), ns = $$('.nz__nums span', box), tiles = $$('.nz__tiles i', box);
  const sp = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ' ');
  const pl = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
  const short = (v) => (v >= 1e6 ? [(v / 1e6).toFixed(1).replace('.', ',').replace(/,0$/, ''), 'млн'] : v >= 1e3 ? [String(Math.round(v / 1e3)), 'тыс.'] : [String(v), '']);
  chips.hidden = false;
  chips.addEventListener('click', (e) => {
    const b = e.target.closest('.nz__c');
    if (!b || b.classList.contains('is-on')) return;
    const d = data[+b.dataset.k];
    if (!d) return;
    $$('.nz__c', chips).forEach((c) => { const on = c === b; c.classList.toggle('is-on', on); c.setAttribute('aria-pressed', String(on)); });
    name.textContent = d[1];
    nb[0].textContent = d[2]; ns[0].textContent = pl(d[2], 'ролик нашёл', 'ролика нашёл', 'роликов нашёл');
    nb[1].textContent = d[3]; ns[1].textContent = pl(d[3], 'набрал', 'набрали', 'набрали') + ' от 100\u00a0000';
    nb[2].textContent = d[4]; ns[2].textContent = pl(d[4], 'набрал', 'набрали', 'набрали') + ' больше миллиона';
    nb[3].textContent = sp(d[5]);
    tiles.forEach((t, i) => {
      const p = d[6][i];
      t.hidden = !p;
      if (!p) return;
      const s = short(p[0]);
      t.className = p[1] ? 'hit' : '';
      t.firstChild.textContent = s[0];
      t.lastChild.textContent = s[1];
    });
    box.classList.remove('nz--sw'); void box.offsetWidth; box.classList.add('nz--sw');
    if (chips.scrollWidth > chips.clientWidth) chips.scrollTo({ left: b.offsetLeft - (chips.clientWidth - b.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
  });
})();

/* ---------- «завод ставит себя сам»: сцена идёт сама, пока на экране ---------- */
(function setup() {
  const box = $('#setup');
  if (!box || reduce || !('IntersectionObserver' in window)) return;
  const st = $$('.su__st li', box), gl = $$('.guide li', box), qn = $('#su-q'), cn = $('#su-n');
  const dur = [0, 3700, 2500, 2700, 2500, 2300];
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
    box.dataset.k = n;
    st.forEach((s, i) => { s.classList.toggle('ok', i < n - 1); s.classList.toggle('now', i === n - 1); });
    gl.forEach((g, i) => g.classList.toggle('now', i === n - 1));
    if (n === 1) { qn.textContent = '1'; count(qn, 1, 7, 800, 2600); }
    if (n === 3) { cn.textContent = '0'; count(cn, 0, 20, 1900, 200); }
    t = setTimeout(() => {
      if (n < 5) { show(n + 1); return; }
      st[4].classList.remove('now'); st[4].classList.add('ok');
      t = setTimeout(() => show(1), 2000);
    }, dur[n]);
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
