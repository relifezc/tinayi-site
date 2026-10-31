const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const fails = [];
  p.on('response', (r) => { if (r.url().includes('identity') && r.status() >= 400) fails.push(r.status() + ' ' + r.url().split('/').pop()); });
  await p.goto('https://tianyi-anime-memorial.app.workbuddy.host/?sharecode=AAKI7O2HBS', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(2000);
  // 滚到 gen2 卡片
  await p.evaluate(() => { const g = document.querySelector('img[src*="gen2"]'); if (g) g.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(3000);
  const d = await p.evaluate(() => Array.from(document.querySelectorAll('#identity .id-card img')).map((i) => ({
    src: i.getAttribute('src').split('/').pop(), w: i.naturalWidth, h: i.naturalHeight, complete: i.complete
  })));
  console.log(JSON.stringify({ d, fails }, null, 2));
  await b.close();
})();
