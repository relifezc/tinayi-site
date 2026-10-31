const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const codes = [];
  p.on('response', (r) => { const u = r.url(); if (u.includes('arc/search')) codes.push(r.status() + ' ' + u.slice(-80)); });
  await p.goto('https://space.bilibili.com/380524259/video', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(9000);
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/bili-space.png' });
  console.log('arc/search responses:', JSON.stringify(codes.slice(0, 5)));
  const txt = await p.evaluate(() => document.body.innerText.slice(0, 500));
  console.log('body:', txt);
  await b.close();
})();
