const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = 'https://tinayi.com';

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('club_intro_seen', '1');
    localStorage.setItem('bgm_asked', '1');
  });
  const p = await ctx.newPage();
  const errs = [];
  p.on('requestfailed', (r) => errs.push('FAIL ' + r.url().slice(0, 80) + ' ' + (r.failure() || {}).errorText));
  p.on('response', (r) => { if (r.status() >= 500) errs.push('5xx ' + r.status() + ' ' + r.url().slice(0, 80)); });

  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);

  // 打开登录弹窗，用假账号试一次：应该拿到「邮箱或密码不对」，说明登录链路通了
  await p.evaluate(() => {
    document.querySelectorAll('.modal').forEach((m) => { m.classList.remove('is-open'); m.setAttribute('aria-hidden', 'true'); });
    document.getElementById('loginModal').classList.add('is-open');
    document.getElementById('loginModal').setAttribute('aria-hidden', 'false');
  });
  await p.waitForTimeout(400);
  await p.fill('#pwdEmail', 'nobody@example.com');
  await p.fill('#pwdPassword', 'wrongpass123');
  await p.click('#pwdSubmit');
  await p.waitForTimeout(4000);
  const status = await p.evaluate(() => (document.getElementById('pwdStatus') || {}).innerText || '');
  console.log('loginStatus =', JSON.stringify(status.trim()));
  await p.screenshot({ path: 'tools/check-login.png' });

  await p.goto(BASE + '/travel.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  const tt = await p.evaluate(() => ({ title: document.title, h: document.body.scrollHeight }));
  console.log('travel =', JSON.stringify(tt));

  console.log('problems =', JSON.stringify(errs.slice(0, 8)));
  await b.close();
})();
