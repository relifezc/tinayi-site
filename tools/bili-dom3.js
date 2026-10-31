const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto('https://space.bilibili.com/380524259/video', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(10000);
  for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, 1400); await p.waitForTimeout(700); }
  await p.waitForTimeout(2500);
  const info = await p.evaluate(() => {
    const hrefs = [];
    document.querySelectorAll('a').forEach((a) => { const h = a.getAttribute('href') || ''; if (h.includes('BV') || h.includes('video')) hrefs.push(h); });
    const cards = document.querySelectorAll('.bili-video-card');
    return { hrefs: hrefs.slice(0, 10), cardCount: cards.length, htmlSample: (cards[0] && cards[0].outerHTML.slice(0, 600)) || 'none' };
  });
  console.log(JSON.stringify(info, null, 1));
  await b.close();
})();
