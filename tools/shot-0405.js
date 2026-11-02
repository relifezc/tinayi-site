const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + String(e).slice(0, 200)));
  await p.goto('http://127.0.0.1:8123/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1800);
  await p.evaluate(() => { const m = document.getElementById('introModal'); if (m) m.remove(); document.documentElement.classList.remove('is-locked'); document.body.style.overflow = ''; });
  await p.waitForTimeout(1200);

  const info = await p.evaluate(() => {
    const v = document.getElementById('visual');
    const idn = document.getElementById('identity');
    const h = (sel) => { const e = document.querySelector(sel); if (!e) return null; const r = e.getBoundingClientRect(); return Math.round(r.width) + 'x' + Math.round(r.height); };
    return {
      hasVisual: !!v,
      hasIdentity: !!idn,
      visualScrollH: v ? v.scrollHeight : null,
      visualClientH: v ? v.clientHeight : null,
      strip: h('#artStrip'),
      stripChildren: document.querySelectorAll('#artStrip figure').length,
      feature: h('.id-feature'),
      grid: h('.id-grid'),
      gridCards: document.querySelectorAll('.id-grid .id-card').length,
      notes: document.querySelectorAll('#visual [data-entries]').length,
      navItems: [...document.querySelectorAll('.snav-link[data-n]')].map((a) => a.dataset.n + ':' + a.textContent.trim()),
      panelNum: v ? v.querySelector('.panel-num').textContent : null
    };
  });
  console.log(JSON.stringify(info, null, 1));
  console.log('ERRORS', JSON.stringify(errs.slice(0, 6)));

  // 滚到 04 屏，截一张整屏
  await p.evaluate(() => { document.getElementById('visual').scrollIntoView({ block: 'start' }); });
  await p.waitForTimeout(900);
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/shot-04-merge-a.png' });

  // 面板内部滚到底再截一张
  await p.evaluate(() => { const v = document.getElementById('visual'); v.scrollTop = v.scrollHeight; });
  await p.waitForTimeout(700);
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/shot-04-merge-b.png' });

  // 手机端
  const m = await b.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await m.goto('http://127.0.0.1:8123/index.html#visual', { waitUntil: 'domcontentloaded' });
  await m.waitForTimeout(1800);
  await m.evaluate(() => { const x = document.getElementById('introModal'); if (x) x.remove(); });
  await m.waitForTimeout(1000);
  await m.evaluate(() => { document.getElementById('visual').scrollIntoView({ block: 'start' }); });
  await m.waitForTimeout(600);
  await m.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/shot-04-merge-m.png', fullPage: false });

  await b.close();
})();
