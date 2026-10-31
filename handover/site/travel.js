/* 09 旅行游记：把 TRAVEL_POSTS 和网友投稿（club_entries / kind=travel）一起铺成卡片 */
(function () {
  const grid = document.getElementById('tpostGrid');
  const countEl = document.getElementById('tpostCount');
  if (!grid) return;

  const posts = (window.TRAVEL_POSTS || []).slice();

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function cardHTML(p) {
    const cover = p.cover
      ? `<div class="tpost-cover"><img src="${esc(p.cover)}" alt="" loading="lazy" decoding="async" /></div>`
      : `<div class="tpost-cover tpost-cover--none"><span>${esc((p.title || '游记').slice(0, 1))}</span></div>`;
    const ava = esc(p.authorShort || (p.author || '社').slice(0, 1));
    return `<a class="tpost-card reveal" href="travel-post.html?id=${encodeURIComponent(p.id)}">
        ${cover}
        <div class="tpost-body">
          <h3 class="tpost-title">${esc(p.title || '无标题')}</h3>
          <div class="tpost-meta">
            <span class="tpost-ava">${ava}</span>
            <span class="tpost-author">${esc(p.author || '社内同学')}</span>
            <span class="tpost-dot">·</span>
            <span class="tpost-date">${esc(p.dateText || '')}</span>
          </div>
        </div>
      </a>`;
  }

  /* 09 只对社内开放：没登录就只给一个门 */
  function loggedIn() {
    return Boolean(typeof state !== 'undefined' && state && state.user);
  }

  function paintLock() {
    grid.classList.remove('is-sparse');
    grid.innerHTML = `<div class="sc-lock" style="grid-column:1/-1">
        <span class="label">需要登录</span>
        <h2>游记只对社内开放</h2>
        <p>里面有具体的人、具体的钱，挂在外面不太合适。<br />登录之后就能看全部。</p>
        <button class="btn-solid" type="button" id="tpLogin">登录 / 注册 →</button>
      </div>`;
    if (countEl) countEl.textContent = '';
    const btn = document.getElementById('tpLogin');
    if (btn) {
      btn.addEventListener('click', () => {
        if (typeof Auth !== 'undefined' && Auth && Auth.open) {
          Auth.open({ reason: '登录后就能看游记。', onSignedIn: () => paint() });
        }
      });
    }
  }

  let sessionReady = false;

  function paint() {
    if (!sessionReady) return;
    if (!loggedIn()) { paintLock(); return; }
    grid.classList.toggle('is-sparse', posts.length > 0 && posts.length <= 2);
    grid.innerHTML = posts.map(cardHTML).join('');
    if (countEl) countEl.textContent = posts.length ? `${posts.length} 篇` : '';
    if (typeof observeReveals === 'function') observeReveals(grid);
    else grid.querySelectorAll('.reveal').forEach((el) => el.classList.add('is-in'));
  }

  /* 等登录态恢复完再判断，免得先闪一下门又跳回列表 */
  function startPaint() {
    sessionReady = true;
    paint();
  }
  document.addEventListener('club:session', startPaint);
  setTimeout(() => { if (!sessionReady) startPaint(); }, 900);

  /* 审核通过的投稿也铺进来（cloud 是 main.js 里的顶层 const，不一定挂在 window 上，所以延迟取） */
  function withCloud(cb, tries) {
    var c = null;
    try { c = (typeof cloud !== 'undefined') ? cloud : null; } catch (e) { c = null; }
    if (c) return cb(c);
    if ((tries || 0) > 40) return;
    setTimeout(function () { withCloud(cb, (tries || 0) + 1); }, 200);
  }

  withCloud(function () {
    try {
      cloud.database
        .from('club_entries')
        .select('id, title, body, images, author_name, created_at')
        .eq('kind', 'travel')
        .eq('status', 'approved')
        .order('created_at', { ascending: false })
        .then(function (res) {
          const rows = (res && res.data) || [];
          if (!rows.length) return;
          rows.forEach(function (e) {
            const imgs = e.images || [];
            posts.push({
              id: 'e-' + e.id,
              title: e.title || '无标题',
              author: e.author_name || '社内同学',
              authorShort: (e.author_name || '社').slice(0, 1),
              dateText: (function (t) {
                try { return new Date(e.created_at).toLocaleDateString('zh-CN'); } catch (x) { return ''; }
              })(),
              cover: imgs.length && typeof publicUrl === 'function' ? publicUrl(imgs[0]) : '',
              body: e.body ? '<p>' + esc(e.body).replace(/\n{2,}/g, '</p><p>').replace(/\n/g, '<br />') + '</p>' : '',
              gallery: imgs.slice(1).map(function (p) {
                return { src: typeof publicUrl === 'function' ? publicUrl(p) : p, cap: '' };
              })
            });
          });
          paint();
        });
    } catch (e) { /* 表没建好就当没有 */ }
  });
})();
