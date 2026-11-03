/* =========================================================
   random-art.js —— 右键彩蛋
   ---------------------------------------------------------
   在页面空白处右键，随机弹一张画（图库在 assets/random/）。
   由 shell.js 动态加载，全站通用。
   ========================================================= */
(function () {
  'use strict';
  if (window.__randomArt) return;
  window.__randomArt = true;

  const BASE = 'assets/random/';

  const CSS = `
  .ra-scrim{position:fixed;inset:0;z-index:220;background:rgba(20,17,14,.74);backdrop-filter:blur(4px);
    display:flex;align-items:center;justify-content:center;opacity:0;transition:opacity .22s ease;cursor:zoom-out;
    -webkit-backdrop-filter:blur(4px)}
  .ra-scrim.is-on{opacity:1}
  .ra-card{position:relative;margin:0;padding:0;max-width:88vw;max-height:88vh}
  .ra-card img{display:block;max-width:88vw;max-height:82vh;object-fit:contain;border-radius:10px;
    background:#fff;box-shadow:0 30px 90px -24px rgba(0,0,0,.75)}
  .ra-card figcaption{position:absolute;left:0;right:0;bottom:-24px;text-align:center;color:#cfc8bd;
    font-size:11.5px;letter-spacing:.05em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ra-close{position:absolute;top:-14px;right:-14px;width:34px;height:34px;border-radius:50%;background:#fff;
    color:#333;display:flex;align-items:center;justify-content:center;font-size:15px;line-height:1;cursor:pointer;
    box-shadow:0 6px 18px rgba(0,0,0,.35);border:0}
  .ra-close:hover{background:#f3efe9}
  `;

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

  function show() {
    loadList().then(function (items) {
      if (!items.length) return;
      const it = items[Math.floor(Math.random() * items.length)];
      const scrim = document.createElement('div');
      scrim.className = 'ra-scrim';
      scrim.innerHTML =
        '<figure class="ra-card">' +
          '<img src="' + it.src + '" alt="' + (it.name || '') + '" />' +
          '<figcaption>' + (it.name || '') + '</figcaption>' +
          '<button class="ra-close" type="button" aria-label="关闭">✕</button>' +
        '</figure>';
      document.body.appendChild(scrim);
      const imgEl = scrim.querySelector('img');
      if (imgEl) {
        imgEl.style.opacity = '0';
        imgEl.style.transition = 'opacity .35s ease';
        const onload = function () { imgEl.style.opacity = '1'; };
        if (imgEl.complete) onload(); else imgEl.addEventListener('load', onload);
      }
      requestAnimationFrame(function () { scrim.classList.add('is-on'); });

      function close() {
        scrim.classList.remove('is-on');
        setTimeout(function () { scrim.remove(); }, 220);
      }
      scrim.addEventListener('click', close);
      document.addEventListener('keydown', function onK(e) {
        if (e.key === 'Escape') { close(); document.removeEventListener('keydown', onK); }
      });
    });
  }

  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.appendChild(style);

  /* 表单 / 输入区里保留系统右键，方便复制粘贴；其余地方弹画 */
  document.addEventListener('contextmenu', function (e) {
    const t = e.target;
    if (t && t.closest && t.closest('input, textarea, select, [contenteditable]')) return;
    e.preventDefault();
    show();
  });
})();
