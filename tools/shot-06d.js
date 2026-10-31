const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const URL = 'https://tianyi-anime-memorial.app.workbuddy.host/?sharecode=AAKI7O2HBS';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 120)); });
  await p.goto(URL, { waitUntil: 'networkidle', timeout: 90000 });
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
    const m = document.getElementById('introModal');
    if (m) { m.classList.remove('is-open'); m.setAttribute('aria-hidden', 'true'); }
  });
  await p.evaluate(() => document.getElementById('docs').scrollIntoView());
  await p.waitForTimeout(1200);
  await p.evaluate(() => {
    const d = document.getElementById('docs');
    Array.from(d.querySelectorAll('.era-toggle')).forEach((h) => { if (h.textContent.includes('21届')) h.click(); });
  });
  await p.waitForTimeout(2500);
  await p.evaluate(() => {
    const d = document.getElementById('docs');
    window.scrollTo(0, d.getBoundingClientRect().top + window.scrollY + 330);
  });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/final-06-21.png' });
  const bad = await p.evaluate(() => Array.from(document.querySelectorAll('#docs .doc-year')).slice(0, 40).map((e) => ({ t: e.textContent.trim(), h: Math.round(e.getBoundingClientRect().height) })).filter((x) => x.h > 26));
  console.log('换行的左侧标签:', JSON.stringify(bad));
  console.log('errs:', JSON.stringify(errs.slice(0, 5)));
  await b.close();
})();
