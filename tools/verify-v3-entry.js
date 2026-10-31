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
  p.on('console', (m) => { if (m.type() === 'error' && !/favicon|403/.test(m.text())) errs.push(m.text().slice(0, 140)); });

  await p.goto(BASE + '/index.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(2200);
  await p.evaluate(async (c) => { await cloud.auth.signInWithPassword({ email: c.email, password: c.password }); }, probe);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(4500);
  out.me = await p.evaluate(() => (typeof state !== 'undefined' && state.user) ? state.user.id : null);
  L('me', out.me);

  // 1) 投稿（普通用户只应能 insert，status 必须 pending）
  out.insert = await p.evaluate(async () => {
    const db = cloud.database;
    const r = await db.from('club_entries').insert({
      kind: 'silly', era: '20', title: '自动化测试投稿', body: '这条是脚本插的，用来验证权限。',
      images: [], owner_id: state.user.id, author_name: 'probe'
    }).select('id, status');
    return { data: r.data, err: r.error ? (r.error.message || r.error.code) : null };
  });
  L('insert', JSON.stringify(out.insert));

  const eid = (out.insert.data && out.insert.data[0] && out.insert.data[0].id) || null;
  out.eid = eid;

  // 2) 自己把 status 改成 approved —— 应该被 RLS 挡住（0 行 / 无权限）
  out.selfApprove = await p.evaluate(async (id) => {
    if (!id) return { err: 'no id' };
    const r = await cloud.database.from('club_entries').update({ status: 'approved' }).eq('id', id).select('id, status');
    return { rows: r.data ? r.data.length : 0, err: r.error ? (r.error.message || r.error.code) : null };
  }, eid);
  L('selfApprove', JSON.stringify(out.selfApprove));

  // 3) 改标题（编辑别人/自己的内容）—— 同样应该不行
  out.selfEdit = await p.evaluate(async (id) => {
    if (!id) return { err: 'no id' };
    const r = await cloud.database.from('club_entries').update({ title: '被改过了' }).eq('id', id).select('id, title');
    return { rows: r.data ? r.data.length : 0, err: r.error ? (r.error.message || r.error.code) : null };
  }, eid);
  L('selfEdit', JSON.stringify(out.selfEdit));

  // 4) 对自己的投稿提交删除申请
  out.takedown = await p.evaluate(async (id) => {
    if (!id) return { err: 'no id' };
    const r = await cloud.database.rpc('club_takedown_submit', {
      p_reason_type: 'delete', p_target_kind: 'entry', p_target_key: String(id),
      p_target_title: '自动化测试投稿', p_target_thumb: '', p_href: 'photos.html?era=20',
      p_reason: '自己的投稿，想撤掉'
    });
    return { data: r.data, err: r.error ? (r.error.message || r.error.code) : null };
  }, eid);
  L('takedown', JSON.stringify(out.takedown));

  out.errs = errs;
  L('DIAG ' + JSON.stringify(out));
  await b.close();
})().catch((e) => { console.log('FATAL ' + e); process.exit(1); });
