const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = 'https://tinayi.com';
const EMAIL = process.argv[2];
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('club_intro_seen', '1');
    localStorage.setItem('bgm_asked', '1');
    localStorage.setItem('club_profile_prompted', '1');
  });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => console.log('  pageerror:', String(e).slice(0, 160)));
  p.on('console', (m) => { if (m.type() === 'error' || /上传/.test(m.text())) console.log('  log:', m.text().slice(0, 160)); });

  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  const login = await p.evaluate(async (c) => {
    const r = await cloud.auth.signInWithPassword({ email: c.email, password: c.password });
    return r && r.error ? String(r.error.message) : 'ok';
  }, { email: EMAIL, password: 'Probe123456!' });
  console.log('login', login);

  await p.goto(BASE + '/photos.html?era=21', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4500);
  await p.evaluate(() => {
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
    document.querySelectorAll('.modal.is-open').forEach((x) => x.remove());
    document.querySelectorAll('.bgm-ask').forEach((x) => x.remove());
  });

  // 打开投稿弹窗
  const opened = await p.evaluate(() => {
    const btn = document.getElementById('sillyEditBtn') || document.querySelector('[data-contrib]');
    if (!btn) return 'no-button';
    btn.click();
    return btn.id || btn.dataset.contrib;
  });
  console.log('open modal by', opened);
  await p.waitForTimeout(800);

  const hasModal = await p.evaluate(() => document.querySelectorAll('#contribModal').length);
  console.log('modal exists', hasModal);

  await p.fill('#c-title', '直传测试·' + Date.now());
  await p.fill('#c-body', '验证图片直接存到服务器磁盘。');
  await p.setInputFiles('#cFiles', 'C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/test-upload.jpg');
  await p.waitForTimeout(1200);
  const prev = await p.evaluate(() => document.querySelectorAll('#cPrev img, #cPrev figure').length);
  console.log('preview count', prev);

  await p.click('#cSubmit');
  await p.waitForTimeout(6000);
  const status = await p.evaluate(() => (document.querySelector('#c-status') || {}).textContent || '');
  console.log('status:', status);
  await b.close();
})();
