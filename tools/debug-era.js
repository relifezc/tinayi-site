const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage();
  const logs = [];
  p.on('console', (m) => logs.push(m.type() + ': ' + m.text().slice(0, 160)));
  p.on('pageerror', (e) => logs.push('PAGEERR: ' + String(e).slice(0, 250)));
  await p.route('**/*.supabase.co/**', (r) => r.abort());
  await p.goto('http://127.0.0.1:8791/index.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(3000);
  const d = await p.evaluate(() => {
    let fn = { renderEraIndex: typeof renderEraIndex, renderYears: typeof renderYears, renderEraPage: typeof renderEraPage };
    let st = null;
    try { st = (typeof state !== 'undefined') ? (state.years ? state.years.length : 'no-years') : 'no-state'; } catch (e) { st = 'err ' + e.message; }
    return {
      fn,
      state: st,
      eraIndexHTML: (document.getElementById('eraIndex') || {}).innerHTML ? document.getElementById('eraIndex').innerHTML.slice(0, 300) : '(empty)',
      eraIndexExists: !!document.getElementById('eraIndex'),
      photoGridCount: document.querySelectorAll('.photo-grid').length
    };
  });
  console.log(JSON.stringify(d, null, 2));
  console.log('--- logs ---'); console.log(logs.slice(-15).join('\n'));
  await b.close();
})();
