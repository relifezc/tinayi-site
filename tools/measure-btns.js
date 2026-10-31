const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = 'https://tinayi.com';
const EMAIL = process.argv[2];
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('club_intro_seen', '1');
    localStorage.setItem('bgm_asked', '1');
    localStorage.setItem('club_profile_prompted', '1');
  });
  const p = await ctx.newPage();
  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2200);
  await p.evaluate(async (c) => { await cloud.auth.signInWithPassword({ email: c.email, password: c.password }); }, { email: EMAIL, password: 'Probe123456!' });
  await p.goto(BASE + '/requests.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4500);
  const geo = await p.evaluate(() => {
    const y = document.querySelector('[data-td-yes]');
    const n = document.querySelector('[data-td-no]');
    const ry = y.getBoundingClientRect(), rn = n.getBoundingClientRect();
    const cs = (el) => { const s = getComputedStyle(el); return { h: s.height, p: s.padding, fs: s.fontSize, d: s.display, ai: s.alignItems }; };
    return { yes: { x: ry.x, y: ry.y, w: ry.width, h: ry.height, ...cs(y) }, no: { x: rn.x, y: rn.y, w: rn.width, h: rn.height, ...cs(n) } };
  });
  console.log(JSON.stringify(geo, null, 1));
  await b.close();
})();
