const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = process.env.SITE || 'https://tinayi.com';
const out = {}; const errs = [];
const L = (...a) => console.log(...a);

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon|40[34]/.test(m.text())) errs.push(m.text().slice(0, 140)); });

  // 未登录首页：导航三项 + 图片菜单
  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4500);
  out.nav = await p.evaluate(() => ({
    items: Array.from(document.querySelectorAll('.snav a')).map((a) => a.textContent.replace(/\s+/g, ' ').trim()).filter((t) => /消息|收藏|申请/.test(t)),
    sep: (document.querySelector('.snav-sep') || {}).textContent || '',
    badgeHidden: (() => { const n = document.getElementById('snavNoticeCount'); return n ? n.classList.contains('is-hidden') : null; })(),
    imgBtns: document.querySelectorAll('.imgmenu-btn').length
  }));
  L('nav', JSON.stringify(out.nav));

  // 09 登录门
  await p.goto(BASE + '/travel.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3500);
  out.gate09 = await p.evaluate(() => {
    const t = document.body.innerText.replace(/\s+/g, ' ');
    return {
      cards: document.querySelectorAll('.tv-card, .travel-card, .tp-card').length,
      hasLock: /登录/.test(t) && t.length < 1200,
      snippet: t.slice(0, 160)
    };
  });
  L('gate09', JSON.stringify(out.gate09));

  // 讨论板规则
  await p.goto(BASE + '/discuss.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3500);
  out.rules = await p.evaluate(() => ({
    rules: document.querySelectorAll('.discuss-rules li').length,
    head: (document.querySelector('.discuss-rules') || {}).innerText
      ? document.querySelector('.discuss-rules').innerText.replace(/\s+/g, ' ').slice(0, 90) : '',
    posts: document.querySelectorAll('.post-item').length
  }));
  L('rules', JSON.stringify(out.rules));

  // 未登录的三个新页
  for (const page of ['notices.html', 'favorites.html', 'requests.html']) {
    await p.goto(BASE + '/' + page, { waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(2500);
    out[page] = await p.evaluate(() => {
      const l = document.querySelector('.sc-lock');
      return { lock: !!l, text: l ? l.innerText.replace(/\s+/g, ' ').slice(0, 70) : '' };
    });
    L(page, JSON.stringify(out[page]));
  }

  out.errs = errs;
  L('DIAG ' + JSON.stringify(out));
  await b.close();
})().catch((e) => { console.log('FATAL ' + e); process.exit(1); });
