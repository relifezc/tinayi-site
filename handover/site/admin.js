/* =========================================================
   部活の記憶 · admin.js
   站点后台：注册信息 + 账号信息（只读）
   ---------------------------------------------------------
   数据来源：Supabase RPC admin_accounts()，函数内部校验 role = 'owner'，
   非主号调用会直接报 42501 —— 前端藏按钮只是「别让人误点」，真正的门在数据库。
   依赖 main.js 里的 cloud / state / Auth，必须放在 main.js 之后加载。
   ========================================================= */

(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const esc = (str) => String(str == null ? '' : str).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  const gate = $('#admGate');
  const gateTitle = $('#admGateTitle');
  const gateText = $('#admGateText');
  const gateBtn = $('#admGateBtn');
  const bodyEl = $('#admBody');
  const statsEl = $('#admStats');
  const tableEl = $('#admTable');
  const countEl = $('#admCount');
  const searchEl = $('#admSearch');
  const refreshBtn = $('#admRefresh');
  const tdListEl = $('#admTdList');

  if (!bodyEl) return;

  let rows = [];
  let sortKey = 'createdAt';
  let keyword = '';
  let loading = false;

  /* ---------------- 时间 ---------------- */

  function fmtStamp(ts) {
    if (!ts) return '—';
    const d = new Date(ts);
    if (Number.isNaN(d.getTime())) return '—';
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  function fmtAgo(ts) {
    if (!ts) return '';
    const d = new Date(ts).getTime();
    if (!Number.isFinite(d)) return '';
    const diff = (Date.now() - d) / 1000;
    if (diff < 60) return '刚刚';
    if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`;
    if (diff < 86400 * 30) return `${Math.floor(diff / 86400)} 天前`;
    return '';
  }

  function isOnline(ts) {
    if (!ts) return false;
    const d = new Date(ts).getTime();
    return Number.isFinite(d) && (Date.now() - d) < 5 * 60 * 1000;
  }

  /* ---------------- 门禁 / 状态 ---------------- */

  function showGate(kind, extra) {
    if (!gate) return;
    const conf = {
      login: {
        title: '先登录主号',
        text: '这个后台只有站长的账号能打开。用 1365047758@qq.com 登录后就能看到。',
        btn: '登录'
      },
      denied: {
        title: '没有权限',
        text: '你现在的账号是普通管理员，只有「审核」权限。注册与账号信息仅站长可见。',
        btn: '换个账号登录'
      },
      offline: {
        title: '连不上后端',
        text: '这次没读到数据，检查一下网络再刷新。',
        btn: '重新加载'
      },
      error: {
        title: '读取失败',
        text: extra || '稍后再试一次。',
        btn: '重新加载'
      }
    }[kind] || { title: '打不开', text: '', btn: '重新加载' };

    gateTitle.textContent = conf.title;
    gateText.textContent = conf.text;
    gateBtn.textContent = conf.btn;
    gate.dataset.kind = kind;
    gate.hidden = false;
    bodyEl.hidden = true;
  }

  function hideGate() {
    if (gate) gate.hidden = true;
    bodyEl.hidden = false;
  }

  gateBtn && gateBtn.addEventListener('click', () => {
    const kind = gate.dataset.kind;
    if (kind === 'login' || kind === 'denied') {
      if (typeof Auth !== 'undefined' && Auth && Auth.open) {
        Auth.open({ reason: '后台只有站长的账号能打开，请用主号登录。', onSignedIn: () => load() });
      } else {
        location.href = 'index.html';
      }
      return;
    }
    load();
  });

  /* ---------------- 渲染 ---------------- */

  function tagHTML(r) {
    const out = [];
    if (r.adminRole === 'owner') out.push('<span class="adm-tag is-owner">站长</span>');
    else if (r.adminRole) out.push('<span class="adm-tag is-admin">管理员 · 审核</span>');
    if (r.roleName) out.push(`<span class="adm-tag">${esc(r.roleName)}</span>`);
    if (r.yearJoined) out.push(`<span class="adm-tag">${esc(r.yearJoined)} 届</span>`);
    if (isOnline(r.lastSeenAt)) out.push('<span class="adm-tag is-live">在线</span>');
    if (r.deletionRequestedAt) out.push('<span class="adm-tag is-del">申请注销</span>');
    return out.join('');
  }

  function providerText(r) {
    const p = String(r.provider || '').toLowerCase();
    if (p === 'email') return r.emailConfirmed ? '邮箱登录 · 已验证' : '邮箱登录 · 未验证';
    if (p === 'phone') return '手机号登录';
    if (p === 'wechat') return '微信登录';
    if (p === 'workbuddy') return 'WorkBuddy 登录';
    return p ? `${p} 登录` : '登录方式未知';
  }

  function avatarHTML(r) {
    const url = r.avatarPath && typeof publicUrl === 'function' ? publicUrl(r.avatarPath) : '';
    if (url) return `<img class="adm-ava" src="${esc(url)}" alt="" loading="lazy" />`;
    const ch = String(r.nickname || r.email || '天').trim().charAt(0) || '天';
    return `<span class="adm-ava adm-ava--ph">${esc(ch)}</span>`;
  }

  function grantBtnHTML(r) {
    if (r.adminRole === 'owner') {
      return '<span class="adm-grant is-self">站长</span>';
    }
    if (r.adminRole) {
      return `<button class="adm-grant is-on" type="button" data-admin-set="none" data-uid="${esc(r.id)}" data-name="${esc(r.email || r.nickname || '')}">撤销审核权</button>`;
    }
    return `<button class="adm-grant" type="button" data-admin-set="reviewer" data-uid="${esc(r.id)}" data-name="${esc(r.email || r.nickname || '')}">设为审核员</button>`;
  }

  async function setAdminRole(btn) {
    const role = btn.dataset.adminSet;
    const who = btn.dataset.name || '这个账号';
    const tip = role === 'none'
      ? `撤销「${who}」的审核权？撤销后对方就看不到待审内容了。`
      : `把「${who}」设为审核员？对方将能通过 / 驳回所有待审的投稿和图片。`;
    if (!confirm(tip)) return;

    btn.disabled = true;
    const oldText = btn.textContent;
    btn.textContent = '处理中…';
    try {
      const { data, error } = await cloud.database.rpc('club_admin_set', { p_uid: btn.dataset.uid, p_role: role });
      if (error) throw error;
      btn.textContent = role === 'none' ? '已撤销' : '已授权';
      await load();
    } catch (e) {
      btn.disabled = false;
      btn.textContent = oldText;
      alert('没改成：' + ((e && e.message) || e));
    }
  }

  function rowHTML(r) {
    const name = r.nickname || (r.email ? String(r.email).split('@')[0] : '未命名');
    const phone = r.phone ? r.phone : '未绑手机号';
    return `
      <div class="adm-row">
        <div class="adm-user adm-col-user">
          ${avatarHTML(r)}
          <div class="adm-name">
            <b title="${esc(name)}">${esc(name)}</b>
            <div class="adm-tags">${tagHTML(r)}</div>
            ${grantBtnHTML(r)}
          </div>
        </div>
        <div class="adm-acct adm-col-acct">
          <span class="adm-mail">${esc(r.email || '（无邮箱）')}</span>
          <span class="adm-sub">${esc(phone)} · ${esc(providerText(r))}</span>
        </div>
        <div class="adm-col-time">
          <i class="adm-lbl">注册</i>
          <span class="adm-time" title="${esc(fmtStamp(r.createdAt))}">${esc(fmtStamp(r.createdAt))}</span>
        </div>
        <div class="adm-col-time">
          <i class="adm-lbl">登录</i>
          <span class="adm-time" title="${esc(fmtStamp(r.lastSignInAt))}">${r.lastSignInAt ? esc(fmtAgo(r.lastSignInAt) || fmtStamp(r.lastSignInAt)) : '从没登录过'}</span>
        </div>
        <div class="adm-nums adm-col-nums">
          <span><i>帖</i>${r.posts || 0}</span>
          <span><i>回</i>${r.replies || 0}</span>
          <span><i>稿</i>${r.entries || 0}</span>
        </div>
      </div>`;
  }

  function visibleRows() {
    const kw = keyword.trim().toLowerCase();
    let list = rows;
    if (kw) {
      list = rows.filter((r) => [r.nickname, r.email, r.phone, r.roleName]
        .filter(Boolean).some((v) => String(v).toLowerCase().includes(kw)));
    }
    const key = sortKey;
    return list.slice().sort((a, b) => {
      const av = a[key] ? new Date(a[key]).getTime() : 0;
      const bv = b[key] ? new Date(b[key]).getTime() : 0;
      return bv - av;
    });
  }

  function renderStats() {
    const week = Date.now() - 7 * 86400000;
    const fresh = rows.filter((r) => r.createdAt && new Date(r.createdAt).getTime() >= week).length;
    const admins = rows.filter((r) => r.adminRole).length;
    const del = rows.filter((r) => r.deletionRequestedAt).length;
    const live = rows.filter((r) => isOnline(r.lastSeenAt)).length;

    statsEl.innerHTML = `
      <div class="adm-stat"><span>注册账号</span><b>${rows.length}</b></div>
      <div class="adm-stat"><span>管理员</span><b>${admins}</b><em>其余为普通成员</em></div>
      <div class="adm-stat"><span>近 7 天新注册</span><b>${fresh}</b></div>
      <div class="adm-stat"><span>当前在线</span><b>${live}</b><em>5 分钟内</em></div>
      <div class="adm-stat"><span>申请注销</span><b>${del}</b></div>`;
  }

  function renderTable() {
    const list = visibleRows();
    const head = `
      <div class="adm-head">
        <span>成员</span>
        <span>账号</span>
        <button type="button" data-sort="createdAt" class="${sortKey === 'createdAt' ? 'is-on' : ''}">注册时间</button>
        <button type="button" data-sort="lastSignInAt" class="${sortKey === 'lastSignInAt' ? 'is-on' : ''}">最近登录</button>
        <span class="adm-col-nums">内容</span>
      </div>`;

    if (!list.length) {
      tableEl.innerHTML = `${head}<div class="adm-empty">${rows.length ? '没有匹配的账号。' : '还没有注册账号。'}</div>`;
    } else {
      tableEl.innerHTML = head + list.map(rowHTML).join('');
    }

    countEl.textContent = keyword.trim()
      ? `${list.length} / ${rows.length} 个账号`
      : `${rows.length} 个账号`;

    Array.from(tableEl.querySelectorAll('[data-sort]')).forEach((btn) => {
      btn.addEventListener('click', () => {
        sortKey = btn.dataset.sort;
        renderTable();
      });
    });

    Array.from(tableEl.querySelectorAll('[data-admin-set]')).forEach((btn) => {
      btn.addEventListener('click', () => setAdminRole(btn));
    });
  }

  function render() {
    hideGate();
    renderStats();
    renderTable();
  }

  /* ---------------- 删除 / 侵权申请 ---------------- */

  const TD_KIND = {
    photo: '照片', image: '图片', entry: '投稿', post: '帖子', reply: '回复', doc: '文档', travel: '游记'
  };
  const TD_STATUS = {
    pending: ['is-pending', '待处理'],
    approved: ['is-ok', '已通过'],
    rejected: ['is-no', '已驳回'],
    withdrawn: ['', '已撤回']
  };

  let tdFilter = 'pending';
  let tdRows = [];

  function tdItemHTML(r) {
    const st = TD_STATUS[r.status] || ['', r.status];
    const kind = TD_KIND[r.target_kind] || r.target_kind;
    const acts = r.status === 'pending' ? `
      <div class="adm-td-acts">
        <input type="text" maxlength="200" placeholder="给申请人的回复（选填）" data-note="${r.id}" />
        <button type="button" data-yes="${r.id}">通过并删除</button>
        <button type="button" data-no="${r.id}">驳回</button>
      </div>` : `<div class="adm-td-acts"><span class="adm-td-state">${
        r.review_note ? '回复：' + esc(r.review_note) : '没有留回复'}</span></div>`;

    return `
      <div class="adm-td-item" data-row="${r.id}">
        ${r.target_thumb ? `<img class="adm-td-thumb" src="${esc(r.target_thumb)}" alt="" loading="lazy" />` : ''}
        <div class="adm-td-main">
          <span class="adm-td-kicker">
            ${esc(r.reason_type === 'infringe' ? '侵权申请删除' : '本人申请删除')} ·
            ${esc(kind)} · ${esc(fmtStamp(r.created_at))}
            <span class="sc-badge ${st[0]}" style="margin-left:6px">${esc(st[1])}</span>
          </span>
          <p class="adm-td-name">${esc(r.target_title || r.target_key || '未命名')}</p>
          <p class="adm-td-line">${esc(r.applicant_name || '社内同学')}${
            r.reason ? '：' + esc(r.reason) : ' 没有写理由'}</p>
          ${acts}
        </div>
      </div>`;
  }

  function renderTakedowns() {
    if (!tdListEl) return;
    if (!tdRows.length) {
      tdListEl.innerHTML = `<div class="adm-empty">${
        tdFilter === 'pending' ? '没有待处理的申请。' : '还没有任何申请记录。'}</div>`;
      return;
    }
    tdListEl.innerHTML = tdRows.map(tdItemHTML).join('');
  }

  async function loadTakedowns() {
    if (!tdListEl) return;
    try {
      const { data, error } = await cloud.database.rpc('club_takedowns_admin', { p_status: tdFilter });
      if (error) throw error;
      tdRows = (data && data.items) || [];
      renderTakedowns();
    } catch (e) {
      tdListEl.innerHTML = `<div class="adm-empty">申请读取失败：${
        esc((e && (e.message || e.code)) || '稍后再试')}</div>`;
    }
  }

  if (tdListEl) {
    tdListEl.addEventListener('click', async (ev) => {
      const yes = ev.target.closest('[data-yes]');
      const no = ev.target.closest('[data-no]');
      const btn = yes || no;
      if (!btn) return;
      const id = btn.dataset.yes || btn.dataset.no;
      const ok = Boolean(yes);
      const row = btn.closest('[data-row]');
      const noteEl = row && row.querySelector(`[data-note="${id}"]`);
      const note = noteEl ? noteEl.value : '';

      if (ok && !window.confirm('通过后会立刻删掉这条内容，确定吗？')) return;

      btn.disabled = true;
      btn.textContent = ok ? '处理中…' : '处理中…';
      try {
        const { error } = await cloud.database.rpc('club_takedown_review', {
          p_id: Number(id), p_ok: ok, p_note: note
        });
        if (error) throw error;
        await loadTakedowns();
      } catch (e) {
        btn.disabled = false;
        btn.textContent = ok ? '通过并删除' : '驳回';
        window.alert(`处理失败：${(e && (e.message || e.code)) || '稍后再试'}`);
      }
    });

    Array.from(document.querySelectorAll('[data-td]')).forEach((b) => {
      b.addEventListener('click', () => {
        tdFilter = b.dataset.td;
        Array.from(document.querySelectorAll('[data-td]')).forEach((x) => x.classList.remove('is-on'));
        b.classList.add('is-on');
        loadTakedowns();
      });
    });
  }

  /* ---------------- 取数 ---------------- */

  async function load() {
    if (loading) return;

    const user = (typeof state !== 'undefined' && state) ? state.user : null;
    if (!user) {
      showGate('login');
      return;
    }
    if (typeof cloud === 'undefined' || !cloud) {
      showGate('offline');
      return;
    }

    loading = true;
    countEl.textContent = '读取中…';
    if (refreshBtn) refreshBtn.disabled = true;

    const { data, error } = await cloud.database.rpc('admin_accounts');

    loading = false;
    if (refreshBtn) refreshBtn.disabled = false;

    if (error) {
      const text = `${error.code || ''} ${error.message || ''}`;
      if (/42501|站长|denied|permission/i.test(text)) showGate('denied');
      else showGate('error', error.message || '读取失败，稍后再试。');
      return;
    }

    const payload = (data && typeof data === 'object') ? data : null;
    rows = (payload && Array.isArray(payload.users)) ? payload.users : [];
    render();
    loadTakedowns();
  }

  /* ---------------- 交互 ---------------- */

  if (searchEl) {
    searchEl.addEventListener('input', () => {
      keyword = searchEl.value || '';
      renderTable();
    });
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', () => load());
  }

  /* main.js 的会话恢复是异步的：等它的 club:session 事件，别先闪一下「请登录」 */
  let booted = false;
  function boot() {
    if (booted) return;
    booted = true;
    load();
  }

  document.addEventListener('club:session', () => { booted = true; load(); });

  const knownUser = (typeof state !== 'undefined' && state) ? state.user : null;
  if (knownUser) boot();
  else setTimeout(boot, 1000);
})();
