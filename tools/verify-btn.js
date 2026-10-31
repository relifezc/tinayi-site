const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  await p.route('**/*.supabase.co/**', (r) => r.abort());
  await p.goto('http://127.0.0.1:8791/index.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(2000);
  await p.evaluate(() => { document.querySelectorAll('.modal-backdrop').forEach(x=>x.remove()); const m=document.getElementById('introModal'); if(m){m.classList.remove('is-open');m.setAttribute('aria-hidden','true');} });
  const btns = await p.evaluate(() => Array.from(document.querySelectorAll('#eraIndex .era-btn')).map(b => ({
    name: b.querySelector('.era-btn-name').textContent.trim(),
    meta: b.querySelector('.era-btn-meta').textContent.trim(),
    href: b.getAttribute('href')
  })));
  console.log(JSON.stringify(btns, null, 1));
  await p.evaluate(() => document.getElementById('group').scrollIntoView());
  await p.waitForTimeout(1000);
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/era-btns.png' });
  await b.close();
})();
