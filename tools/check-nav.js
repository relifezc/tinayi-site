const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage();
  await p.goto('https://tianyi-anime-memorial.app.workbuddy.host/?sharecode=AAKI7O2HBS', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(3000);
  const d = await p.evaluate(() => ({
    nav: Array.from(document.querySelectorAll('.nav-links a')).map((a) => a.textContent.trim()),
    label03: (document.querySelector('#years .label') || {}).textContent || ''
  }));
  console.log(JSON.stringify(d));
  await b.close();
})();
