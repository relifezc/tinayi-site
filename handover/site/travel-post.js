/* 09 旅行游记 · 文章详情：根据 ?id= 取 TRAVEL_POSTS 或投稿库里的那一条 */
(function () {
  const host = document.getElementById('tpArticle');
  const titleEl = document.getElementById('tpTitle');
  const metaEl = document.getElementById('tpMeta');
  if (!host) return;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function id() {
    const m = /[?&]id=([^&]+)/.exec(location.search);
    return m ? decodeURIComponent(m[1]) : '';
  }

  /* 把「4 月 13 日」「后记」「最后的最后」这种单行段落升级成小标题 */
  function promoteHeadings(root) {
    const DAY = /^\d{1,2}\s*月\s*\d{1,2}\s*日$/;
    const NAMED = ['后记', '最后的最后', '序', '前言'];
    Array.from(root.querySelectorAll('p')).forEach(function (p) {
      if (p.children.length) return;
      const t = (p.textContent || '').trim();
      if (!t || t.length > 8) return;
      if (!DAY.test(t) && NAMED.indexOf(t) < 0) return;
      const h = document.createElement('h2');
      h.className = DAY.test(t) ? 'tp-day' : 'tp-day tp-day--named';
      h.textContent = t;
      p.parentNode.replaceChild(h, p);
    });
  }

  function loggedIn() {
    return Boolean(typeof state !== 'undefined' && state && state.user);
  }

  function paintLock() {
    if (titleEl) titleEl.textContent = '这篇游记只对社内开放';
    if (metaEl) metaEl.textContent = '';
    host.innerHTML = '<div class="sc-lock"><span class="label">需要登录</span>' +
      '<h2>登录后就能看</h2><p>里面有具体的人和具体的钱，挂在外面不太合适。</p>' +
      '<button class="btn-solid" type="button" id="tpLogin">登录 / 注册 →</button></div>';
    const b = document.getElementById('tpLogin');
    if (b) {
      b.addEventListener('click', () => {
        if (typeof Auth !== 'undefined' && Auth && Auth.open) {
          Auth.open({ reason: '登录后就能看游记。', onSignedIn: () => location.reload() });
        }
      });
    }
  }

  function paintEmpty(msg) {
    if (titleEl) titleEl.textContent = '这篇游记找不到了';
    if (metaEl) metaEl.textContent = '';
    host.innerHTML = '<p class="tp-empty">' + esc(msg || '链接可能过期了，回列表重新点一次。') +
      '<br /><a href="travel.html">← 返回游记列表</a></p>';
  }

  /* 删掉的东西在回收站里，别让老链接直接读不到、也不知道去哪找 */
  function paintDeleted() {
    if (titleEl) titleEl.textContent = '这篇已经删掉了';
    if (metaEl) metaEl.textContent = '';
    host.innerHTML = '<div class="sc-lock"><span class="label">已删除</span>' +
      '<h2>它现在在回收站里</h2><p>删掉的东西不会立刻没掉。去「申请进度」点一下「恢复这条」，就能放回原来的位置。</p>' +
      '<a class="btn-solid" href="requests.html">去申请进度恢复 →</a></div>';
  }

  /* ---------- 删帖：发布人删自己的，站长删任何一条 ---------- */
  /* 站长身份是登录后异步校验出来的，可能比正文晚一步到 */
  function isBoss() {
    try {
      return Boolean(typeof Admin !== 'undefined' && Admin && typeof Admin.isAdmin === 'function' && Admin.isAdmin());
    } catch (e) { return false; }
  }

  function delMarkup(p) {
    if (!p.entryId) return '';
    const mine = Boolean(p.mine);
    if (!mine && !isBoss()) return '';
    return '<button class="tp-del" type="button" data-del="' + esc(p.entryId) + '">' +
      (mine ? '删除这篇' : '删除这篇（站长）') + '</button>';
  }

  function askDelete(p, btn) {
    const name = p.title ? '《' + p.title + '》' : '这篇游记';
    if (!window.confirm('删掉之后就找不回来了，确定删除' + name + '？')) return;
    let c = null;
    try { c = (typeof cloud !== 'undefined') ? cloud : null; } catch (e) { c = null; }
    if (!c) { alert('网络不太稳，刷新一下再试'); return; }
    const old = btn.textContent;
    btn.disabled = true;
    btn.textContent = '删除中…';
    c.database.rpc('club_entry_delete', { p_id: Number(p.entryId) }).then(function (res) {
      if (res && res.error) throw res.error;
      location.replace('travel.html');
    }).catch(function (err) {
      btn.disabled = false;
      btn.textContent = old;
      alert('删不掉：' + ((err && err.message) || '刷新后再试一次'));
    });
  }

  function bindDelete(p) {
    if (!p.entryId) return;
    function wire(btn) {
      if (!btn || btn.dataset.wired) return;
      btn.dataset.wired = '1';
      btn.addEventListener('click', function () { askDelete(p, btn); });
    }
    wire(host.querySelector('[data-del]'));
    if (p.mine || isBoss()) return;

    /* 不是作者：等等站长校验结果，出来再把按钮补进脚注 */
    let n = 0;
    (function wait() {
      if (isBoss()) {
        const foot = host.querySelector('.tp-foot');
        if (foot && !foot.querySelector('[data-del]')) {
          const btn = document.createElement('button');
          btn.className = 'tp-del';
          btn.type = 'button';
          btn.dataset.del = p.entryId;
          btn.textContent = '删除这篇（站长）';
          foot.insertBefore(btn, foot.querySelector('.btn-back'));
          wire(btn);
        }
        return;
      }
      if (n++ < 15) setTimeout(wait, 200);
    })();
  }

  function render(p) {
    document.title = (p.title || '旅行游记') + ' · 部活の記憶';
    if (titleEl) titleEl.textContent = p.title || '无标题';
    if (metaEl) {
      const bits = [];
      if (p.author) bits.push(p.author);
      if (p.dateText) bits.push(p.dateText);
      if (p.span) bits.push(p.span);
      if (p.place) bits.push(p.place);
      metaEl.textContent = bits.join('　·　');
    }

    /* 封面只在列表卡片上用，正文里不再重复放一张大图 */
    const lead = p.lead ? '<p class="tp-lead">' + esc(p.lead) + '</p>' : '';
    const gallery = (p.gallery || []).length
      ? '<div class="tp-gallery">' + p.gallery.map(function (g) {
          return '<figure><img src="' + esc(g.src) + '" alt="" loading="lazy" />' +
            (g.cap ? '<figcaption>' + esc(g.cap) + '</figcaption>' : '') + '</figure>';
        }).join('') + '</div>'
      : '';

    const editBtn = (p.mine && p.entryId)
      ? '<a class="tp-edit" href="travel-edit.html?id=e-' + esc(p.entryId) + '">✎ 编辑这篇</a>'
      : '';
    const delBtn = delMarkup(p);
    const stateNote = p.mine
      ? (p.entryStatus === 'pending'
        ? '<p class="tp-note tp-note--warn">这是你投的稿，现在还在待审核，只有你自己看得见。想改文字或配图，点下面的「编辑这篇」；改完会重新排队审核。</p>'
        : '<p class="tp-note">这是你投的稿。想改文字、换配图，点下面的「编辑这篇」就能改；保存后会重新过一遍审核，通过前别人看不到。</p>')
      : '';

    host.innerHTML =
      lead +
      stateNote +
      '<div class="tp-prose" id="tpProse">' + (p.body || '') + '</div>' +
      gallery +
      '<div class="tp-foot">' + editBtn + delBtn +
        '<a class="btn-back" href="travel.html"><i>←</i> 返回游记列表</a></div>';

    bindDelete(p);
    promoteHeadings(host);

    /* 正文真正画出来了，才让下方的评论区接上 */
    try {
      document.dispatchEvent(new CustomEvent('club:post-rendered'));
    } catch (e) { /* 老浏览器忽略 */ }
  }

  const key = id();

  function run() {
    const local = (window.TRAVEL_POSTS || []).filter(function (p) { return p.id === key; })[0];
    if (local) {
      if (!local.bodyFile) { render(local); return; }
      /* 长文正文放在单独文件里，点进来才加载，列表页不用背几百 KB */
      const s = document.createElement('script');
      s.src = local.bodyFile + (local.bodyFile.indexOf('?') > -1 ? '&' : '?') + 'v=' + (window.TRAVEL_BODY_V || 1);
      s.onload = function () {
        const bodies = window.TRAVEL_BODY || {};
        render(Object.assign({}, local, { body: bodies[local.id] || '<p>正文加载失败，刷新试试。</p>' }));
      };
      s.onerror = function () { render(Object.assign({}, local, { body: '<p>正文加载失败，刷新试试。</p>' })); };
      document.body.appendChild(s);
      return;
    }

    /* 投稿：id 形如 e-<uuid> */
    if (key.indexOf('e-') === 0) {
      loadEntry(key);
      return;
    }
  }

  /* cloud 是 main.js 的顶层 const，可能晚一点才就位，先轮询等一下 */
  function loadEntry(key) {
    var c = null;
    try { c = (typeof cloud !== 'undefined') ? cloud : null; } catch (e) { c = null; }
    if (!c) {
      loadEntry.n = (loadEntry.n || 0) + 1;
      if (loadEntry.n <= 40) { setTimeout(function () { loadEntry(key); }, 200); return; }
      paintEmpty();
      return;
    }
    c.database
      .from('club_entries')
      .select('id, title, body, images, author_name, created_at, owner_id, status')
      .eq('id', key.slice(2))
      .then(function (res) {
        const e = res && res.data && res.data[0];
        if (!e) { paintEmpty(); return; }
        if (e.status === 'deleted') { paintDeleted(); return; }
        const me = (typeof state !== 'undefined' && state && state.user) ? state.user.id : '';
        const imgs = e.images || [];
        render({
          entryId: e.id,
          entryStatus: e.status,
          mine: Boolean(me && String(e.owner_id) === String(me)),
          title: e.title || '无标题',
          author: e.author_name || '社内同学',
          dateText: (function () {
            try { return new Date(e.created_at).toLocaleDateString('zh-CN'); } catch (x) { return ''; }
          })(),
          cover: imgs.length && typeof publicUrl === 'function' ? publicUrl(imgs[0]) : '',
          body: e.body
            ? '<p>' + esc(e.body).replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br />') + '</p>'
            : '',
          gallery: imgs.slice(1).map(function (x) {
            return { src: typeof publicUrl === 'function' ? publicUrl(x) : x, cap: '' };
          })
        });
      })
      .catch(function () { paintEmpty(); });
  }

  /* 等登录态恢复完再判断，免得先闪一下门又跳回正文 */
  let decided = false;
  function decide() {
    if (decided) return;
    decided = true;
    if (!loggedIn()) { paintLock(); return; }
    run();
  }

  document.addEventListener('club:session', decide);
  setTimeout(decide, 900);
})();
