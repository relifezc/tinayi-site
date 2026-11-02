/* =========================================================
   好友页 —— 待处理申请 / 我的好友 / 等待对方同意
   ---------------------------------------------------------
   数据来自 club_friends_list()，头像额外查一次 club_profiles。
   同意与忽略走 Social.answerFriend()，和资料卡里那颗按钮同一条路。
   ========================================================= */
(function () {
  'use strict';

  const host = document.getElementById('frPage');
  if (!host) return;
  if (!window.Social) return;

  const S = window.Social;
  const esc = S.esc;

  function ME() {
    try { return (typeof state !== 'undefined' && state && state.user) || null; } catch (e) { return null; }
  }

  function db() {
    try { return typeof cloud !== 'undefined' ? cloud : null; } catch (e) { return null; }
  }

  function dayText(ts) {
    if (!ts) return '';
    try {
      const d = new Date(ts);
      return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
    } catch (e) { return ''; }
  }

  function lock() {
    host.innerHTML =
      '<div class="sc-lock"><span class="label">需要登录</span>' +
      '<h2>好友列表</h2><p>登录后才能加好友、看好友。</p>' +
      '<button class="btn-solid" type="button" id="frLogin">登录 / 注册 →</button></div>';
    const b = document.getElementById('frLogin');
    if (b) {
      b.addEventListener('click', function () {
        if (typeof Auth !== 'undefined' && Auth && Auth.open) {
          Auth.open({ reason: '登录后才能看好友。', onSignedIn: function () { render(); } });
        }
      });
    }
  }

  function avatarHTML(item, av) {
    const url = av.get(item.owner_id);
    if (url) return '<img class="fr-ava" src="' + esc(url) + '" alt="" loading="lazy" />';
    const ch = esc(String(item.nickname || '社').slice(0, 1));
    return '<span class="fr-ava is-ph">' + ch + '</span>';
  }

  async function avatarMap(ids) {
    const map = new Map();
    const c = db();
    const uniq = Array.from(new Set((ids || []).filter(Boolean)));
    if (!c || !uniq.length) return map;
    try {
      const res = await c.database
        .from('club_profiles')
        .select('owner_id, avatar_path')
        .in('owner_id', uniq);
      ((res && res.data) || []).forEach(function (p) {
        if (p.avatar_path && typeof publicUrl === 'function') {
          map.set(String(p.owner_id), publicUrl(p.avatar_path));
        }
      });
    } catch (e) { /* 头像拿不到就用首字母 */ }
    return map;
  }

  function personName(item) {
    return '<b class="fr-name" data-owner="' + esc(item.owner_id) + '" data-name="' + esc(item.nickname || '') + '">' +
      esc(item.nickname || '社内同学') + '</b>';
  }

  async function render() {
    if (!ME()) { lock(); return; }
    host.innerHTML = '<div class="sc-state">读取中…</div>';

    let f = { friends: [], incoming: [], outgoing: [] };
    try {
      f = await S.loadFriends(true);
    } catch (e) {
      host.innerHTML = '<div class="sc-empty">好友列表读取失败，刷新试试。</div>';
      return;
    }

    const ids = []
      .concat((f.friends || []).map(function (x) { return x.owner_id; }))
      .concat((f.incoming || []).map(function (x) { return x.owner_id; }))
      .concat((f.outgoing || []).map(function (x) { return x.owner_id; }));
    const av = await avatarMap(ids);

    const parts = [];

    /* 待处理申请 */
    if ((f.incoming || []).length) {
      parts.push(
        '<section class="fr-sec">' +
          '<h2 class="fr-h">待处理<span class="fr-n">' + f.incoming.length + '</span></h2>' +
          '<div class="fr-reqs">' +
            f.incoming.map(function (r) {
              return '<div class="fr-req">' +
                avatarHTML(r, av) +
                '<div class="fr-req-meta">' + personName(r) + '<span>想加你好友</span></div>' +
                '<div class="fr-req-acts">' +
                  '<button class="fr-btn fr-btn--ok" type="button" data-yes="' + esc(r.id) + '">同意</button>' +
                  '<button class="fr-btn" type="button" data-no="' + esc(r.id) + '">忽略</button>' +
                '</div>' +
              '</div>';
            }).join('') +
          '</div>' +
        '</section>'
      );
    }

    /* 好友 */
    if ((f.friends || []).length) {
      parts.push(
        '<section class="fr-sec">' +
          '<h2 class="fr-h">我的好友<span class="fr-n">' + f.friends.length + '</span></h2>' +
          '<div class="fr-grid">' +
            f.friends.map(function (x) {
              return '<article class="fr-card">' +
                avatarHTML(x, av) +
                '<div class="fr-card-meta">' +
                  personName(x) +
                  (x.role_name ? '<i class="fr-role">' + esc(x.role_name) + '</i>' : '') +
                  '<span class="fr-since">' + esc(dayText(x.since)) + ' 成为好友</span>' +
                '</div>' +
                '<a class="fr-chat" href="chat.html?u=' + encodeURIComponent(x.owner_id) + '">私聊</a>' +
              '</article>';
            }).join('') +
          '</div>' +
        '</section>'
      );
    } else {
      parts.push(
        '<div class="sc-empty">还没有好友。去<a href="discuss.html">讨论版</a>点别人的头像，资料卡里就能加。</div>'
      );
    }

    /* 等待对方同意 */
    if ((f.outgoing || []).length) {
      parts.push(
        '<section class="fr-sec">' +
          '<h2 class="fr-h">等对方同意<span class="fr-n">' + f.outgoing.length + '</span></h2>' +
          '<div class="fr-grid fr-grid--dim">' +
            f.outgoing.map(function (x) {
              return '<article class="fr-card">' +
                avatarHTML(x, av) +
                '<div class="fr-card-meta">' +
                  personName(x) +
                  '<span class="fr-since">' + esc(dayText(x.created_at)) + ' 发出申请</span>' +
                '</div>' +
                '<span class="fr-wait">等待中</span>' +
              '</article>';
            }).join('') +
          '</div>' +
        '</section>'
      );
    }

    parts.push('<p class="fr-foot">好友之间才能私聊。收到不想理的申请，点「忽略」就行，对方不会收到提示。</p>');
    host.innerHTML = parts.join('');
  }

  host.addEventListener('click', async function (ev) {
    const yes = ev.target.closest('[data-yes]');
    const no = ev.target.closest('[data-no]');
    if (!yes && !no) return;
    const btn = yes || no;
    if (btn.disabled) return;
    btn.disabled = true;
    const ok = await S.answerFriend(yes ? yes.dataset.yes : no.dataset.no, Boolean(yes));
    if (ok) render();
    else btn.disabled = false;
  });

  let booted = false;
  function boot() { booted = true; render(); }

  document.addEventListener('club:session', function () { if (!booted) boot(); });
  if (ME()) boot();
  else setTimeout(function () { if (!booted) render(); }, 900);

  void esc;
})();
