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
  await p.goto(BASE + '/era.html?era=19', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4000);
  await p.evaluate(() => { document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove()); document.querySelectorAll('.bgm-ask').forEach((x) => x.remove()); });
  await p.screenshot({ path: 'tools/live-era19.png' });
  await p.evaluate(() => window.scrollTo(0, 1200));
  await p.waitForTimeout(1200);
  await p.screenshot({ path: 'tools/live-era19b.png' });
  await b.close();
})();
