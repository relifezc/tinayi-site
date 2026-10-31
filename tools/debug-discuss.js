const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const logs = [];
  p.on('console', (m) => logs.push(m.type() + ': ' + m.text().slice(0, 160)));
  p.on('pageerror', (e) => logs.push('PAGEERROR: ' + String(e).slice(0, 300)));
  await p.goto('http://127.0.0.1:8790/?mock=1&anon=0', { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(4000);
  const dump = await p.evaluate(() => ({
    hasCloud: typeof cloud !== 'undefined' && !!cloud,
    postListExists: !!document.getElementById('postList'),
    postListHTML: (document.getElementById('postList') || {}).innerHTML || ''
  }));
  console.log(JSON.stringify(dump, null, 1));
  console.log('--- logs ---');
  console.log(logs.slice(-20).join('\n'));
  await b.close();
})();
