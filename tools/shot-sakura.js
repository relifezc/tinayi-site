const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = 'https://tinayi.com';

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  for (const [name, w, h] of [['desk', 1440, 1100], ['mob', 414, 900]]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    await ctx.addInitScript(() => {
      localStorage.setItem('club_intro_seen', '1');
      localStorage.setItem('bgm_asked', '1');
      localStorage.setItem('club_profile_prompted', '1');
    });
    const p = await ctx.newPage();
    await p.goto(BASE + '/travel.html', { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(3000);
    await p.evaluate(() => {
      document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
      document.querySelectorAll('.modal').forEach((m) => m.classList.remove('is-open'));
      document.querySelectorAll('.bgm-ask').forEach((x) => x.remove());
      document.querySelectorAll('img[loading="lazy"]').forEach((i) => (i.loading = 'eager'));
    });
    await p.waitForTimeout(1200);
    const info = await p.evaluate(() => {
      const cs = getComputedStyle(document.body, '::before');
      const cs2 = getComputedStyle(document.body, '::after');
      const hero = document.querySelector('.page-hero--cover');
      return {
        sakura: document.body.hasAttribute('data-sakura'),
        before: cs.backgroundImage.slice(0, 160),
        after: cs2.backgroundColor,
        heroBefore: hero ? getComputedStyle(hero, '::before').backgroundImage.slice(0, 120) : null,
        title: (document.querySelector('.page-title') || {}).innerText || '',
      };
    });
    console.log(name, JSON.stringify(info));
    await p.screenshot({ path: `tools/sakura-${name}.png`, clip: { x: 0, y: 0, width: w, height: Math.min(h, 900) } });
    await ctx.close();
  }
  await b.close();
})();
