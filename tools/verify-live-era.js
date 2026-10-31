const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGEERR ' + String(e).slice(0, 150)));
  await p.goto('https://tinayi.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(3000);
  await p.evaluate(() => { document.querySelectorAll('.modal-backdrop').forEach(x=>x.remove()); const m=document.getElementById('introModal'); if(m){m.classList.remove('is-open');m.setAttribute('aria-hidden','true');} });
  const idx = await p.evaluate(() => Array.from(document.querySelectorAll('#eraIndex .era-card')).map(c => c.querySelector('.era-card-name').textContent.trim()));

  await p.goto('https://tinayi.com/era.html?era=20', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(3000);
  const e20 = await p.evaluate(() => ({
    title: (document.getElementById('eraTitle')||{}).textContent,
    photos: document.querySelectorAll('#eraContent .photo-grid img').length,
    hasMemo: !!document.querySelector('#eraContent .memo-card')
  }));
  console.log(JSON.stringify({ idx, e20, errs: errs.slice(0,5) }, null, 2));
  await b.close();
})();
