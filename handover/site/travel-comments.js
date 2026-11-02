/* =========================================================
   09 旅行游记 · 每篇下面的评论区
   ---------------------------------------------------------
   数据表：club_travel_comments
     post_key  文章 id（静态游记是 'tokyo-2026'，用户投稿是 'e-123'）
     body      正文，最长 800 字，前端限 600
   规则：
     - 游记本身就要登录才看得到，所以这里默认是登录用户
     - 发出去就显示，不过审核（和讨论板一致）
     - 自己的评论可以自己删；站长和审核员能删任何一条（由 RLS 判定）
   ========================================================= */
(function () {
  'use strict';

  const host = document.getElementById('tpComments');
  if (!host) return;

  const key = (function () {
    const m = /[?&]id=([^&]+)/.exec(location.search);
    return m ? decodeURIComponent(m[1]) : '';
  })();
  if (!key) return;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function fmtTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    const now = Date.now();
    const diff = (now - d.getTime()) / 1000;
    if (diff < 60) return '刚刚';
    if (diff < 3600) return Math.floor(diff / 60) + ' 分钟前';
    if (diff < 86400) return Math.floor(diff / 3600) + ' 小时前';
    if (diff < 86400 * 7) return Math.floor(diff / 86400) + ' 天前';
    return d.toLocaleDateString('zh-CN');
  }

  function me() {
    try {
      return (typeof state !== 'undefined' && state && state.user) || null;
    } catch (e) { return null; }
  }

  function myName() {
    const u = me();
    if (!u) return '社内同学';
    try {
      if (typeof state !== 'undefined' && state && state.profile && state.profile.nickname) {
        return state.profile.nickname;
      }
    } catch (e) { /* 忽略 */ }
    return String(u.email || '').split('@')[0] || '社内同学';
  }

  let c = null;
  let list = [];
  let painted = false;

  /* cloud 是 main.js 的顶层 const，可能晚一点才就位 */
  function waitCloud(n) {
    try { if (typeof cloud !== 'undefined' && cloud) return Promise.resolve(cloud); } catch (e) { /* 未就位 */ }
    if ((n || 0) > 40) return Promise.resolve(null);
    return new Promise(function (r) {
      setTimeout(function () { r(waitCloud((n || 0) + 1)); }, 200);
    });
  }

  function avatarHTML(r) {
    if (r.avatar) {
      return '<img class="post-avatar" src="' + esc(r.avatar) + '" alt="" loading="lazy" />';
    }
    const ch = esc(String(r.nickname || '社').slice(0, 1));
    return '<span class="post-avatar post-avatar--text">' + ch + '</span>';
  }

  async function attachProfiles() {
    if (!list.length || !c) return;
    const ids = Array.from(new Set(list.map(function (r) { return r.owner_id; }).filter(Boolean)));
    if (!ids.length) return;
    try {
      const res = await c.database
        .from('club_profiles')
        .select('owner_id, nickname, avatar_path, role_name')
        .in('owner_id', ids);
      const map = new Map();
      ((res && res.data) || []).forEach(function (p) { map.set(String(p.owner_id), p); });
      list.forEach(function (r) {
        const p = map.get(String(r.owner_id)) || {};
        r.nickname = p.nickname || r.author_name || '社内同学';
        r.role = p.role_name || '';
        r.avatar = p.avatar_path && typeof publicUrl === 'function' ? publicUrl(p.avatar_path) : '';
      });
    } catch (e) { /* 头像拿不到就用首字母 */ }
  }

  function itemHTML(r) {
    const u = me();
    const canDel = Boolean(u && String(r.owner_id) === String(u.id));
    return '<li class="reply-item tpc-item">' +
      '<span class="reply-author">' + avatarHTML(r) +
        '<span class="reply-author-meta">' +
          '<span class="reply-author-name">' + esc(r.nickname || r.author_name || '匿名') +
            (r.role ? '<i class="tpc-role">' + esc(r.role) + '</i>' : '') +
          '</span>' +
          '<span class="reply-author-time">' + esc(fmtTime(r.created_at)) + '</span>' +
        '</span>' +
      '</span>' +
      '<p class="reply-body">' + esc(r.body) + '</p>' +
      (canDel ? '<button class="tpc-del" type="button" data-del="' + esc(r.id) + '">删除</button>' : '') +
      '</li>';
  }

  function paint() {
    const u = me();
    host.innerHTML =
      '<div class="tpc-head">' +
        '<h2 class="tpc-title">评论' + (list.length ? '<span class="tpc-count">' + list.length + '</span>' : '') + '</h2>' +
        '<p class="tpc-tip">发出去就显示，不用等审核。自己的评论可以自己删。</p>' +
      '</div>' +
      (list.length
        ? '<ul class="reply-list tpc-list">' + list.map(itemHTML).join('') + '</ul>'
        : '<p class="tpc-empty">还没有人说话，来当第一个。</p>') +
      '<form class="reply-form tpc-form" id="tpcForm" novalidate>' +
        '<textarea name="body" rows="3" maxlength="600" placeholder="读完想说点什么…"></textarea>' +
        '<button class="btn" type="submit"><span class="btn-text">发布</span></button>' +
      '</form>' +
      '<p class="form-status" id="tpcStatus" role="status" aria-live="polite"></p>';

    host.hidden = false;
    painted = true;
    void u;
  }

  function say(text, type) {
    const el = document.getElementById('tpcStatus');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'form-status' + (type ? ' is-' + type : '');
  }

  async function load() {
    if (!me()) { host.hidden = true; return; }
    if (!c) c = await waitCloud(0);
    if (!c) return;

    let res = null;
    try {
      res = await c.database
        .from('club_travel_comments')
        .select('id, owner_id, author_name, body, created_at, status')
        .eq('post_key', key)
        .order('created_at', { ascending: true })
        .limit(300);
    } catch (e) {
      host.hidden = false;
      host.innerHTML = '<p class="tpc-empty">评论读取失败，刷新试试。</p>';
      return;
    }
    if (res && res.error) {
      host.hidden = false;
      host.innerHTML = '<p class="tpc-empty">评论读取失败：' + esc(res.error.message || res.error.code || '') + '</p>';
      return;
    }

    list = (res && res.data) || [];
    await attachProfiles();
    paint();
  }

  /* 发布 */
  host.addEventListener('submit', async function (ev) {
    const form = ev.target.closest('#tpcForm');
    if (!form) return;
    ev.preventDefault();

    const ta = form.querySelector('textarea');
    const text = String((ta && ta.value) || '').trim();
    if (!text) { say('写点什么再发。', 'err'); if (ta) ta.focus(); return; }

    const u = me();
    if (!u) { say('登录后才能评论。', 'err'); return; }
    if (!c) { say('还没连上，稍等一下再试。', 'err'); return; }

    const btn = form.querySelector('button');
    if (btn) btn.disabled = true;
    say('发布中…');

    try {
      const ins = await c.database.from('club_travel_comments').insert({
        post_key: key,
        owner_id: u.id,
        author_name: myName(),
        body: text.slice(0, 600),
        status: 'approved'
      });
      if (ins && ins.error) throw ins.error;
      if (ta) ta.value = '';
      say('');
      await load();
      const again = form.querySelector('textarea');
      if (again) again.focus();
    } catch (err) {
      say('发布失败：' + ((err && (err.message || err.code)) || '稍后再试'), 'err');
    } finally {
      if (btn) btn.disabled = false;
    }
  });

  /* 删除自己的评论 */
  host.addEventListener('click', async function (ev) {
    const btn = ev.target.closest('[data-del]');
    if (!btn) return;
    const id = Number(btn.dataset.del);
    if (!id) return;
    if (!confirm('删掉这条评论？')) return;
    btn.disabled = true;
    try {
      const del = await c.database.from('club_travel_comments').delete().eq('id', id);
      if (del && del.error) throw del.error;
      list = list.filter(function (r) { return Number(r.id) !== id; });
      paint();
    } catch (err) {
      btn.disabled = false;
      alert('删除失败：' + ((err && (err.message || err.code)) || '稍后再试'));
    }
  });

  /* 等正文画完再接上，避免「文章找不到」时下面还挂着一个空评论区 */
  document.addEventListener('club:post-rendered', function () {
    if (!painted) load();
  });
})();
