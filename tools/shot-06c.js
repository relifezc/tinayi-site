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
  await p.evaluate(() => document.getElementById('docs').scrollIntoView());
  await p.waitForTimeout(1500);
  await p.evaluate(() => {
    const d = document.getElementById('docs');
    const h = Array.from(d.querySelectorAll('.era-toggle')).find((x) => x.textContent.includes('20届'));
    if (h) h.click();
  });
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const d = document.getElementById('docs');
    window.scrollTo(0, d.getBoundingClientRect().top + window.scrollY - 70);
  });
  await p.waitForTimeout(1800);
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/final-06c.png' });
  const n = await p.$$eval('#docs .doc-title', (x) => x.length);
  console.log('docs 内标题数:', n);
  await b.close();
})();
