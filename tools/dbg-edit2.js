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
    window.addEventListener('unhandledrejection', function (e) {
      console.log('REJECT ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason));
    });
    window.addEventListener('error', function (e) { console.log('ERR ' + e.message); });
  });
  const p = await ctx.newPage();
  p.on('console', (m) => { const t = m.text(); if (/REJECT|ERR /.test(t)) console.log('  >>', t.slice(0, 400)); });
  p.on('pageerror', (e) => console.log('  pageerror:', String(e).slice(0, 200)));
  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2000);
  await p.evaluate(async (c) => { await cloud.auth.signInWithPassword({ email: c.email, password: c.password }); }, { email: EMAIL, password: 'Probe123456!' });
  await p.waitForTimeout(800);

  await p.goto(BASE + '/travel-edit.html?id=e-2', { waitUntil: 'domcontentloaded' });
  for (let i = 0; i < 14; i++) {
    await p.waitForTimeout(500);
    const s = await p.evaluate(() => ({
      t: Math.round(performance.now()),
      uid: (typeof state !== 'undefined' && state.user) ? state.user.id.slice(0, 8) : null,
      title: (document.getElementById('teTitle') || {}).value,
      lock: (document.getElementById('teLock') || {}).hidden === false ? (document.getElementById('teLock').innerText || '').split('\n')[1] : '',
      formHidden: (document.getElementById('teForm') || {}).hidden,
      loadHidden: (document.getElementById('teLoading') || {}).hidden,
    }));
    console.log(JSON.stringify(s));
    if (s.title) break;
  }
  await b.close();
})();
