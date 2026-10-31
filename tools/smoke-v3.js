const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const fs = require('fs');
const probe = JSON.parse(fs.readFileSync(process.env.TEMP + '/probe.json', 'utf8'));
const BASE = process.env.SITE || 'http://127.0.0.1:8099';
const pages = [
  ['index.html', 5000],
  ['era.html?era=20', 4000],
  ['photos.html?era=20', 4500],
  ['memoir.html', 3500],
  ['docs.html?era=19', 3500],
  ['discuss.html', 4000],
  ['notices.html', 2500],
  ['favorites.html', 2500],
  ['requests.html', 2500],
  ['travel.html', 3000],
  ['travel-post.html?id=tokyo-2026', 3000],
  ['changelog.html', 2000],
  ['admin.html', 3000]
];
const L = (...a) => console.log(...a);

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  let errs = [];
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errs.push(m.text().slice(0, 140)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + String(e).slice(0, 140)));
  p.on('dialog', (d) => d.accept());

  const rows = [];
  for (const [url, wait] of pages) {
    errs = [];
    await p.goto(BASE + '/' + url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    if (url === 'index.html') {
      await p.waitForTimeout(2000);
      await p.evaluate(async (c) => { await cloud.auth.signInWithPassword({ email: c.email, password: c.password }); }, probe);
    }
    await p.waitForTimeout(wait);
    const info = await p.evaluate(() => ({
      figs: document.querySelectorAll('figure').length,
      grids: document.querySelectorAll('.photo-grid').length,
      imgs: document.querySelectorAll('img').length,
      broken: Array.from(document.querySelectorAll('img')).filter((i) => i.complete && i.naturalWidth === 0).length,
      lock: document.querySelectorAll('.sc-lock').length,
      nav: document.querySelectorAll('.snav a').length
    }));
    rows.push({ url, ...info, errs: errs.slice(0, 3) });
    L(url, JSON.stringify(rows[rows.length - 1]));
  }
  const bad = rows.filter((r) => r.errs.length || r.broken > 0);
  L('SUMMARY', JSON.stringify({ pages: rows.length, bad: bad.length, detail: bad }));
  await b.close();
})().catch((e) => { console.log('FATAL ' + e); process.exit(1); });
