const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const fs = require('fs');
const probe = JSON.parse(fs.readFileSync(process.env.TEMP + '/probe.json', 'utf8'));
const BASE = 'http://127.0.0.1:8099';
const out = {};
const errs = [];
function L(...a) { console.log(...a); }

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  const p = await ctx.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 160)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + String(e).slice(0, 160)));

  // 1) 登录
  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(2500);
  const login = await p.evaluate(async (c) => {
    try {
      const r = await cloud.auth.signInWithPassword({ email: c.email, password: c.password });
      return { ok: !!(r && r.data && r.data.session), err: r && r.error ? (r.error.message || String(r.error)) : null };
    } catch (e) { return { ok: false, throw: String(e) }; }
  }, probe);
  out.login = login;
  L('login', JSON.stringify(login));
  if (!login.ok) { L('DIAG ' + JSON.stringify({ out, errs })); await b.close(); return; }

  // 2) 02 个人照片页
  await p.goto(BASE + '/photos.html?era=20', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(4500);
  const gridInfo = await p.evaluate(() => ({
    grids: document.querySelectorAll('.photo-grid').length,
    figs: document.querySelectorAll('.photo-grid figure').length,
    btns: document.querySelectorAll('.imgmenu-btn').length,
    lock: !!document.querySelector('.sc-lock, .lock-box, .page-lock')
  }));
  out.gridInfo = gridInfo;
  L('gridInfo', JSON.stringify(gridInfo));

  // 若首屏没有图，往下滚
  if (gridInfo.figs === 0) {
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.5));
    await p.waitForTimeout(2500);
    out.gridInfo2 = await p.evaluate(() => ({
      figs: document.querySelectorAll('.photo-grid figure').length,
      btns: document.querySelectorAll('.imgmenu-btn').length
    }));
    L('gridInfo2', JSON.stringify(out.gridInfo2));
  }

  // 3) 点第一张图的菜单 → 收藏
  const fav = await p.evaluate(async () => {
    const btn = document.querySelector('.photo-grid figure .imgmenu-btn');
    if (!btn) return { err: 'no imgmenu btn', figs: document.querySelectorAll('.photo-grid figure').length };
    btn.click();
    await new Promise((r) => setTimeout(r, 400));
    const menu = document.querySelector('.imgmenu');
    if (!menu) return { err: 'no menu' };
    const items = Array.from(menu.querySelectorAll('button, .imgmenu-item')).map((x) => x.textContent.trim());
    const favBtn = Array.from(menu.querySelectorAll('button, .imgmenu-item')).find((x) => /收藏/.test(x.textContent));
    if (!favBtn) return { err: 'no fav item', items };
    favBtn.click();
    await new Promise((r) => setTimeout(r, 1600));
    const toast = document.querySelector('.sc-toast');
    return { items, toast: toast ? toast.textContent.trim() : null, menuClosed: !document.querySelector('.imgmenu') };
  });
  out.fav = fav;
  L('fav', JSON.stringify(fav));

  // 4) 收藏页
  await p.goto(BASE + '/favorites.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(2500);
  out.favPage = await p.evaluate(() => ({
    items: document.querySelectorAll('.sc-item').length,
    empty: !!document.querySelector('.sc-empty'),
    lock: !!document.querySelector('.sc-lock'),
    text: (document.querySelector('.sc-list, .sc-lock, .sc-empty') || {}).innerText
      ? document.querySelector('.sc-list, .sc-lock, .sc-empty').innerText.replace(/\s+/g, ' ').slice(0, 120) : ''
  }));
  L('favPage', JSON.stringify(out.favPage));

  // 5) 申请进度页
  await p.goto(BASE + '/requests.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(2000);
  out.reqPage = await p.evaluate(() => ({
    items: document.querySelectorAll('.sc-item').length,
    empty: !!document.querySelector('.sc-empty'),
    lock: !!document.querySelector('.sc-lock'),
    tabs: Array.from(document.querySelectorAll('.sc-tab')).map((t) => t.textContent.trim())
  }));
  L('reqPage', JSON.stringify(out.reqPage));

  // 6) 消息页
  await p.goto(BASE + '/notices.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(2000);
  out.noticePage = await p.evaluate(() => ({
    items: document.querySelectorAll('.sc-item').length,
    empty: !!document.querySelector('.sc-empty'),
    lock: !!document.querySelector('.sc-lock'),
    unread: window.Social ? window.Social.unread : null
  }));
  L('noticePage', JSON.stringify(out.noticePage));

  out.errs = errs;
  L('DIAG ' + JSON.stringify(out));
  await b.close();
})().catch((e) => { console.log('FATAL ' + e); console.log('DIAG ' + JSON.stringify({ out, errs })); process.exit(1); });
