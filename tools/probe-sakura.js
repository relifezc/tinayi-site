const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = 'https://tinayi.com';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('club_intro_seen', '1');
    localStorage.setItem('bgm_asked', '1');
    localStorage.setItem('club_profile_prompted', '1');
  });
  const p = await ctx.newPage();
  await p.goto(BASE + '/travel.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  const r = await p.evaluate(() => {
    const d = document.querySelector('.page-desc');
    const k = document.querySelector('.page-kicker');
    const t = document.querySelector('.page-title');
    const st = (e) => (e ? { tag: e.className, color: getComputedStyle(e).color, shadow: getComputedStyle(e).textShadow, size: getComputedStyle(e).fontSize } : null);
    return { desc: st(d), kicker: st(k), title: st(t), ink: getComputedStyle(document.documentElement).getPropertyValue('--ink'), ink2: getComputedStyle(document.documentElement).getPropertyValue('--ink-2') };
  });
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
