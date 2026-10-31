const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  await p.goto('https://tianyi-anime-memorial.app.workbuddy.host/?sharecode=AAKI7O2HBS', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
    const m = document.getElementById('introModal');
    if (m) { m.classList.remove('is-open'); m.setAttribute('aria-hidden', 'true'); }
  });
  await p.evaluate(() => document.getElementById('identity').scrollIntoView());
  await p.waitForTimeout(2500);
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/gen2-clean.png' });
  await b.close();
})();
