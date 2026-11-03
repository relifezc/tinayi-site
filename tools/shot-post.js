const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = 'https://tinayi.com';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('club_intro_seen', '1');
    localStorage.setItem('bgm_asked', '1');
  });
  const p = await ctx.newPage();
  await p.goto(BASE + '/travel-post.html?id=kansai', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3500);
  await p.evaluate(() => {
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
    document.querySelectorAll('.modal').forEach((m) => m.classList.remove('is-open'));
    document.querySelectorAll('.bgm-ask').forEach((x) => x.remove());
  });
  await p.waitForTimeout(800);
  await p.screenshot({ path: 'tools/sakura-post.png', clip: { x: 0, y: 0, width: 1440, height: 760 } });
  await p.goto(BASE + '/changelog.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  const head = await p.evaluate(() => ({
    first: (document.querySelector('.cl-entry .cl-date') || {}).innerText || '',
    title: (document.querySelector('.cl-entry .cl-head') || {}).innerText || '',
    n: document.querySelectorAll('.cl-entry').length,
  }));
  console.log('changelog', JSON.stringify(head));
  await b.close();
})();
