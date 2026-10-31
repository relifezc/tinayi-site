const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const URL = 'https://tianyi-anime-memorial.app.workbuddy.host/?sharecode=AAKI7O2HBS';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 950 } });
  const failed = [];
  p.on('response', (r) => { if (r.status() >= 400) failed.push(r.status() + ' ' + r.url().slice(-70)); });
  await p.goto(URL, { waitUntil: 'networkidle', timeout: 90000 });
  await p.waitForTimeout(3000);
  await p.evaluate(() => {
    const m = document.getElementById('introModal');
    if (m) { m.classList.remove('is-open'); m.setAttribute('aria-hidden', 'true'); }
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
  });
  for (const t of await p.$$('.era-toggle')) {
    if (((await t.textContent()) || '').includes('20届')) { await t.evaluate((e) => e.click()); break; }
  }
  await p.waitForTimeout(2000);
  // 滚到底触发懒加载
  await p.evaluate(async () => {
    for (let i = 0; i < 12; i++) { window.scrollBy(0, 700); await new Promise((r) => setTimeout(r, 220)); }
  });
  await p.waitForTimeout(2500);
  const imgs = await p.$$eval('img', (n) => n.map((i) => ({
    src: i.currentSrc || i.src, w: i.naturalWidth, h: i.naturalHeight, loading: i.loading
  })));
  console.log(JSON.stringify({
    total: imgs.length,
    broken: imgs.filter((i) => i.w === 0).map((i) => i.src.slice(-60)),
    zeroBox: await p.$$eval('img', (n) => n.filter((i) => { const r = i.getBoundingClientRect(); return r.width === 0 || r.height === 0; }).length),
    httpFailed: failed.slice(0, 15)
  }, null, 2));
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/shot-album.png' });
  await b.close();
})();
