/* =========================================================
   dev-mock.js  —— 本地预览用的假云服务
   ---------------------------------------------------------
   只在地址栏带 ?mock=1 时生效，带 ?mock=1&anon=1 时模拟未登录。
   线上访问不带参数，本文件完全不做事，可以安全留着；
   确认不再需要本地预览后，把 index.html 里这行删掉即可：
     <script src="dev-mock.js"></script>
   ========================================================= */

(function () {
  'use strict';

  const params = new URLSearchParams(location.search);
  if (params.get('mock') !== '1') return;

  const anon = params.get('anon') === '1';
  /* ?mock=1&boss=1 假装自己是站长，用来试「删除这篇（站长）」 */
  const boss = params.get('boss') === '1';
  const now = () => new Date().toISOString();

  const uid = 'mock-user-0001';
  const user = { id: uid, email: 'demo@club.local', phone: null };

  const db = {
    club_years: [
      { id: 1, year: 2019, title: '', story: '', tags: '招新 · 第一次漫展 · 第一次上台', photos: ['p01', 'p03', 'p05', 'p07', 'p08', 'p09', 'p12', 'p13', 'p14'], sort: 1 },
      { id: 2, year: 2020, title: '', story: '', tags: '线上排练 · 小规模聚会 · 补作业式合宿', photos: ['p18', 'p19', 'p21', 'p22', 'p23', 'p28', 'p29', 'p32', 'p34'], sort: 2 },
      { id: 3, year: 2021, title: '', story: '', tags: '换届 · 复盘大会 · 把照片翻出来', photos: ['p35', 'p36', 'p37', 'p38', 'p39', 'p40', 'p41', 'p42', 'p43'], sort: 3 }
    ],
    club_profiles: [
      { id: 1, owner_id: uid, nickname: '阿澈', avatar_path: '', bio: '2019 届，画过社旗和两版看板娘。现在在做游戏美术。', role_name: '2019 届 · 宣传部', year_joined: 2019, contact_info: 'wx: achez', updated_at: now() }
    ],
    contact_messages: [
      { id: 1, owner_id: uid, name: '阿澈', contact: null, message: '【建议·设计形象】小天使那版眼睛可以再亮一点。', created_at: '2026-10-29T10:12:00Z' },
      { id: 2, owner_id: uid, name: '阿澈', contact: null, message: '2021 年夏日季的合影我这儿还有几张，回头补上。', created_at: '2026-10-30T02:40:00Z' }
    ],
    club_revisions: [
      { id: 1, owner_id: uid, kind: 'block', section: '历史文档', status: 'pending', submitted_name: '阿澈', payload: {}, created_at: '2026-10-30T03:05:00Z' }
    ],
    club_posts: [
      { id: 1, owner_id: 'other-1', author_name: '小满', title: '2021 春日季的道具还在谁那儿？', body: '仓库清出来两箱，一个纸牌屋和一个大翅膀，是谁的先认领一下。', reply_count: 2, last_reply_at: '2026-10-30T09:20:00Z', created_at: '2026-10-28T12:00:00Z' },
      { id: 2, owner_id: uid, author_name: '阿澈', title: '想把 2022 那年的照片也补进来', body: '虽然页面写的是 2019—2021，但 2022 我们也办了一场，要不要单开一年？', reply_count: 0, last_reply_at: '2026-10-30T08:00:00Z', created_at: '2026-10-30T08:00:00Z' }
    ],
    club_replies: [
      { id: 1, post_id: 1, owner_id: 'other-2', author_name: '老K', body: '大翅膀是我的，下周来拿。', created_at: '2026-10-30T09:00:00Z' },
      { id: 2, post_id: 1, owner_id: 'other-3', author_name: '小满', body: '纸牌屋先放你那儿，别扔。', created_at: '2026-10-30T09:20:00Z' }
    ],
    club_presence: [],
    /* 投稿库：一条自己发的、一条别人发的，用来试「删除这篇」 */
    club_entries: [
      { id: 9001, kind: 'travel', era: '', title: 'mock 游记 · 我自己发的', body: '这是本地预览用的假游记，用来试删帖按钮。\n\n第二段。', images: [], owner_id: uid, author_name: '阿澈', status: 'approved', created_at: '2026-10-30T10:00:00Z' },
      { id: 9002, kind: 'travel', era: '', title: 'mock 游记 · 别人发的', body: '这条是别人的，用来试站长按钮。', images: [], owner_id: 'other-1', author_name: '小满', status: 'approved', created_at: '2026-10-30T11:00:00Z' },
      /* 回收站里躺着的两条：一条自己删的、一条管理员删的 */
      { id: 9003, kind: 'silly', era: '21', title: 'mock · 自己删掉的照片', body: '', images: [], owner_id: uid, author_name: '阿澈', status: 'deleted', status_before: 'approved', deleted_at: '2026-10-30T09:10:00Z', deleted_by: uid, created_at: '2026-09-01T10:00:00Z' },
      { id: 9004, kind: 'travel', era: '', title: 'mock · 被管理员删掉的游记', body: '', images: [], owner_id: uid, author_name: '阿澈', status: 'deleted', status_before: 'approved', deleted_at: '2026-10-29T18:00:00Z', deleted_by: '9f5524fd-0000-0000-0000-000000000000', created_at: '2026-08-12T10:00:00Z' }
    ],
    /* 删除 / 侵权申请：站长在「申请进度」上能看到红点 */
    club_takedowns: [
      { id: 1, owner_id: 'other-2', applicant_name: '老K', reason_type: 'infringe', target_kind: 'photo', target_key: 'p12', target_title: '2020 夏日祭合影', target_thumb: '', reason: '这张里我不太想出镜', status: 'pending', created_at: '2026-10-30T12:00:00Z' },
      { id: 2, owner_id: 'other-3', applicant_name: '小满', reason_type: 'delete', target_kind: 'entry', target_key: 'e-9002', target_title: 'mock 游记 · 别人发的', target_thumb: '', reason: '写错人了', status: 'pending', created_at: '2026-10-30T13:10:00Z' }
    ]
  };

  let seq = 1000;
  const ok = (data) => ({ data: data === undefined ? null : data, error: null });
  const fail = (message, code) => ({ data: null, error: { message: message, code: code || 'MOCK' } });

  function match(row, filters) {
    return filters.every((f) => {
      if (f[0] === '__IN__') return f[2].includes(row[f[1]]);
      return String(row[f[0]]) === String(f[1]);
    });
  }

  function makeQuery(table) {
    const filters = [];
    let orderBy = null;
    let max = null;
    let mode = 'select';
    let payload = null;
    let single = false;

    const query = {
      select() { return query; },
      eq(key, value) { filters.push([key, value]); return query; },
      in(key, values) { filters.push(['__IN__', key, values]); return query; },
      order(key, opts) { orderBy = { key: key, asc: !opts || opts.ascending !== false }; return query; },
      limit(n) { max = n; return query; },
      maybeSingle() { single = true; return query; },
      insert(obj) { mode = 'insert'; payload = obj; return query; },
      update(obj) { mode = 'update'; payload = obj; return query; },
      delete() { mode = 'delete'; return query; },
      then(resolve) { resolve(run()); return query; },
      catch() { return query; }
    };

    function run() {
      const rows = db[table];
      if (!rows) return fail(`relation "${table}" does not exist`, '42P01');

      if (mode === 'insert') {
        const list = Array.isArray(payload) ? payload : [payload];
        const added = list.map((item) => {
          const row = Object.assign({ id: ++seq, created_at: now() }, item);
          if (!row.author_name && row.owner_id === uid) row.author_name = '阿澈';
          rows.push(row);
          return row;
        });
        return ok(single ? added[0] : added);
      }

      if (mode === 'update') {
        const hit = rows.filter((r) => match(r, filters));
        hit.forEach((r) => Object.assign(r, payload));
        return ok(hit);
      }

      let out = rows.filter((r) => match(r, filters));
      if (orderBy) {
        out = out.slice().sort((a, b) => {
          const x = a[orderBy.key] || 0;
          const y = b[orderBy.key] || 0;
          return orderBy.asc ? (x > y ? 1 : x < y ? -1 : 0) : (x < y ? 1 : x > y ? -1 : 0);
        });
      }
      if (max) out = out.slice(0, max);
      return ok(single ? (out[0] || null) : out);
    }

    return query;
  }

  const cloud = {
    database: {
      from: makeQuery,
      rpc(name, args) {
        if (name === 'claim_admin') {
          return Promise.resolve(ok({ isAdmin: boss, isOwner: boss }));
        }
        if (name === 'club_entry_delete') {
          const id = args && Number(args.p_id);
          const hit = (db.club_entries || []).find((r) => Number(r.id) === id);
          window.__mockDelete = window.__mockDelete || [];
          if (!hit) return Promise.resolve(fail('这条内容已经不在了，刷新看看', '22023'));
          if (hit.owner_id !== uid && !boss) {
            window.__mockDelete.push({ id: id, ok: false });
            return Promise.resolve(fail('只能删自己发的', '42501'));
          }
          /* 和线上一样是软删除：只打标记，行还在 */
          hit.status_before = hit.status;
          hit.status = 'deleted';
          hit.deleted_at = now();
          hit.deleted_by = uid;
          window.__mockDelete.push({ id: id, ok: true, by: hit.owner_id === uid ? 'author' : 'admin' });
          console.info('[dev-mock] club_entry_delete ok id=' + id + ' by=' + (hit.owner_id === uid ? 'author' : 'admin'));
          return Promise.resolve(ok({ ok: true, id: id, by: 'author' }));
        }
        if (name === 'club_entry_restore') {
          const id = args && Number(args.p_id);
          const hit = (db.club_entries || []).find((r) => Number(r.id) === id);
          if (!hit) return Promise.resolve(fail('这条内容已经不在了，刷新看看', '22023'));
          if (hit.status !== 'deleted') return Promise.resolve(fail('这条现在没被删，不用恢复', '22023'));
          if (hit.owner_id !== uid && !boss) return Promise.resolve(fail('只能恢复自己发的', '42501'));
          const mine = hit.deleted_by === hit.owner_id;
          hit.status = mine ? (hit.status_before || 'approved') : 'pending';
          hit.deleted_at = null;
          hit.deleted_by = null;
          hit.status_before = null;
          console.info('[dev-mock] club_entry_restore ok id=' + id + ' -> ' + hit.status);
          return Promise.resolve(ok({ ok: true, id: id, status: hit.status, re_review: !mine }));
        }
        if (name === 'club_takedowns_admin') {
          const rows = (db.club_takedowns || []).filter((r) => !args || !args.p_status || args.p_status === 'all' || r.status === args.p_status);
          return Promise.resolve(ok({ items: rows }));
        }
        if (name === 'club_stats') {
          return Promise.resolve(ok({
            registered: 14,
            members: 11,
            online: 3,
            posts: db.club_posts.length
          }));
        }
        if (name === 'club_touch_presence') {
          const key = (args && args.p_visitor) || 'anon';
          const hit = db.club_presence.find((p) => p.visitor_id === key);
          if (hit) hit.last_seen = now();
          else db.club_presence.push({ visitor_id: key, owner_id: anon ? null : uid, last_seen: now() });
          return Promise.resolve(ok(null));
        }
        return Promise.resolve(ok(null));
      }
    },
    auth: {
      getSession() {
        if (anon) return Promise.resolve(ok(null));
        return Promise.resolve(ok({ user: user, access_token: 'mock' }));
      },
      onAuthStateChange() { return function () {}; },
      sendOtp() { return Promise.resolve(ok({ verificationId: 'mock', isExistingUser: true })); },
      verifyOtp() { return Promise.resolve(ok({ user: user })); },
      signInWithPassword({ email } = {}) { return Promise.resolve(ok({ user: Object.assign({}, user, { email: email || user.email }) })); },
      resetPasswordForEmail() { return Promise.resolve(ok({})); },
      signInWithOAuth() { return Promise.resolve(ok({ url: '#' })); },
      signOut() { return Promise.resolve(ok(null)); },
      handleWorkBuddyCallback() { return Promise.resolve(ok({ user: user })); },
      handleWechatWebCallback() { return Promise.resolve(ok({ user: user })); }
    },
    storage: {
      sharedPath(_uid, path) { return `mock/${path}`; },
      upload() { return Promise.resolve(ok({ path: 'mock/avatar.jpg' })); },
      createSignedUrl() { return Promise.resolve(ok({ signedUrl: '' })); }
    }
  };

  window.WorkBuddyCloud = {
    createWorkBuddyCloud() { return cloud; }
  };

  /* 本地预览时把开屏说明藏掉，免得每次都挡住页面 */
  const style = document.createElement('style');
  style.textContent = '#introModal{display:none!important}';

  /* ?mock=1&only=discuss 只看某一个区块（本地截图用） */
  const only = params.get('only');
  if (only) {
    style.textContent += ` .hero{display:none!important} .section:not(#${only}){display:none!important}`;
  }
  document.head.appendChild(style);

  /* ?mock=1&goto=discuss 等布局稳定后再滚到指定区块（本地截图用） */
  const gotoId = params.get('goto');
  if (gotoId) {
    setTimeout(() => {
      const el = document.getElementById(gotoId);
      if (el) el.scrollIntoView({ block: 'start' });
    }, 1600);
  }

  /* ?mock=1&open=member 直接打开个人中心，open=post 打开发帖框 */
  const open = params.get('open');  if (open) {
    setTimeout(() => {
      if (open === 'member') {
        const btn = document.querySelector('#profileBtn');
        if (btn) btn.click();
      } else if (open === 'post') {
        const btn = document.querySelector('#newPostBtn');
        if (btn) btn.click();
      }
    }, 1200);
  }

  console.info('[dev-mock] 假云服务已启用：' + (anon ? '未登录模式' : '已登录模式'));
})();
