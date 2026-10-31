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
  await p.waitForTimeout(2000);
  await p.evaluate(async (c) => { await cloud.auth.signInWithPassword({ email: c.email, password: c.password }); }, { email: EMAIL, password: 'Probe123456!' });
  await p.waitForTimeout(800);
  await p.goto(BASE + '/travel-edit.html?id=e-2', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3000);
  const r = await p.evaluate(async () => {
    const out = {
      hasForm: !!document.getElementById('teForm'),
      winCloud: typeof window.cloud,
      cloudVar: typeof cloud,
      stateVar: typeof state,
      user: (typeof state !== 'undefined' && state.user) ? state.user.id.slice(0, 6) : null,
      lockHidden: document.getElementById('teLock').hidden,
      lockText: document.getElementById('teLock').innerText.slice(0, 80),
      scripts: [...document.querySelectorAll('script[src]')].map((s) => s.getAttribute('src')),
    };
    try {
      const q = await cloud.database.from('club_entries').select('id,title,images,status').eq('id', '2').limit(1);
      out.q = q.error ? String(q.error.message) : (q.data && q.data.length) + ':' + JSON.stringify(q.data && q.data[0] && q.data[0].title);
    } catch (e) { out.q = 'throw ' + e.message; }
    return out;
  });
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
