const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage();
  await p.route('**/workbuddy-cloud-sdk**', (r) => r.abort());
  await p.goto('http://127.0.0.1:8790/?mock=1&anon=0', { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(2000);
  const d = await p.evaluate(() => ({
    scripts: Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src')),
    wbc: typeof window.WorkBuddyCloud,
    mockParam: new URLSearchParams(location.search).get('mock')
  }));
  console.log(JSON.stringify(d, null, 1));
  await b.close();
})();
