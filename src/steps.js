// Сцена блока 3: прокрутка ведёт одну историю от темы до готового ролика.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });

// Громкость голоса из ролика риелтора (44 отрезка), чтобы волна была настоящей.
const WAVE = [0.72, 0.64, 0.69, 0.44, 0.52, 0.72, 0.75, 0.56, 0.36, 0.56, 0.28, 0.14, 0.14, 0.93, 0.66, 0.59, 0.31, 0.14, 0.45, 0.52, 0.38, 0.62, 0.4, 0.14, 0.14, 1.0, 0.73, 0.64, 0.48, 0.35, 0.85, 0.41, 0.42, 0.75, 0.14, 0.53, 0.68, 0.76, 0.14, 0.23, 0.6, 0.14, 0.14, 0.43];

const T1 = 'Сделай ролик: почему первая квартира выходит дороже, чем кажется';
const T2 = 'Сделай начало жёстче';
const T3 = 'Убери второй пример';
const CUTS = [0, 20, 54, 80, 100]; // границы четырёх шагов на шкале сцены
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

export default function init(how, vp) {
  const $ = (s) => how.querySelector(s);
  const $$ = (s) => [...how.querySelectorAll(s)];
  const track = $('.how__track'), text = $('.chat__text'), send = $('.chat__send');
  const steps = $$('.how__steps li'), bars = $$('.how__bar i');
  const chat = $('.chat'), phone = $('.how__phone'), tag = $('.how__tag');
  const u1 = $('#u1'), u2 = $('#u2'), u3 = $('#u3'), b1 = $('#b1'), b2 = $('#b2'), b3 = $('#b3');
  const lines = $$('#b1 .ln'), docH = $('.doc__h');
  const oldL = $('.ln--swap .old'), newL = $('.ln--swap .new'), cut = $('.ln--cut');
  const wave = $('.wave'), empty = $('.chat__empty');
  wave.innerHTML = WAVE.map((h) => `<i style="--h:${h}"></i>`).join('');
  const waveBars = [...wave.children], chips = $$('.chips li');

  // ролик в телефоне
  const vid = document.createElement('video');
  vid.muted = true; vid.loop = true; vid.playsInline = true; vid.preload = 'none';
  vid.setAttribute('playsinline', ''); vid.setAttribute('muted', '');
  vid.disablePictureInPicture = true;
  vid.addEventListener('playing', () => vp.classList.add('is-playing'));
  vp.querySelector('.phone__screen').appendChild(vid);
  let playing = false;
  const play = (on) => {
    if (on === playing) return;
    playing = on;
    if (on) { if (!vid.getAttribute('src')) vid.src = vp.dataset.p; vid.play().catch(() => {}); }
    else vid.pause();
  };

  let lastText = null, lastStep = -1, lastT = 0;
  // тема начинает печататься сама, как только поле чата вошло в кадр: пустого окна на шаге 1 нет
  const intro = { p: 0 };
  function frame(t) {
    lastT = t;
    // что набрано в поле
    let s = '';
    if (t < 15) s = T1.slice(0, Math.round(T1.length * clamp(Math.max(intro.p, t / 13.5))));
    else if (t >= 36 && t < 39.5) s = T2.slice(0, Math.round(T2.length * clamp((t - 36) / 3)));
    else if (t >= 44.5 && t < 47.5) s = T3.slice(0, Math.round(T3.length * clamp((t - 44.5) / 2.6)));
    if (s !== lastText) {
      lastText = s;
      text.textContent = s;
      text.classList.toggle('typing', s.length > 0);
      send.classList.toggle('on', s.length > 0);
    }
    // какой шаг
    const k = t < CUTS[1] ? 0 : t < CUTS[2] ? 1 : t < CUTS[3] ? 2 : 3;
    if (k !== lastStep) {
      lastStep = k;
      steps.forEach((li, i) => li.classList.toggle('is-active', i === k));
    }
    bars.forEach((b, i) => b.style.setProperty('--p', clamp((t - CUTS[i]) / (CUTS[i + 1] - CUTS[i])).toFixed(3)));
    play(t > 84);
  }

  const mm = gsap.matchMedia();
  mm.add({ desk: '(min-width:1024px)', mob: '(max-width:1023.98px)' }, (ctx) => {
    const { desk } = ctx.conditions;
    const tl = gsap.timeline({
      defaults: { ease: 'power2.out' },
      scrollTrigger: { trigger: track, start: 'top 30%', end: 'bottom bottom', scrub: 0.5, invalidateOnRefresh: true },
      onUpdate: () => frame(tl.time()),
    });
    const grow = (el, at, d = 3) => tl.fromTo(el, { height: 0, autoAlpha: 0 }, { height: 'auto', autoAlpha: 1, duration: d }, at);

    // шаг 1: тема улетает в чат
    if (empty) tl.fromTo(empty, { autoAlpha: 1, scale: 1 }, { autoAlpha: 0, scale: 0.9, duration: 3, immediateRender: false }, 13);
    grow(u1, 15, 3);
    // шаг 2: сценарий строка за строкой
    tl.fromTo(b1, { autoAlpha: 0 }, { autoAlpha: 1, duration: 1.5 }, 20);
    tl.fromTo(docH, { height: 0, autoAlpha: 0, marginBottom: 0 }, { height: 'auto', autoAlpha: 1, marginBottom: 7, duration: 2 }, 20);
    gsap.set(lines, { overflow: 'hidden' });
    lines.forEach((ln, i) => grow(ln, 22 + i * 3, 3));
    tl.set(newL, { autoAlpha: 0 }, 0);
    // правка 1: начало жёстче
    grow(u2, 39.5, 2);
    tl.to(oldL, { autoAlpha: 0, duration: 1.4 }, 41);
    tl.fromTo(newL, { autoAlpha: 0, color: '#ffd60a' }, { autoAlpha: 1, color: '#ffd60a', duration: 1.6, immediateRender: false }, 42);
    tl.to(newL, { color: '#ffffff', duration: 3 }, 44);
    // правка 2: убрать второй пример
    grow(u3, 47.5, 2);
    tl.fromTo(cut, { '--cut': 0 }, { '--cut': 1, duration: 1.6, ease: 'none', immediateRender: false }, 49);
    tl.to(cut, { height: 0, autoAlpha: 0, paddingTop: 0, paddingBottom: 0, duration: 2.2 }, 51);
    // шаг 3: голос и сборка
    grow(b2, 54, 3);
    tl.fromTo(waveBars, { scaleY: 0 }, { scaleY: 1, duration: 1.4, stagger: 0.17 }, 57);
    chips.forEach((c, i) => tl.fromTo(c, { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, duration: 1.6, ease: 'back.out(2.2)' }, 66 + i * 2.5));
    // шаг 4: файлы и готовый ролик
    grow(b3, 76, 3);
    if (desk) {
      tl.to(chat, { autoAlpha: 0.32, duration: 6 }, 82);
      tl.fromTo(phone, { autoAlpha: 0, xPercent: 35, scale: 0.86, rotate: 6 }, { autoAlpha: 1, xPercent: 0, scale: 1, rotate: 0, duration: 7 }, 82);
    } else {
      tl.to(chat, { autoAlpha: 0.28, scale: 0.95, duration: 6 }, 82);
      tl.fromTo(phone, { autoAlpha: 0, yPercent: 38, scale: 0.84, rotate: 5 }, { autoAlpha: 1, yPercent: 0, scale: 1, rotate: 0, duration: 7 }, 82);
    }
    tl.fromTo(tag, { autoAlpha: 0, scale: 2.2, rotate: -12 }, { autoAlpha: 1, scale: 1, rotate: 6, duration: 2.6, ease: 'back.out(1.8)' }, 90);
    tl.set({}, {}, 100);
    frame(0);
    return () => { lastText = null; lastStep = -1; };
  });

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      gsap.to(intro, { p: 1, duration: 1.7, ease: 'none', onUpdate: () => frame(lastT) });
    }, { threshold: 0.9 });
    io.observe($('.chat__input'));
  } else intro.p = 1;

  // шрифт и картинки догрузились: пересчитать высоты
  addEventListener('load', () => ScrollTrigger.refresh(), { once: true });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
}
