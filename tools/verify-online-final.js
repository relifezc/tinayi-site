const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const URL = 'https://tianyi-anime-memorial.app.workbuddy.host/?sharecode=AAKI7O2HBS';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 120)); });
  p.on('pageerror', (e) => errs.push('PAGEERR ' + String(e).slice(0, 120)));
  await p.goto(URL, { waitUntil: 'networkidle', timeout: 90000 });
  await p.waitForTimeout(3000);
  await p.evaluate(() => {
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
    const m = document.getElementById('introModal');
    if (m) { m.classList.remove('is-open'); m.setAttribute('aria-hidden', 'true'); }
  });
  await p.evaluate(() => document.getElementById('years').scrollIntoView());
  await p.waitForTimeout(2500);
  const bili = await p.evaluate(() => ({
    profile: (document.getElementById('biliProfile') || {}).innerText || '',
    cards: document.querySelectorAll('.bili-card').length,
    coversBroken: Array.from(document.querySelectorAll('.bili-thumb img')).filter((i) => i.complete && i.naturalWidth === 0).length,
    avatarBroken: Array.from(document.querySelectorAll('.bili-avatar')).filter((i) => i.complete && i.naturalWidth === 0).length,
    label: (document.querySelector('#years .label') || {}).textContent || ''
  }));
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/online-03.png' });

  // 讨论区（仅检查结构是否渲染，SDK 在本地沙箱可能加载失败）
  await p.evaluate(() => document.getElementById('discuss').scrollIntoView());
  await p.waitForTimeout(3000);
  const discuss = await p.evaluate(() => ({
    postListText: (document.getElementById('postList') || {}).innerText || ''
  }));

  console.log(JSON.stringify({ bili, discuss, errs: errs.slice(0, 8) }, null, 2));
  await b.close();
})();
