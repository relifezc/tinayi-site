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
  const r1 = await p.evaluate(async (c) => {
    const r = await cloud.auth.signInWithPassword({ email: c.email, password: c.password });
    return { err: r.error ? String(r.error.message) : null, uidNow: state.user && state.user.id };
  }, { email: EMAIL, password: 'Probe123456!' });
  console.log('signin', JSON.stringify(r1));
  await p.waitForTimeout(1500);
  const ls = await p.evaluate(() => Object.keys(localStorage).filter((k) => /auth|supabase|club/i.test(k)));
  console.log('ls keys', JSON.stringify(ls));
  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3000);
  const r2 = await p.evaluate(() => ({
    uid: state.user && state.user.id,
    nav: (document.querySelector('.auth-name') || {}).innerText || '(未登录)',
  }));
  console.log('reload', JSON.stringify(r2));
  await b.close();
})();
