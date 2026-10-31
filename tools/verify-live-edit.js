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
  await p.waitForTimeout(2500);
  const login = await p.evaluate(async (c) => {
    const r = await cloud.auth.signInWithPassword({ email: c.email, password: c.password });
    return r && r.error ? String(r.error.message) : 'ok';
  }, { email: EMAIL, password: 'Probe123456!' });
  console.log('login', login);

  await p.goto(BASE + '/travel-edit.html?id=999999', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3000);
  await p.evaluate(() => {
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
    document.querySelectorAll('.bgm-ask').forEach((x) => x.remove());
  });
  const info = await p.evaluate(() => ({
    rules: [...document.querySelectorAll('.te-rules li')].map((e) => e.innerText.trim()).slice(0, 8),
    lock: (document.querySelector('.te-lock') || {}).innerText || '',
    hasForm: !!document.querySelector('#teBody'),
  }));
  console.log(JSON.stringify(info, null, 1));
  await p.screenshot({ path: 'tools/live-edit.png', fullPage: false });
  await b.close();
})();
