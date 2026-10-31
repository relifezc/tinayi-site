const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 150)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + String(e).slice(0, 150)));
  await p.goto('http://127.0.0.1:8790/?mock=1&anon=0', { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(2500);

  // 关闭开场弹窗
  await p.evaluate(() => {
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
    const m = document.getElementById('introModal');
    if (m) { m.classList.remove('is-open'); m.setAttribute('aria-hidden', 'true'); }
  });

  // 03 官方账号
  await p.evaluate(() => document.getElementById('years').scrollIntoView());
  await p.waitForTimeout(1200);
  const bili = await p.evaluate(() => ({
    profileText: (document.getElementById('biliProfile') || {}).innerText || '',
    cardCount: document.querySelectorAll('.bili-card').length,
    firstTitle: (document.querySelector('.bili-card .bili-t') || {}).textContent || '',
    coversBroken: Array.from(document.querySelectorAll('.bili-thumb img')).filter((i) => i.complete && i.naturalWidth === 0).length,
    avatarBroken: Array.from(document.querySelectorAll('.bili-avatar')).filter((i) => i.complete && i.naturalWidth === 0).length
  }));
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/local-03.png' });

  // 讨论区
  await p.evaluate(() => document.getElementById('discuss').scrollIntoView());
  await p.waitForTimeout(2500);
  const discuss = await p.evaluate(() => ({
    posts: document.querySelectorAll('#postList .post-item').length,
    authors: Array.from(document.querySelectorAll('.post-author-name')).map((n) => n.innerText.replace(/\s+/g, ' ').trim()),
    avatars: document.querySelectorAll('.post-author .post-avatar').length,
    roles: Array.from(document.querySelectorAll('.post-author .post-role')).map((n) => n.textContent.trim())
  }));
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/local-discuss.png' });

  console.log(JSON.stringify({ bili, discuss, errs: errs.slice(0, 10) }, null, 2));
  await b.close();
})();
