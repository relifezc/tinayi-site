/* =========================================================
   部活の記憶 · social.js
   站内的「社交层」，全站页面共用：
     1. 图片左上角菜单（收藏 / 侵权申请删除）
     2. 用户资料卡（点头像看信息 + 加好友）
     3. 消息中心（@提及、好友、删除申请结果）
     4. 收藏、删除申请提交 / 进度
   依赖 main.js 的 cloud / state / Auth，必须放在 main.js 之后加载。
   真正的门禁都在数据库（security definer 函数 + RLS），
   这里只负责画和发请求。
   ========================================================= */

(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  const DB = () => (typeof cloud !== 'undefined' && cloud ? cloud : null);
  const ME = () => (typeof state !== 'undefined' && state ? state.user : null);
  const PROF = () => (typeof state !== 'undefined' && state && state.profile) ? state.profile : {};

  function myName() {
    const p = PROF();
    if (p && p.nickname) return p.nickname;
    const u = ME() || {};
    if (u.email) return String(u.email).split('@')[0];
    return '社内同学';
  }

  function fmt(ts) {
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

  function needLogin(reason, after) {
    if (ME()) return true;
    if (typeof Auth !== 'undefined' && Auth && Auth.open) {
      Auth.open({ reason: reason || '这个操作需要先登录。', onSignedIn: after });
    }
    return false;
  }

  async function rpc(name, args) {
    const db = DB();
    if (!db) throw new Error('云服务没加载成功，刷新一下再试');
    const res = await db.database.rpc(name, args || {});
    if (res.error) throw res.error;
    return res.data;
  }

  /* =========================================================
     0. 轻量弹窗（复用 styles.css 里的 .modal）
     ========================================================= */

  let modalEl = null;

  function modal() {
    if (modalEl) return modalEl;
    modalEl = document.createElement('div');
    modalEl.className = 'modal sc-modal';
    modalEl.id = 'scModal';
    modalEl.setAttribute('aria-hidden', 'true');
    modalEl.innerHTML = `
      <div class="modal-backdrop" data-close></div>
      <div class="modal-card">
        <button class="modal-close" type="button" data-close aria-label="关闭">✕</button>
        <div id="scModalBody"></div>
      </div>`;
    document.body.appendChild(modalEl);
    modalEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-close]')) closeModal();
    });
    return modalEl;
  }

  function openModal(html) {
    const m = modal();
    $('#scModalBody', m).innerHTML = html;
    m.classList.add('is-open');
    m.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    modalEl._html = html;
    return m;
  }

  function closeModal() {
    if (!modalEl) return;
    modalEl.classList.remove('is-open');
    modalEl.setAttribute('aria-hidden', 'true');
    if (!$$('.modal.is-open').length) document.body.style.overflow = '';
  }

  function statusIn(root, text, type) {
    const el = root && root.querySelector('[data-sc-status]');
    if (!el) return;
    el.textContent = text || '';
    el.className = 'modal-status' + (type ? ` is-${type}` : '');
  }

  /* =========================================================
     1. 图片左上角菜单
     ========================================================= */

  const IMG_SEL = [
    '.photo-grid figure',
    '.mcol figure',
    '.entry-imgs figure',
    '.tp-gallery figure',
    '#artStrip figure',
    'figure[data-full]'
  ].join(',');

  let menuNode = null;
  let menuFor = null;

  function imgMeta(fig) {
    const img = fig.querySelector('img');
    if (!img) return null;
    const key = fig.dataset.key || img.getAttribute('src') || '';
    if (!key) return null;
    const kind = fig.dataset.key ? 'photo' : 'image';
    let title = '';
    const card = fig.closest('.entry-card');
    if (card) title = (card.querySelector('h3') || {}).textContent || '';
    if (!title) title = (document.title || '').split('·')[0].trim();
    return {
      kind,
      key,
      title: title || '一张图片',
      thumb: img.getAttribute('src') || '',
      href: location.pathname.split('/').pop() + location.search
    };
  }

  function decorate() {
    $$(IMG_SEL).forEach((fig) => {
      if (fig.dataset.imgMenu === '1') return;
      if (!fig.querySelector('img')) return;
      fig.dataset.imgMenu = '1';
      fig.classList.add('has-imgmenu');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'imgmenu-btn';
      btn.setAttribute('aria-label', '图片菜单');
      btn.innerHTML = '<i></i><i></i><i></i>';
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        openImgMenu(fig, btn);
      });
      fig.appendChild(btn);
    });
  }

  function closeImgMenu() {
    if (menuNode) { menuNode.remove(); menuNode = null; menuFor = null; }
  }

  async function openImgMenu(fig, btn) {
    if (menuFor === fig) { closeImgMenu(); return; }
    closeImgMenu();
    const m = imgMeta(fig);
    if (!m) return;
    menuFor = fig;

    const node = document.createElement('div');
    node.className = 'imgmenu';
    node.innerHTML = `
      <button type="button" data-act="fav"><span>收藏</span><em>存到「收藏」页</em></button>
      <button type="button" data-act="infringe"><span>侵权申请删除</span><em>交给站长审核</em></button>`;
    fig.appendChild(node);
    menuNode = node;

    /* 已收藏就显示成「已收藏」，再点取消 */
    if (ME()) {
      try {
        const db = DB();
        const { data } = await db.database.from('club_favorites')
          .select('id').eq('owner_id', ME().id).eq('kind', m.kind).eq('target_key', m.key).limit(1);
        if (data && data.length && menuNode === node) {
          const b = node.querySelector('[data-act="fav"]');
          if (b) { b.dataset.act = 'unfav'; b.querySelector('span').textContent = '取消收藏'; }
        }
      } catch (e) { /* 忽略 */ }
    }

    node.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      e.preventDefault();
      e.stopPropagation();
      const act = b.dataset.act;
      closeImgMenu();
      if (act === 'fav' || act === 'unfav') await toggleFav(m, act === 'unfav');
      if (act === 'infringe') openTakedown(m, 'infringe');
    });
  }

  /* =========================================================
     2. 收藏
     ========================================================= */

  async function toggleFav(m, remove) {
    if (!needLogin('收藏需要先登录。')) return;
    const db = DB();
    try {
      if (remove) {
        const { error } = await db.database.from('club_favorites').delete()
          .eq('owner_id', ME().id).eq('kind', m.kind).eq('target_key', m.key);
        if (error) throw error;
        toast('已取消收藏');
      } else {
        const { error } = await db.database.from('club_favorites').insert({
          owner_id: ME().id, kind: m.kind, target_key: m.key,
          title: m.title, thumb: m.thumb, href: m.href
        });
        if (error && String(error.code) !== '23505') throw error;
        toast('已收藏');
      }
      Social.refresh && Social.refresh();
    } catch (e) {
      toast(`操作失败：${(e && (e.message || e.code)) || '稍后再试'}`, true);
    }
  }

  async function favList() {
    const db = DB();
    const { data, error } = await db.database.from('club_favorites')
      .select('id, kind, target_key, title, thumb, href, created_at')
      .eq('owner_id', ME().id)
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) throw error;
    return data || [];
  }

  /* =========================================================
     3. 删除 / 侵权申请
     ========================================================= */

  const KIND_LABEL = {
    photo: '照片', image: '图片', entry: '投稿', post: '帖子', reply: '回复', doc: '文档', travel: '游记'
  };

  function openTakedown(m, reasonType) {
    if (!needLogin('提交申请需要先登录。')) return;
    const isDel = reasonType === 'delete';
    const html = `
      <h2 class="modal-title">${isDel ? '申请删除' : '侵权申请删除'}</h2>
      <p class="modal-sub">
        ${isDel
          ? '删除后不会立刻消失，站长看过才会处理。'
          : '觉得这张图侵犯了你的权益，把理由写清楚，站长会看。'}
      </p>
      <div class="sc-target">
        ${m.thumb ? `<img src="${esc(m.thumb)}" alt="" />` : ''}
        <div>
          <b>${esc(m.title || '未命名')}</b>
          <span>${esc(KIND_LABEL[m.kind] || m.kind)} · ${esc(String(m.key).slice(0, 60))}</span>
        </div>
      </div>
      <label class="sc-field">
        <span>${isDel ? '想删掉的原因' : '侵权说明'}（选填）</span>
        <textarea rows="4" maxlength="500" id="scReason"
          placeholder="${isDel ? '比如：这张不太想放出来 / 人物不想被看到' : '比如：这张是我拍的，希望下线'}"></textarea>
      </label>
      <p class="modal-status" data-sc-status role="status" aria-live="polite"></p>
      <div class="modal-foot">
        <button class="btn-solid" type="button" id="scSubmit">提交给站长</button>
      </div>`;
    const box = openModal(html);
    const btn = $('#scSubmit', box);
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      statusIn(box, '提交中…');
      try {
        const reason = ($('#scReason', box) || {}).value || '';
        const res = await rpc('club_takedown_submit', {
          p_reason_type: reasonType,
          p_target_kind: m.kind,
          p_target_key: String(m.key).slice(0, 400),
          p_target_title: m.title || '',
          p_target_thumb: m.thumb || '',
          p_href: m.href || '',
          p_reason: reason
        });
        if (res && res.dup) statusIn(box, '这条已经申请过了，等站长处理。', 'ok');
        else statusIn(box, '已提交，站长处理后会出现在「申请进度」里。', 'ok');
        btn.textContent = '已提交';
        setTimeout(closeModal, 1400);
      } catch (e) {
        btn.disabled = false;
        statusIn(box, `提交失败：${(e && (e.message || e.code)) || '稍后再试'}`, 'err');
      }
    });
  }

  async function myTakedowns() {
    const res = await rpc('club_takedowns_mine');
    return (res && res.items) || [];
  }

  /* =========================================================
     4. 用户资料卡 + 好友
     ========================================================= */

  let friendsCache = null;

  async function loadFriends(force) {
    if (friendsCache && !force) return friendsCache;
    if (!ME()) { friendsCache = { friends: [], incoming: [], outgoing: [] }; return friendsCache; }
    try {
      const res = await rpc('club_friends_list');
      friendsCache = {
        friends: (res && res.friends) || [],
        incoming: (res && res.incoming) || [],
        outgoing: (res && res.outgoing) || []
      };
    } catch (e) {
      friendsCache = { friends: [], incoming: [], outgoing: [] };
    }
    return friendsCache;
  }

  async function relationTo(ownerId) {
    const f = await loadFriends();
    if ((f.friends || []).some((x) => x.owner_id === ownerId)) return 'friend';
    if ((f.outgoing || []).some((x) => x.owner_id === ownerId)) return 'asked';
    const inc = (f.incoming || []).find((x) => x.owner_id === ownerId);
    if (inc) return 'incoming';
    return 'none';
  }

  async function openProfile(ownerId, name) {
    if (!ownerId) return;
    const me = ME();

    const html = `
      <div class="sc-profile" id="scProfile">
        <p class="modal-sub">正在读取…</p>
      </div>`;
    const box = openModal(html);
    const root = $('#scProfile', box);

    let prof = {};
    try {
      const db = DB();
      const { data } = await db.database.from('club_profiles')
        .select('owner_id, nickname, role_name, year_joined, bio, avatar_path, created_at')
        .eq('owner_id', ownerId).limit(1);
      prof = (data && data[0]) || {};
    } catch (e) { /* 忽略 */ }

    let avatar = '';
    if (prof.avatar_path && typeof publicUrl === 'function') avatar = publicUrl(prof.avatar_path);

    const nick = prof.nickname || name || '社内同学';
    const rel = me ? await relationTo(ownerId) : 'guest';
    const self = Boolean(me && me.id === ownerId);

    const relText = {
      friend: '已经是好友',
      asked: '好友申请已发出',
      incoming: '对方向你发过申请',
      none: '加好友',
      guest: '登录后可以加好友'
    }[rel];

    root.innerHTML = `
      <div class="sc-prof-head">
        ${avatar
          ? `<img class="sc-prof-ava" src="${esc(avatar)}" alt="" />`
          : `<span class="sc-prof-ava is-ph">${esc(String(nick).slice(0, 1))}</span>`}
        <div class="sc-prof-id">
          <h2 class="modal-title">${esc(nick)}</h2>
          <p class="sc-prof-tags">
            ${prof.role_name ? `<span>${esc(prof.role_name)}</span>` : ''}
            ${prof.year_joined ? `<span>${esc(prof.year_joined)} 届</span>` : ''}
            ${self ? '<span class="is-me">这是你</span>' : ''}
          </p>
        </div>
      </div>
      ${prof.bio ? `<p class="sc-prof-bio">${esc(prof.bio)}</p>` : '<p class="sc-prof-bio is-empty">还没写自我介绍。</p>'}
      <p class="modal-status" data-sc-status role="status" aria-live="polite"></p>
      <div class="modal-foot sc-prof-foot">
        ${rel === 'friend'
          ? `<button class="btn-line" type="button" disabled>已经是好友</button>
             <a class="sc-prof-chat" href="chat.html?u=${encodeURIComponent(ownerId)}">私聊 →</a>`
          : self || rel === 'guest' || rel === 'asked'
            ? `<button class="btn-line" type="button" ${rel === 'none' ? '' : 'disabled'}>${relText}</button>`
            : `<button class="btn-solid" type="button" data-add="${esc(ownerId)}">加好友</button>`}
        ${rel === 'incoming' ? '<button class="btn-line" type="button" data-goto="notices.html">去消息页处理</button>' : ''}
      </div>`;

    const add = $('[data-add]', root);
    if (add) {
      add.addEventListener('click', async () => {
        add.disabled = true;
        statusIn(root, '发送中…');
        try {
          const res = await rpc('club_friend_request', { p_to: ownerId });
          const st = res && res.status;
          add.textContent = st === 'accepted' ? '已经是好友' : '好友申请已发出';
          statusIn(root, st === 'pending' ? '已发出，等对方在消息页确认。' : '你们已经是好友了。', 'ok');
          await loadFriends(true);
          Social.refresh && Social.refresh();
        } catch (e) {
          add.disabled = false;
          statusIn(root, `发送失败：${(e && (e.message || e.code)) || '稍后再试'}`, 'err');
        }
      });
    }
  }

  async function answerFriend(id, ok) {
    try {
      await rpc('club_friend_answer', { p_id: Number(id), p_ok: Boolean(ok) });
      await loadFriends(true);
      Social.refresh && Social.refresh();
      return true;
    } catch (e) {
      toast(`处理失败：${(e && (e.message || e.code)) || '稍后再试'}`, true);
      return false;
    }
  }

  /* =========================================================
     5. 消息
     ========================================================= */

  let unread = 0;

  async function notices() {
    const res = await rpc('club_notices_list', { p_limit: 80 });
    unread = (res && res.unread) || 0;
    return (res && res.items) || [];
  }

  async function markRead(id) {
    try {
      await rpc('club_notice_read', { p_id: id == null ? null : Number(id) });
      unread = 0;
      Social.paintBadge();
    } catch (e) { /* 忽略 */ }
  }

  function paintBadge() {
    $$('[data-social-badge]').forEach((el) => {
      if (unread > 0) {
        el.textContent = unread > 99 ? '99+' : String(unread);
        el.classList.remove('is-hidden');
      } else {
        el.classList.add('is-hidden');
      }
    });
    const nav = $('#snavNoticeCount');
    if (nav) {
      if (unread > 0) { nav.textContent = unread > 99 ? '99+' : String(unread); nav.classList.remove('is-hidden'); }
      else nav.classList.add('is-hidden');
    }
  }

  /* =========================================================
     6. @提及（讨论板用）
     ========================================================= */

  /* 从当前页面上已有的作者节点建 name -> owner_id 表 */
  function mentionMap() {
    const map = new Map();
    $$('[data-owner][data-name]').forEach((el) => {
      const id = el.dataset.owner;
      const nm = el.dataset.name;
      if (id && nm && !map.has(nm)) map.set(nm, id);
    });
    return map;
  }

  function parseMentions(text) {
    const out = [];
    const re = /@([^\s@，,。.、：:；;!！?？]{1,20})/g;
    let m;
    while ((m = re.exec(String(text || ''))) !== null) out.push(m[1]);
    return Array.from(new Set(out));
  }

  async function pushMentions(text, href, title) {
    if (!ME()) return 0;
    const names = parseMentions(text);
    if (!names.length) return 0;

    const map = mentionMap();
    const ids = names.map((n) => map.get(n)).filter(Boolean);

    /* 页面上没出现的名字，按昵称回查一次 owner_id */
    const lonely = names.filter((n) => !map.get(n));
    if (lonely.length && DB()) {
      try {
        const { data } = await DB().database.from('club_profiles')
          .select('owner_id, nickname').in('nickname', lonely);
        (data || []).forEach((r) => { if (r.owner_id) ids.push(r.owner_id); });
      } catch (e) { /* 忽略 */ }
    }
    if (!ids.length) return 0;
    try {
      const res = await rpc('club_mention_push', {
        p_href: href, p_title: title, p_body: text, p_ids: Array.from(new Set(ids))
      });
      return typeof res === 'number' ? res : ids.length;
    } catch (e) { return 0; }
  }

  /* 回复区是异步拉的（先「读取回复…」再出表单），所以这里轮询等 textarea */
  function waitTextarea(article, tries) {
    return new Promise((resolve) => {
      const hit = article.querySelector('.post-thread textarea');
      if (hit) return resolve(hit);
      if (tries <= 0) return resolve(null);
      setTimeout(() => waitTextarea(article, tries - 1).then(resolve), 120);
    });
  }

  /* 长按某人 → 把 @昵称 插进回复框 */
  async function insertMention(node) {
    if (!node) return;
    const name = node.dataset.name || '';
    if (!name) return;
    if (!needLogin('@提及需要先登录。')) return;

    const article = node.closest('.post-item');
    if (!article) return;
    const thread = article.querySelector('.post-thread');
    if (thread && thread.classList.contains('is-hidden')) {
      const row = article.querySelector('[data-toggle]');
      if (row) row.click();          /* 展开回复区 */
    }
    const ta = await waitTextarea(article, 40);
    if (!ta) { toast('没找到回复框，展开这一帖再长按试试。', true); return; }
    ta.value = `${ta.value}${ta.value && !/\s$/.test(ta.value) ? ' ' : ''}@${name} `;
    ta.focus();
    try { ta.setSelectionRange(ta.value.length, ta.value.length); } catch (e) { /* 忽略 */ }
    toast(`已 @${name}`);
  }

  /* =========================================================
     7. 引导：角标、下线名单、图片菜单
     ========================================================= */

  function toast(text, isErr) {
    let el = $('#scToast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'scToast';
      el.className = 'sc-toast';
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.className = 'sc-toast is-show' + (isErr ? ' is-err' : '');
    clearTimeout(el._t);
    el._t = setTimeout(() => { el.className = 'sc-toast'; }, 2200);
  }

  async function loadHidden() {
    if (!DB()) return;
    try {
      const { data } = await DB().database.from('club_hidden').select('kind, target_key');
      if (!data || !data.length) return;
      data.forEach((r) => {
        if (r.kind === 'photo' || r.kind === 'art') window.CLUB_HIDDEN.add(r.target_key);
      });
      if (typeof window.clubApplyHidden === 'function') window.clubApplyHidden();
    } catch (e) { /* 忽略 */ }
  }

  function refresh() {
    if (!ME()) { unread = 0; paintBadge(); return; }
    notices().then(paintBadge).catch(() => {});
    loadFriends(true).then(async (f) => {
      /* 好友红点 = 待处理的好友申请 + 未读私聊 */
      let n = (f.incoming || []).length;
      try {
        const r = await DB().database.rpc('club_msg_unread');
        const v = r && r.data;
        const num = typeof v === 'number' ? v : Number(v);
        if (Number.isFinite(num)) n += num;
      } catch (e) { /* 未登录或接口还没就位，忽略 */ }
      const el = $('#snavFriendCount');
      if (el) {
        if (n > 0) { el.textContent = n > 99 ? '99+' : String(n); el.classList.remove('is-hidden'); }
        else el.classList.add('is-hidden');
      }
    }).catch(() => {});
  }

  /* 头像 / 名字点击 → 资料卡；长按 → @提及 */
  let suppressClickUntil = 0;

  function bindDelegate() {
    let pressTimer = null;

    document.addEventListener('pointerdown', (e) => {
      const node = e.target.closest('[data-owner]');
      if (!node) return;
      clearTimeout(pressTimer);
      pressTimer = setTimeout(() => {
        suppressClickUntil = Date.now() + 600;
        insertMention(node);
      }, 550);
    }, { passive: true });

    ['pointerup', 'pointercancel', 'pointermove', 'scroll'].forEach((ev) => {
      document.addEventListener(ev, () => clearTimeout(pressTimer), { passive: true });
    });

    /* 捕获阶段：先拦下，免得点头像顺手把帖子折叠了 */
    document.addEventListener('click', (e) => {
      const hit = e.target.closest('.post-avatar, .post-author-name, .reply-author-name');
      if (!hit) return;
      if (Date.now() < suppressClickUntil) { e.stopPropagation(); return; }
      const node = hit.closest('[data-owner]');
      if (!node || !node.dataset.owner) return;
      e.preventDefault();
      e.stopPropagation();
      openProfile(node.dataset.owner, node.dataset.name || '');
    }, true);
  }

  /* ---------------- 启动 ---------------- */

  let started = false;

  function start() {
    if (started) return;
    started = true;

    decorate();
    bindDelegate();

    let raf = null;
    new MutationObserver(() => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = null; decorate(); });
    }).observe(document.body, { childList: true, subtree: true });

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.imgmenu') && !e.target.closest('.imgmenu-btn')) closeImgMenu();
    });

    loadHidden();
    refresh();

    /* 会话恢复后补一次 */
    document.addEventListener('club:session', () => { refresh(); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  /* 对外 */
  window.Social = {
    refresh,
    paintBadge,
    notices,
    markRead,
    myTakedowns,
    favList,
    toggleFav,
    openTakedown,
    openProfile,
    answerFriend,
    loadFriends,
    loadFriendsForce: () => loadFriends(true),
    pushMentions,
    parseMentions,
    toast,
    openModal,
    closeModal,
    esc,
    fmt,
    myName,
    needLogin,
    unread: () => unread
  };
})();
