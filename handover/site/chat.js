/* =========================================================
   私聊页 —— chat.html?u=<对方 uid>
   ---------------------------------------------------------
   数据走三个函数：
     club_msg_list   拉对话（同时把对方发来的标记已读）
     club_msg_send   发消息（服务端校验好友关系 + 违规词）
     club_msg_unread 导航红点
   每 5 秒拉一次新消息，页面切到后台就暂停。
   ========================================================= */
(function () {
  'use strict';

  const bodyEl = document.getElementById('chBody');
  const form = document.getElementById('chForm');
  const input = document.getElementById('chInput');
  const sendBtn = document.getElementById('chSend');
  const whoEl = document.getElementById('chWho');
  const statusEl = document.getElementById('chStatus');
  if (!bodyEl || !form || !input) return;

  const other = (function () {
    const m = /[?&]u=([^&]+)/.exec(location.search);
    return m ? decodeURIComponent(m[1]) : '';
  })();

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function ME() {
    try { return (typeof state !== 'undefined' && state && state.user) || null; } catch (e) { return null; }
  }

  function db() {
    try { return typeof cloud !== 'undefined' ? cloud : null; } catch (e) { return null; }
  }

  function say(text, type) {
    if (!statusEl) return;
    statusEl.textContent = text || '';
    statusEl.className = 'chat-status' + (type ? ' is-' + type : '');
  }

  function timeText(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    if (isNaN(d.getTime())) return '';
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const now = new Date();
    if (d.toDateString() === now.toDateString()) return hh + ':' + mm;
    return (d.getMonth() + 1) + '/' + d.getDate() + ' ' + hh + ':' + mm;
  }

  let lastId = '';
  let timer = null;
  let friendChecked = false;
  let isFriend = true;

  function bubble(m) {
    return '<div class="ch-row' + (m.mine ? ' is-mine' : '') + '">' +
      '<div class="ch-bub">' + esc(m.body) + '</div>' +
      '<span class="ch-time">' + esc(timeText(m.created_at)) + '</span>' +
      '</div>';
  }

  function paintEmpty(text) {
    bodyEl.innerHTML = '<p class="chat-state">' + esc(text) + '</p>';
  }

  async function loadPeer() {
    const c = db();
    if (!c) return;
    let p = {};
    try {
      const res = await c.database
        .from('club_profiles')
        .select('owner_id, nickname, avatar_path, role_name')
        .eq('owner_id', other)
        .limit(1);
      p = (res && res.data && res.data[0]) || {};
    } catch (e) { /* 用默认名 */ }

    const nick = p.nickname || '社内同学';
    const av = p.avatar_path && typeof publicUrl === 'function' ? publicUrl(p.avatar_path) : '';
    whoEl.innerHTML =
      (av ? '<img class="fr-ava" src="' + esc(av) + '" alt="" />'
          : '<span class="fr-ava is-ph">' + esc(String(nick).slice(0, 1)) + '</span>') +
      '<b class="chat-name" data-owner="' + esc(other) + '" data-name="' + esc(nick) + '">' + esc(nick) + '</b>' +
      (p.role_name ? '<i class="fr-role">' + esc(p.role_name) + '</i>' : '');
    document.title = nick + ' · 私聊';
  }

  async function checkFriend() {
    if (friendChecked) return isFriend;
    friendChecked = true;
    if (!window.Social || !Social.loadFriends) return true;
    try {
      const f = await Social.loadFriends(true);
      isFriend = (f.friends || []).some(function (x) { return String(x.owner_id) === String(other); });
    } catch (e) { isFriend = true; }
    return isFriend;
  }

  async function pull(scroll) {
    const c = db();
    if (!c) return;
    let res;
    try {
      res = await c.database.rpc('club_msg_list', { p_other: other, p_limit: 120 });
    } catch (e) {
      say('读取失败：' + ((e && e.message) || '稍后再试'), 'err');
      return;
    }
    if (res && res.error) {
      say('读取失败：' + (res.error.message || res.error.code || ''), 'err');
      return;
    }

    const arr = (res && res.data) || [];
    const key = arr.length ? String(arr[arr.length - 1].id) : '';
    if (key === lastId && scroll === false) return;
    lastId = key;

    if (!arr.length) {
      paintEmpty(isFriend ? '还没有聊天记录，说句开场白。' : '你们还不是好友，先去好友页加一下。');
      return;
    }
    bodyEl.innerHTML = arr.map(bubble).join('');
    if (scroll !== false) bodyEl.scrollTop = bodyEl.scrollHeight;
  }

  function autoGrow() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 132) + 'px';
  }

  async function send(ev) {
    ev.preventDefault();
    const text = String(input.value || '').trim();
    if (!text) { say('写点什么再发。', 'err'); input.focus(); return; }
    if (!ME()) { say('登录后才能私聊。', 'err'); return; }
    if (!isFriend) { say('你们还不是好友，先加好友再聊。', 'err'); return; }

    sendBtn.disabled = true;
    say('发送中…');
    try {
      const r = await db().database.rpc('club_msg_send', { p_to: other, p_body: text });
      if (r && r.error) throw r.error;
      input.value = '';
      autoGrow();
      say('');
      await pull(true);
    } catch (err) {
      say((err && (err.message || err.code)) || '发送失败，稍后再试', 'err');
    } finally {
      sendBtn.disabled = false;
      input.focus();
    }
  }

  form.addEventListener('submit', send);

  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      form.requestSubmit ? form.requestSubmit() : send(e);
    }
  });

  input.addEventListener('input', autoGrow);

  function startPoll() {
    if (timer) return;
    timer = setInterval(function () { pull(false); }, 5000);
  }
  function stopPoll() {
    if (timer) { clearInterval(timer); timer = null; }
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stopPoll();
    else { pull(false); startPoll(); }
  });

  let booted = false;
  async function boot() {
    if (booted) return;
    booted = true;

    if (!other) {
      paintEmpty('没指定要跟谁聊。回好友列表点「私聊」。');
      return;
    }
    if (!ME()) {
      if (typeof Auth !== 'undefined' && Auth && Auth.open) {
        Auth.open({ reason: '登录后才能私聊。', onSignedIn: function () { location.reload(); } });
      }
      paintEmpty('登录后就能看到聊天记录。');
      return;
    }
    if (String(other) === String(ME().id)) {
      paintEmpty('不能和自己聊。');
      return;
    }

    await loadPeer();
    await checkFriend();
    await pull(true);
    startPoll();
    input.focus();
  }

  document.addEventListener('club:session', function () { boot(); });
  setTimeout(function () { boot(); }, 900);
})();
