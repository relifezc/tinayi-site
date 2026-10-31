const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage();
  await p.goto('https://tianyi-anime-memorial.app.workbuddy.host/?sharecode=AAKI7O2HBS', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
    const m = document.getElementById('introModal');
    if (m) { m.classList.remove('is-open'); m.setAttribute('aria-hidden', 'true'); }
  });
  await p.evaluate(() => document.getElementById('group').scrollIntoView());
  await p.waitForTimeout(1500);
  const d = await p.evaluate(() => ({
    eraTitles: Array.from(document.querySelectorAll('#group .era-toggle')).map((t) => t.textContent.replace(/\s+/g, ' ').trim()),
    hasJindu: document.body.innerText.includes('禁毒')
  }));
  console.log(JSON.stringify(d, null, 2));
  await b.close();
})();
