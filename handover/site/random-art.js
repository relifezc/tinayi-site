/* =========================================================
   random-art.js —— 右键换背景（每屏各随机一张，可记住）
   ---------------------------------------------------------
   在页面空白处右键：首页每一屏、子页页头、整页 body 各自随机挑一张画，
   上面压半透明白纱保证文字可读。选择记在本地，下次打开自动恢复。
   由 shell.js 动态加载，全站通用。
   ========================================================= */
(function () {
  'use strict';
  if (window.__randomArt) return;
  window.__randomArt = true;

  const BASE = 'assets/random/';
  const KEY = 'club_ra_bg_v2';
  let list = null;
  let loading = null;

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

  /* 打乱后取前 need 张（图库够大，天然不重复） */
  function sample(items, need) {
    const arr = items.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    const out = arr.slice(0, need);
    while (out.length < need) out.push(arr[out.length % arr.length]);
    return out;
  }

  /* 白纱层：盖在背景图之上、正文之下，保证能看清字；没换背景时不注入 */
  function ensureVeil() {
    if (document.getElementById('raVeil')) return;
    const style = document.createElement('style');
    style.textContent =
      '.ra-veil{position:fixed;inset:0;z-index:-1;pointer-events:none;' +
      'background:rgba(251,249,245,.82)}\n' +
      /* 旅行页背景挂在 body[data-sakura]::before 上（不是 .panel-bg），
         用变量把那张图也换成随机壁纸，保留原来的白纱渐变保证可读 */
      'body[data-sakura].ra-bg-on::before{background-image:' +
      'linear-gradient(180deg,rgba(255,255,255,.54) 0%,rgba(255,255,255,.46) 40%,rgba(252,250,246,.66) 100%),' +
      'var(--ra-bg)!important;background-size:cover,cover!important;background-position:center,center!important}';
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

  function panels() {
    return Array.from(document.querySelectorAll('.panel-bg'));
  }

  /* seq[0] 给 body，seq[i+1] 给第 i 个 .panel-bg */
  function setBackground(seq) {
    const b = document.body;
    b.style.backgroundImage = 'url(' + seq[0].src + ')';
    b.style.backgroundSize = 'cover';
    b.style.backgroundPosition = 'center';
    b.style.backgroundAttachment = 'fixed';
    b.style.backgroundRepeat = 'no-repeat';
    b.style.setProperty('--ra-bg', 'url("' + seq[0].src + '")');
    b.classList.add('ra-bg-on');
    panels().forEach(function (pb, i) {
      if (pb.dataset.raOrig === undefined) pb.dataset.raOrig = pb.style.backgroundImage || '';
      const it = seq[(i + 1) % seq.length];
      pb.style.backgroundImage = 'url("' + it.src + '")';
      pb.style.backgroundSize = 'cover';
      pb.style.backgroundPosition = 'center';
    });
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
    panels().forEach(function (pb) {
      if (pb.dataset.raOrig !== undefined) {
        pb.style.backgroundImage = pb.dataset.raOrig;
        delete pb.dataset.raOrig;
        pb.style.backgroundSize = '';
        pb.style.backgroundPosition = '';
      }
    });
    removeVeil();
  }

  /* 轻提示条 */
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
    toastTimer = setTimeout(function () { t.style.opacity = '0'; t.style.transform = 'translateX(-50%) translateY(10px)'; }, 3600);
  }

  function restoreDefault() {
    clearBackground();
    try { localStorage.removeItem(KEY); } catch (e) { /* 忽略 */ }
    toast('已恢复默认背景');
  }

  function applyBackground() {
    loadList().then(function (items) {
      if (!items.length) return;
      const pn = panels().length;
      const seq = sample(items, 1 + pn);
      setBackground(seq);
      try { localStorage.setItem(KEY, JSON.stringify(seq.map(function (x) { return { src: x.src, name: x.name }; }))); } catch (e) { /* 忽略 */ }
      toast(pn > 1 ? '背景已更新 · ' + pn + ' 屏各一张' : '背景 → ' + (seq[0].name || '随机一张'), true);
    });
  }

  /* 进站时恢复上次换的背景 */
  function init() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { saved = null; }
    if (saved && saved.length) setBackground(saved);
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
