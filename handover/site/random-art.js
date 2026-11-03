/* =========================================================
   random-art.js —— 右键换背景（每屏各随机一张，可记住）
   ---------------------------------------------------------
   空白处右键：首页每一屏、子页页头、body 各自随机挑一张画（静默，无提示）。
   Shift + 右键：恢复默认背景（也静默）。
   旅行游记页（data-sakura）保持自己的背景，不响应。
   选择记在本地，下次打开自动恢复。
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
  function removeVeil() {
    const v = document.getElementById('raVeil');
    if (v) v.remove();
  }

  function panels() {
    return Array.from(document.querySelectorAll('.panel-bg'));
  }

  function setBackground(seq) {
    const b = document.body;
    b.style.backgroundImage = 'url(' + seq[0].src + ')';
    b.style.backgroundSize = 'cover';
    b.style.backgroundPosition = 'center';
    b.style.backgroundAttachment = 'fixed';
    b.style.backgroundRepeat = 'no-repeat';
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

  function applyBackground() {
    loadList().then(function (items) {
      if (!items.length) return;
      const seq = sample(items, 1 + panels().length);
      setBackground(seq);
      try { localStorage.setItem(KEY, JSON.stringify(seq.map(function (x) { return { src: x.src, name: x.name }; }))); } catch (e) { /* 忽略 */ }
    });
  }

  function restoreDefault() {
    clearBackground();
    try { localStorage.removeItem(KEY); } catch (e) { /* 忽略 */ }
  }

  function init() {
    /* 旅行游记自己有固定背景，别把随机壁纸和那层白纱糊上去。
       之前只在右键时拦了 sakura 页，但「恢复上次选的图」是每次开页都跑的，
       结果旅行页一进就被盖上一层 82% 的白纱，背景看着一直发白、发糊。 */
    if (document.body && document.body.dataset && document.body.dataset.sakura) {
      removeVeil();
      return;
    }
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { saved = null; }
    if (saved && saved.length) setBackground(saved);
  }

  init();

  /* 表单/输入区保留系统右键；旅行页保持自己的背景不响应 */
  document.addEventListener('contextmenu', function (e) {
    const t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable]')) return;
    if (document.body && document.body.dataset && document.body.dataset.sakura) return;
    e.preventDefault();
    if (e.shiftKey) restoreDefault();
    else applyBackground();
  });
})();
