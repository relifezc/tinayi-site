const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const fs = require('fs');
const probe = JSON.parse(fs.readFileSync(process.env.TEMP + '/probe.json', 'utf8'));
const BASE = 'http://127.0.0.1:8099';
const out = {}; const errs = [];
const L = (...a) => console.log(...a);

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await (await b.newContext({ viewport: { width: 1440, height: 1100 } })).newPage();
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errs.push(m.text().slice(0, 160)); });
  p.on('pageerror', (e) => errs.push('PAGEERROR ' + String(e).slice(0, 160)));
  p.on('dialog', (d) => { out.dialog = d.message(); d.accept(); });

  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2200);
  await p.evaluate(async (c) => { await cloud.auth.signInWithPassword({ email: c.email, password: c.password }); }, probe);

  await p.goto(BASE + '/admin.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4000);

  out.gate = await p.evaluate(() => ({
    hasSection: !!document.getElementById('takedown'),
    listText: (document.getElementById('admTdList') || document.querySelector('.adm-td-list') || {}).innerText || '',
    items: document.querySelectorAll('.adm-td-item').length,
    yes: document.querySelectorAll('[data-yes]').length
  }));
  L('gate', JSON.stringify(out.gate).slice(0, 400));

  out.review = await p.evaluate(async () => {
    const note = document.querySelector('[data-note]');
    if (note) note.value = '已按申请下线，谢谢反馈。';
    const yes = document.querySelector('[data-yes]');
    if (!yes) return { err: 'no yes btn' };
    yes.click();
    await new Promise((r) => setTimeout(r, 3500));
    return {
      items: document.querySelectorAll('.adm-td-item').length,
      empty: (document.querySelector('.adm-empty') || {}).textContent || '',
      listText: (document.getElementById('admTdList') || {}).innerText
        ? document.getElementById('admTdList').innerText.replace(/\s+/g, ' ').slice(0, 200) : ''
    };
  });
  L('review', JSON.stringify(out.review));

  out.errs = errs;
  L('DIAG ' + JSON.stringify(out));
  await b.close();
})().catch((e) => { console.log('FATAL ' + e); console.log('DIAG ' + JSON.stringify({ out, errs })); process.exit(1); });
