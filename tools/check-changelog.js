const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage();
  // 主页页脚入口
  await p.goto('https://tianyi-anime-memorial.app.workbuddy.host/?sharecode=AAKI7O2HBS', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(2500);
  const footer = await p.evaluate(() => ({
    links: Array.from(document.querySelectorAll('.footer a')).map((a) => ({ t: a.textContent.trim(), h: a.getAttribute('href') }))
  }));
  // 更新日志页
  await p.goto('https://tianyi-anime-memorial.app.workbuddy.host/changelog.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(2000);
  const cl = await p.evaluate(() => ({
    title: document.title,
    h1: (document.querySelector('.cl-title') || {}).textContent || '',
    date: (document.querySelector('.cl-date') || {}).textContent || '',
    head: (document.querySelector('.cl-head') || {}).textContent || '',
    body: (document.querySelector('.cl-body') || {}).innerText || ''
  }));
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/changelog.png' });
  console.log(JSON.stringify({ footer, cl }, null, 2));
  await b.close();
})();
