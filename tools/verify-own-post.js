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

  await p.goto(BASE + '/travel-post.html?id=e-2', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(6000);
  const post = await p.evaluate(() => ({
    title: (document.querySelector('h1') || {}).innerText || '',
    edit: (document.querySelector('.tp-edit') || {}).innerText || '(无)',
    editHref: (document.querySelector('.tp-edit') || {}).getAttribute ? (document.querySelector('.tp-edit') || {}).getAttribute('href') : '',
    note: [...document.querySelectorAll('.tp-note')].map((n) => n.innerText.trim()).slice(0, 3),
  }));
  console.log('own post', JSON.stringify(post));

  await p.goto(BASE + '/travel.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3000);
  const list = await p.evaluate(() => [...document.querySelectorAll('a[href*="travel-post.html?id="]')].map((a) => a.getAttribute('href')));
  console.log('list', JSON.stringify([...new Set(list)]));
  await b.close();
})();
