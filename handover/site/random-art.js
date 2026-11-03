/* =========================================================
   random-art.js —— 右键换背景（可记住）
   ---------------------------------------------------------
   在页面空白处右键，随机挑一张画（assets/random/）铺成页面背景，
   上面压一层半透明白纱保证文字可读。选择会记在本地，下次打开自动恢复。
   由 shell.js 动态加载，全站通用。
   ========================================================= */
(function () {
  'use strict';
  if (window.__randomArt) return;
  window.__randomArt = true;

  const BASE = 'assets/random/';
  const KEY = 'club_ra_bg_v1';
  let list = null;
  let loading = null;
  let lastIdx = -1;

  function loadList() {
    if (list) return Promise.resolve(list);
    if (loading) return loading;
    loading = fetch(BASE + 'manifest.json')
      .then(function (r) { return r.json(); })
      .then(function (m) {
        list = m.map(function (x) { return { src: BASE + x.file, name: x.name }; });
        return list;
      })
      .catch(function () {
        list = [];
        for (let i = 1; i <= 35; i++) list.push({ src: BASE + 'r' + String(i).padStart(2, '0') + '.jpg', name: '' });
        return list;
      });
    return loading;
  }

  /* 白纱层 + 覆盖首页/子页各屏背景的规则；没换背景时不注入 */
  function ensureVeil() {
    if (document.getElementById('raVeil')) return;
    const style = document.createElement('style');
    style.textContent =
      '.ra-veil{position:fixed;inset:0;z-index:-1;pointer-events:none;' +
      'background:rgba(251,249,245,.82)}\n' +
      /* 首页的每一屏（.panel-bg）和各子页页头都有自己那张背景图，会把 body 背景盖住，
         这里用变量把它们的图也一起换成随机壁纸 */
      '.ra-bg-on .panel-bg{background-image:var(--ra-bg)!important;' +
      'background-size:cover!important;background-repeat:no-repeat!important;background-position:center!important}';
    document.head.appendChild(style);
    const veil = document.createElement('div');
    veil.id = 'raVeil';
    veil.className = 'ra-veil';
    document.body.appendChild(veil);
  }
  function removeVeil() {
    const v = document.getElementById('raVeil');
    if (v) v.remove();
  }

  function setBackground(it) {
    const b = document.body;
    b.style.backgroundImage = 'url(' + it.src + ')';
    b.style.backgroundSize = 'cover';
    b.style.backgroundPosition = 'center';
    b.style.backgroundAttachment = 'fixed';
    b.style.backgroundRepeat = 'no-repeat';
    b.style.setProperty('--ra-bg', 'url("' + it.src + '")');
    b.classList.add('ra-bg-on');
    ensureVeil();
  }
  function clearBackground() {
    const b = document.body;
    b.style.backgroundImage = '';
    b.style.backgroundSize = '';
    b.style.backgroundPosition = '';
    b.style.backgroundAttachment = '';
    b.style.backgroundRepeat = '';
    b.style.removeProperty('--ra-bg');
    b.classList.remove('ra-bg-on');
    removeVeil();
  }

  /* 轻提示条：告诉用户换了哪张，并给个「恢复默认」 */
  let toastTimer = null;
  function toast(text, withReset) {
    let t = document.getElementById('raToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'raToast';
      t.style.cssText = 'position:fixed;left:50%;bottom:30px;transform:translateX(-50%) translateY(10px);' +
        'z-index:230;background:rgba(23,21,18,.86);color:#f5f1ea;padding:8px 16px;border-radius:999px;' +
        'font-size:12.5px;letter-spacing:.03em;opacity:0;transition:opacity .25s ease,transform .25s ease;' +
        'pointer-events:auto;max-width:86vw;display:flex;align-items:center;gap:10px';
      document.body.appendChild(t);
      t.addEventListener('click', function (e) {
        if (e.target && e.target.id === 'raReset') { restoreDefault(); }
      });
    }
    t.innerHTML = '<span style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + text + '</span>' +
      (withReset ? '<button id="raReset" style="background:transparent;border:0;color:#ffd9a0;cursor:pointer;' +
        'font-size:12px;padding:0;text-decoration:underline">恢复默认</button>' : '');
    requestAnimationFrame(function () { t.style.opacity = '1'; t.style.transform = 'translateX(-50%) translateY(0)'; });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.style.opacity = '0'; t.style.transform = 'translateX(-50%) translateY(10px)'; }, 3200);
  }

  function restoreDefault() {
    clearBackground();
    try { localStorage.removeItem(KEY); } catch (e) { /* 忽略 */ }
    toast('已恢复默认背景');
  }

  function applyBackground() {
    loadList().then(function (items) {
      if (!items.length) return;
      let idx;
      do { idx = Math.floor(Math.random() * items.length); } while (items.length > 1 && idx === lastIdx);
      lastIdx = idx;
      const it = items[idx];
      setBackground(it);
      try { localStorage.setItem(KEY, JSON.stringify({ src: it.src, name: it.name })); } catch (e) { /* 忽略 */ }
      toast('背景 → ' + (it.name || '随机一张'), true);
    });
  }

  /* 进站时恢复上次换的背景 */
  function init() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { saved = null; }
    if (saved && saved.src) setBackground(saved);
  }

  init();

  /* 表单 / 输入区里保留系统右键，方便复制粘贴；其余地方换背景 */
  document.addEventListener('contextmenu', function (e) {
    const t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    applyBackground();
  });
})();
