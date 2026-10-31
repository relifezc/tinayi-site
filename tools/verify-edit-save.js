const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = 'https://tinayi.com';
const EMAIL = process.argv[2];
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1100 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('club_intro_seen', '1');
    localStorage.setItem('bgm_asked', '1');
    localStorage.setItem('club_profile_prompted', '1');
  });
  const p = await ctx.newPage();
  p.on('console', (m) => { if (m.type() === 'error') console.log('  console.err:', m.text().slice(0, 160)); });
  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2500);
  await p.evaluate(async (c) => { await cloud.auth.signInWithPassword({ email: c.email, password: c.password }); }, { email: EMAIL, password: 'Probe123456!' });

  await p.goto(BASE + '/travel-edit.html?id=e-2', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4000);
  await p.evaluate(() => {
    document.querySelectorAll('.modal-backdrop').forEach((x) => x.remove());
    document.querySelectorAll('.modal.is-open').forEach((x) => x.remove());
    document.querySelectorAll('.bgm-ask').forEach((x) => x.remove());
  });
  const filled = await p.evaluate(() => ({
    lock: (document.querySelector('.te-lock') || {}).innerText || '',
    title: document.getElementById('teTitle').value,
    body: document.getElementById('teBody').value.slice(0, 60),
    status: (document.getElementById('teStatus') || {}).innerText || '',
    hidden: document.getElementById('teWrap') ? document.getElementById('teWrap').classList.contains('is-hidden') : null,
    imgs: document.querySelectorAll('#teImgs .te-thumb').length,
  }));
  console.log('filled', JSON.stringify(filled));
  await p.screenshot({ path: 'tools/live-edit2.png' });

  // 改标题 + 正文，保存
  await p.fill('#teTitle', '测试稿·编辑成功（改过的标题）');
  await p.fill('#teBody', '<p>改完之后的正文，第一段。</p><p>第二段也改了。</p>');
  await p.waitForTimeout(300);
  await p.click('#teSave');
  await p.waitForTimeout(3500);
  const after = await p.evaluate(() => ({
    status: (document.getElementById('teStatus') || {}).innerText || '',
    msg: (document.getElementById('teStatus') || {}).innerText || '',
    url: location.href,
  }));
  console.log('after', JSON.stringify(after));
  await b.close();
})();
