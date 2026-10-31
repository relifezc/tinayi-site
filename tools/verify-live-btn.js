const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGEERR ' + String(e).slice(0, 150)));
  await p.goto('https://tinayi.com/?v=3', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(3000);
  await p.evaluate(() => { document.querySelectorAll('.modal-backdrop').forEach(x=>x.remove()); const m=document.getElementById('introModal'); if(m){m.classList.remove('is-open');m.setAttribute('aria-hidden','true');} });
  const d = await p.evaluate(() => ({
    btns: Array.from(document.querySelectorAll('#eraIndex .era-btn')).map(b => b.querySelector('.era-btn-name').textContent.trim()),
    cssVersion: (document.querySelector('link[href*="member.css"]')||{}).href,
    jsVersion: (document.querySelector('script[src*="main.js"]')||{}).src
  }));
  console.log(JSON.stringify(d, null, 2));
  console.log('errs:', errs.slice(0,5).join(' | ') || 'none');
  await b.close();
})();
