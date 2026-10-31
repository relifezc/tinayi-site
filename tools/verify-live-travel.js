const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const https = require('https');
const fs = require('fs');
const BASE = 'https://tinayi.com';
const EMAIL = process.argv[2];
const PWD = 'Probe123456!';

function head(url) {
  return new Promise((res) => {
    const req = https.request(url, { method: 'HEAD', timeout: 15000 }, (r) => {
      res({ url, code: r.statusCode, len: Number(r.headers['content-length'] || 0) });
      r.resume();
    });
    req.on('error', () => res({ url, code: 0, len: 0 }));
    req.on('timeout', () => { req.destroy(); res({ url, code: 0, len: 0 }); });
    req.end();
  });
}

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('club_intro_seen', '1');
    localStorage.setItem('bgm_asked', '1');
    localStorage.setItem('club_profile_prompted', '1');
  });
  const p = await ctx.newPage();
  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  const login = await p.evaluate(async (c) => {
    const r = await cloud.auth.signInWithPassword({ email: c.email, password: c.password });
    return r && r.error ? String(r.error.message) : 'ok';
  }, { email: EMAIL, password: PWD });
  console.log('login', login);

  // 1. 列表页
  await p.goto(BASE + '/travel.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3000);
  const list = await p.evaluate(() => {
    const cards = [...document.querySelectorAll('a,article')].filter((e) => /travel-post\.html\?id=/.test(e.getAttribute('href') || ''));
    return { hrefs: cards.map((c) => c.getAttribute('href')), text: (document.body.innerText || '').slice(0, 200) };
  });
  console.log('list', JSON.stringify(list.hrefs));

  // 2. 三篇详情
  const slugs = [['yokohama-1', 108], ['yokohama-2', 67], ['kansai', 72]];
  for (const [slug, want] of slugs) {
    await p.goto(BASE + '/travel-post.html?id=' + slug, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(3500);
    await p.evaluate(() => {
      document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
      document.querySelectorAll('.modal').forEach((m) => m.classList.remove('is-open'));
      document.querySelectorAll('.bgm-ask').forEach((x) => x.remove());
      // 触发所有懒加载
      document.querySelectorAll('img[loading="lazy"]').forEach((i) => (i.loading = 'eager'));
    });
    await p.waitForTimeout(1500);
    const info = await p.evaluate(() => ({
      title: (document.querySelector('h1') || {}).innerText || '',
      figs: document.querySelectorAll('.tp-fig').length,
      imgs: document.querySelectorAll('.tp-fig img').length,
      h2: document.querySelectorAll('h2').length,
      paras: document.querySelectorAll('.tp-article p').length,
      notes: document.querySelectorAll('.tp-note').length,
      article: !!document.querySelector('.tp-article'),
      srcs: [...document.querySelectorAll('.tp-fig img')].map((i) => i.currentSrc || i.src),
    }));
    const uniq = [...new Set(info.srcs)];
    const bad = [];
    for (let i = 0; i < uniq.length; i += 10) {
      const chunk = await Promise.all(uniq.slice(i, i + 10).map(head));
      chunk.forEach((r) => { if (r.code !== 200 || r.len < 1000) bad.push(r); });
    }
    console.log('post', slug, JSON.stringify({ title: info.title, want, figs: info.figs, imgs: info.imgs, h2: info.h2, paras: info.paras, notes: info.notes, article: info.article, uniq: uniq.length, bad: bad.length }));
    if (bad.length) console.log('  BAD', JSON.stringify(bad.slice(0, 5)));
    if (slug === 'kansai') await p.screenshot({ path: 'tools/live-kansai.png' });
  }

  // 3. 19 届
  await p.goto(BASE + '/era.html?era=19', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3500);
  const e19 = await p.evaluate(() => ({
    counters: [...document.querySelectorAll('.era-count,.group-count,.groups-count')].map((e) => e.innerText.trim()).slice(0, 6),
    text: (document.body.innerText.match(/\d+\s*组[^\n]*/) || [''])[0],
    figures: document.querySelectorAll('figure').length,
    groups: document.querySelectorAll('[data-group],.era-group').length,
  }));
  console.log('era19', JSON.stringify(e19));

  // 4. 18 届
  await p.goto(BASE + '/photos.html?era=18', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3500);
  const p18 = await p.evaluate(() => ({
    text: (document.body.innerText.match(/18[^\n]{0,30}张|\d+\s*张/) || [''])[0],
    figures: document.querySelectorAll('figure').length,
  }));
  console.log('photos18', JSON.stringify(p18));

  await b.close();
})();
