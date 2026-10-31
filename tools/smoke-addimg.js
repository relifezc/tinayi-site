const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = 'https://tinayi.com';
const pages = ['index.html', 'photos.html?era=21', 'photos.html?era=18', 'era.html?era=19', 'travel.html', 'discuss.html', 'requests.html', 'changelog.html'];
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('club_intro_seen', '1');
    localStorage.setItem('bgm_asked', '1');
    localStorage.setItem('club_profile_prompted', '1');
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  for (const path of pages) {
    errs.length = 0;
    await p.goto(BASE + '/' + path, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(6000);
    const info = await p.evaluate(() => ({
      clubImage: typeof window.ClubImage === 'object' && typeof window.ClubImage.shrink === 'function',
      rule: (document.querySelector('.modal-rule') || {}).innerText || '',
      addTiles: document.querySelectorAll('.entry-addimg').length,
      cards: document.querySelectorAll('.entry-card').length, hosts: document.querySelectorAll('[data-entries]').length,
    }));
    console.log(path.padEnd(22), JSON.stringify(info), errs.length ? 'ERR:' + errs.join('|') : '');
  }
  await b.close();
})();
