const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = 'https://tinayi.com';

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('club_intro_seen', '1');
    localStorage.setItem('bgm_asked', '1');
    // 复现用户状态：之前右键选过一张随机壁纸
    localStorage.setItem('club_ra_bg_v2', JSON.stringify([{ src: 'assets/random/r01.jpg', name: 'test' }]));
  });
  const p = await ctx.newPage();

  // 1) 旅行页：不该被随机壁纸和白纱覆盖
  await p.goto(BASE + '/travel.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3200);
  const travel = await p.evaluate(() => ({
    inlineBg: document.body.style.backgroundImage || '(空)',
    veil: !!document.getElementById('raVeil'),
    sakura: document.body.hasAttribute('data-sakura'),
    saved: !!localStorage.getItem('club_ra_bg_v2'),
    beforeBg: getComputedStyle(document.body, '::before').backgroundImage.slice(0, 80),
  }));
  console.log('travel', JSON.stringify(travel));
  await p.evaluate(() => {
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
    document.querySelectorAll('.bgm-ask').forEach((x) => x.remove());
  });
  await p.waitForTimeout(600);
  await p.screenshot({ path: 'tools/fix-travel.png' });

  // 2) 首页：随机壁纸照旧恢复，功能没被误伤
  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3200);
  const home = await p.evaluate(() => ({
    inlineBg: (document.body.style.backgroundImage || '(空)').slice(0, 70),
    veil: !!document.getElementById('raVeil'),
  }));
  console.log('home', JSON.stringify(home));

  await b.close();
})();
