/* =========================================================
   shell.js —— 全站外壳
   ---------------------------------------------------------
   1. 左侧导航（固定，可收起成图标轨道）
   2. 把公用的弹窗 / 图片查看器注入页面（子页面不用重复写）
   3. 首页整页翻页（#deck）
   4. 旅行页樱花
   5. ShellUI.confirm —— 二次确认弹窗
   必须在 main.js 之前加载：main.js 依赖这里注入的 DOM。
   ========================================================= */

(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));

  /* ---------------------------------------------------------
     1. 左侧导航
     --------------------------------------------------------- */
  const NAV = [
    { n: '00', label: '首页', href: 'index.html', panel: 'top' },
    /* 01 是「合照 + 个人照片」两列并排的一屏，原来分开的 01 / 02 已经合了 */
    { n: '01', label: '合照 · 个人照片', href: 'index.html#group', panel: 'group' },
    { n: '02', label: '官方网站', href: 'index.html#years', panel: 'years' },
    /* 原「社团视觉」+ 原「设计形象」也合成了一屏 */
    { n: '03', label: '社团视觉', href: 'index.html#visual', panel: 'visual' },
    { n: '04', label: '历史文档', href: 'index.html#docs', panel: 'docs' },
    { n: '05', label: '讨论版', href: 'discuss.html', panel: null },
    { n: '06', label: '旅行游记', href: 'travel.html', panel: null }
  ];

  /* 「我的」那一组：消息 / 好友 / 收藏 / 申请进度。
     图标用内联 SVG 描边图，比原来的 ✉ ★ 字符干净，也和正文的线条感一致 */
  const MINE_ICO = {
    msg: '<path d="M3 6.4h14v11.2H3z"/><path d="M3.3 7l6.7 4.9L16.7 7"/>',
    friend: '<circle cx="7.8" cy="7.4" r="2.6"/><path d="M2.9 15.9c.5-2.5 2.5-4 4.9-4s4.4 1.5 4.9 4"/><path d="M13.5 6.1a2.2 2.2 0 010 4.2"/><path d="M14.9 11.9c1.3.6 2.1 1.7 2.4 3.4"/>',
    star: '<path d="M10 3.6l2 4.1 4.5.7-3.3 3.2.8 4.5-4-2.1-4 2.1.8-4.5-3.3-3.2 4.5-.7z"/>',
    clock: '<circle cx="10" cy="10" r="6.4"/><path d="M10 6.4v4l2.6 1.6"/>'
  };

  const NAV_MINE = [
    { n: '90', ico: 'msg', label: '消息', href: 'notices.html', badge: 'snavNoticeCount' },
    { n: '93', ico: 'friend', label: '好友', href: 'friends.html', badge: 'snavFriendCount' },
    { n: '91', ico: 'star', label: '收藏', href: 'favorites.html' },
    /* 站长才有的红点：有人提交删除 / 侵权申请，数字挂在这里 */
    { n: '92', ico: 'clock', label: '申请进度', href: 'requests.html', badge: 'snavRequestCount' }
  ];

  const RAIL_KEY = 'club_snav_rail';

  function buildSidebar() {
    const active = document.body.dataset.active || '00';
    const aside = document.createElement('aside');
    aside.className = 'snav';
    aside.id = 'snav';
    aside.innerHTML = `
      <a class="snav-brand" href="index.html" aria-label="回到首页">
        <img src="assets/photos/p33-t.jpg" alt="" onerror="this.style.visibility='hidden'" />
        <span class="snav-brand-txt">
          <b>部活の記憶</b>
          <span>TenYi Anime Club</span>
        </span>
      </a>
      <nav class="snav-links" aria-label="版块导航">
        <div class="snav-group">
          ${NAV.map((it) => `
            <a class="snav-link${it.n === active ? ' is-active' : ''}" href="${it.href}"
               ${it.panel ? `data-panel="${it.panel}"` : ''} data-n="${it.n}">
              <i class="snav-ini">${it.label.slice(0, 1)}</i><span>${it.label}</span>
            </a>`).join('')}
        </div>
        <div class="snav-group snav-group--mine">
          <span class="snav-divider"><i></i><i class="snav-wist" aria-hidden="true"></i><span>我的</span><i></i></span>
          ${NAV_MINE.map((it) => `
            <a class="snav-link${it.n === active ? ' is-active' : ''}" href="${it.href}" data-n="${it.n}">
              <i class="snav-ico">
                <svg viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor"
                     stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round">${MINE_ICO[it.ico]}</svg>
              </i>
              <span>${it.label}</span>
              ${it.badge ? `<b class="snav-badge is-hidden" id="${it.badge}">0</b>` : ''}
            </a>`).join('')}
        </div>
      </nav>
      <div class="snav-foot">
        <button class="snav-btn is-primary" id="editBtn" type="button" data-short="投稿"><span>＋ 投稿</span></button>
        <div class="snav-mini">
          <button class="snav-btn is-hidden" id="reviewBtn" type="button" data-short="审核">
            <span>审核</span><b class="badge-count is-hidden" id="reviewCount">0</b>
          </button>
          <a class="snav-btn is-hidden" id="adminBtn" href="admin.html" data-short="后台">
            <span>后台</span>
          </a>
        </div>
        <div class="auth-area" id="authArea">
          <button class="auth-btn" id="loginBtn" type="button">登录</button>
        </div>
        <button class="snav-music" id="bgmNavBtn" type="button" aria-pressed="false" aria-label="背景音乐">
          <span class="bgm-bars" aria-hidden="true"><i></i><i></i><i></i></span>
          <span class="bgm-nav-label">背景音乐</span>
          <em class="bgm-nav-state">关</em>
        </button>
        <a class="snav-note" href="changelog.html">更新日志 →</a>
      </div>`;

    const toggle = document.createElement('button');
    toggle.className = 'snav-toggle';
    toggle.id = 'snavToggle';
    toggle.type = 'button';
    toggle.setAttribute('aria-label', '打开导航');
    toggle.innerHTML = '<i></i><i></i><i></i>';

    const scrim = document.createElement('div');
    scrim.className = 'snav-scrim';
    scrim.id = 'snavScrim';

    document.body.appendChild(scrim);
    document.body.appendChild(aside);
    document.body.appendChild(toggle);

    /* 收起 / 展开（桌面） */
    try {
      if (localStorage.getItem(RAIL_KEY) === '1') document.body.classList.add('snav-rail');
    } catch (e) { /* 忽略 */ }

    function isNarrow() { return window.matchMedia('(max-width: 820px)').matches; }

    toggle.addEventListener('click', () => {
      if (isNarrow()) {
        const open = document.body.classList.toggle('snav-open');
        toggle.classList.toggle('is-on', open);
        toggle.setAttribute('aria-label', open ? '收起导航' : '打开导航');
        return;
      }
      document.body.classList.toggle('snav-rail');
      try {
        localStorage.setItem(RAIL_KEY, document.body.classList.contains('snav-rail') ? '1' : '0');
      } catch (e) { /* 忽略 */ }
      window.dispatchEvent(new Event('resize'));
    });

    scrim.addEventListener('click', () => {
      document.body.classList.remove('snav-open');
      toggle.classList.remove('is-on');
    });

    /* 窄屏点导航后自动收起 */
    aside.addEventListener('click', (e) => {
      if (!isNarrow()) return;
      if (e.target.closest('.snav-link')) {
        document.body.classList.remove('snav-open');
        toggle.classList.remove('is-on');
      }
    });

    /* 桌面收起态：把 toggle 贴到导航右下角外沿（不用，保持右上角悬浮） */
    function syncToggle() {
      if (isNarrow()) {
        toggle.style.left = '14px';
        toggle.style.top = '14px';
      } else {
        const w = document.body.classList.contains('snav-rail')
          ? getComputedStyle(document.documentElement).getPropertyValue('--snav-rail')
          : getComputedStyle(document.documentElement).getPropertyValue('--snav-w');
        toggle.style.left = `${parseInt(w, 10) + 14}px`;
        toggle.style.top = '14px';
      }
      toggle.style.display = '';
    }
    syncToggle();
    window.addEventListener('resize', syncToggle);

    /* 面板内跳转（首页）与普通跳转 */
    aside.addEventListener('click', (e) => {
      const a = e.target.closest('.snav-link');
      if (!a) return;
      const panel = a.dataset.panel;
      if (!panel) return;
      const deck = $('#deck');
      if (!deck) return; /* 子页面：正常跳回首页 */
      e.preventDefault();
      scrollToPanel(panel);
      history.replaceState(null, '', `#${panel}`);
    });
  }

  /* ---------------------------------------------------------
     2. 公用弹窗
     --------------------------------------------------------- */
  const MODALS = `
<div class="lightbox" id="lightbox" aria-hidden="true">
  <button class="lb-close" id="lbClose" type="button" aria-label="关闭">✕</button>
  <button class="lb-nav lb-prev" id="lbPrev" type="button" aria-label="上一张">‹</button>
  <figure class="lb-stage">
    <img id="lbImg" alt="" />
    <figcaption id="lbCap"></figcaption>
  </figure>
  <button class="lb-nav lb-next" id="lbNext" type="button" aria-label="下一张">›</button>
</div>

<div class="modal" id="loginModal" aria-hidden="true">
  <div class="modal-backdrop" data-close-modal></div>
  <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
    <button class="modal-close" type="button" data-close-modal aria-label="关闭">✕</button>
    <h2 class="modal-title" id="modalTitle">登录 / 注册</h2>
    <p class="modal-sub" id="loginSub">用邮箱和密码登录；第一次来，直接点「注册」。</p>
    <form id="pwdForm" novalidate>
      <div class="field">
        <label for="pwdEmail">邮箱</label>
        <input id="pwdEmail" name="email" type="email" maxlength="80" placeholder="you@example.com" autocomplete="email" />
        <p class="field-error" id="pwdEmailError"></p>
      </div>
      <div class="field">
        <label for="pwdPassword">密码</label>
        <input id="pwdPassword" name="password" type="password" maxlength="64" placeholder="至少 8 位" autocomplete="current-password" />
      </div>
      <p class="modal-status" id="pwdStatus"></p>
      <button class="btn btn-full" type="submit" id="pwdSubmit">
        <span class="btn-text">登录</span>
      </button>
      <p class="auth-switch">
        <button type="button" class="link-btn" id="pwdModeBtn">还没有账号？用邮箱注册</button>
      </p>
    </form>
    <p class="modal-foot">登录后 30 天内不用再输密码；可以设置头像昵称、投稿、在讨论版发言。</p>
  </div>
</div>

<div class="modal" id="profileModal" aria-hidden="true">
  <div class="modal-backdrop" data-close-profile></div>
  <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="profileTitle">
    <button class="modal-close" type="button" data-close-profile aria-label="关闭">✕</button>
    <h2 class="modal-title" id="profileTitle">我的资料</h2>
    <p class="modal-sub">头像和昵称会显示在左侧导航，投稿的署名也用这个名字。</p>
    <div class="avatar-row">
      <div class="avatar-preview" id="avatarPreview"><span id="avatarFallback">天</span></div>
      <div class="avatar-actions">
        <button class="link-btn" id="pickAvatarBtn" type="button">上传头像</button>
        <input id="avatarInput" type="file" accept="image/png,image/jpeg,image/webp" hidden />
        <p class="avatar-hint">正方形效果最好，会自动裁成 256×256。</p>
      </div>
    </div>
    <form id="profileForm" novalidate>
      <div class="field">
        <label for="nickname">昵称</label>
        <input id="nickname" name="nickname" type="text" maxlength="20" placeholder="群里怎么叫你" />
      </div>
      <p class="modal-status" id="profileStatus"></p>
      <button class="btn btn-full" type="submit" id="profileSave">
        <span class="btn-text">保存</span><span class="btn-spinner" aria-hidden="true"></span>
      </button>
    </form>
    <p class="modal-foot">以后想改：点导航栏里的头像 →「我的」→「我的信息」，昵称、社内身份、联系方式、自我介绍都在那儿。</p>
  </div>
</div>

<div class="modal" id="memberModal" aria-hidden="true">
  <div class="modal-backdrop" data-close-member></div>
  <div class="modal-card modal-card--member" role="dialog" aria-modal="true" aria-labelledby="memberTitle">
    <button class="modal-close" type="button" data-close-member aria-label="关闭">✕</button>
    <h2 class="modal-title" id="memberTitle">我的</h2>
    <p class="modal-sub" id="memberWho">—</p>
    <div class="member-tabs" role="tablist">
      <button class="member-tab is-on" type="button" data-tab="feed">我的发言</button>
      <button class="member-tab" type="button" data-tab="resume">我的信息</button>
    </div>
    <div class="member-panel" id="memberPanel"></div>
  </div>
</div>

<div class="modal" id="postModal" aria-hidden="true">
  <div class="modal-backdrop" data-close-post></div>
  <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="postTitle">
    <button class="modal-close" type="button" data-close-post aria-label="关闭">✕</button>
    <h2 class="modal-title" id="postTitle">开个新帖</h2>
    <p class="modal-sub">发出去立刻显示在讨论版，不用等审核。</p>
    <form id="postForm" novalidate>
      <div class="field">
        <label for="p-title">标题</label>
        <input id="p-title" name="title" type="text" maxlength="80" placeholder="想聊什么" required />
      </div>
      <div class="field">
        <label for="p-body">正文</label>
        <textarea id="p-body" name="body" rows="6" maxlength="4000" placeholder="慢慢写。"></textarea>
      </div>
      <div class="form-foot">
        <button type="submit" class="btn" id="postSubmit">
          <span class="btn-text">发出去</span><span class="btn-spinner" aria-hidden="true"></span>
        </button>
        <p class="form-status" id="postStatus" role="status" aria-live="polite"></p>
      </div>
    </form>
  </div>
</div>

<div class="modal" id="contribModal" aria-hidden="true">
  <div class="modal-backdrop" data-close-contrib></div>
  <div class="modal-card modal-card--wide" role="dialog" aria-modal="true" aria-labelledby="contribTitle">
    <button class="modal-close" type="button" data-close-contrib aria-label="关闭">✕</button>
    <h2 class="modal-title" id="contribTitle">新增一条内容</h2>
    <p class="modal-sub" id="contribSub">
      标题、文字解说、图片都可以填。提交后由站长审核，通过后才会显示在页面上。
    </p>
    <p class="modal-rule" id="contribRule">
      <b>站规</b>：禁止黄赌毒与漏点图片，这类内容不会通过。
    </p>
    <form id="contribForm" novalidate>
      <div class="field">
        <label for="c-title">标题</label>
        <input id="c-title" name="title" type="text" maxlength="60" placeholder="这条叫什么，例如「2020 年夏日祭」" required />
      </div>
      <div class="field">
        <label for="c-body">文字解说 <span class="opt">（选填）</span></label>
        <textarea id="c-body" name="body" rows="5" maxlength="1200" placeholder="当时发生了什么、都有谁、为什么值得记下来"></textarea>
      </div>
      <div class="field">
        <label>图片 / 文档 <span class="opt">（选填，最多 9 个）</span></label>
        <div class="uploader">
          <div class="uploader-row">
            <button class="link-btn" type="button" id="cPick">＋ 选择图片或文档</button>
            <input id="cFiles" type="file" accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.txt" multiple hidden />
            <p class="uploader-hint">图片自动压到 1600px（约 300KB 一张）；文档按原件保存，文件名保留。单个 12MB 以内。</p>
          </div>
          <div class="uploader-grid" id="cPrev"></div>
        </div>
      </div>
      <p class="modal-status" id="c-status"></p>
      <button class="btn btn-full" type="submit" id="cSubmit">
        <span class="btn-text">发出去</span><span class="btn-spinner" aria-hidden="true"></span>
      </button>
    </form>
  </div>
</div>

<div class="modal modal--wide" id="reviewModal" aria-hidden="true">
  <div class="modal-backdrop" data-close-review></div>
  <div class="editor-card" role="dialog" aria-modal="true" aria-labelledby="reviewTitle">
    <header class="editor-head">
      <div>
        <h2 class="modal-title" id="reviewTitle">待审核</h2>
        <p class="modal-sub">通过后立即上线；拒绝的话只有提交者自己能看到被退回了。</p>
      </div>
      <button class="modal-close" type="button" data-close-review aria-label="关闭">✕</button>
    </header>
    <div class="editor-body" id="reviewBody"></div>
    <footer class="editor-foot">
      <span class="editor-status" id="reviewStatus"></span>
      <button class="link-btn" type="button" id="reviewRefresh">刷新</button>
    </footer>
  </div>
</div>

<div class="modal" id="suggestModal" aria-hidden="true">
  <div class="modal-backdrop" data-close-suggest></div>
  <div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="suggestTitle">
    <button class="modal-close" type="button" data-close-suggest aria-label="关闭">✕</button>
    <h2 class="modal-title" id="suggestTitle">有话想说</h2>
    <p class="modal-sub">回忆、当年的细节、内容补充、错字，都可以写在这里。直接发给站长，不会公开显示。</p>
    <form id="suggestForm" novalidate>
      <div class="field">
        <label for="g-subject">关于</label>
        <input id="g-subject" name="subject" type="text" maxlength="40" placeholder="哪个版块 / 哪件事" />
      </div>
      <div class="field">
        <label for="g-name">你是谁 <span class="opt">（选填）</span></label>
        <input id="g-name" name="name" type="text" maxlength="40" placeholder="名字 / 群昵称" />
      </div>
      <div class="field">
        <label for="g-contact">联系方式 <span class="opt">（选填）</span></label>
        <input id="g-contact" name="contact" type="text" maxlength="80" placeholder="微信 / QQ / 邮箱" />
      </div>
      <div class="field">
        <label for="g-message">想说的话</label>
        <textarea id="g-message" name="message" rows="4" maxlength="1000" placeholder="哪一年的事你记得最清楚？也可以写哪里想改" required></textarea>
      </div>
      <p class="modal-status" id="suggestStatus"></p>
      <button class="btn btn-full" type="submit" id="suggestSubmit">
        <span class="btn-text">提交建议</span><span class="btn-spinner" aria-hidden="true"></span>
      </button>
    </form>
  </div>
</div>

<button class="fab" id="suggestFab" type="button" aria-label="提个建议">
  <span class="fab-dot"></span>建议
</button>`;

  function injectModals() {
    const host = document.createElement('div');
    host.id = 'shell-modals';
    host.innerHTML = MODALS;
    while (host.firstElementChild) document.body.appendChild(host.firstElementChild);
  }

  /* ---------------------------------------------------------
     3. 二次确认
     --------------------------------------------------------- */
  function confirmDialog(opts) {
    const o = opts || {};
    return new Promise((resolve) => {
      const wrap = document.createElement('div');
      wrap.className = 'modal is-open';
      wrap.style.zIndex = '210';
      wrap.setAttribute('aria-hidden', 'false');
      wrap.innerHTML = `
        <div class="modal-backdrop"></div>
        <div class="modal-card confirm-card" role="dialog" aria-modal="true">
          <h2 class="modal-title">${esc(o.title || '确认操作')}</h2>
          <p class="confirm-body">${o.body || ''}</p>
          ${o.requireText ? `<input class="confirm-input" type="text" placeholder="请输入「${esc(o.requireText)}」" />` : ''}
          <div class="confirm-actions">
            <button class="btn-quiet" type="button" data-no>${esc(o.cancelText || '取消')}</button>
            <button class="btn btn-danger" type="button" data-yes disabled="${o.requireText ? 'true' : 'false'}">
              ${esc(o.confirmText || '确定')}
            </button>
          </div>
        </div>`;
      document.body.appendChild(wrap);

      const yes = $('[data-yes]', wrap);
      const no = $('[data-no]', wrap);
      const input = $('.confirm-input', wrap);

      function done(v) {
        wrap.classList.remove('is-open');
        setTimeout(() => wrap.remove(), 200);
        resolve(v);
      }

      if (input) {
        input.addEventListener('input', () => {
          yes.disabled = input.value.trim() !== o.requireText;
        });
        setTimeout(() => input.focus(), 120);
      }
      yes.addEventListener('click', () => done(true));
      no.addEventListener('click', () => done(false));
      $('.modal-backdrop', wrap).addEventListener('click', () => done(false));
      document.addEventListener('keydown', function onKey(e) {
        if (!document.body.contains(wrap)) return;
        if (e.key === 'Escape') { document.removeEventListener('keydown', onKey); done(false); }
      });
    });
  }

  /* ---------------------------------------------------------
     4. 首页整页翻页
     --------------------------------------------------------- */
  function scrollToPanel(id) {
    const deck = $('#deck');
    if (!deck) return;
    const el = document.getElementById(id);
    if (!el) return;
    const top = el.offsetTop;
    deck.scrollTo({ top, behavior: 'smooth' });
  }

  /* 首页翻页用的是内层滚动容器，浏览器自带的「返回时恢复位置」对它不起作用，
     所以自己记一屏号：从 01/02 子页面返回时直接落在原来那一屏，不用从顶部滚一遍。 */
  const DECK_POS_KEY = 'club_deck_pos_v1';

  function readDeckPos() {
    try {
      const raw = sessionStorage.getItem(DECK_POS_KEY);
      const v = raw ? JSON.parse(raw) : null;
      return v && typeof v.i === 'number' ? v : null;
    } catch (e) {
      return null;
    }
  }

  function writeDeckPos(i) {
    try {
      sessionStorage.setItem(DECK_POS_KEY, JSON.stringify({ i, h: location.hash || '' }));
    } catch (e) { /* 隐私模式下写不进去就算了 */ }
  }

  function initDeck() {
    const deck = $('#deck');
    if (!deck) return;
    document.body.classList.add('deck-page');

    const panels = $$('.panel', deck);
    if (!panels.length) return;

    /* 关掉浏览器自己的滚动恢复，免得它和内层容器各滚一次 */
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

    /* 先从「离开时那一屏」把位置定下来（首帧之前，肉眼看不到位移），
       只有 URL 明确指定了别的屏时才听 URL 的。 */
    const saved = readDeckPos();
    const hashId = (location.hash || '').replace('#', '');
    const hashWanted = hashId && (!saved || saved.h !== `#${hashId}`);
    let startIdx = hashWanted ? panels.findIndex((p) => p.id === hashId) : -1;
    if (startIdx < 0 && saved && saved.i > 0 && saved.i < panels.length) startIdx = saved.i;

    /* 真正的「瞬间跳过去」：behavior:'auto' 会走 CSS 里的 scroll-behavior:smooth，
       反而变成一段动画（用户看到的就是来回跳），这里临时把平滑关掉再赋值。 */
    function jumpTo(top) {
      const prev = deck.style.scrollBehavior;
      deck.style.scrollBehavior = 'auto';
      deck.scrollTop = top;
      deck.style.scrollBehavior = prev;
    }

    /* 要归位时先把 deck 藏一下：main.js 紧接着会把各屏的内容渲染出来（屏高会变），
       等下一帧再按最终位置一次性落下去，落地后就不用再纠偏，也就不会有「跳」。 */
    let restoring = startIdx > 0;

    function applyRestore() {
      if (!restoring || startIdx <= 0) return;
      deck.style.scrollSnapType = 'none';
      jumpTo(panels[startIdx] ? panels[startIdx].offsetTop : 0);
      paintDots();
    }

    function showDeck() {
      if (deck.style.visibility === 'hidden') deck.style.visibility = '';
    }

    if (restoring) {
      deck.style.visibility = 'hidden';
      requestAnimationFrame(() => { applyRestore(); showDeck(); });
      setTimeout(showDeck, 600); /* 兜底：万一这一帧没跑到，也别把首页藏住 */
    }

    /* 右侧页码点 */
    const dots = document.createElement('div');
    dots.className = 'deck-dots';
    dots.innerHTML = panels.map((p, i) => `
      <button class="deck-dot${i === 0 ? ' is-on' : ''}" type="button" data-i="${i}"
              aria-label="${esc(p.dataset.name || `第 ${i + 1} 屏`)}">
        <b>${esc(p.dataset.n || String(i).padStart(2, '0'))}</b><em></em>
      </button>`).join('');
    document.body.appendChild(dots);

    dots.addEventListener('click', (e) => {
      const b = e.target.closest('.deck-dot');
      if (!b) return;
      const p = panels[Number(b.dataset.i)];
      if (p) deck.scrollTo({ top: p.offsetTop, behavior: 'smooth' });
    });

    let curIdx = 0;
    let saveTimer = 0;

    function paintDots() {
      const y = deck.scrollTop + window.innerHeight * 0.4;
      let idx = 0;
      panels.forEach((p, i) => { if (p.offsetTop <= y) idx = i; });
      $$('.deck-dot', dots).forEach((d, i) => d.classList.toggle('is-on', i === idx));
      const hint = $('#deckHint');
      if (hint) hint.classList.toggle('is-off', deck.scrollTop > 40);

      /* 记下当前屏，供返回首页时归位 */
      curIdx = idx;
      if (!restoring) {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => writeDeckPos(curIdx), 180);
      }

      /* 左侧导航高亮跟着翻页走 */
      const id = panels[idx] && panels[idx].id;
      $$('.snav-link[data-panel]').forEach((a) => {
        const own = a.dataset.panel;
        const onIndex = !a.href.includes('#') || location.pathname.endsWith('index.html') || /\/$/.test(location.pathname);
        a.classList.toggle('is-active', onIndex && own === id);
      });
    }

    deck.addEventListener('scroll', paintDots, { passive: true });
    window.addEventListener('resize', paintDots);
    paintDots();
    window.addEventListener('pagehide', () => writeDeckPos(curIdx));

    /* 归位那一下结束后再放开吸附：图片/字体可能把屏高改了几像素，就地纠一次 */
    function endRestore() {
      if (!restoring) return;
      applyRestore();
      restoring = false;
      const top = panels[startIdx] ? panels[startIdx].offsetTop : 0;
      if (Math.abs(deck.scrollTop - top) > 8) jumpTo(top);
      deck.style.scrollSnapType = '';
      paintDots();
      writeDeckPos(startIdx);
    }
    if (restoring) {
      const settle = () => requestAnimationFrame(() => requestAnimationFrame(endRestore));
      if (document.readyState === 'complete') settle();
      else window.addEventListener('load', settle, { once: true });
    }

    /* 打开带 #hash 的链接时滚到对应屏（立即滚，别等 60ms 再跳一下） */
    function jumpHash() {
      const id = (location.hash || '').replace('#', '');
      if (!id) return;
      const el = document.getElementById(id);
      if (!el) return;
      jumpTo(el.offsetTop);
      paintDots();
    }
    window.addEventListener('hashchange', jumpHash);

    /* 键盘翻页 */
    document.addEventListener('keydown', (e) => {
      if (e.target.closest('input, textarea, select, [contenteditable]')) return;
      if ($$('.modal.is-open').length) return;
      const y = deck.scrollTop + window.innerHeight * 0.4;
      let idx = 0;
      panels.forEach((p, i) => { if (p.offsetTop <= y) idx = i; });
      if (e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey)) {
        if (idx >= panels.length - 1) return;
        e.preventDefault();
        deck.scrollTo({ top: panels[idx + 1].offsetTop, behavior: 'smooth' });
      }
      if (e.key === 'PageUp' || (e.key === ' ' && e.shiftKey)) {
        if (idx <= 0) return;
        e.preventDefault();
        deck.scrollTo({ top: panels[idx - 1].offsetTop, behavior: 'smooth' });
      }
    });
  }

  /* ---------------------------------------------------------
     5. 樱花
     --------------------------------------------------------- */
  function initSakura() {
    if (!$('[data-sakura]')) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const canvas = document.createElement('canvas');
    canvas.className = 'sakura-canvas';
    document.body.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    let w = 0;
    let h = 0;
    let dpr = 1;
    let petals = [];
    let raf = null;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function make() {
      const r = Math.random;
      return {
        x: r() * w,
        y: r() * -h,
        r: 3 + r() * 4.5,
        vy: 0.32 + r() * 0.62,
        vx: -0.28 + r() * 0.56,
        a: r() * Math.PI * 2,
        va: -0.012 + r() * 0.024,
        alpha: 0.35 + r() * 0.5,
        hue: 336 + r() * 14
      };
    }

    function count() {
      if (w < 640) return 26;
      if (w < 1100) return 42;
      return 62;
    }

    function draw() {
      ctx.clearRect(0, 0, w, h);
      petals.forEach((p) => {
        p.x += p.vx + Math.sin(p.y / 90) * 0.42;
        p.y += p.vy;
        p.a += p.va;
        if (p.y > h + 24) { p.y = -24; p.x = Math.random() * w; }
        if (p.x < -30) p.x = w + 20;
        if (p.x > w + 30) p.x = -20;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.a);
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = `hsl(${p.hue} 78% 84%)`;
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r, p.r * 0.62, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
      raf = requestAnimationFrame(draw);
    }

    function start() {
      resize();
      petals = Array.from({ length: count() }, make);
      if (!raf) draw();
    }

    start();
    let t = null;
    window.addEventListener('resize', () => {
      clearTimeout(t);
      t = setTimeout(() => {
        resize();
        petals = Array.from({ length: count() }, make);
      }, 200);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { cancelAnimationFrame(raf); raf = null; }
      else if (!raf) draw();
    });
  }

  /* ---------------------------------------------------------
     启动
     --------------------------------------------------------- */
  document.body.classList.add('has-snav');
  buildSidebar();
  injectModals();
  initDeck();
  initSakura();

  /* 右下角看板娘 + 右键彩蛋：各自注入样式和 DOM，异步加载即可 */
  (function loadExtras() {
    try {
      ['companion.js?v=6', 'random-art.js?v=6'].forEach(function (src) {
        const s = document.createElement('script');
        s.src = src;
        s.async = true;
        document.body.appendChild(s);
      });
    } catch (e) { /* 忽略 */ }
  })();

  window.ShellUI = {
    confirm: confirmDialog,
    scrollToPanel,
    esc
  };
})();
