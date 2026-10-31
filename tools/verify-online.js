const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const URL = 'https://tianyi-anime-memorial.app.workbuddy.host/?sharecode=AAKI7O2HBS';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 950 } });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  await p.goto(URL, { waitUntil: 'networkidle', timeout: 90000 });
  await p.waitForTimeout(3500);

  // 关掉开场弹窗
  await p.evaluate(() => {
    const m = document.getElementById('introModal');
    if (m) { m.classList.remove('is-open'); m.setAttribute('aria-hidden', 'true'); }
    const bd = document.getElementById('introBackdrop');
    if (bd) bd.remove();
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
  });
  await p.waitForTimeout(500);

  const out = {};
  async function goto(txt) {
    const as = await p.$$('a');
    for (const a of as) {
      const t = (await a.textContent() || '').replace(/\s+/g, ' ').trim();
      if (new RegExp(txt).test(t)) { await a.evaluate((e) => e.click()); return t; }
    }
    return null;
  }
  out.nav01 = await goto('^01|记忆|相册');

  // 展开 20届
  for (const t of await p.$$('.era-toggle')) {
    if (((await t.textContent()) || '').includes('20届')) { await t.evaluate((e) => e.click()); break; }
  }
  await p.waitForTimeout(1500);

  const memo = await p.$('.memo-card');
  out.memoCard = memo ? {
    text: (await memo.textContent()).replace(/\s+/g, ' ').trim().slice(0, 140),
    href: await memo.getAttribute('href'),
    box: await memo.boundingBox()
  } : null;

  out.firstChildOf20 = await p.evaluate(() => {
    for (const bd of document.querySelectorAll('.era-body')) {
      const blk = bd.closest('.era-block'); if (!blk) continue;
      const h = blk.querySelector('.era-toggle');
      if (h && h.textContent.includes('20届')) {
        const f = bd.firstElementChild;
        return f ? (f.className || f.tagName) + ' | ' + (f.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60) : '(none)';
      }
    }
    return 'not-found';
  });

  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/shot-01-20.png' });

  out.nav06 = await goto('^06|文档|档案');
  await p.waitForTimeout(1200);
  for (const t of await p.$$('.era-toggle')) {
    const x = (await t.textContent()) || '';
    if (x.includes('届')) { await t.evaluate((e) => e.click()); await p.waitForTimeout(900); }
  }
  await p.waitForTimeout(1200);

  out.docCount = (await p.$$('.doc-title')).length;
  out.docs = await p.$$eval('.doc-title', (n) => n.slice(0, 14).map((x) => ({
    t: x.textContent.trim(),
    fs: getComputedStyle(x).fontSize,
    fw: getComputedStyle(x).fontWeight,
    sub: (x.parentElement.querySelector('.doc-sub') || {}).textContent || ''
  })));
  out.docVisible = await p.$$eval('.doc-title', (n) => n.filter((x) => x.getBoundingClientRect().height > 0).length);
  await p.screenshot({ path: 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/shot-06.png' });

  await p.goto('https://tianyi-anime-memorial.app.workbuddy.host/memoir.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(3000);
  out.memoirImgs = await p.$$eval('img', (n) => ({ total: n.length, broken: n.filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src.slice(-40)) }));
  out.errs = errs.slice(0, 8);
  console.log(JSON.stringify(out, null, 2));
  await b.close();
})();
