const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const fs = require('fs');
const probe = JSON.parse(fs.readFileSync(process.env.TEMP + '/probe.json', 'utf8'));
const BASE = 'http://127.0.0.1:8099';
const out = {};
const errs = [];
const missing = [];
function L(...a) { console.log(...a); }
const sleep = (p, ms) => p.waitForTimeout(ms);

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  const p = await ctx.newPage();
  p.on('console', (m) => { if (m.type() === 'error') errs.push('CONSOLE ' + m.text().slice(0, 160)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + String(e).slice(0, 160)));
  p.on('response', (r) => { if (r.status() === 404) missing.push(r.url().replace(BASE, '')); });

  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await sleep(p, 2200);
  const login = await p.evaluate(async (c) => {
    const r = await cloud.auth.signInWithPassword({ email: c.email, password: c.password });
    return !!(r && r.data && r.data.session);
  }, probe);
  out.login = login;
  L('login', login);

  // ---------- A. 侵权申请删除 ----------
  await p.goto(BASE + '/photos.html?era=20', { waitUntil: 'domcontentloaded' });
  await sleep(p, 4500);
  out.tdSubmit = await p.evaluate(async () => {
    const btn = document.querySelector('.photo-grid figure .imgmenu-btn');
    if (!btn) return { err: 'no btn' };
    btn.click();
    await new Promise((r) => setTimeout(r, 300));
    const items = Array.from(document.querySelectorAll('.imgmenu button, .imgmenu .imgmenu-item'));
    const td = items.find((x) => /侵权/.test(x.textContent));
    if (!td) return { err: 'no takedown item', items: items.map((x) => x.textContent.trim()) };
    td.click();
    await new Promise((r) => setTimeout(r, 500));
    const ta = document.querySelector('#scReason');
    if (!ta) return { err: 'no textarea' };
    ta.value = '自动化测试：这张先别放出来';
    const sub = document.querySelector('#scSubmit');
    sub.click();
    await new Promise((r) => setTimeout(r, 2500));
    const st = document.querySelector('[data-sc-status]');
    return { status: st ? st.textContent.trim() : null, cls: st ? st.className : null };
  });
  L('tdSubmit', JSON.stringify(out.tdSubmit));

  await p.goto(BASE + '/requests.html', { waitUntil: 'domcontentloaded' });
  await sleep(p, 2500);
  out.reqAfter = await p.evaluate(() => ({
    items: document.querySelectorAll('.sc-item').length,
    text: (document.querySelector('.sc-list') || {}).innerText ? document.querySelector('.sc-list').innerText.replace(/\s+/g, ' ').slice(0, 200) : ''
  }));
  L('reqAfter', JSON.stringify(out.reqAfter));

  // ---------- B. 讨论板：资料卡 / 长按 @ ----------
  await p.goto(BASE + '/discuss.html', { waitUntil: 'domcontentloaded' });
  await sleep(p, 4000);
  out.discuss = await p.evaluate(() => ({
    posts: document.querySelectorAll('.post-item').length,
    avatars: document.querySelectorAll('.post-avatar').length,
    owners: document.querySelectorAll('[data-owner]').length,
    rules: document.querySelectorAll('.discuss-rules .rules-item, .discuss-rules li').length,
    navMine: Array.from(document.querySelectorAll('.snav-mine a, .snav a')).map((a) => a.textContent.trim()).filter((t) => /消息|收藏|申请/.test(t))
  }));
  L('discuss', JSON.stringify(out.discuss));

  out.profile = await p.evaluate(async () => {
    const av = document.querySelector('.post-item .post-avatar');
    if (!av) return { err: 'no avatar' };
    av.click();
    await new Promise((r) => setTimeout(r, 1800));
    const card = document.querySelector('#scProfile');
    if (!card) return { err: 'no profile card' };
    const foot = card.querySelector('.sc-prof-foot');
    return {
      name: (card.querySelector('.modal-title') || {}).textContent || '',
      bio: (card.querySelector('.sc-prof-bio') || {}).textContent || '',
      btn: foot ? foot.innerText.replace(/\s+/g, ' ').trim() : '',
      addable: !!card.querySelector('[data-add]')
    };
  });
  L('profile', JSON.stringify(out.profile));

  // 加好友（若可加）
  out.friend = await p.evaluate(async () => {
    const add = document.querySelector('#scProfile [data-add]');
    if (!add) return { skipped: true };
    add.click();
    await new Promise((r) => setTimeout(r, 2000));
    const st = document.querySelector('#scProfile [data-sc-status]');
    return { status: st ? st.textContent.trim() : null, stillAddable: !!document.querySelector('#scProfile [data-add]') };
  });
  L('friend', JSON.stringify(out.friend));
  await p.evaluate(() => { if (window.Social) window.Social.closeModal(); });
  await sleep(p, 400);

  // 长按 @
  out.mention = await p.evaluate(async () => {
    if (window.Social && window.Social.closeModal) window.Social.closeModal();
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
    const node = document.querySelector('.post-item [data-owner]');
    if (!node) return { err: 'no data-owner node' };
    node.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    await new Promise((r) => setTimeout(r, 900));
    const toast = document.querySelector('#scToast');
    const ta = document.querySelector('.post-thread textarea');
    return {
      toast: toast ? toast.textContent.trim() : null,
      taValue: ta ? ta.value : null,
      name: node.dataset.name
    };
  });
  L('mention', JSON.stringify(out.mention));

  // ---------- C. 消息页 ----------
  await p.goto(BASE + '/notices.html', { waitUntil: 'domcontentloaded' });
  await sleep(p, 2500);
  out.notices = await p.evaluate(() => ({
    items: document.querySelectorAll('.sc-item').length,
    unread: window.Social ? window.Social.unread : null,
    text: (document.querySelector('.sc-list') || {}).innerText ? document.querySelector('.sc-list').innerText.replace(/\s+/g, ' ').slice(0, 160) : '',
    badge: (() => { const b = document.getElementById('snavNoticeCount'); return b ? b.textContent.trim() : null; })()
  }));
  L('notices', JSON.stringify(out.notices));

  out.errs = errs;
  out.missing404 = Array.from(new Set(missing));
  L('DIAG ' + JSON.stringify(out));
  await b.close();
})().catch((e) => { console.log('FATAL ' + e); console.log('DIAG ' + JSON.stringify({ out, errs })); process.exit(1); });
