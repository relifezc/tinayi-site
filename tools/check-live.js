const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage();
  await p.goto('https://tianyi-anime-memorial.app.workbuddy.host/?sharecode=AAKI7O2HBS', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(4000);
  const d = await p.evaluate(() => ({
    title: document.title,
    hasBili: !!document.getElementById('biliProfile') && (document.getElementById('biliProfile').innerText || '').includes('天翼娘'),
    cards: document.querySelectorAll('.bili-card').length,
    hasReviewBtn: !!document.getElementById('reviewBtn'),
    hasDiscuss: !!document.getElementById('discuss')
  }));
  console.log(JSON.stringify(d));
  await b.close();
})();
