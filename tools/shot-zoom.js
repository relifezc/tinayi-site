const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = 'https://tinayi.com';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  for (const [w, h] of [[1500, 780], [1620, 900]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(() => {
      localStorage.setItem('club_intro_seen', '1');
      localStorage.setItem('bgm_asked', '1');
    });
    const p = await ctx.newPage();
    await p.goto(BASE + '/travel.html', { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(2600);
    const r = await p.evaluate(() => {
      const cs = getComputedStyle(document.body, '::before');
      return { left: getComputedStyle(document.body).getPropertyValue('--content-left'), size: cs.backgroundSize, pos: cs.backgroundPosition, heroH: Math.round(document.querySelector('.page-hero').getBoundingClientRect().height) };
    });
    console.log(w + 'x' + h, JSON.stringify(r));
    await p.screenshot({ path: `tools/sakura-${w}.png` });
    await ctx.close();
  }
  await b.close();
})();
