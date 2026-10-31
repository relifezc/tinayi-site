const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage();
  const bad = [];
  p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); });
  p.on('requestfailed', (r) => bad.push('FAIL ' + r.url() + ' ' + (r.failure() || {}).errorText));
  await p.goto('http://127.0.0.1:8790/?mock=1&anon=0', { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(3000);
  const d = await p.evaluate(() => ({ wbc: typeof window.WorkBuddyCloud, search: location.search }));
  console.log(JSON.stringify(d));
  console.log('--- bad ---'); console.log(bad.join('\n'));
  await b.close();
})();
