const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGEERR ' + String(e).slice(0, 180)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 140)); });

  // 首页：届别索引
  await p.goto('http://127.0.0.1:8791/index.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
    const m = document.getElementById('introModal'); if (m) { m.classList.remove('is-open'); m.setAttribute('aria-hidden','true'); }
  });
  const idx = await p.evaluate(() => ({
    cards: Array.from(document.querySelectorAll('#eraIndex .era-card')).map((c) => ({
      name: c.querySelector('.era-card-name').textContent.trim(),
      meta: c.querySelector('.era-card-meta').textContent.trim(),
      href: c.getAttribute('href'),
      empty: c.classList.contains('is-empty')
    }))
  }));
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/era-index.png' });

  // 20届页面
  await p.goto('http://127.0.0.1:8791/era.html?era=20', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(2500);
  const e20 = await p.evaluate(() => ({
    title: (document.getElementById('eraTitle') || {}).textContent,
    meta: (document.getElementById('eraMeta') || {}).textContent,
    albums: document.querySelectorAll('#eraContent .album').length,
    photos: document.querySelectorAll('#eraContent .photo-grid img').length,
    hasMemo: !!document.querySelector('#eraContent .memo-card')
  }));
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/era-20.png' });

  // 21届页面
  await p.goto('http://127.0.0.1:8791/era.html?era=21', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(2500);
  const e21 = await p.evaluate(() => ({
    title: (document.getElementById('eraTitle') || {}).textContent,
    meta: (document.getElementById('eraMeta') || {}).textContent,
    albums: document.querySelectorAll('#eraContent .album').length,
    photos: document.querySelectorAll('#eraContent .photo-grid img').length
  }));

  // 18届（空）页面
  await p.goto('http://127.0.0.1:8791/era.html?era=18', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(2000);
  const e18 = await p.evaluate(() => ({
    title: (document.getElementById('eraTitle') || {}).textContent,
    meta: (document.getElementById('eraMeta') || {}).textContent,
    emptyText: (document.querySelector('#eraContent .album-empty') || {}).textContent || ''
  }));

  console.log(JSON.stringify({ idx, e20, e21, e18, errs: errs.slice(0, 8) }, null, 2));
  await b.close();
})();
