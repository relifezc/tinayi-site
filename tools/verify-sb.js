const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 1000 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGEERR ' + String(e).slice(0, 200)));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  await p.goto('https://tianyi-anime-memorial.app.workbuddy.host/?sharecode=AAKI7O2HBS', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(4000);

  await p.evaluate(() => {
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
    const m = document.getElementById('introModal');
    if (m) { m.classList.remove('is-open'); m.setAttribute('aria-hidden', 'true'); }
  });

  const d = await p.evaluate(() => ({
    supabaseType: typeof window.supabase,
    hasCreateClient: typeof (window.supabase && window.supabase.createClient),
    wbcType: typeof window.WorkBuddyCloud,
    hasCodeField: !!document.getElementById('pwdCode'),
    pwdPaneHidden: (document.querySelector('[data-pane="pwd"]') || {}).classList ? document.querySelector('[data-pane="pwd"]').classList.contains('is-hidden') : null,
    phonePaneHidden: (document.querySelector('[data-pane="phone"]') || {}).classList ? document.querySelector('[data-pane="phone"]').classList.contains('is-hidden') : null,
    activeTab: (document.querySelector('.auth-tab.is-on') || {}).textContent,
    biliCards: document.querySelectorAll('.bili-card').length
  }));
  console.log(JSON.stringify(d, null, 2));
  console.log('--- errs ---'); console.log(errs.slice(0, 8).join('\n') || '(none)');
  await b.close();
})();
