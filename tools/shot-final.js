const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const URL = 'https://tianyi-anime-memorial.app.workbuddy.host/?sharecode=AAKI7O2HBS';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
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
  await p.waitForTimeout(5000);
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/final-01.png' });

  // 06
  for (const a of await p.$$('a')) {
    if ((await a.textContent() || '').trim() === '文档') { await a.evaluate((e) => e.click()); break; }
  }
  await p.waitForTimeout(1500);
  const ts = await p.$$('.era-toggle');
  for (const t of ts) { if (((await t.textContent()) || '').includes('20届')) { await t.evaluate((e) => e.click()); break; } }
  await p.waitForTimeout(2500);
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/final-06.png' });
  await b.close();
})();
