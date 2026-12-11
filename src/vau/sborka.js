// «Смотри, как завод собирает ролик». Оформление и ход из пробы 3 сессии «вау»: телефон прилипает, ролик собирается
// за шесть шагов по прокрутке и разбирается обратно, в конце идёт сам ролик. Наполнение шагов как на сайте:
// аватар, монтаж и титры это видео, а не фото. Все три слоя берутся из одного ролика-сетки (media/sl-setka.mp4,
// три трети кадра: аватар на чёрном, готовый кадр, тот же кадр с титрами), поэтому совпадают кадр в кадр.
// Видео грузятся по мере подхода: ролик-сетка на подходе к четвёртому шагу, готовый ролик на подходе к шестому.
// Прокрутка не перехватывается: высокий блок и position: sticky. Движение только transform и opacity.
// Без движения (reduce) и без скрипта: готовый ролик со штампом и список шагов. «Послушать» ведёт hear() в main.js.
import './sborka.css';

const lim = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const seg = (v, a, b) => lim((v - a) / (b - a));
const out3 = (x) => 1 - Math.pow(1 - x, 3);
const io3 = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
const bump = (x) => { const c = 2.1; return x <= 0 ? 0 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const fmt = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const STEPS = 6, HOLD = 0.82; // каждый шаг доигрывает за 82 % своего отрезка, остаток держит кадр
const SH = 0.76, BADGE = 0.4, WAIT = 1000, FLY = 520; // лист на шаге 4; значок «Готово»: размер, сколько штамп стоит, сколько летит

export function init(el) {
  if (!el || el.dataset.vsb) return;
  el.dataset.vsb = '1';
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  if (!(window.CSS && CSS.supports && (CSS.supports('position', 'sticky') || CSS.supports('position', '-webkit-sticky')))) return;
  const $ = (s) => el.querySelector(s), $$ = (s) => [...el.querySelectorAll(s)];

  const hits = $('.vsb__hits'), doc = $('.vsb__doc'), sheet = $('.vsb__sheet'), av = $('.vsb__av');
  const mont = $('.vsb__mont'), wipe = $('.vsb__wipe'), wipeIn = $('.vsb__wipein'), edge = $('.vsb__edge'), titr = $('.vsb__titr');
  const scan = $('.vsb__scan'), cnt = $('.vsb__cnt'), cntB = $('.vsb__cnt b'), fin = $('.vsb__fin'), cover = $('.vsb__fin img');
  const vid = $('.vsb__fin video'), stamp = $('.vsb__stamp');
  const cards = $$('.vsb__card'), pick = $('.vsb__pick'), num = $('.vsb__hit b');
  const steps = $$('.vsb__st'), fills = $$('.vsb__bar b');

  // текст сценария: буква в своей ячейке, место под весь текст занято сразу, строки не прыгают.
  // Первая фраза (data-hl знаков) жёлтая, как на сайте.
  const txt = $('.vsb__txt');
  const raw = txt.textContent.replace(/\s+/g, ' ').trim(), hl = +txt.dataset.hl || 0;
  txt.textContent = '';
  const chars = [...raw].map((ch, i) => { const s = document.createElement('span'); s.textContent = ch; if (i < hl) s.className = 'hl'; txt.appendChild(s); return s; });
  const N = chars.length, chO = new Array(N).fill(-1);
  let cur = null;

  // волна голоса: высоты из блока сайта
  const wave = $('.vsb__wave');
  const bars = $$('.vsb__wave i').map((i) => { const b = document.createElement('b'); i.appendChild(b); return { i, b, s: -1, y: -1 }; });
  const head = document.createElement('u'); head.className = 'vsb__head'; wave.appendChild(head);

  // откуда прилетают карточки хитов: x %, y %, поворот, итоговый поворот
  const FROM = [[-120, -30, -24, -2], [130, -10, 20, 1.5], [-40, 120, -16, -3]];
  const NUM = 312000;
  let lastNum = '', lastCnt = '', lastK = -1;

  // размеры экрана телефона: где лист стоит по центру и где наверху, куда улетает штамп
  const scr = $('.vsb__scr');
  const G = { y0: 0, y1: 0, sh: 0, dx: 0, dy: 0 };
  const geo = () => {
    const H = scr.clientHeight, W = scr.clientWidth;
    G.sh = sheet.offsetHeight;
    G.y0 = Math.max(H * 0.05, (H - G.sh) / 2 - H * 0.02);
    G.y1 = H * 0.06;
    const sw = stamp.offsetWidth * BADGE, sth = stamp.offsetHeight * BADGE, m = W * 0.05;
    G.dx = (W - m - sw / 2) - W * 0.5;
    G.dy = (H * 0.075 + sth / 2) - H * 0.83;
  };
  let landed = false, fl = 0, landT = 0;

  // видео-слои: аватар (треть 0), монтаж (треть 1), титры (треть 2). show — насколько слой виден сейчас.
  const src = document.createElement('video');
  src.muted = true; src.loop = true; src.playsInline = true; src.preload = 'none';
  src.setAttribute('muted', ''); src.setAttribute('playsinline', '');
  const SET = '/media/sl-setka.mp4';
  const lays = [av, wipeIn, titr].map((box) => {
    const c = box.querySelector('canvas');
    return { c, x: c.getContext('2d'), q: +c.dataset.q || 0, show: false, ok: false };
  });

  const set = (e, o, t) => { const s = e.style; s.opacity = o < 0.002 ? '0' : o > 0.998 ? '1' : o.toFixed(3); s.visibility = o < 0.002 ? 'hidden' : 'visible'; if (t !== undefined) s.transform = t; };

  const paint = (p) => {
    const e = [];
    for (let i = 0; i < STEPS; i++) e.push(lim((p - i) / HOLD));

    // 1. Тема: карточки хитов влетают, у хита докручивается число, снизу выезжает тема
    const x1 = seg(e[1], 0, 0.32);
    set(hits, 1 - out3(x1), 'translate3d(0,' + (-7 * out3(x1)).toFixed(2) + '%,0) scale(' + (1 - 0.06 * out3(x1)).toFixed(4) + ')');
    cards.forEach((c, j) => {
      const r = seg(e[0], j * 0.16, j * 0.16 + 0.46), k = j === 2 ? bump(r) : out3(r), f = FROM[j];
      set(c, lim(r * 2.2), 'translate3d(' + ((1 - k) * f[0]).toFixed(2) + '%,' + ((1 - k) * f[1]).toFixed(2) + '%,0) rotate(' + (f[3] + (1 - k) * f[2]).toFixed(2) + 'deg) scale(' + (0.72 + 0.28 * k).toFixed(4) + ')');
    });
    const n = fmt(Math.round(NUM * out3(seg(e[0], 0.42, 0.8)) / 1000) * 1000);
    if (n !== lastNum) { lastNum = n; num.textContent = n; }
    const kp = out3(seg(e[0], 0.62, 0.95));
    set(pick, kp, 'translate3d(0,' + ((1 - kp) * 40).toFixed(2) + '%,0)');

    // 2. Сценарий: лист проявляется, текст печатается.
    // На шагах 2–3 лист крупно по центру экрана, на шаге 4 уезжает вверх и сжимается, освобождая место аватару
    const kd = out3(seg(e[1], 0.04, 0.3)), k4 = out3(seg(e[3], 0, 0.6));
    set(doc, kd);
    const sy = G.y0 + (G.y1 - G.y0) * k4 + (1 - kd) * G.sh * 0.06;
    sheet.style.transform = 'translate3d(0,' + sy.toFixed(1) + 'px,0) scale(' + (1 - (1 - SH) * k4).toFixed(4) + ')';
    const typed = Math.round(N * seg(e[1], 0.16, 0.96));
    // 3. Голос: волна поднимается слева направо, потом бежит курсор и подсвечивает сказанное
    const g = e[2], hd = seg(g, 0.42, 1);
    const said = Math.round(N * hd);
    for (let i = 0; i < N; i++) {
      const o = i >= typed ? 0 : g > 0.42 ? (i < said ? 2 : 1) : 2;
      if (o !== chO[i]) { chO[i] = o; chars[i].style.opacity = o === 0 ? '0' : o === 1 ? '.42' : '1'; }
    }
    const c = typed > 0 && typed < N ? chars[typed - 1] : null;
    if (c !== cur) { if (cur) cur.classList.remove('is-cur'); if (c) c.classList.add('is-cur'); cur = c; }
    const B = bars.length;
    bars.forEach((r, k) => {
      const s = out3(seg(g, (k / B) * 0.3, (k / B) * 0.3 + 0.22));
      const sv = s < 0.002 ? 0 : s.toFixed(3);
      if (sv !== r.s) { r.s = sv; r.i.style.transform = 'scaleY(' + sv + ')'; }
      const y = k / B < hd ? 1 : 0;
      if (y !== r.y) { r.y = y; r.b.style.opacity = y; }
    });
    head.style.transform = 'translate3d(' + ((hd - 1) * 100).toFixed(2) + '%,0,0)';
    head.style.opacity = hd > 0 && hd < 1 ? '1' : '0';

    // 4. Аватар: въезжает снизу под лист сценария (видео, треть 0)
    set(av, lim(k4 * 1.6), 'translate3d(0,' + ((1 - k4) * 34).toFixed(2) + '%,0) scale(' + (1.08 - 0.08 * k4).toFixed(4) + ')');

    // 5. Монтаж: готовый кадр со стеной и графикой проезжает шторкой сверху вниз (треть 1), потом титры (треть 2)
    const w = io3(seg(e[4], 0, 0.62));
    set(mont, w > 0.001 ? 1 : 0);
    wipe.style.transform = 'translate3d(0,' + ((w - 1) * 100).toFixed(3) + '%,0)';
    wipeIn.style.transform = 'translate3d(0,' + ((1 - w) * 100).toFixed(3) + '%,0)';
    set(edge, lim(Math.min(w * 10, (1 - w) * 10)), 'translate3d(0,' + ((w - 1) * 100).toFixed(3) + '%,0)');
    const kt = seg(e[4], 0.6, 0.92);
    set(titr, out3(kt));

    // 6. Проверка: полоса проходит по кадру, счёт проверок, обложка, штамп «Готово», ролик идёт
    const sc = seg(e[5], 0, 0.36), kc = out3(seg(e[5], 0.34, 0.6)), ks = seg(e[5], 0.5, 0.74);
    set(scan, lim(Math.min(sc * 12, (1 - sc) * 12)), 'translate3d(0,' + ((sc - 1) * 100).toFixed(3) + '%,0)');
    set(cnt, lim(Math.min(sc * 6, (1 - kc) * 1.4)), 'translate3d(-50%,' + ((1 - out3(lim(sc * 3))) * 30).toFixed(2) + '%,0)');
    const cv = String(Math.round(260 * out3(lim(sc * 1.15))));
    if (cv !== lastCnt) { lastCnt = cv; cntB.textContent = cv; }
    set(fin, kc);
    cover.style.transform = 'scale(' + (1.1 - 0.1 * kc).toFixed(4) + ')';
    landed = ks >= 1;
    const f = io3(fl);
    set(stamp, lim(ks * 4), 'translate3d(calc(-50% + ' + (G.dx * f).toFixed(1) + 'px),calc(-50% + ' + (G.dy * f).toFixed(1) + 'px),0) rotate(' + ((-15 + 7 * ks) * (1 - f)).toFixed(2) + 'deg) scale(' + ((2.6 - 1.6 * bump(ks)) * (1 - (1 - BADGE) * f)).toFixed(4) + ')');

    // какие видео-слои видны: аватар, пока шторка монтажа его не закрыла; монтаж и титры, пока не встала обложка
    lays[0].show = k4 > 0.001 && w < 0.999;
    lays[1].show = w > 0.001 && kc < 0.999;
    lays[2].show = kt > 0.001 && kc < 0.999;

    // подпись шага и шкала. Шаг считаем по самой прокрутке (P), а не по догоняющему p:
    // иначе текст менялся с опозданием, уже после остановки руки (поручение 17)
    const k = Math.min(STEPS - 1, Math.max(0, Math.floor(P + 0.08)));
    if (k !== lastK) {
      lastK = k;
      el.dataset.k = k + 1;
      steps.forEach((s, i) => { s.classList.toggle('is-now', i === k); s.classList.toggle('is-done', i < k); });
    }
    fills.forEach((fb, i) => fb.style.setProperty('--s', seg(p, i, i + HOLD).toFixed(3)));
    media(p);
  };

  // ролик-сетка: пока виден хоть один видео-слой, он идёт, и на каждом его кадре видимые слои рисуются из своих третей
  let on = false, cb = 0;
  const draw = () => {
    if (src.readyState < 2) return;
    lays.forEach((l) => {
      if (!l.show) return;
      l.x.drawImage(src, l.q * 540, 0, 540, 960, 0, 0, 540, 960);
      if (!l.ok) { l.ok = true; l.c.classList.add('is-on'); }
    });
  };
  const vfc = !!src.requestVideoFrameCallback;
  const tick = () => { cb = 0; draw(); if (on) loop(); };
  const loop = () => { if (!cb) cb = vfc ? src.requestVideoFrameCallback(tick) : requestAnimationFrame(tick); };
  ['loadeddata', 'seeked', 'playing'].forEach((ev) => src.addEventListener(ev, draw));

  // готовый ролик: подгрузка на подходе к шестому шагу, играет только в готовом кадре и пока телефон на экране
  let playing = false, phSeen = false;
  const media = (p) => {
    // ближайший шаг грузится заранее: ролик-сетка, когда идёт третий шаг; готовый ролик, когда идёт пятый
    if (p > 2.3 && !src.getAttribute('src')) { src.preload = 'auto'; src.src = SET; }
    if (p > 4.4 && !vid.getAttribute('src')) { vid.preload = 'auto'; vid.src = vid.dataset.src; }
    const wantSet = seen && phSeen && lays.some((l) => l.show);
    if (wantSet !== on) {
      on = wantSet;
      if (on) { src.play().catch(() => {}); loop(); } else src.pause();
    } else if (!on) draw();
    const want = seen && phSeen && p > 5 + HOLD * 0.86;
    if (want === playing) return;
    playing = want;
    if (want) vid.play().catch(() => {}); else { vid.pause(); vid.classList.remove('is-on'); }
  };
  vid.addEventListener('playing', () => { if (playing) vid.classList.add('is-on'); });

  // прокрутка → цель P; показанное p догоняет по кадрам (мягко, без рывков колеса)
  let P = 0, p = 0, raf = 0, last = 0, seen = false;
  const aim = () => {
    const r = el.getBoundingClientRect(), vh = innerHeight, len = Math.max(1, r.height - vh);
    return lim((-r.top + vh * 0.35) / (len / (STEPS + 0.5)), 0, STEPS);
  };
  const frame = (t) => {
    raf = 0;
    P = aim();
    const dt = last ? Math.min(64, t - last) : 16.7, k = 1 - Math.exp(-dt / 85);
    const d = P - p;
    p = Math.abs(d) < 0.0008 ? P : p + d * k;
    // штамп встал: секунду держится, потом улетает значком в угол; улетевший остаётся там, пока шаг 6 на месте
    if (!landed) landT = 0; else if (phSeen && !landT) landT = t;
    const ft = landed && (fl > 0 || (landT && t - landT >= WAIT)) ? 1 : 0;
    if (fl !== ft) fl = ft > fl ? Math.min(1, fl + dt / FLY) : Math.max(0, fl - dt / (FLY * 0.7));
    paint(p);
    const busy = p !== P || fl !== ft || (landed && phSeen && ft === 0);
    if (busy && seen) { last = t; raf = requestAnimationFrame(frame); } else last = 0;
  };
  const go = () => { if (!raf && seen) raf = requestAnimationFrame(frame); };

  el.classList.add('vsb--on');
  geo();
  p = P = aim();
  paint(p);
  new IntersectionObserver(([x]) => {
    seen = x.isIntersecting;
    if (seen) go(); else { cancelAnimationFrame(raf); raf = 0; last = 0; media(p); }
  }).observe(el);
  addEventListener('scroll', go, { passive: true });
  addEventListener('resize', () => { geo(); go(); }, { passive: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { geo(); paint(p); });
  // видео играют, только пока телефон на экране хотя бы наполовину: блок ушёл с экрана — пауза, вернулся — снова идут
  new IntersectionObserver(([x]) => { phSeen = x.intersectionRatio >= 0.5; media(p); go(); }, { threshold: [0, 0.5, 1] }).observe($('.vsb__ph'));
}
