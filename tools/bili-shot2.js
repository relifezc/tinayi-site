const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto('https://space.bilibili.com/380524259/video', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(11000);
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/bili-space2.png' });
  const txt = await p.evaluate(() => document.body.innerText.slice(0, 800));
  console.log(txt);
  await b.close();
})();
