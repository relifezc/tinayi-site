/* =========================================================
   部活の記憶 · member.js
   三件事：
     1. 首屏的「注册人数 / 在线人数」实时统计
     2. 登录后的个人中心（查发言 + 改简历）
     3. 讨论版（发帖 / 回复）
   依赖 main.js 里的 cloud / state / Auth，必须放在 main.js 之后加载。
   ========================================================= */

(function () {
  'use strict';

  /* ---------------- 基础工具 ---------------- */

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const esc = (str) => String(str == null ? '' : str).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  const DB = () => (typeof cloud !== 'undefined' && cloud ? cloud : null);
  const ME = () => (typeof state !== 'undefined' && state ? state.user : null);
  const PROFILE = () => (typeof state !== 'undefined' && state && state.profile) ? state.profile : {};

  function myName() {
    const p = PROFILE();
    if (p && p.nickname) return p.nickname;
    const u = ME() || {};
    if (u.email) return String(u.email).split('@')[0];
    return '社内同学';
  }

  function fmtTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return '';
    const diff = (Date.now() - d.getTime()) / 1000;
    if (diff < 60) return '刚刚';
    if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`;
    if (diff < 86400 * 7) return `${Math.floor(diff / 86400)} 天前`;
    return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
  }

  function isMissingTable(err) {
    if (!err) return false;
    const text = `${err.message || ''} ${err.code || ''} ${err.details || ''}`;
    return /does not exist|42P01|undefined table|not found/i.test(text);
  }

  function requireLogin(reason, after) {
    if (ME()) return true;
    if (typeof Auth !== 'undefined' && Auth && Auth.open) {
      Auth.open({ reason: reason || '这个操作需要先登录。', onSignedIn: after });
    }
    return false;
  }

  /* ---- 讨论区头像 / 身份信息 ---- */

  async function loadProfiles(ownerIds) {
    const db = DB();
    const out = new Map();
    if (!db || !ownerIds || !ownerIds.length) return out;
    const ids = Array.from(new Set(ownerIds.filter(Boolean)));
    if (!ids.length) return out;
    try {
      const { data } = await db.database
        .from('club_profiles')
        .select('owner_id, nickname, role_name, avatar_path')
        .in('owner_id', ids);
      (data || []).forEach((r) => out.set(r.owner_id, r));
    } catch (e) { /* 忽略：未登录 / 表不存在等 */ }
    return out;
  }

  async function avatarUrlFor(path) {
    if (!path) return '';
    const db = DB();
    if (!db || !db.storage || typeof db.storage.createSignedUrl !== 'function') return '';
    try {
      const res = await db.storage.createSignedUrl(path, 3600);
      const d = res && res.data;
      return (typeof d === 'string' ? d : (d && (d.signedUrl || d.url))) || '';
    } catch (e) { return ''; }
  }

  function avatarHtml(url, name) {
    if (url) return `<img class="post-avatar" src="${esc(url)}" alt="" loading="lazy" />`;
    const ch = esc(String(name || '社').slice(0, 1));
    return `<span class="post-avatar post-avatar--text">${ch}</span>`;
  }

  function roleTag(role) {
    return role ? `<span class="post-role">${esc(role)}</span>` : '';
  }

  /* =========================================================
     1. 注册人数 / 在线人数
     ========================================================= */

  const Stats = (function () {
    const KEY = 'club_visitor_id';
    let beatTimer = null;
    let pollTimer = null;

    function visitorId() {
      let id = null;
      try { id = localStorage.getItem(KEY); } catch (e) { id = null; }
      if (!id) {
        id = (window.crypto && crypto.randomUUID)
          ? crypto.randomUUID()
          : `v-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
        try { localStorage.setItem(KEY, id); } catch (e) { /* 隐私模式下忽略 */ }
      }
      return id;
    }

    function currentVisitorKey() {
      const u = ME();
      return (u ? `u:${u.id}:` : 'a:') + visitorId();
    }

    async function beat() {
      const db = DB();
      if (!db || !db.database) return;
      try {
        await db.database.rpc('club_touch_presence', { p_visitor: currentVisitorKey() });
      } catch (e) { /* 函数还没建好，静默 */ }
    }

    function paint(data) {
      const reg = data.registered != null ? data.registered : data.members;
      const set = (sel, value) => {
        const el = $(sel);
        if (el && value != null) el.textContent = String(value);
      };
      set('#statMembers', reg);
      set('#statOnline', data.online);
      const chip = $('#statOnlineChip');
      if (chip) {
        const online = Number(data.online || 0);
        chip.classList.toggle('is-on', online > 0);
        chip.classList.toggle('is-off', online === 0);
      }
    }

    async function refresh() {
      const db = DB();
      if (!db || !db.database) return;
      try {
        const { data, error } = await db.database.rpc('club_stats');
        if (error || !data) return;
        paint(data);
      } catch (e) { /* 忽略 */ }
    }

    function start() {
      if (!DB()) return;
      beat();
      refresh();
      clearInterval(beatTimer);
      clearInterval(pollTimer);
      beatTimer = setInterval(beat, 25000);
      pollTimer = setInterval(refresh, 20000);
      document.addEventListener('visibilitychange', () => {
        if (!document.hidden) { beat(); refresh(); }
      });
      document.addEventListener('club:session', () => { beat(); refresh(); });
    }

    return { start, beat, refresh };
  })();

  /* =========================================================
     2. 个人中心
     ========================================================= */

  const Member = (function () {
    const modal = () => $('#memberModal');
    const panel = () => $('#memberPanel');
    const who = () => $('#memberWho');
    let tab = 'feed';

    function open() {
      const m = modal();
      if (!m) return;
      if (!requireLogin('登录后就能看到自己的发言和资料。', open)) return;

      const nameEl = who();
      if (nameEl) {
        const p = PROFILE();
        const bits = [myName()];
        if (p && p.role_name) bits.push(p.role_name);
        nameEl.textContent = bits.join(' · ');
      }

      m.classList.add('is-open');
      m.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      switchTab(tab);
    }

    function close() {
      const m = modal();
      if (!m) return;
      m.classList.remove('is-open');
      m.setAttribute('aria-hidden', 'true');
      if (!$$('.modal.is-open').length) document.body.style.overflow = '';
    }

    function switchTab(next) {
      tab = next;
      $$('.member-tab').forEach((btn) => btn.classList.toggle('is-on', btn.dataset.tab === next));
      if (next === 'resume') renderResume();
      else renderFeed();
    }

    /* ---- 我的发言 ---- */

    async function collect() {
      const db = DB();
      const uid = ME() && ME().id;
      if (!db || !uid) return [];

      const out = [];

      const jobs = [
        (async () => {
          const { data, error } = await db.database
            .from('contact_messages')
            .select('id, message, created_at')
            .eq('owner_id', uid)
            .order('created_at', { ascending: false })
            .limit(50);
          if (error || !data) return;
          data.forEach((row) => {
            const text = String(row.message || '');
            out.push({
              kind: /^【建议/.test(text) ? '建议' : '留言',
              text,
              time: row.created_at
            });
          });
        })(),

        (async () => {
          const { data, error } = await db.database
            .from('club_posts')
            .select('id, title, body, created_at, reply_count')
            .eq('owner_id', uid)
            .order('created_at', { ascending: false })
            .limit(50);
          if (error || !data) return;
          data.forEach((row) => {
            out.push({
              kind: '帖子',
              text: row.title,
              extra: `${row.reply_count || 0} 条回复`,
              time: row.created_at
            });
          });
        })(),

        (async () => {
          const { data, error } = await db.database
            .from('club_revisions')
            .select('id, kind, section, status, created_at')
            .eq('owner_id', uid)
            .order('created_at', { ascending: false })
            .limit(50);
          if (error || !data) return;
          data.forEach((row) => {
            const label = row.kind === 'years'
              ? '提交了整份年份快照'
              : `补充了「${row.section || '某个版块'}」的内容`;
            const stateText = row.status === 'approved' ? '已通过'
              : row.status === 'rejected' ? '未通过' : '待审核';
            out.push({ kind: '提交', text: label, extra: stateText, time: row.created_at });
          });
        })()
      ];

      await Promise.all(jobs);
      out.sort((a, b) => new Date(b.time || 0) - new Date(a.time || 0));
      return out.slice(0, 60);
    }

    async function renderFeed() {
      const box = panel();
      if (!box) return;
      box.innerHTML = '<p class="post-note">读取中…</p>';

      if (!DB()) {
        box.innerHTML = '<p class="post-note is-err">云服务没有加载成功，刷新页面再试。</p>';
        return;
      }

      const items = await collect();

      if (!items.length) {
        box.innerHTML = `
          <p class="feed-empty">
            这里还是空的。<br />
            在下面的留言、讨论版、或版块里的「提建议」发过内容后，会出现在这里。
          </p>`;
        return;
      }

      box.innerHTML = items.map((item) => `
        <div class="feed-item">
          <span class="feed-kind">${esc(item.kind)}</span>
          <div>
            <p class="feed-text">${esc(item.text)}</p>
            <div class="feed-meta">
              <span>${esc(fmtTime(item.time))}</span>
              ${item.extra ? `<span>${esc(item.extra)}</span>` : ''}
            </div>
          </div>
        </div>`).join('');
    }

    /* ---- 我的简历 ---- */

    async function renderResume() {
      const box = panel();
      if (!box) return;
      box.innerHTML = '<p class="post-note">读取中…</p>';

      const db = DB();
      const uid = ME() && ME().id;
      if (!db || !uid) {
        box.innerHTML = '<p class="post-note is-err">请先登录。</p>';
        return;
      }

      let row = null;
      try {
        const { data } = await db.database
          .from('club_profiles')
          .select('nickname, bio, role_name, year_joined, contact_info, avatar_path, deletion_requested_at')
          .eq('owner_id', uid)
          .maybeSingle();
        row = data || null;
      } catch (e) { row = null; }

      const p = PROFILE();
      const val = {
        nickname: (row && row.nickname) || (p && p.nickname) || '',
        role_name: (row && row.role_name) || '',
        year_joined: (row && row.year_joined) || '',
        contact_info: (row && row.contact_info) || '',
        bio: (row && row.bio) || ''
      };

      const avatarPath = (row && row.avatar_path) || (p && p.avatar_path) || '';
      const avatarUrl = (typeof state !== 'undefined' && state.avatarUrl) || '';

      /* ---- 账号信息 ---- */
      const me = ME() || {};
      const meta = me.app_metadata || {};
      const provMap = { email: '邮箱 + 密码', wechat: '微信', phone: '手机号', google: 'Google', github: 'GitHub' };
      const provider = provMap[meta.provider] || (me.email ? '邮箱 + 密码' : '—');
      const joined = (() => {
        const t = me.created_at || (row && row.created_at);
        if (!t) return '—';
        try { return new Date(t).toLocaleString('zh-CN', { hour12: false }); } catch (e) { return '—'; }
      })();
      const amAdmin = typeof Admin !== 'undefined' && Admin.isAdmin && Admin.isAdmin();
      const delAt = row && row.deletion_requested_at;
      let delHTML = '';

      if (delAt) {
        const due = new Date(delAt).getTime() + 24 * 3600 * 1000;
        const leftH = Math.max(0, Math.round((due - Date.now()) / 3600000));
        delHTML = `
          <div class="danger-zone">
            <h4>已申请注销 · 冷静期还剩 ${leftH} 小时</h4>
            <p>满 24 小时后，资料、投稿、帖子和回复都会被清除。在那之前重新登录并点下面的按钮可以撤销。</p>
            <button class="btn-quiet" type="button" id="cancelDelete">撤销注销</button>
          </div>`;
      } else {
        delHTML = `
          <div class="danger-zone">
            <h4>注销账号</h4>
            <p>
              提交后有 <b>24 小时</b> 冷静期，期间可以撤销。<br />
              满 24 小时后，你的昵称、头像、投稿、帖子和回复会被永久清除，无法恢复。
            </p>
            <button class="btn-danger" type="button" id="deleteAcct">注销我的账号</button>
          </div>`;
      }

      box.innerHTML = `
        <div class="info-top">
          <div class="info-avatar" id="infoAvatarWrap">
            ${avatarUrl
              ? `<img id="infoAvatarImg" src="${esc(avatarUrl)}" alt="头像" />`
              : '<span class="info-avatar-fallback" id="infoAvatarImg">' + esc((val.nickname || '社').slice(0, 1)) + '</span>'}
          </div>
          <div class="info-top-side">
            <div class="field info-nick">
              <label for="r-nickname">昵称</label>
              <input id="r-nickname" name="nickname" type="text" maxlength="20" form="resumeForm"
                     value="${esc(val.nickname)}" placeholder="群里怎么叫你" />
            </div>
            <div class="info-avatar-actions">
              <button type="button" class="btn-line" id="pickAvatar">更换头像</button>
              <input type="file" id="avatarFile" accept="image/*" hidden />
              <span class="info-avatar-hint" id="avatarHint">方图最好看，会自动裁成 256×256</span>
            </div>
          </div>
        </div>

        <form id="resumeForm" novalidate>
          <div class="resume-grid">
            <div class="field">
              <label for="r-role">社内身份 <span class="opt">（选填）</span></label>
              <input id="r-role" name="role_name" type="text" maxlength="40"
                     value="${esc(val.role_name)}" placeholder="如：21 届 · 宣传部" />
            </div>
            <div class="field">
              <label for="r-year">加入年份 <span class="opt">（选填）</span></label>
              <input id="r-year" name="year_joined" type="number" min="2000" max="2100"
                     value="${val.year_joined ? esc(val.year_joined) : ''}" placeholder="2021" />
            </div>
            <div class="field">
              <label for="r-contact">联系方式 <span class="opt">（选填）</span></label>
              <input id="r-contact" name="contact_info" type="text" maxlength="60"
                     value="${esc(val.contact_info)}" placeholder="微信 / QQ" />
            </div>
            <div class="field field--wide">
              <label for="r-bio">自我介绍</label>
              <textarea id="r-bio" name="bio" rows="4" maxlength="600"
                        placeholder="这几年在社里做过什么，现在在哪、在做什么。">${esc(val.bio)}</textarea>
            </div>
          </div>
          <div class="form-foot">
            <button type="submit" class="btn" id="resumeSave">
              <span class="btn-text">保存</span>
              <span class="btn-spinner" aria-hidden="true"></span>
            </button>
            <p class="form-status" id="resumeStatus" role="status" aria-live="polite"></p>
          </div>
        </form>

        <div class="acct-box">
          <h4>绑定的账号信息</h4>
          <div class="acct-row"><span>登录邮箱</span><b>${esc(me.email || '—')}</b></div>
          <div class="acct-row"><span>登录方式</span><b>${esc(provider)}</b></div>
          <div class="acct-row"><span>注册时间</span><b>${esc(joined)}</b></div>
          <div class="acct-row"><span>社内身份</span><b>${esc(val.role_name || '社内同学')}</b></div>
          <div class="acct-row"><span>当前权限</span><b>${amAdmin ? '管理员 · 可审核内容' : '普通成员'}</b></div>
          <div class="acct-row"><span>用户 ID</span><b class="is-mono">${esc(uid)}</b></div>
          <div class="acct-row"><span>会话</span><b><button class="link-btn" type="button" id="acctSignOut">退出登录</button></b></div>
        </div>

        ${delHTML}`;

      const form = $('#resumeForm');
      const statusEl = $('#resumeStatus');
      const btn = $('#resumeSave');
      const fileInput = $('#avatarFile');
      const pickBtn = $('#pickAvatar');
      const hint = $('#avatarHint');

      const setStatus = (text, type) => {
        if (!statusEl) return;
        statusEl.textContent = text || '';
        statusEl.className = 'form-status' + (type ? ` is-${type}` : '');
      };

      /* ---- 头像 ---- */
      function paintAvatar(url) {
        const wrap = $('#infoAvatarWrap');
        if (!wrap) return;
        wrap.innerHTML = `<img id="infoAvatarImg" src="${esc(url)}" alt="头像" />`;
      }

      async function uploadAvatar(file) {
        const old = hint ? hint.textContent : '';
        if (hint) hint.textContent = '上传中…';
        if (pickBtn) pickBtn.disabled = true;
        try {
          const blob = await squareBlob(file, 256);
          const path = cloud.storage.sharedPath(uid, `avatars/${Date.now()}.jpg`);
          const up = await cloud.storage.upload(path, blob, { contentType: 'image/jpeg', upsert: false });
          if (up && up.error) throw up.error;

          const upd = await db.database
            .from('club_profiles')
            .update({ avatar_path: path })
            .eq('owner_id', uid)
            .select('avatar_path');

          if (!(upd && upd.data && upd.data.length)) {
            const ins = await db.database
              .from('club_profiles')
              .insert({ owner_id: uid, avatar_path: path, nickname: val.nickname || '社内同学' })
              .select('avatar_path');
            if (ins && ins.error) throw ins.error;
          }

          const res = await cloud.storage.createSignedUrl(path, 3600);
          const d = res && res.data;
          const url = typeof d === 'string' ? d : (d && (d.signedUrl || d.url));

          if (typeof state !== 'undefined') {
            state.avatarUrl = url || '';
            if (state.profile) state.profile.avatar_path = path;
          }
          if (url) paintAvatar(url);
          if (typeof Auth !== 'undefined' && Auth && Auth.rerender) Auth.rerender();
          if (hint) hint.textContent = '已换上。';
          setTimeout(() => { if (hint) hint.textContent = old || '方图最好看，会自动裁成 256×256'; }, 2200);
        } catch (err) {
          if (hint) hint.textContent = `没换成：${(err && (err.message || err.code)) || '稍后再试'}`;
        } finally {
          if (pickBtn) pickBtn.disabled = false;
        }
      }

      if (pickBtn && fileInput) {
        pickBtn.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', () => {
          const file = fileInput.files && fileInput.files[0];
          if (file) uploadAvatar(file);
          fileInput.value = '';
        });
      }

      /* 没有缓存头像链接时，回头补一次 */
      if (!avatarUrl && avatarPath) {
        try {
          const res = await cloud.storage.createSignedUrl(avatarPath, 3600);
          const d = res && res.data;
          const url = typeof d === 'string' ? d : (d && (d.signedUrl || d.url));
          if (url) {
            if (typeof state !== 'undefined') state.avatarUrl = url;
            paintAvatar(url);
          }
        } catch (e) { /* 忽略 */ }
      }

      /* ---- 退出登录 ---- */
      const acctOut = $('#acctSignOut');
      if (acctOut) {
        acctOut.addEventListener('click', async () => {
          try { await cloud.auth.signOut(); } catch (e) { /* 忽略 */ }
          close();
        });
      }

      /* ---- 注销账号：两次确认 ---- */
      const delBtn = $('#deleteAcct');
      if (delBtn) {
        delBtn.addEventListener('click', async () => {
          const ui = window.ShellUI;
          if (!ui || !ui.confirm) return;

          const first = await ui.confirm({
            title: '确定要注销账号？',
            body: '提交后有 <b>24 小时</b> 冷静期，这段时间重新登录还能撤销。<br />' +
                  '满 24 小时后，你的昵称、头像、投稿、帖子、回复都会被删除，无法恢复。',
            confirmText: '继续',
            cancelText: '算了'
          });
          if (!first) return;

          const second = await ui.confirm({
            title: '最后确认一次',
            body: '请在下面输入「<b>注销</b>」两个字。填错的话按钮不会亮。',
            requireText: '注销',
            confirmText: '确认注销',
            cancelText: '取消'
          });
          if (!second) return;

          delBtn.disabled = true;
          delBtn.textContent = '提交中…';
          try {
            const { error } = await db.database.rpc('request_account_deletion');
            if (error) throw error;
            if (typeof Auth !== 'undefined' && Auth && Auth.close) Auth.close();
            try { await cloud.auth.signOut(); } catch (e) { /* 忽略 */ }
            alert('已提交注销。24 小时内重新登录可以撤销，之后资料会被清除。');
            location.href = 'index.html';
          } catch (err) {
            delBtn.disabled = false;
            delBtn.textContent = '注销我的账号';
            alert(`注销失败：${(err && (err.message || err.code)) || '请稍后再试'}`);
          }
        });
      }

      const cancelBtn = $('#cancelDelete');
      if (cancelBtn) {
        cancelBtn.addEventListener('click', async () => {
          const ui = window.ShellUI;
          const ok = ui && ui.confirm
            ? await ui.confirm({ title: '撤销注销？', body: '撤销后账号恢复正常，24 小时倒计时清空。', confirmText: '撤销注销', cancelText: '保持注销' })
            : window.confirm('撤销注销？');
          if (!ok) return;
          try {
            const { error } = await db.database.rpc('cancel_account_deletion');
            if (error) throw error;
            renderResume();
          } catch (err) {
            alert(`撤销失败：${(err && (err.message || err.code)) || '请稍后再试'}`);
          }
        });
      }

      /* ---- 保存资料 ---- */
      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const fd = new FormData(form);
        const nickEl = document.getElementById('r-nickname');
        const nickValue = nickEl ? nickEl.value : (fd.get('nickname') || '');
        const payload = {
          nickname: String(nickValue || '').trim().slice(0, 20),
          role_name: String(fd.get('role_name') || '').trim().slice(0, 40) || null,
          year_joined: fd.get('year_joined') ? Number(fd.get('year_joined')) : null,
          contact_info: String(fd.get('contact_info') || '').trim().slice(0, 60) || null,
          bio: String(fd.get('bio') || '').trim().slice(0, 600) || null
        };

        if (!payload.nickname) { setStatus('昵称不能空着。', 'err'); return; }

        btn.disabled = true;
        btn.classList.add('is-loading');
        setStatus('保存中…');

        try {
          const upd = await db.database
            .from('club_profiles')
            .update(payload)
            .eq('owner_id', uid)
            .select('nickname');

          const updated = upd && upd.data && upd.data.length;
          if (!updated) {
            const ins = await db.database
              .from('club_profiles')
              .insert(Object.assign({ owner_id: uid }, payload))
              .select('nickname');
            if (ins && ins.error) throw ins.error;
          } else if (upd && upd.error) {
            throw upd.error;
          }

          if (typeof state !== 'undefined' && state.profile) state.profile.nickname = payload.nickname;
          if (typeof Auth !== 'undefined' && Auth && Auth.rerender) Auth.rerender();
          const nameEl = who();
          if (nameEl) nameEl.textContent = [payload.nickname, payload.role_name].filter(Boolean).join(' · ');
          setStatus('已保存。', 'ok');
        } catch (err) {
          setStatus(`保存失败：${(err && (err.message || err.code)) || '请稍后再试'}`, 'err');
        } finally {
          btn.disabled = false;
          btn.classList.remove('is-loading');
        }
      });
    }

    /* 居中裁成正方形，客户端压一下再传 */
    function squareBlob(file, size) {
      return new Promise((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          const side = Math.min(img.width, img.height);
          const sx = (img.width - side) / 2;
          const sy = (img.height - side) / 2;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          canvas.getContext('2d').drawImage(img, sx, sy, side, side, 0, 0, size, size);
          canvas.toBlob((blob) => {
            URL.revokeObjectURL(url);
            if (blob) resolve(blob);
            else reject(new Error('图片处理失败'));
          }, 'image/jpeg', 0.86);
        };
        img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读取失败')); };
        img.src = url;
      });
    }

    function init() {
      const m = modal();
      if (!m) return;
      $$('[data-close-member]').forEach((el) => el.addEventListener('click', close));
      $$('.member-tab').forEach((btn) => {
        btn.addEventListener('click', () => switchTab(btn.dataset.tab));
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && m.classList.contains('is-open')) close();
      });

      /* 顶部「昵称」按钮接管：原来弹的是小资料框，现在进个人中心 */
      document.addEventListener('click', (e) => {
        const btn = e.target.closest && e.target.closest('#profileBtn');
        if (!btn) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        open();
      }, true);
    }

    return { init, open, close };
  })();

  /* =========================================================
     3. 讨论版
     ========================================================= */

  const Discuss = (function () {
    const listEl = () => $('#postList');
    const countEl = () => $('#discussCount');
    let posts = [];
    let loaded = false;

    async function load(force) {
      const box = listEl();
      if (!box) return;
      if (loaded && !force) return;

      const db = DB();
      if (!db) {
        box.innerHTML = '<p class="post-note">云服务没有加载成功，刷新页面再试。</p>';
        return;
      }

      box.innerHTML = '<p class="post-note">读取中…</p>';

      let data = null;
      let error = null;
      try {
        const res = await db.database
          .from('club_posts')
          .select('id, owner_id, author_name, title, body, reply_count, last_reply_at, created_at, is_pinned, is_featured, status, request_pin, request_feature')
          .order('created_at', { ascending: false })
          .limit(60);
        data = res.data;
        error = res.error;
      } catch (e) { error = e; }

      if (error) {
        box.innerHTML = isMissingTable(error)
          ? '<p class="post-note">讨论版正在做最后的配置，稍晚一点再来看看。</p>'
          : `<p class="post-note is-err">读取失败：${esc(error.message || error.code || '请稍后再试')}</p>`;
        return;
      }

      /* 置顶在前，其余按时间；待审核的只有自己和站长看得到 */
      posts = (data || []).slice().sort((a, b) => {
        const pa = a.is_pinned ? 1 : 0;
        const pb = b.is_pinned ? 1 : 0;
        if (pa !== pb) return pb - pa;
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      });

      /* 补齐头像与身份（role_name / avatar） */
      try {
        const profMap = await loadProfiles(posts.map((p) => p.owner_id));
        const paths = Array.from(new Set(Array.from(profMap.values()).map((r) => r.avatar_path).filter(Boolean)));
        const urlMap = new Map();
        await Promise.all(paths.map(async (p) => { urlMap.set(p, await avatarUrlFor(p)); }));
        posts.forEach((p) => {
          const prof = profMap.get(p.owner_id) || {};
          p.avatar = urlMap.get(prof.avatar_path) || '';
          p.role = prof.role_name || '';
        });
      } catch (e) { /* 头像失败不影响正文 */ }

      loaded = true;
      render();
      openFromHash();
    }

    /* 从「消息」里点过来时地址带 #p<帖子id>，直接把那一帖展开 */
    let hashDone = false;
    function openFromHash() {
      if (hashDone) return;
      const m = /^#p(\d+)$/.exec(location.hash || '');
      if (!m) return;
      const art = document.querySelector(`[data-post="${m[1]}"]`);
      if (!art) return;
      hashDone = true;
      const row = art.querySelector('[data-toggle]');
      if (row) row.click();
      setTimeout(() => art.scrollIntoView({ block: 'center', behavior: 'smooth' }), 120);
    }

    function render() {
      const box = listEl();
      if (!box) return;

      const countNode = countEl();
      if (countNode) countNode.textContent = posts.length ? `共 ${posts.length} 帖` : '还没有帖子';

      if (!posts.length) {
        box.innerHTML = `<p class="post-note">
          还没有人开帖。第一句总要有人说，${ME() ? '不如你来' : '登录之后可以开帖'}。
        </p>`;
        return;
      }

      box.innerHTML = posts.map((post) => {
        const own = Boolean(ME() && post.owner_id === ME().id);
        const badges = [
          post.is_pinned ? '<span class="post-badge is-pin">置顶</span>' : '',
          post.is_featured ? '<span class="post-badge is-best">精华</span>' : '',
          post.status === 'pending' ? '<span class="post-badge is-wait">待审核</span>' : ''
        ].join('');

        const tools = (own && post.status !== 'pending') ? `
          <div class="post-tools">
            ${post.is_pinned ? '' : `<button class="post-tool" type="button" data-ask="${post.id}" data-flag="pin"${post.request_pin ? ' disabled' : ''}>${post.request_pin ? '置顶申请中' : '申请置顶'}</button>`}
            ${post.is_featured ? '' : `<button class="post-tool" type="button" data-ask="${post.id}" data-flag="best"${post.request_feature ? ' disabled' : ''}>${post.request_feature ? '精华申请中' : '申请精华'}</button>`}
          </div>` : '';

        return `
        <article class="post-item${post.is_pinned ? ' is-pinned' : ''}" data-post="${post.id}"
          data-owner="${esc(post.owner_id || '')}" data-name="${esc(post.author_name || '')}">
          <button class="post-row" type="button" data-toggle="${post.id}">
            <span class="post-author">
              ${avatarHtml(post.avatar, post.author_name)}
              <span class="post-author-id">
                <span class="post-author-name">${esc(post.author_name || '匿名')}${roleTag(post.role)}</span>
                <span class="post-author-time">${esc(fmtTime(post.created_at))}</span>
              </span>
            </span>
            <span class="post-replies">${post.reply_count ? `${post.reply_count} 条回复` : '回应'}</span>
            <h3 class="post-title">${esc(post.title)}${badges}</h3>
            <p class="post-excerpt">${esc(post.body)}</p>
          </button>
          ${tools}
          <div class="post-thread is-hidden" data-thread="${post.id}"></div>
        </article>`;
      }).join('');
    }

    async function openThread(postId, article) {
      const thread = $(`[data-thread="${postId}"]`, article);
      if (!thread) return;

      if (!thread.classList.contains('is-hidden')) {
        thread.classList.add('is-hidden');
        return;
      }

      thread.classList.remove('is-hidden');
      thread.innerHTML = '<p class="post-note">读取回复…</p>';

      const db = DB();
      let replies = [];
      let error = null;
      try {
        const res = await db.database
          .from('club_replies')
          .select('id, owner_id, author_name, body, created_at, status')
          .eq('post_id', postId)
          .order('created_at', { ascending: true })
          .limit(200);
        replies = res.data || [];
        error = res.error;

        if (!error && replies.length) {
          try {
            const profMap = await loadProfiles(replies.map((r) => r.owner_id));
            const paths = Array.from(new Set(Array.from(profMap.values()).map((r) => r.avatar_path).filter(Boolean)));
            const urlMap = new Map();
            await Promise.all(paths.map(async (p) => { urlMap.set(p, await avatarUrlFor(p)); }));
            replies.forEach((r) => {
              const prof = profMap.get(r.owner_id) || {};
              r.avatar = urlMap.get(prof.avatar_path) || '';
              r.role = prof.role_name || '';
            });
          } catch (e) { /* 忽略 */ }
        }
      } catch (e) { error = e; }

      const canReply = Boolean(ME());

      thread.innerHTML = `
        ${error ? `<p class="post-note is-err">回复读取失败：${esc(error.message || error.code || '')}</p>` : ''}
        ${replies.length ? `<ul class="reply-list">${replies.map((r) => `
          <li class="reply-item" data-owner="${esc(r.owner_id || '')}" data-name="${esc(r.author_name || '')}">
            <span class="reply-author">
              ${avatarHtml(r.avatar, r.author_name)}
              <span class="reply-author-meta">
                <span class="reply-author-name">${esc(r.author_name || '匿名')}${roleTag(r.role)}${r.status === 'pending' ? '<span class="post-badge is-wait">待审核</span>' : ''}</span>
                <span class="reply-author-time">${esc(fmtTime(r.created_at))}</span>
              </span>
            </span>
            <p class="reply-body">${esc(r.body)}</p>
          </li>`).join('')}</ul>`
          : '<p class="post-note">还没有回复。</p>'}
        ${canReply ? `
          <form class="reply-form" data-reply="${postId}" novalidate>
            <textarea name="body" rows="2" maxlength="600" placeholder="写句回复…"></textarea>
            <button class="btn" type="submit"><span class="btn-text">回复</span></button>
          </form>` : `
          <p class="post-note">登录后可以回复。</p>`}
        <p class="form-status" data-reply-status="${postId}" role="status" aria-live="polite"></p>`;

      const form = $(`[data-reply="${postId}"]`, thread);
      if (!form) return;

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const text = String(new FormData(form).get('body') || '').trim();
        const statusEl = $(`[data-reply-status="${postId}"]`, thread);
        const say = (t, type) => {
          if (!statusEl) return;
          statusEl.textContent = t;
          statusEl.className = 'form-status' + (type ? ` is-${type}` : '');
        };

        if (!text) { say('写点什么再发。', 'err'); return; }
        if (!requireLogin('回复需要先登录。')) return;

        const btn = form.querySelector('button');
        btn.disabled = true;
        say('发送中…');

        try {
          const { error: insErr } = await db.database.from('club_replies').insert({
            post_id: Number(postId),
            owner_id: ME().id,
            author_name: myName(),
            body: text.slice(0, 600),
            status: 'approved'
          });
          if (insErr) throw insErr;
          say('已发布。', 'ok');
          if (window.Social && Social.pushMentions) {
            Social.pushMentions(text, 'discuss.html#p' + postId, '在帖子里提到了你');
          }
          form.reset();
          await load(true);
          const again = $(`[data-post="${postId}"]`);
          if (again) {
            const t = $(`[data-thread="${postId}"]`, again);
            if (t) t.classList.add('is-hidden');
            openThread(postId, again);
          }
        } catch (err) {
          say(`发送失败：${(err && (err.message || err.code)) || '请稍后再试'}`, 'err');
        } finally {
          btn.disabled = false;
        }
      });
    }

    function init() {
      const box = listEl();
      if (!box) return;

      box.addEventListener('click', async (e) => {
        const ask = e.target.closest('[data-ask]');
        if (ask) {
          e.preventDefault();
          e.stopPropagation();
          if (ask.disabled) return;
          if (!requireLogin('申请置顶 / 精华需要先登录。')) return;
          const id = Number(ask.dataset.ask);
          const isPin = ask.dataset.flag === 'pin';
          ask.disabled = true;
          ask.textContent = '提交中…';
          const patch = isPin ? { request_pin: true } : { request_feature: true };
          try {
            const { error } = await DB().database.rpc('request_post_flag', {
              p_id: id,
              p_flag: isPin ? 'pin' : 'feature'
            });
            if (error) throw error;
            ask.textContent = isPin ? '置顶申请中' : '精华申请中';
          } catch (err) {
            ask.disabled = false;
            ask.textContent = isPin ? '申请置顶' : '申请精华';
            alert(`申请失败：${(err && (err.message || err.code)) || '请稍后再试'}`);
          }
          return;
        }

        const row = e.target.closest('[data-toggle]');
        if (!row) return;
        const article = row.closest('.post-item');
        openThread(row.dataset.toggle, article);
      });

      window.addEventListener('hashchange', () => openFromHash());

      const newBtn = $('#newPostBtn');
      if (newBtn) {
        newBtn.addEventListener('click', () => {
          if (!requireLogin('发帖需要先登录。')) return;
          Post.open();
        });
      }
    }

    return { init, load, reload: () => load(true), openFromHash };
  })();

  /* ---- 发帖弹窗 ---- */

  const Post = (function () {
    const modal = () => $('#postModal');

    function open() {
      const m = modal();
      if (!m) return;
      const form = $('#postForm');
      if (form) {
        form.reset();
        const s = $('#postStatus');
        if (s) { s.textContent = ''; s.className = 'form-status'; }
      }
      m.classList.add('is-open');
      m.setAttribute('aria-hidden', 'false');
      document.body.style.overflow = 'hidden';
      setTimeout(() => { const t = $('#p-title'); if (t) t.focus(); }, 120);
    }

    function close() {
      const m = modal();
      if (!m) return;
      m.classList.remove('is-open');
      m.setAttribute('aria-hidden', 'true');
      if (!$$('.modal.is-open').length) document.body.style.overflow = '';
    }

    function init() {
      const m = modal();
      if (!m) return;
      $$('[data-close-post]').forEach((el) => el.addEventListener('click', close));

      const form = $('#postForm');
      const statusEl = $('#postStatus');
      const say = (t, type) => {
        if (!statusEl) return;
        statusEl.textContent = t || '';
        statusEl.className = 'form-status' + (type ? ` is-${type}` : '');
      };

      form.addEventListener('submit', async (event) => {
        event.preventDefault();
        const fd = new FormData(form);
        const title = String(fd.get('title') || '').trim();
        const body = String(fd.get('body') || '').trim();

        if (!title) { say('标题还没写。', 'err'); return; }
        if (!body) { say('正文还没写。', 'err'); return; }
        if (!requireLogin('发帖需要先登录。')) return;

        const btn = $('#postSubmit');
        btn.disabled = true;
        btn.classList.add('is-loading');
        say('发布中…');

        try {
          const { error } = await DB().database.from('club_posts').insert({
            owner_id: ME().id,
            author_name: myName(),
            title: title.slice(0, 80),
            body: body.slice(0, 4000),
            status: 'approved'
          });
          if (error) throw error;
          say('已发布。', 'ok');
          if (window.Social && Social.pushMentions) {
            Social.pushMentions(body, 'discuss.html', title || '发帖时提到了你');
          }
          form.reset();
          await Discuss.reload();
          setTimeout(close, 1400);
        } catch (err) {
          if (isMissingTable(err)) {
            say('讨论版正在做最后的配置，稍晚一点再试。', 'err');
          } else {
            say(`发布失败：${(err && (err.message || err.code)) || '请稍后再试'}`, 'err');
          }
        } finally {
          btn.disabled = false;
          btn.classList.remove('is-loading');
        }
      });

      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && m.classList.contains('is-open')) close();
      });
    }

    return { init, open, close };
  })();

  /* =========================================================
     启动
     ========================================================= */

  function boot() {
    Member.init();
    Discuss.init();
    Post.init();
    Discuss.load(false);
    Stats.start();

    /* 登录态变化时，把讨论版的「发帖」表述换一下 */
    document.addEventListener('club:session', () => {
      Post.close();
      Discuss.reload();
      Stats.refresh();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
