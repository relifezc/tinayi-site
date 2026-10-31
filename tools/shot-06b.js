const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const URL = 'https://tianyi-anime-memorial.app.workbuddy.host/?sharecode=AAKI7O2HBS';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  await p.goto(URL, { waitUntil: 'networkidle', timeout: 90000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
    const m = document.getElementById('introModal');
    if (m) { m.classList.remove('is-open'); m.setAttribute('aria-hidden', 'true'); }
  });
  for (const a of await p.$$('a')) {
    if ((await a.textContent() || '').trim() === '文档') { await a.evaluate((e) => e.click()); break; }
  }
  await p.waitForTimeout(2000);
  const info = await p.evaluate(() => Array.from(document.querySelectorAll('.era-block')).map((b) => ({
    head: (b.querySelector('.era-toggle') || {}).textContent.replace(/\s+/g, ' ').trim(),
    cls: b.className,
    bodyH: b.querySelector('.era-body') ? b.querySelector('.era-body').getBoundingClientRect().height : -1
  })));
  console.log('before:', JSON.stringify(info));
  await p.evaluate(() => {
    for (const b of document.querySelectorAll('.era-block')) {
      const h = b.querySelector('.era-toggle');
      if (h && h.textContent.includes('20届') && b.getClientRects().length) { h.click(); break; }
    }
  });
  await p.waitForTimeout(2500);
  const info2 = await p.evaluate(() => Array.from(document.querySelectorAll('.era-block')).map((b) => ({
    head: (b.querySelector('.era-toggle') || {}).textContent.replace(/\s+/g, ' ').trim(),
    cls: b.className,
    bodyH: b.querySelector('.era-body') ? b.querySelector('.era-body').getBoundingClientRect().height : -1
  })));
  console.log('after :', JSON.stringify(info2));
  await p.evaluate(() => window.scrollTo(0, 380));
  await p.waitForTimeout(1500);
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/final-06b.png' });
  await b.close();
})();
