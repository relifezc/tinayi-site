const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const fs = require('fs');
const probe = JSON.parse(fs.readFileSync(process.env.TEMP + '/probe.json', 'utf8'));
const BASE = 'http://127.0.0.1:8099';
const out = {}; const errs = [];
const L = (...a) => console.log(...a);

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errs.push(m.text().slice(0, 160)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + String(e).slice(0, 160)));

  // 先登录，再回首页看角标
  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2200);
  await p.evaluate(async (c) => { await cloud.auth.signInWithPassword({ email: c.email, password: c.password }); }, probe);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4500);

  out.badge = await p.evaluate(() => {
    const b = document.getElementById('snavNoticeCount');
    return { text: b ? b.textContent.trim() : null, hidden: b ? b.classList.contains('is-hidden') : null };
  });
  L('badge', JSON.stringify(out.badge));

  // 消息页
  await p.goto(BASE + '/notices.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3000);
  out.notices = await p.evaluate(() => ({
    items: document.querySelectorAll('.sc-item').length,
    text: (document.querySelector('.sc-list') || {}).innerText
      ? document.querySelector('.sc-list').innerText.replace(/\s+/g, ' ').slice(0, 220) : '',
    unread: window.Social ? window.Social.unread : null,
    unreadDot: document.querySelectorAll('.sc-item.is-unread').length,
    hasReadAll: !!document.querySelector('[data-read-all], #scReadAll')
  }));
  L('notices', JSON.stringify(out.notices));

  // 标记已读
  out.read = await p.evaluate(async () => {
    if (!window.Social) return { err: 'no Social' };
    await window.Social.markRead(null);
    await new Promise((r) => setTimeout(r, 1200));
    return {
      unread: window.Social.unread,
      badge: (() => { const b = document.getElementById('snavNoticeCount'); return b ? b.classList.contains('is-hidden') : null; })()
    };
  });
  L('read', JSON.stringify(out.read));

  // 申请进度页
  await p.goto(BASE + '/requests.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  out.req = await p.evaluate(() => ({
    items: document.querySelectorAll('.sc-item').length,
    text: (document.querySelector('.sc-list') || {}).innerText
      ? document.querySelector('.sc-list').innerText.replace(/\s+/g, ' ').slice(0, 220) : ''
  }));
  L('req', JSON.stringify(out.req));

  // 图片应少一张（p02 已下线）
  await p.goto(BASE + '/photos.html?era=20', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4500);
  out.photos = await p.evaluate(() => ({
    figs: document.querySelectorAll('.photo-grid figure').length,
    btns: document.querySelectorAll('.imgmenu-btn').length,
    hidden: window.CLUB_HIDDEN ? Array.from(window.CLUB_HIDDEN) : null,
    meta: (document.getElementById('sillyMeta') || {}).textContent || ''
  }));
  L('photos', JSON.stringify(out.photos));

  out.errs = errs;
  L('DIAG ' + JSON.stringify(out));
  await b.close();
})().catch((e) => { console.log('FATAL ' + e); console.log('DIAG ' + JSON.stringify({ out, errs })); process.exit(1); });
