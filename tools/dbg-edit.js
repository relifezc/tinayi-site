const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = 'https://tinayi.com';
const EMAIL = process.argv[2];
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('club_intro_seen', '1');
    localStorage.setItem('bgm_asked', '1');
    localStorage.setItem('club_profile_prompted', '1');
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('  pageerror:', String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error') console.log('  console.err:', m.text().slice(0, 200)); });
  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  await p.evaluate(async (c) => { await cloud.auth.signInWithPassword({ email: c.email, password: c.password }); }, { email: EMAIL, password: 'Probe123456!' });
  const q = await p.evaluate(async () => {
    const out = {};
    try {
      const r = await cloud.database.from('club_entries').select('id,title,status,owner_id').eq('id', '2').limit(1);
      out.err = r.error ? (r.error.message || r.error.code) : null;
      out.rows = r.data;
    } catch (e) { out.throw = String(e && e.message); }
    out.uid = state.user && state.user.id;
    return out;
  });
  console.log('query', JSON.stringify(q));

  await p.goto(BASE + '/travel-edit.html?id=e-2', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4500);
  const dom = await p.evaluate(() => ({
    title: (document.getElementById('teTitle') || {}).value,
    lock: (document.getElementById('teLock') || {}).innerText,
    lockHidden: (document.getElementById('teLock') || {}).hidden,
    formHidden: (document.getElementById('teForm') || {}).hidden,
    loadingHidden: (document.getElementById('teLoading') || {}).hidden,
    status: (document.getElementById('teStatus') || {}).innerText,
    imgsHtml: (document.getElementById('teImgs') || {}).innerHTML.slice(0, 120),
  }));
  console.log('dom', JSON.stringify(dom));
  await p.screenshot({ path: 'tools/live-edit3.png' });
  await b.close();
})();
