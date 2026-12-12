// Пиксель Meta на главной и на /usloviya/. Номер пикселя одной строкой здесь.
// (В noscript обеих страниц он же: сборка берёт его отсюда, для браузеров без скриптов.)
// Пусто: пиксель не грузится и ничего не шлёт.
const PIXEL_ID = '1496725679311923';

// Пиксель работает только на живом сайте. На localhost, 127.0.0.1, файле с диска и любых пробных адресах он молчит:
// реклама учится на «Начале оформления», наши проверки не должны в него попадать.
const HOST = 'zavod.klevc.com';

// Свои (владелец, куратор, сессии, которые проверяют сайт) один раз открывают сайт с меткой ?svoi=1: браузер это
// запоминает, и пиксель в нём молчит на обеих страницах. ?svoi=0 снимает метку. Кнопки, ссылки и путь оплаты
// у своих те же, что у всех. Метка сразу убирается из адреса, чтобы ссылку с ней нельзя было случайно переслать.
// Память браузера закрыта (частный режим): метка действует только на ту загрузку, где она в адресе.
const svoi = () => {
  const p = new URLSearchParams(location.search);
  const v = p.get('svoi');
  let on = false;
  try {
    if (v === '1') localStorage.setItem('rz_svoi', '1');
    else if (v === '0') localStorage.removeItem('rz_svoi');
    on = localStorage.getItem('rz_svoi') === '1';
  } catch (e) { on = v === '1'; }
  if (v !== null) {
    p.delete('svoi');
    const q = p.toString();
    try { history.replaceState(history.state, '', location.pathname + (q ? '?' + q : '') + location.hash); } catch (e) { /* адрес оставляем */ }
    // Короткая надпись, чтобы было видно, что метка встала или снята. Только при ?svoi в адресе, посетители её не видят.
    const t = document.createElement('div');
    t.textContent = on ? 'Этот браузер помечен как свой: пиксель Meta его не считает' : 'Метка снята: этот браузер снова считается';
    t.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;max-width:90vw;'
      + 'padding:10px 16px;border-radius:12px;background:#111;color:#fff;font:500 14px/1.3 system-ui,sans-serif;'
      + 'box-shadow:0 6px 24px rgba(0,0,0,.35);pointer-events:none;text-align:center';
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 5000);
  }
  return on;
};

// Куда ведёт кнопка → какое событие уходит в Meta. Ссылку и метку источника (?s=, rz__kanalp-…) не меняем, только читаем.
// Страница оплаты (pay.klevc.com): InitiateCheckout. Любая ссылка на бота: Lead (вопрос боту ещё не оформление).
// Канал (пригласительная ссылка с отслеживанием t.me/+VUGAlncGqYM1Y2Uy, владелец 12.12; старая t.me/klevopus тоже): своё событие Kanal. Instagram и YouTube автора: своё событие Soc с полем name.
const goal = (href) => {
  const pay = /^https:\/\/pay\.klevc\.com\/z\/(sam|snami)(?:[/?#]|$)/.exec(href);
  if (pay && pay[1] === 'sam') return ['InitiateCheckout', { value: 4900, currency: 'RUB', content_name: 'sam' }];
  if (pay) return ['InitiateCheckout', { value: 14900, currency: 'RUB', content_name: 'snami' }];
  if (/^https:\/\/t\.me\/agents_7bot(?:[/?#]|$)/.test(href)) {
    const m = /[?&]start=rz__[A-Za-z0-9]*-(sam|snami|klyuch)(?:&|$)/.exec(href);
    return ['Lead', { content_name: m ? m[1] : /[?&]start=v__scenarij__/.test(href) ? 'scenarij' : 'bot' }];
  }
  if (/^https:\/\/t\.me\/(?:klevopus|\+VUGAlncGqYM1Y2Uy)\/?(?:[?#]|$)/.test(href)) return ['Kanal', {}];
  if (/^https:\/\/(?:www\.)?instagram\.com\/klevopus\/?(?:[?#]|$)/.test(href)) return ['Soc', { name: 'instagram' }];
  if (/^https:\/\/(?:www\.)?youtube\.com\/@klevopus\/?(?:[?#]|$)/.test(href)) return ['Soc', { name: 'youtube' }];
  return null;
};

if (PIXEL_ID && !svoi() && location.hostname === HOST) {
  const w = window;
  // Очередь fbq до загрузки библиотеки (заготовка Meta): вызовы копятся и уходят, когда библиотека загрузится.
  const fbq = function () { fbq.callMethod ? fbq.callMethod.apply(fbq, arguments) : fbq.queue.push(arguments); };
  if (!w.fbq) {
    w.fbq = fbq;
    if (!w._fbq) w._fbq = fbq;
    fbq.push = fbq; fbq.loaded = true; fbq.version = '2.0'; fbq.queue = [];
    // Свои события ставим сами; автособытия Meta (её «нажатие кнопки» и разбор страницы) выключены:
    // одно нажатие даёт одно событие.
    fbq('set', 'autoConfig', false, PIXEL_ID);
    fbq('init', PIXEL_ID);
    fbq('track', 'PageView');

    // Библиотеку грузим после готовности страницы, когда браузер свободен: первый экран не медленнее.
    const go = () => {
      const s = document.createElement('script');
      s.async = true;
      s.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.appendChild(s);
    };
    const later = () => ('requestIdleCallback' in w ? w.requestIdleCallback(go, { timeout: 2000 }) : setTimeout(go, 300));
    if (document.readyState === 'complete') later(); else w.addEventListener('load', later, { once: true });

    // Событие кнопки шлём сами одним запросом, который браузер доводит до конца и после перехода по ссылке
    // (keepalive). Через fbq нельзя: пока библиотека и настройки пикселя не загрузились, событие ждёт в очереди
    // и пропадает, как только человек ушёл по ссылке. Метки _fbp и _fbc (из куки или из fbclid рекламы)
    // кладём в запрос, чтобы Meta связала нажатие с человеком и с рекламой.
    const cookie = (n) => (document.cookie.match('(?:^|; )' + n + '=([^;]*)') || [])[1] || '';
    const send = (ev, d) => {
      const q = new URLSearchParams({ id: PIXEL_ID, ev, dl: location.href, rl: document.referrer, ts: String(Date.now()) });
      for (const k in d) q.set('cd[' + k + ']', String(d[k]));
      const fbp = cookie('_fbp');
      let fbc = cookie('_fbc');
      if (!fbc) { const c = new URLSearchParams(location.search).get('fbclid'); if (c) fbc = 'fb.1.' + Date.now() + '.' + c; }
      if (fbp) q.set('fbp', fbp);
      if (fbc) q.set('fbc', fbc);
      const u = 'https://www.facebook.com/tr/?' + q;
      try { fetch(u, { mode: 'no-cors', keepalive: true, credentials: 'include' }).catch(() => {}); } catch (e) { new Image().src = u; }
    };

    // Нажатие на кнопку покупки или заявки: одно нажатие, одно событие.
    document.addEventListener('click', (e) => {
      const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      const g = a && goal(a.href);
      if (g) send(g[0], g[1]);
    }, true);
  }
}
