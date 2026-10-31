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
  p.on('pageerror', (e) => console.log('  pageerror:', String(e).slice(0, 200)));
  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2200);
  await p.evaluate(async (c) => { await cloud.auth.signInWithPassword({ email: c.email, password: c.password }); }, { email: EMAIL, password: 'Probe123456!' });
  await p.waitForTimeout(600);

  await p.goto(BASE + '/requests.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4500);
  await p.evaluate(() => {
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
    document.querySelectorAll('.modal.is-open').forEach((x) => x.remove());
    document.querySelectorAll('.bgm-ask').forEach((x) => x.remove());
  });
  const info = await p.evaluate(() => ({
    bar: (document.querySelector('.sc-admin-bar') || {}).innerText || '(无身份条)',
    items: document.querySelectorAll('.sc-item').length,
    badges: [...document.querySelectorAll('.sc-badge')].map((b) => b.innerText),
    yes: document.querySelectorAll('[data-td-yes]').length,
    no: document.querySelectorAll('[data-td-no]').length,
    footer: (document.querySelectorAll('.sc-state')[0] || {}).innerText || '',
  }));
  console.log(JSON.stringify(info, null, 1));
  await p.screenshot({ path: 'tools/live-requests.png' });
  await b.close();
})();
