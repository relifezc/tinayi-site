const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const fs = require('fs');
const probe = JSON.parse(fs.readFileSync(process.env.TEMP + '/probe.json', 'utf8'));
const BASE = 'http://127.0.0.1:8099';
const out = {}; const errs = [];
const L = (...a) => console.log(...a);

(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await (await b.newContext({ viewport: { width: 1440, height: 1000 } })).newPage();
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 160)));
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errs.push(m.text().slice(0, 140)); });
  p.on('dialog', (d) => d.accept());

  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2200);
  await p.evaluate(async (c) => { await cloud.auth.signInWithPassword({ email: c.email, password: c.password }); }, probe);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4500);

  out.btn = await p.evaluate(() => {
    const b = document.getElementById('reviewBtn');
    return { exists: !!b, hidden: b ? b.classList.contains('is-hidden') : null, count: (document.getElementById('reviewCount') || {}).textContent };
  });
  L('btn', JSON.stringify(out.btn));

  out.queue = await p.evaluate(async () => {
    const b = document.getElementById('reviewBtn');
    if (!b) return { err: 'no reviewBtn' };
    b.click();
    await new Promise((r) => setTimeout(r, 3000));
    const items = Array.from(document.querySelectorAll('.rev-item'));
    return {
      items: items.length,
      text: items.map((x) => x.innerText.replace(/\s+/g, ' ').slice(0, 90)),
      ok: document.querySelectorAll('[data-ok][data-id]').length
    };
  });
  L('queue', JSON.stringify(out.queue));

  out.approve = await p.evaluate(async () => {
    const btn = document.querySelector('[data-ok="entry"]');
    if (!btn) return { err: 'no entry ok btn' };
    btn.click();
    await new Promise((r) => setTimeout(r, 3500));
    return {
      left: document.querySelectorAll('.rev-item').length,
      status: (document.querySelector('[data-rev-status], .rev-status') || {}).textContent || ''
    };
  });
  L('approve', JSON.stringify(out.approve));

  out.errs = errs;
  L('DIAG ' + JSON.stringify(out));
  await b.close();
})().catch((e) => { console.log('FATAL ' + e); process.exit(1); });
