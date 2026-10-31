const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGEERROR: ' + String(e).slice(0, 300)));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text().slice(0, 200)); });
  await p.goto('http://127.0.0.1:8790/?mock=1&anon=0', { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(3500);
  const d = await p.evaluate(() => ({
    wbc: typeof window.WorkBuddyCloud,
    wbcCreate: typeof (window.WorkBuddyCloud || {}).createWorkBuddyCloud,
    statMembers: (document.getElementById('statMembers') || {}).textContent,
    statOnline: (document.getElementById('statOnline') || {}).textContent,
    statGroup: (document.getElementById('statGroup') || {}).textContent
  }));
  console.log(JSON.stringify(d, null, 1));
  console.log('--- errors ---'); console.log(errs.join('\n') || '(none)');
  await b.close();
})();
