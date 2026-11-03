const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = 'https://tinayi.com';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1085, height: 560 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => {
    localStorage.setItem('club_intro_seen', '1');
    localStorage.setItem('bgm_asked', '1');
  });
  const p = await ctx.newPage();
  await p.goto(BASE + '/travel.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3000);
  const info = await p.evaluate(() => {
    const bodyB = getComputedStyle(document.body, '::before');
    const hero = document.querySelector('.page-hero');
    const r = hero.getBoundingClientRect();
    return {
      contentLeft: getComputedStyle(document.documentElement).getPropertyValue('--content-left'),
      beforeSize: bodyB.backgroundSize + ' | ' + bodyB.backgroundPosition + ' | ' + bodyB.position,
      beforeRect: bodyB.content, // n/a
      heroH: Math.round(r.height),
      vh: innerHeight,
      cssVar: getComputedStyle(document.body).backgroundImage.slice(0, 60),
    };
  });
  console.log(JSON.stringify(info));
  await p.screenshot({ path: 'tools/sakura-1085.png' });
  await b.close();
})();
