/* =========================================================
   random-art.js —— 右键换背景
   ---------------------------------------------------------
   在页面空白处右键，随机挑一张画（assets/random/）铺成页面背景，
   上面压一层半透明白纱保证文字可读。刷新后恢复原样。
   由 shell.js 动态加载，全站通用。
   ========================================================= */
(function () {
  'use strict';
  if (window.__randomArt) return;
  window.__randomArt = true;

  const BASE = 'assets/random/';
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

  /* 白纱层：盖在背景图之上、正文之下，保证能看清字 */
  function ensureVeil() {
    if (document.getElementById('raVeil')) return;
    const style = document.createElement('style');
    style.textContent = '.ra-veil{position:fixed;inset:0;z-index:-1;pointer-events:none;' +
      'background:rgba(251,249,245,.82)}';
    document.head.appendChild(style);
    const veil = document.createElement('div');
    veil.id = 'raVeil';
    veil.className = 'ra-veil';
    document.body.appendChild(veil);
  }

  /* 轻提示条：告诉用户换了哪张 */
  let toastTimer = null;
  function toast(text) {
    let t = document.getElementById('raToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'raToast';
      t.style.cssText = 'position:fixed;left:50%;bottom:30px;transform:translateX(-50%) translateY(10px);' +
        'z-index:230;background:rgba(23,21,18,.86);color:#f5f1ea;padding:8px 16px;border-radius:999px;' +
        'font-size:12.5px;letter-spacing:.03em;opacity:0;transition:opacity .25s ease,transform .25s ease;' +
        'pointer-events:none;max-width:80vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis';
      document.body.appendChild(t);
    }
    t.textContent = text;
    requestAnimationFrame(function () { t.style.opacity = '1'; t.style.transform = 'translateX(-50%) translateY(0)'; });
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.style.opacity = '0'; t.style.transform = 'translateX(-50%) translateY(10px)'; }, 2200);
  }

  function applyBackground() {
    loadList().then(function (items) {
      if (!items.length) return;
      let idx;
      do { idx = Math.floor(Math.random() * items.length); } while (items.length > 1 && idx === lastIdx);
      lastIdx = idx;
      const it = items[idx];
      const b = document.body;
      b.style.backgroundImage = 'url(' + it.src + ')';
      b.style.backgroundSize = 'cover';
      b.style.backgroundPosition = 'center';
      b.style.backgroundAttachment = 'fixed';
      b.style.backgroundRepeat = 'no-repeat';
      ensureVeil();
      toast('背景 → ' + (it.name || '随机一张'));
    });
  }

  ensureVeil();

  /* 表单 / 输入区里保留系统右键，方便复制粘贴；其余地方换背景 */
  document.addEventListener('contextmenu', function (e) {
    const t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    applyBackground();
  });
})();
