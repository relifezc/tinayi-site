const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  await p.goto('https://tianyi-anime-memorial.app.workbuddy.host/?sharecode=AAKI7O2HBS', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => document.getElementById('identity').scrollIntoView());
  await p.waitForTimeout(1500);
  const d = await p.evaluate(() => {
    const cards = Array.from(document.querySelectorAll('#identity .id-card figcaption')).map((f) => f.innerText.replace(/\s+/g, ' ').trim());
    const gen2 = document.querySelector('img[src*="gen2"]');
    return {
      cards,
      gen2Loaded: gen2 ? (gen2.complete && gen2.naturalWidth > 0) : false,
      gen2Size: gen2 ? (gen2.naturalWidth + 'x' + gen2.naturalHeight) : 'missing'
    };
  });
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/gen2.png' });
  console.log(JSON.stringify(d, null, 2));
  await b.close();
})();
