// Финал, вид Б «Стена хитов» (проба 5, выбор владельца 12.12). За заголовком и кнопкой стоит стена из тех же обложек хитов в несколько рядов,
// притушенная. Когда финал входит в экран, по стене один раз проходит волна света слева направо: обложки на миг
// загораются в полный цвет, и стена остаётся в полутоне. На большом экране мягкое пятно света идёт за курсором
// (под ним обложки в полном цвете), на телефоне стена медленно дышит сама. Под текстом и кнопкой затемнение.
// Движение только transform и opacity. Вне экрана всё стоит. Без движения (reduce): готовая стена в полутоне.
// Обложки берутся из ленты .belt финала (она остаётся в разметке: источник и вид без скрипта). Место под стену
// (отступ сверху и скрытая лента) задано в styles.css заранее, чтобы при подгрузке модуля страница не прыгала.
import './stena.css';

const RAT = 427 / 240;

export function init(el) {
  const belt = el.querySelector('.belt'), inn = el.querySelector('.fin__in');
  if (!belt || !inn || el.classList.contains('vfb')) return;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const srcs = Array.from(new Set(Array.from(belt.querySelectorAll('img'), (i) => i.getAttribute('src'))));
  if (srcs.length < 4) return;
  el.classList.add('vfb');
  if (!fine) el.classList.add('vfb--br');

  const wall = document.createElement('div');
  wall.className = 'vfb__wall';
  wall.setAttribute('aria-hidden', 'true');
  el.insertBefore(wall, el.firstChild);

  let tilt = null, lamp = null, lin = null, cw0 = 0, built = 0;
  const build = () => {
    const w = el.clientWidth, h = el.clientHeight;
    const cw = w >= 1024 ? 150 : w >= 720 ? 124 : 96, ch = Math.round(cw * RAT), g = Math.round(cw * 0.1);
    const big = Math.ceil(Math.hypot(w, h) * 1.06);
    const rows = Math.ceil(big / (ch + g)) + 1, cols = Math.ceil(big / (cw + g)) + 2;
    let html = '';
    for (let r = 0; r < rows; r++) {
      html += `<div class="vfb__r" style="transform:translate3d(${(r % 2 ? -(cw + g) / 2 : 0).toFixed(1)}px,0,0)">`;
      for (let c = 0; c < cols; c++) html += `<img class="vfb__c" src="${srcs[(r * 7 + c) % srcs.length]}" width="${cw}" height="${ch}" alt="" decoding="async">`;
      html += '</div>';
    }
    wall.style.setProperty('--cw', cw + 'px');
    wall.style.setProperty('--cg', g + 'px');
    wall.innerHTML = '<div class="vfb__br"><div class="vfb__tilt" style="width:' + big + 'px;height:' + big + 'px;left:' + ((w - big) / 2).toFixed(0) + 'px;top:' + ((h - big) / 2).toFixed(0) + 'px">' + html + '</div><i class="vfb__band"></i></div>' +
      (fine && !reduce ? '<div class="vfb__lamp"><div class="vfb__lin"></div></div>' : '') + '<i class="vfb__veil"></i>';
    tilt = wall.querySelector('.vfb__tilt');
    lamp = wall.querySelector('.vfb__lamp');
    lin = wall.querySelector('.vfb__lin');
    if (lin) { const t2 = tilt.cloneNode(true); t2.classList.add('vfb__tilt--lit'); lin.appendChild(t2); lin.style.width = w + 'px'; lin.style.height = h + 'px'; }
    // волна слева направо: задержка по месту обложки на экране
    const e = el.getBoundingClientRect();
    for (const im of tilt.querySelectorAll('.vfb__c')) {
      const b = im.getBoundingClientRect(), x = (b.left + b.width / 2 - e.left) / w, y = (b.top + b.height / 2 - e.top) / h;
      if (x < -0.2 || x > 1.2 || y < -0.2 || y > 1.2) { im.classList.add('vfb__c--far'); continue; }
      im.style.setProperty('--d', Math.round(Math.max(0, x) * 1150 + Math.max(0, y) * 160) + 'ms');
    }
    // затемнение под текстом и кнопкой: по середине блока с текстом
    const t = inn.getBoundingClientRect();
    wall.style.setProperty('--vy', ((t.top + t.height * 0.46 - e.top) / h * 100).toFixed(1) + '%');
    cw0 = w;
    built++;
  };
  build();

  // волна один раз, когда финал входит в экран
  const io = new IntersectionObserver(([x]) => {
    if (x.intersectionRatio < 0.4 || reduce) return;
    io.disconnect();
    el.classList.add('vfb--wave');
  }, { threshold: [0, 0.4] });
  io.observe(el);

  let vis = false;
  new IntersectionObserver(([x]) => {
    vis = x.isIntersecting;
    el.classList.toggle('vfb--off', !vis);
    if (!vis) { if (raf) cancelAnimationFrame(raf); raf = 0; }
  }).observe(el);

  // пятно света за курсором (только мышь; пятно плавно догоняет курсор)
  let raf = 0, tx = 0, ty = 0, lx = 0, ly = 0, on = false, R = 0;
  const put = () => {
    if (!lamp) return;
    lamp.style.transform = `translate3d(${(lx - R).toFixed(1)}px,${(ly - R).toFixed(1)}px,0)`;
    lin.style.transform = `translate3d(${(R - lx).toFixed(1)}px,${(R - ly).toFixed(1)}px,0)`;
  };
  const step = () => {
    raf = 0;
    if (!vis || !lamp) return;
    lx += (tx - lx) * 0.16;
    ly += (ty - ly) * 0.16;
    put();
    if (Math.abs(tx - lx) > 0.3 || Math.abs(ty - ly) > 0.3) raf = requestAnimationFrame(step);
  };
  if (fine && !reduce) {
    el.addEventListener('pointermove', (ev) => {
      if (ev.pointerType !== 'mouse' || !lamp) return;
      const e = el.getBoundingClientRect();
      tx = ev.clientX - e.left;
      ty = ev.clientY - e.top;
      R = lamp.offsetWidth / 2;
      if (!on) { on = true; lx = tx; ly = ty; put(); el.classList.add('vfb--lamp'); }
      if (!raf && vis) raf = requestAnimationFrame(step);
    }, { passive: true });
    el.addEventListener('pointerleave', () => { on = false; el.classList.remove('vfb--lamp'); }, { passive: true });
  }

  let rt = 0;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if (Math.abs(el.clientWidth - cw0) < 2) return;
      build();
      on = false;
      el.classList.remove('vfb--lamp');
    }, 160);
  }, { passive: true });
}
