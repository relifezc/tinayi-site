const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = 'https://tinayi.com';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('club_intro_seen', '1');
    localStorage.setItem('bgm_asked', '1');
    localStorage.setItem('club_ra_bg_v2', JSON.stringify([{ src: 'assets/random/r01.jpg', name: 'test' }]));
  });
  const p = await ctx.newPage();
  for (const url of ['/travel-post.html?id=kansai', '/travel-edit.html?id=kansai']) {
    await p.goto(BASE + url, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(2800);
    const r = await p.evaluate(() => ({
      url: location.pathname,
      inlineBg: document.body.style.backgroundImage || '(空)',
      veil: !!document.getElementById('raVeil'),
      ra: !!window.__randomArt,
    }));
    console.log(JSON.stringify(r));
  }
  await b.close();
})();
