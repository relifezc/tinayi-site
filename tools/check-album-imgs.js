const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const URL = 'https://tianyi-anime-memorial.app.workbuddy.host/?sharecode=AAKI7O2HBS';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 950 } });
  await p.goto(URL, { waitUntil: 'networkidle', timeout: 90000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const m = document.getElementById('introModal');
    if (m) { m.classList.remove('is-open'); m.setAttribute('aria-hidden', 'true'); }
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
  });
  for (const t of await p.$$('.era-toggle')) {
    if (((await t.textContent()) || '').includes('20届')) { await t.evaluate((e) => e.click()); break; }
  }
  await p.waitForTimeout(4000);
  const res = await p.evaluate(() => {
    const out = [];
    document.querySelectorAll('img').forEach((i) => {
      const r = i.getBoundingClientRect();
      const vis = r.width > 4 && r.height > 4 && r.top < window.innerHeight && r.bottom > 0;
      if (!vis) return;
      out.push({ src: i.getAttribute('src'), nw: i.naturalWidth, w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), complete: i.complete, loading: i.loading });
    });
    return out;
  });
  console.log('可见图片数:', res.length);
  console.log('未加载完成的:', JSON.stringify(res.filter((r) => !r.complete || r.nw === 0), null, 1));
  await b.close();
})();
