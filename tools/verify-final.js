const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGEERR ' + String(e).slice(0, 150)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 150)); });
  await p.goto('https://tinayi.com/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(4000);
  await p.evaluate(() => {
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
    const m = document.getElementById('introModal');
    if (m) { m.classList.remove('is-open'); m.setAttribute('aria-hidden', 'true'); }
  });
  const d = await p.evaluate(() => ({
    title: document.title,
    supabaseType: typeof window.supabase,
    wbcType: typeof window.WorkBuddyCloud,
    biliCards: document.querySelectorAll('.bili-card').length,
    idCards: document.querySelectorAll('#identity .id-card').length,
    activeTab: (document.querySelector('.auth-tab.is-on') || {}).textContent,
    hasReviewBtn: !!document.getElementById('reviewBtn'),
    footerLinks: Array.from(document.querySelectorAll('.footer a')).map((a) => a.textContent.trim())
  }));
  console.log(JSON.stringify(d, null, 2));
  console.log('--- errs ---'); console.log(errs.slice(0, 8).join('\n') || '(none)');
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/final-domain.png' });
  await b.close();
})();
