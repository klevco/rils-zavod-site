// Рилс-завод: поведение страницы. Без внешних библиотек; сцена блока 3 подгружается отдельно (steps.js).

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
})();

/* ---------- один звучащий ролик на странице ---------- */
const mutes = new Set();
const muteOthers = (me) => mutes.forEach((fn) => fn !== me && fn());

/* ---------- 1. карусель телефонов ---------- */
(function coverflow() {
  const cf = $('#cf');
  if (!cf) return;
  const ring = $('.cf__ring', cf);
  const items = $$('.cf__item', cf);
  const btn = $('.cf__sound', cf);
  const n = items.length;
  let pos = 0, target = 0, raf = 0, active = -1, dragging = false, visible = true, soundOn = false;

  const v = document.createElement('video');
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
  v.setAttribute('aria-hidden', 'true'); v.tabIndex = -1;
  v.disablePictureInPicture = true;

  const wrap = (d) => ((((d + n / 2) % n) + n) % n) - n / 2;
  const idx = (p) => ((Math.round(p) % n) + n) % n;

  function layout() {
    for (let i = 0; i < n; i++) {
      const d = wrap(i - pos), ad = Math.abs(d), s = Math.sign(d);
      const x = s * (Math.min(ad, 1) * 78 + clamp(ad - 1, 0, 1) * 40 + Math.max(ad - 2, 0) * 20);
      const ry = -clamp(d, -1, 1) * 38;
      const sc = 1 - Math.min(ad, 1) * 0.14 - clamp(ad - 1, 0, 2) * 0.12;
      const st = items[i].style;
      st.transform = `translate3d(${x.toFixed(2)}%,0,0) rotateY(${ry.toFixed(2)}deg) scale(${sc.toFixed(3)})`;
      st.zIndex = String(100 - Math.round(ad * 10));
      st.opacity = String(clamp((1.8 - ad) * 3, 0, 1));
      st.setProperty('--dim', (Math.min(ad, 2) * 0.4).toFixed(3));
      st.pointerEvents = ad > 1.5 ? 'none' : '';
    }
  }

  function setSound(on) {
    soundOn = on;
    btn.setAttribute('aria-pressed', String(on));
    btn.setAttribute('aria-label', on ? 'Выключить звук ролика' : 'Включить звук ролика');
    if (on && active >= 0) {
      muteOthers(muteMe);
      v.src = items[active].dataset.full;
      v.muted = false;
      v.play().catch(() => {});
    } else {
      v.muted = true;
    }
  }
  const muteMe = () => soundOn && setSound(false);
  mutes.add(muteMe);

  function setActive(i) {
    if (active === i) return;
    if (active >= 0) items[active].classList.remove('is-playing');
    if (soundOn) setSound(false);
    active = i;
    v.pause();
    if (i < 0) return;
    $('.phone__screen', items[i]).appendChild(v);
    if (reduce) { v.removeAttribute('src'); return; }
    v.muted = true;
    v.src = items[i].dataset.p;
    if (visible && !document.hidden) v.play().catch(() => {});
  }
  v.addEventListener('playing', () => active >= 0 && items[active].classList.add('is-playing'));
  v.addEventListener('ended', () => { if (!dragging) go(1); });

  function tick() {
    raf = 0;
    const d = target - pos;
    if (!dragging) pos = Math.abs(d) < 0.002 ? target : pos + d * 0.13;
    layout();
    const settled = !dragging && Math.abs(target - pos) < 0.04;
    if (!settled && active >= 0 && idx(pos) !== active) setActive(-1);
    if (settled) setActive(idx(target));
    if (dragging || pos !== target) raf = requestAnimationFrame(tick);
  }
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  function go(step) { target = Math.round(target) + step; kick(); }

  // перетаскивание
  let sx = 0, sy = 0, sp = 0, moved = false, lastX = 0, lastT = 0, vel = 0, pid = null, downItem = -1;
  cf.addEventListener('pointerdown', (e) => {
    if (e.button || e.target.closest('.cf__sound')) return;
    pid = e.pointerId; sx = lastX = e.clientX; sy = e.clientY; sp = pos; moved = false; vel = 0; lastT = e.timeStamp;
    const it = e.target.closest('.cf__item');
    downItem = it ? items.indexOf(it) : -1;
  });
  cf.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!moved) {
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
      moved = true; dragging = true;
      try { cf.setPointerCapture(pid); } catch (_) {}
    }
    const w = items[0].offsetWidth * 0.78;
    pos = sp - dx / w;
    const dt = e.timeStamp - lastT;
    if (dt > 0) vel = (e.clientX - lastX) / dt;
    lastX = e.clientX; lastT = e.timeStamp;
    kick();
  });
  const up = (e) => {
    if (e.pointerId !== pid) return;
    pid = null;
    if (moved) {
      dragging = false;
      target = Math.round(pos - clamp(vel * 0.35, -1, 1));
      kick();
    } else if (e.type === 'pointerup' && downItem >= 0) {
      const d = wrap(downItem - Math.round(target));
      if (Math.round(d) === 0) setSound(!soundOn);
      else { target = Math.round(target) + Math.round(d); kick(); }
    }
  };
  cf.addEventListener('pointerup', up);
  cf.addEventListener('pointercancel', up);
  cf.addEventListener('dragstart', (e) => e.preventDefault());
  btn.addEventListener('click', () => { if (active < 0) setActive(idx(target)); setSound(!soundOn); });
  cf.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { go(1); e.preventDefault(); }
    if (e.key === 'ArrowLeft') { go(-1); e.preventDefault(); }
  });

  // вне экрана ролик стоит
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (!visible) { if (soundOn) setSound(false); v.pause(); }
    else if (!reduce && active >= 0 && v.getAttribute('src')) v.play().catch(() => {});
  }, { threshold: 0.25 }).observe(cf);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) v.pause();
    else if (visible && !reduce && active >= 0 && v.getAttribute('src')) v.play().catch(() => {});
  });

  // лёгкий наклон за мышью на большом экране
  if (!reduce && matchMedia('(hover:hover) and (min-width:1024px)').matches) {
    const hero = $('.hero');
    hero.addEventListener('pointermove', (e) => {
      const r = cf.getBoundingClientRect();
      const nx = clamp((e.clientX - (r.left + r.width / 2)) / innerWidth, -0.5, 0.5);
      const ny = clamp((e.clientY - (r.top + r.height / 2)) / innerHeight, -0.5, 0.5);
      ring.style.transform = `rotateY(${(nx * 9).toFixed(2)}deg) rotateX(${(-ny * 7).toFixed(2)}deg)`;
    });
    hero.addEventListener('pointerleave', () => { ring.style.transform = ''; });
    ring.addEventListener('animationend', () => { ring.style.animation = 'none'; ring.style.transition = 'transform .5s cubic-bezier(.2,.7,.2,1)'; });
  }

  layout();
  setActive(0);
})();

/* ---------- мини-плееры в карточках ---------- */
$$('.vp:not([data-manual])').forEach((vp) => {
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

/* ---------- появление блоков и счёт цифр ---------- */
const fmt = (x) => String(Math.round(x)).replace(/\B(?=(\d{3})+$)/g, ' ');
function count(el) {
  const to = +el.dataset.count, from = +(el.dataset.from || 0), t0 = performance.now(), dur = 1500;
  el.style.display = 'inline-block';
  el.style.minWidth = el.offsetWidth + 'px';
  const step = (t) => {
    const p = clamp((t - t0) / dur, 0, 1), e = 1 - Math.pow(1 - p, 4);
    el.textContent = fmt(from + (to - from) * e);
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
(function reveal() {
  const els = $$('[data-r]');
  if (reduce || !('IntersectionObserver' in window)) { els.forEach((el) => el.classList.add('in')); return; }
  $$('.nums,.who,.tiers').forEach((g) => [...g.children].forEach((c, i) => { c.style.transitionDelay = i * 90 + 'ms'; }));
  const io = new IntersectionObserver((list) => {
    list.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      e.target.classList.add('in');
      $$('[data-count]', e.target).forEach(count);
      setTimeout(() => { e.target.style.transitionDelay = ''; }, 1200);
    });
  }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
  els.forEach((el) => io.observe(el));
})();

/* ---------- блик на стекле ---------- */
(function glare() {
  const els = $$('.glare');
  if (!els.length) return;
  if (matchMedia('(hover:hover)').matches) {
    els.forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--mx', e.clientX - r.left + 'px');
        el.style.setProperty('--my', e.clientY - r.top + 'px');
        el.style.setProperty('--go', '1');
      });
      el.addEventListener('pointerleave', () => el.style.setProperty('--go', '.45'));
    });
    return;
  }
  if (reduce) return;
  const seen = new Set();
  const io = new IntersectionObserver((list) => list.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target))));
  els.forEach((el) => io.observe(el));
  let q = 0;
  const run = () => {
    q = 0;
    const vh = innerHeight;
    seen.forEach((el) => {
      const r = el.getBoundingClientRect();
      const t = clamp((vh - r.top) / (vh + r.height), 0, 1);
      el.style.setProperty('--mx', (10 + t * 80).toFixed(1) + '%');
      el.style.setProperty('--my', (t * 100).toFixed(1) + '%');
    });
  };
  addEventListener('scroll', () => { if (!q) q = requestAnimationFrame(run); }, { passive: true });
})();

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

/* ---------- 3. сцена по прокрутке ---------- */
(function how() {
  const how = $('#how');
  if (!how) return;
  const vp = $('.vp[data-manual]', how);
  if (reduce || !CSS.supports('position', 'sticky')) {
    return;
  }
  how.classList.add('how--live');
  let loaded = false;
  const load = () => {
    if (loaded) return;
    loaded = true;
    import('./steps.js').then((m) => m.default(how, vp)).catch(() => how.classList.remove('how--live'));
  };
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); load(); } }, { rootMargin: '150% 0px' }).observe(how);
  addEventListener('load', () => setTimeout(load, 2500), { once: true });
})();
