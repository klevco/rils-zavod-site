// Чтобы «Рилс-завод» находили поиск и нейросети (поручение 12.12.2026).
// При сборке из самой главной (index.html) получаются: служебная разметка JSON-LD в <head>, robots.txt, sitemap.xml
// и llms.txt. Цены ступеней и вопросы с ответами берутся со страницы, поэтому они не отстают от текста:
// поменял цену или вопрос в index.html, после сборки они поменяются и здесь.
// Формула «что такое Рилс-завод» одна: meta description главной. Её же берут разметка и llms.txt.
// Имена роботов нейросетей сверены 12.12.2026 по официальным страницам: OpenAI developers.openai.com/api/docs/bots,
// Anthropic support.claude.com (статья 8896518), Perplexity docs.perplexity.ai/guides/bots,
// Google developers.google.com/crawling/docs/google-extended.

const ENT = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', laquo: '«', raquo: '»', mdash: '—', ndash: '–', hellip: '…', minus: '−' };
const decode = (s) => s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1));
  return ENT[e] ?? m;
});
// блочные теги дают пробел, строчные (ссылка, жирный) снимаются без пробела, чтобы не было «бесплатно :»
const text = (h) => decode(h.replace(/<\/?(p|div|br|li|ul|ol|h\d)\b[^>]*>/gi, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();
const num = (s) => +s.replace(/\D/g, '');

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Что берём со страницы
function read(html, SITE) {
  const meta = (n) => decode((html.match(new RegExp(`<meta name="${n}" content="([^"]*)"`)) || [])[1] || '');
  const formula = meta('description');
  const title = text((html.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || '');

  // Ступени: карточки <article class="tier ..."> в блоке #stupeni
  const tiers = [...html.matchAll(/<article class="tier[^"]*">([\s\S]*?)<\/article>/g)].map(([, t]) => {
    const name = text((t.match(/<h3>([\s\S]*?)<\/h3>/) || [])[1] || '');
    const priceHtml = ((t.match(/<p class="tier__price">([\s\S]*?)<\/p>/) || [])[1] || '').replace(/<span class="tier__was">[\s\S]*?<\/span>/, '');
    const was = (t.match(/<span class="tier__was"><s>([\s\S]*?)<\/s>/) || [])[1];
    return {
      name,
      price: num(text(priceHtml)),
      from: /<small>\s*от\s*<\/small>/.test(priceHtml),
      was: was ? num(text(was)) : 0,
      who: text((t.match(/<p class="tier__who">([\s\S]*?)<\/p>/) || [])[1] || ''),
    };
  }).filter((t) => t.name && t.price);

  // Вопросы: раздел «Вопросы», каждый вопрос одной строкой <div class="q ..."> в index.html
  const abs = (u) => (/^https?:/.test(u) ? u : SITE + '/' + u.replace(/^\.?\//, ''));
  const faq = [...html.matchAll(/<div class="q[^"]*"><h3><button[^>]*>([\s\S]*?)<i aria-hidden="true"><\/i><\/button><\/h3><div class="a"[^>]*>([\s\S]*?)<\/div><\/div><\/div>\s*$/gm)]
    .map(([, q, a]) => {
      // в ответе для разметки оставляем абзацы и ссылки (их Google разрешает), остальные теги снимаем
      const keep = a
        .replace(/<a [^>]*href="([^"]+)"[^>]*>/g, (m, u) => `\u0001a href="${abs(decode(u))}"\u0002`)
        .replace(/<\/a>/g, '\u0001/a\u0002').replace(/<p>/g, '\u0001p\u0002').replace(/<\/p>/g, '\u0001/p\u0002')
        .replace(/<[^>]+>/g, '');
      const ans = decode(keep).replace(/\s+/g, ' ').trim().replace(/\u0001/g, '<').replace(/\u0002/g, '>');
      return { q: text(q), a: ans, plain: text(a) };
    });
  return { formula, title, tiers, faq };
}

const rub = (n) => n.toLocaleString('ru-RU').replace(/\s/g, ' ') + ' ₽';

function jsonld(d, SITE) {
  const author = {
    '@type': 'Person', '@id': SITE + '/#author', name: 'Богдан Клевцов', url: SITE + '/',
    sameAs: ['https://www.instagram.com/klevopus/', 'https://www.youtube.com/@klevopus', 'https://t.me/klevopus'],
  };
  const offers = d.tiers.map((t) => ({
    '@type': 'Offer', name: t.name, description: t.who,
    price: String(t.price), priceCurrency: 'RUB',
    ...(t.from ? { priceSpecification: { '@type': 'PriceSpecification', minPrice: t.price, priceCurrency: 'RUB' } } : {}),
    availability: 'https://schema.org/InStock', url: SITE + '/#stupeni', seller: { '@id': SITE + '/#author' },
  }));
  const graph = [
    { '@type': 'WebSite', '@id': SITE + '/#site', url: SITE + '/', name: 'Рилс-завод', inLanguage: 'ru', publisher: { '@id': SITE + '/#author' } },
    author,
    {
      '@type': 'Product', '@id': SITE + '/#product', name: 'Рилс-завод', description: d.formula,
      url: SITE + '/', image: SITE + '/img/og.jpg', brand: { '@type': 'Brand', name: 'Рилс-завод' }, offers,
    },
    {
      '@type': 'FAQPage', '@id': SITE + '/#faq', url: SITE + '/', inLanguage: 'ru',
      mainEntity: d.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
  ];
  // «<» внутри <script> экранируем, чтобы текст ответа не мог закрыть тег
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c');
}

function robots(SITE) {
  return `# Rils-zavod: all robots are welcome, search engines and AI assistants alike
User-agent: *
Allow: /
Clean-param: s&utm_source&utm_medium&utm_campaign&utm_content&utm_term&fbclid

# AI assistants, names from the official vendor pages (checked 2026-12-12):
# OpenAI (OAI-SearchBot, ChatGPT-User, GPTBot), Anthropic (Claude-SearchBot, Claude-User, ClaudeBot),
# Perplexity (PerplexityBot, Perplexity-User), Google (Google-Extended)
User-agent: OAI-SearchBot
User-agent: ChatGPT-User
User-agent: GPTBot
User-agent: Claude-SearchBot
User-agent: Claude-User
User-agent: ClaudeBot
User-agent: PerplexityBot
User-agent: Perplexity-User
User-agent: Google-Extended
Allow: /

Sitemap: ${SITE}/sitemap.xml
`;
}

function sitemap(SITE, day) {
  const url = (p) => `  <url><loc>${SITE}${p}</loc><lastmod>${day}</lastmod></url>`;
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${url('/')}
${url('/usloviya/')}
</urlset>
`;
}

// llms.txt: простой текст для нейросетей по предложению llmstxt.org (заголовок, выжимка, разделы со ссылками)
function llms(d, SITE) {
  const tiers = d.tiers.map((t) => `- ${t.name}: ${t.from ? 'от ' : ''}${rub(t.price)}${t.was ? ` (цена запуска, дальше ${rub(t.was)})` : ''}. ${t.who}`).join('\n');
  const faq = d.faq.map((f) => `### ${f.q}\n${f.plain}`).join('\n\n');
  return `# Рилс-завод

> ${d.formula}

Сайт: ${SITE}/
Автор: Богдан Клевцов, блог про нейросети @klevopus (Instagram, YouTube, Telegram).

## Что делает завод
- Тема: находит ролики, которые уже набирают в нише, в разы больше обычного.
- Сценарий: пишет текст по приёму, который сработал, словами автора.
- Голос: озвучивает голосом автора (копия голоса из записи 1–3 минуты).
- Аватар: ставит в кадр ИИ-двойника автора или делает ролик без лица.
- Монтаж: графика, титры, звук.
- Проверка: проверяет ролик по 260 пунктам и отдаёт готовый файл, обложку и описание. Выкладывает автор сам.

## Для кого
- Эксперты: психолог, юрист, тренер, врач, специалист по нейросетям.
- Свой бизнес: агентство недвижимости, салон, студия, магазин.
- Блог: личный, тематический, про путешествия.

## В чём работает
На компьютере, Mac или Windows, внутри ChatGPT, Claude или Gemini (подписка на нейросеть около 20 $ в месяц).
Голос, аватар и воронка в директе работают через свои сервисы, они оплачиваются отдельно; завод называет цену перед каждым платным шагом.

## Ступени и цены
Завод один во всех ступенях. Оплата один раз, это не подписка.
${tiers}

## Как купить
- [Ступени и оплата на сайте](${SITE}/#stupeni): СБП, карта российского банка или карта не из России.
- [Telegram-бот @agents_7bot](https://t.me/agents_7bot): отвечает на вопросы, принимает оплату, бесплатно пишет сценарий ролика под нишу.
- [Условия, гарантия и реквизиты](${SITE}/usloviya/)

## Вопросы и ответы
${faq}
`;
}

export default function nejroseti(SITE) {
  let page = null, root = process.cwd();
  return {
    name: 'nejroseti',
    configResolved(c) { root = c.root; },
    transformIndexHtml(html, ctx) {
      const file = ctx.filename.replace(/\\/g, '/');
      if (/\/usloviya\/index\.html$/.test(file) || !/\/index\.html$/.test(file)) return html;
      page = read(html, SITE);
      if (!page.formula || page.tiers.length < 3 || page.faq.length < 10) {
        throw new Error(`nejroseti: со страницы не прочитано нужное (формула ${!!page.formula}, ступеней ${page.tiers.length}, вопросов ${page.faq.length})`);
      }
      return [{ tag: 'script', attrs: { type: 'application/ld+json' }, children: jsonld(page, SITE), injectTo: 'head' }];
    },
    // файлы для роботов: страницу читаем с диска, потому что при сборке этот шаг идёт раньше обработки HTML
    generateBundle() {
      page = read(readFileSync(join(root, 'index.html'), 'utf8'), SITE);
      const day = new Date().toISOString().slice(0, 10);
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robots(SITE) });
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap(SITE, day) });
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: llms(page, SITE) });
    },
  };
}
