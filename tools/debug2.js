const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage();
  const logs = [];
  p.on('console', (m) => logs.push(m.type() + ': ' + m.text().slice(0, 200)));
  await p.goto('http://127.0.0.1:8790/?mock=1&anon=0', { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(3000);
  const d = await p.evaluate(() => ({
    wbc: typeof window.WorkBuddyCloud,
    wbcCreate: typeof (window.WorkBuddyCloud && window.WorkBuddyCloud.createWorkBuddyCloud),
    cloudType: typeof cloud,
    cloudTruthy: !!cloud,
    stateUser: (typeof state !== 'undefined' && state && state.user) ? state.user.id : null
  }));
  console.log(JSON.stringify(d));
  console.log('--- logs ---'); console.log(logs.join('\n'));
  await b.close();
})();
