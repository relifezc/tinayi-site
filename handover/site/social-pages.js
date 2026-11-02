/* =========================================================
   部活の記憶 · social-pages.js
   三个「我的」页面共用：消息 / 收藏 / 申请进度
   body 上带 data-page="notices|favorites|requests"
   ========================================================= */

(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  const page = document.body.dataset.page;
  const host = $('#scPage');
  if (!host || !window.Social) return;

  const S = window.Social;
  const ME = () => (typeof state !== 'undefined' && state ? state.user : null);

  function lock(title, text, reason) {
    host.innerHTML = `
      <div class="sc-lock">
        <span class="label">需要登录</span>
        <h2>${esc(title)}</h2>
        <p>${esc(text)}</p>
        <button class="btn-solid" type="button" id="scLogin">登录 / 注册 →</button>
      </div>`;
    const btn = $('#scLogin');
    if (btn) {
      btn.addEventListener('click', () => {
        if (typeof Auth !== 'undefined' && Auth && Auth.open) {
          Auth.open({ reason: reason || '登录后才能看这一页。', onSignedIn: boot });
        }
      });
    }
  }

  function empty(html) {
    return `<div class="sc-empty">${html}</div>`;
  }

  /* ---------------- 消息 ---------------- */

  const KIND_TEXT = {
    mention: '有人提到你',
    friend: '好友申请',
    friend_ok: '好友申请通过',
    friend_no: '好友申请未通过',
    takedown: '新的删除申请',
    takedown_done: '删除申请有结果了',
    entry: '投稿动态'
  };

  async function renderNotices() {
    host.innerHTML = '<div class="sc-state">读取中…</div>';

    let items = [];
    let friends = { friends: [], incoming: [], outgoing: [] };
    try {
      [items, friends] = await Promise.all([S.notices(), S.loadFriendsForce()]);
    } catch (e) {
      host.innerHTML = `<div class="sc-state">读取失败：${esc((e && (e.message || e.code)) || '稍后再试')}</div>`;
      return;
    }

    const unread = items.filter((x) => !x.read_at).length;
    const incoming = friends.incoming || [];

    const head = `
      <div class="sc-tabs">
        <button class="sc-tab is-on" type="button" data-tab="all">全部<b>${items.length}</b></button>
        <button class="sc-tab" type="button" data-tab="unread">未读<b>${unread}</b></button>
        <button class="sc-tab" type="button" data-tab="friend">好友申请<b>${incoming.length}</b></button>
        ${unread ? '<button class="sc-tab" type="button" id="scReadAll" style="margin-left:auto">全部标为已读</button>' : ''}
      </div>`;

    const friendHTML = incoming.length ? `
      <h3 class="sc-item-kicker" style="margin:6px 0 2px">待你确认的好友申请</h3>
      <div class="sc-list" id="scFriendReq">
        ${incoming.map((f) => `
          <div class="sc-item" data-friend="${f.id}">
            <div class="sc-item-main">
              <span class="sc-item-kicker">好友申请</span>
              <p class="sc-item-title">${esc(f.nickname || '社内同学')}${f.role_name ? `　<span class="sc-badge">${esc(f.role_name)}</span>` : ''}</p>
              <p class="sc-item-body">${esc(S.fmt(f.created_at))} 发来的好友申请</p>
              <div class="sc-item-acts">
                <button class="btn-solid" type="button" data-ok="1" data-id="${f.id}">同意</button>
                <button class="btn-line" type="button" data-ok="0" data-id="${f.id}">拒绝</button>
              </div>
            </div>
          </div>`).join('')}
      </div>` : '';

    const listHTML = items.length ? `
      <div class="sc-list" id="scNoticeList">
        ${items.map((n) => `
          <a class="sc-item${n.read_at ? '' : ' is-unread'}" href="${esc(n.href || '#')}"
             data-notice="${n.id}" data-kind="${esc(n.kind)}">
            <div class="sc-item-main">
              <span class="sc-item-kicker">${esc(KIND_TEXT[n.kind] || n.kind)}</span>
              <p class="sc-item-title">${esc(n.title || '')}</p>
              <p class="sc-item-body">${esc(n.body || '')}</p>
            </div>
            <span class="sc-item-time">${esc(S.fmt(n.created_at))}</span>
          </a>`).join('')}
      </div>` : empty('还没有消息。<br />有人在帖子里 @ 你、或者加你好友的时候，会出现在这里。');

    host.innerHTML = head + friendHTML + '<div style="height:18px"></div>' + listHTML;

    /* 标为已读 */
    const readAll = $('#scReadAll');
    if (readAll) {
      readAll.addEventListener('click', async () => {
        readAll.disabled = true;
        await S.markRead(null);
        S.refresh();
        renderNotices();
      });
    }

    $('#scNoticeList') && $('#scNoticeList').addEventListener('click', async (e) => {
      const a = e.target.closest('[data-notice]');
      if (!a) return;
      const id = a.dataset.notice;
      a.classList.remove('is-unread');
      try { await S.markRead(id); S.refresh(); } catch (x) { /* 忽略 */ }
    });

    const reqBox = $('#scFriendReq');
    if (reqBox) {
      reqBox.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-id][data-ok]');
        if (!b) return;
        b.disabled = true;
        const ok = await S.answerFriend(b.dataset.id, b.dataset.ok === '1');
        if (ok) { S.toast(b.dataset.ok === '1' ? '已加为好友' : '已拒绝'); renderNotices(); }
        else b.disabled = false;
      });
    }

    /* 切 tab：只影响列表显示 */
    host.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        host.querySelectorAll('[data-tab]').forEach((x) => x.classList.remove('is-on'));
        btn.classList.add('is-on');
        const tab = btn.dataset.tab;
        const list = $('#scNoticeList');
        if (list) {
          list.querySelectorAll('[data-notice]').forEach((a) => {
            const isUnread = a.classList.contains('is-unread');
            const show = tab === 'all' ? true : tab === 'unread' ? isUnread : false;
            a.style.display = show ? '' : 'none';
          });
        }
      });
    });
  }

  /* ---------------- 收藏 ---------------- */

  async function renderFavorites() {
    host.innerHTML = '<div class="sc-state">读取中…</div>';
    let list = [];
    try { list = await S.favList(); }
    catch (e) {
      host.innerHTML = `<div class="sc-state">读取失败：${esc((e && (e.message || e.code)) || '稍后再试')}</div>`;
      return;
    }

    if (!list.length) {
      host.innerHTML = empty('还没有收藏。<br />在任何一张图的左上角点开菜单，就能收进来。');
      return;
    }

    host.innerHTML = `
      <div class="sc-tabs"><span class="sc-tab is-on">共 ${list.length} 张</span></div>
      <div class="sc-list" id="scFavList">
        ${list.map((f) => `
          <div class="sc-item" data-fav="${f.id}">
            ${f.thumb ? `<img class="sc-item-thumb" src="${esc(f.thumb)}" alt="" loading="lazy" />` : ''}
            <div class="sc-item-main">
              <span class="sc-item-kicker">${esc(S.fmt(f.created_at))} 收藏</span>
              <p class="sc-item-title">${esc(f.title || '未命名')}</p>
              <div class="sc-item-acts">
                ${f.href ? `<a class="btn-line" href="${esc(f.href)}">去看这张</a>` : ''}
                <button class="btn-line" type="button" data-unfav="${f.id}">取消收藏</button>
              </div>
            </div>
          </div>`).join('')}
      </div>`;

    $('#scFavList').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-unfav]');
      if (!b) return;
      b.disabled = true;
      try {
        const db = (typeof cloud !== 'undefined' && cloud) ? cloud : null;
        const { error } = await db.database.from('club_favorites').delete().eq('id', Number(b.dataset.unfav));
        if (error) throw error;
        const row = b.closest('[data-fav]');
        if (row) row.remove();
        S.toast('已取消收藏');
      } catch (err) {
        b.disabled = false;
        S.toast('取消失败，稍后再试', true);
      }
    });
  }

  /* ---------------- 申请进度 ---------------- */

  const STATUS = {
    pending: ['is-pending', '等站长处理'],
    approved: ['is-ok', '已通过'],
    rejected: ['is-no', '未通过'],
    withdrawn: ['', '已撤回']
  };

  /* 站长自己看这一页时，状态文案和按钮都要换一套 */
  const STATUS_OWNER = {
    pending: ['is-pending', '待你处理'],
    approved: ['is-ok', '你已通过'],
    rejected: ['is-no', '你已驳回'],
    withdrawn: ['', '已撤回']
  };

  async function roleInfo() {
    try {
      if (typeof Admin !== 'undefined' && Admin && Admin.claim) {
        await Admin.claim();
        return { owner: Boolean(Admin.isOwner()), admin: Boolean(Admin.isAdmin()) };
      }
    } catch (e) { /* 老页面没有 Admin，就当普通用户 */ }
    return { owner: false, admin: false };
  }

  async function reviewTakedown(id, ok) {
    const db = (typeof cloud !== 'undefined' && cloud) ? cloud : null;
    if (!db) { S.toast('云服务没加载好，刷新再试', true); return false; }
    if (ok && !window.confirm('通过后会立刻把这些内容从站内下线，别人就看不到了。确定吗？')) return false;
    let note = '';
    if (!ok) note = window.prompt('驳回理由（可以留空，会写进申请人的「申请进度」）', '') || '';
    try {
      const { error } = await db.database.rpc('club_takedown_review', { p_id: Number(id), p_ok: ok, p_note: note });
      if (error) throw error;
      S.toast(ok ? '已通过，内容已下线' : '已驳回');
      return true;
    } catch (e) {
      S.toast(`处理失败：${(e && (e.message || e.code)) || '稍后再试'}`, true);
      return false;
    }
  }

  async function loadTakedowns(owner) {
    const db = (typeof cloud !== 'undefined' && cloud) ? cloud : null;
    if (owner && db) {
      const { data, error } = await db.database.rpc('club_takedowns_admin', { p_status: 'all' });
      if (error) throw error;
      return (data && data.items) || [];
    }
    return await S.myTakedowns();
  }

  /* ---------- 回收站：删掉的投稿还留着，能随时捞回来 ---------- */

  const ENTRY_KIND = {
    travel: '旅行游记', silly: '个人照片', visual: '设计形象',
    era: '社团合照', docs: '历史文档', identity: '社团视觉 · 形象'
  };

  async function loadDeleted(isAdmin) {
    const db = (typeof cloud !== 'undefined' && cloud) ? cloud : null;
    if (!db) return [];
    const me = ME();
    let q = db.database
      .from('club_entries')
      .select('id, kind, era, title, created_at, deleted_at, deleted_by, owner_id, author_name, status_before')
      .eq('status', 'deleted')
      .order('deleted_at', { ascending: false })
      .limit(60);
    /* 站长能看到全站的，普通同学只看自己那份 */
    if (!isAdmin) q = q.eq('owner_id', me.id);
    const { data, error } = await q;
    if (error) throw error;
    return data || [];
  }

  function deletedMarkup(list, isAdmin) {
    if (!list.length) return '';
    const me = ME();
    return `
      <div class="sc-recycle">
        <div class="sc-recycle-head">
          <b>回收站</b>
          <span>删掉的 ${list.length} 条还在，点「恢复」就能放回去</span>
        </div>
        <div class="sc-list">
          ${list.map((r) => {
            const mine = me && String(r.owner_id) === String(me.id);
            const byAdmin = Boolean(r.deleted_by && String(r.deleted_by) !== String(r.owner_id));
            return `
            <div class="sc-item sc-item--del">
              <div class="sc-item-main">
                <span class="sc-item-kicker">
                  ${esc(ENTRY_KIND[r.kind] || r.kind || '投稿')}${r.era ? ` · ${esc(r.era)} 届` : ''} ·
                  ${esc(S.fmt(r.deleted_at || r.created_at))} 删除
                  ${isAdmin && !mine && r.author_name ? ` · 作者 ${esc(r.author_name)}` : ''}
                </span>
                <p class="sc-item-title">
                  ${esc(r.title || '无标题')}
                  <span class="sc-badge is-no">已删除</span>
                </p>
                <p class="sc-item-body">${byAdmin
                  ? '这条是管理员删掉的。恢复后会先回到待审核，重新过一遍。'
                  : '你删掉的那条。恢复后回到原来的位置，不用再等审核。'}</p>
                <div class="sc-item-acts">
                  <button class="btn-line" type="button" data-restore="${r.id}">恢复这条</button>
                </div>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>`;
  }

  async function restoreEntry(id, btn) {
    const db = (typeof cloud !== 'undefined' && cloud) ? cloud : null;
    if (!db) { S.toast('云服务没加载好，刷新再试', true); return false; }
    const old = btn.textContent;
    btn.disabled = true;
    btn.textContent = '恢复中…';
    try {
      const { data, error } = await db.database.rpc('club_entry_restore', { p_id: Number(id) });
      if (error) throw error;
      const back = data && data.status;
      S.toast(back === 'pending' ? '已恢复，等站长看过就会重新上线' : '已经放回原来的位置了');
      return true;
    } catch (e) {
      btn.disabled = false;
      btn.textContent = old;
      S.toast(`恢复失败：${(e && (e.message || e.code)) || '稍后再试'}`, true);
      return false;
    }
  }

  async function renderRequests() {
    host.innerHTML = '<div class="sc-state">读取中…</div>';
    const role = await roleInfo();
    let list = [];
    let deleted = [];
    try {
      list = await loadTakedowns(role.owner);
    } catch (e) {
      host.innerHTML = `<div class="sc-state">读取失败：${esc((e && (e.message || e.code)) || '稍后再试')}</div>`;
      return;
    }
    try { deleted = await loadDeleted(role.admin); }
    catch (e) { deleted = []; }

    if (!list.length && !deleted.length) {
      host.innerHTML = empty('还没有提过申请。<br />图片菜单里的「侵权申请删除」、自己投稿卡片上的「申请删除」，都会记到这里。');
      return;
    }

    const pending = list.filter((x) => x.status === 'pending').length;
    const STATUS_MAP = role.owner ? STATUS_OWNER : STATUS;

    host.innerHTML = `
      ${role.owner ? `
      <div class="sc-admin-bar${pending ? ' is-alert' : ''}">
        <p><b>你是站长。</b>${pending
          ? `现在有 <b class="sc-alert-num">${pending}</b> 条删除 / 侵权申请等你处理，下面就可以直接通过或驳回。`
          : '这里是全站所有删除 / 侵权申请的进度，暂时没有待处理的。'}
          也可以去 <a href="admin.html">后台</a> 批量看。</p>
      </div>` : ''}
      ${deletedMarkup(deleted, role.admin)}
      ${list.length ? `
      <div class="sc-tabs">
        <span class="sc-tab is-on">共 ${list.length} 条</span>
        ${pending ? `<span class="sc-tab">待处理 ${pending}</span>` : ''}
      </div>
      <div class="sc-list">
        ${list.map((r) => {
          const st = STATUS_MAP[r.status] || ['', r.status];
          const canAct = role.owner && r.status === 'pending';
          return `
          <div class="sc-item">
            ${r.target_thumb ? `<img class="sc-item-thumb" src="${esc(r.target_thumb)}" alt="" loading="lazy" />` : ''}
            <div class="sc-item-main">
              <span class="sc-item-kicker">
                ${esc(r.reason_type === 'infringe' ? '侵权申请删除' : '申请删除')} ·
                ${esc(S.fmt(r.created_at))}
                ${role.owner && r.applicant_name ? ` · 申请人 ${esc(r.applicant_name)}` : ''}
              </span>
              <p class="sc-item-title">
                ${esc(r.target_title || r.target_key || '未命名')}
                <span class="sc-badge ${st[0]}">${esc(st[1])}</span>
              </p>
              ${r.reason ? `<p class="sc-item-body">理由：${esc(r.reason)}</p>` : ''}
              ${r.review_note ? `<p class="sc-item-body">站长回复：${esc(r.review_note)}</p>` : ''}
              ${r.reviewed_at ? `<p class="sc-item-body">处理于 ${esc(S.fmt(r.reviewed_at))}</p>` : ''}
              ${canAct ? `
              <div class="sc-item-acts">
                <button class="btn-solid" type="button" data-td-yes="${r.id}">通过并下线</button>
                <button class="btn-line" type="button" data-td-no="${r.id}">驳回</button>
              </div>` : ''}
            </div>
          </div>`;
        }).join('')}
      </div>` : ''}
      <div style="height:14px"></div>
      <div class="sc-state">${list.length
        ? (role.owner
          ? '通过后内容会立刻从站内下线，网格和计数会一起变；驳回会写进申请人的「申请进度」。'
          : '所有删除都要站长看过才会执行，其他管理员没有这个权限。等待时间一般不会太久。')
        : '现在没有正在处理的申请。删掉的投稿会先待在回收站里，随时都能恢复。'}</div>`;

    wireRequests();
  }

  /* 站长处理申请 / 任何人恢复自己删掉的东西，都走这一套委托，
     免得每渲染一次就往 host 上叠一个监听 */
  let reqWired = false;
  function wireRequests() {
    if (reqWired) return;
    reqWired = true;
    host.addEventListener('click', async (ev) => {
      const yes = ev.target.closest('[data-td-yes]');
      const no = ev.target.closest('[data-td-no]');
      if (yes || no) {
        const btn = yes || no;
        btn.disabled = true;
        const ok = await reviewTakedown(yes ? yes.dataset.tdYes : no.dataset.tdNo, Boolean(yes));
        if (ok) renderRequests();
        else btn.disabled = false;
        return;
      }
      const undo = ev.target.closest('[data-restore]');
      if (undo) {
        const ok = await restoreEntry(undo.dataset.restore, undo);
        if (ok) renderRequests();
      }
    });
  }

  /* ---------------- 启动 ---------------- */

  function render() {
    if (!ME()) {
      const conf = {
        notices: ['消息', '有人 @ 你、加你好友、或者你的申请有结果，都会在这里。', '登录后就能收到消息。'],
        favorites: ['我的收藏', '收着喜欢的图，回头一眼就能找到。', '登录后就能收藏。'],
        requests: ['申请进度', '你提交的删除 / 侵权申请，处理结果都在这。', '登录后就能提交和查看。']
      }[page] || ['需要登录', '', '登录后再试。'];
      lock(conf[0], conf[1], conf[2]);
      return;
    }
    if (page === 'notices') renderNotices();
    else if (page === 'favorites') renderFavorites();
    else if (page === 'requests') renderRequests();
  }

  let booted = false;
  function boot() {
    booted = true;
    render();
  }

  document.addEventListener('club:session', () => render());
  if (ME()) boot();
  else setTimeout(() => { if (!booted) render(); }, 900);
})();
