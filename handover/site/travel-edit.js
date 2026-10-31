/* 09 游记 · 编辑自己的投稿：改标题 / 正文 / 配图，保存后回到待审核 */
(function () {
  var form = document.getElementById('teForm');
  var lockBox = document.getElementById('teLock');
  var loading = document.getElementById('teLoading');
  if (!form) return;

  var titleEl = document.getElementById('teTitle');
  var bodyEl = document.getElementById('teBody');
  var imgsEl = document.getElementById('teImgs');
  var pickBtn = document.getElementById('tePick');
  var filesEl = document.getElementById('teFiles');
  var statusEl = document.getElementById('teStatus');
  var saveBtn = document.getElementById('teSave');
  var viewLink = document.getElementById('teView');
  var upHint = document.getElementById('teUpHint');
  var titleCount = document.getElementById('teTitleCount');
  var bodyCount = document.getElementById('teBodyCount');

  var MAX_IMGS = 20;
  var entry = null;
  var images = [];          /* 存的是 storage 里的 path */
  var uploading = false;

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function id() {
    var m = /[?&]id=([^&]+)/.exec(location.search);
    return m ? decodeURIComponent(m[1]) : '';
  }

  function rawId() {
    var k = id();
    return k.indexOf('e-') === 0 ? k.slice(2) : k;
  }

  function picUrl(path) {
    if (!path) return '';
    if (/^https?:/.test(path)) return path;
    return typeof publicUrl === 'function' ? publicUrl(path) : path;
  }

  function say(msg, kind) {
    if (!statusEl) return;
    statusEl.textContent = msg || '';
    statusEl.className = 'te-status' + (kind ? ' is-' + kind : '');
  }

  function showLock(title, desc, href, label) {
    if (loading) loading.hidden = true;
    form.hidden = true;
    lockBox.hidden = false;
    lockBox.innerHTML =
      '<span class="label">没法编辑</span><h2>' + esc(title) + '</h2><p>' + (desc || '') + '</p>' +
      '<a class="btn-line" href="' + esc(href || 'travel.html') + '">' + esc(label || '← 返回游记列表') + '</a>';
  }

  function renderImgs() {
    if (!imgsEl) return;
    if (!images.length) {
      imgsEl.innerHTML = '<p class="te-empty">还没有配图。点下面的「添加图片」补几张。</p>';
      return;
    }
    imgsEl.innerHTML = images.map(function (p, i) {
      return '<figure class="te-thumb" data-i="' + i + '">' +
        '<img src="' + esc(picUrl(p)) + '" alt="" loading="lazy" />' +
        '<button type="button" data-rm="' + i + '" aria-label="删掉这张">✕</button>' +
        '</figure>';
    }).join('');
  }

  function count() {
    if (titleCount) titleCount.textContent = String((titleEl.value || '').length);
    if (bodyCount) bodyCount.textContent = String((bodyEl.value || '').length);
  }

  /* 压缩统一走 main.js 的 ClubImage（1600px / 0.75 起步，超 800KB 自动降质） */
  function shrink(file) {
    return window.ClubImage.shrink(file);
  }

  async function upload(files) {
    if (!window.cloud || !state.user) { say('云服务没加载好，刷新再试。', 'err'); return; }
    var list = Array.prototype.slice.call(files);
    var room = MAX_IMGS - images.length;
    if (room <= 0) { say('最多留 ' + MAX_IMGS + ' 张，先删几张再添加。', 'err'); return; }
    list = list.slice(0, room);

    uploading = true;
    saveBtn.disabled = true;
    for (var i = 0; i < list.length; i += 1) {
      try {
        if (upHint) upHint.textContent = '正在上传 ' + (i + 1) + ' / ' + list.length + ' …';
        var blob = await shrink(list[i]);
        var path = cloud.storage.sharedPath(state.user.id, 'entries/' + Date.now() + '-' + i + '.jpg');
        var up = await cloud.storage.upload(path, blob, { contentType: 'image/jpeg' });
        if (up && up.error) throw up.error;
        images.push((up && up.data && up.data.path) || path);
        renderImgs();
      } catch (e) {
        say('第 ' + (i + 1) + ' 张上传失败：' + ((e && (e.message || e.code)) || '稍后再试'), 'err');
      }
    }
    uploading = false;
    saveBtn.disabled = false;
    if (upHint) upHint.textContent = '会自动压到 1600px 宽再传';
    say('图片加好了，记得点保存。', 'ok');
  }

  function fill(e) {
    entry = e;
    var statusText = {
      pending: '现在状态：待审核（只有你自己看得见）',
      approved: '现在状态：已发布。改完会重新排队审核。',
      rejected: '现在状态：没通过。改好再提交一次试试。'
    }[e.status] || '';

    titleEl.value = e.title || '';
    bodyEl.value = e.body || '';
    images = (e.images || []).slice(0, MAX_IMGS);
    renderImgs();
    count();
    if (statusText) say(statusText);

    if (viewLink) viewLink.href = 'travel-post.html?id=e-' + e.id;
    loading.hidden = true;
    form.hidden = false;
  }

  async function save(ev) {
    ev.preventDefault();
    if (uploading) return;
    var title = (titleEl.value || '').trim();
    var body = (bodyEl.value || '').trim();
    if (!title) { say('标题还没写。', 'err'); titleEl.focus(); return; }
    if (!body) { say('正文还没写。', 'err'); bodyEl.focus(); return; }

    saveBtn.disabled = true;
    saveBtn.classList.add('is-loading');
    say('正在保存…');
    try {
      var res = await cloud.database.rpc('club_entry_edit', {
        p_id: Number(entry.id),
        p_title: title,
        p_body: body,
        p_images: images
      });
      if (res && res.error) throw res.error;
      say('改好了，已经重新提交审核，通过后就会重新出现。', 'ok');
      setTimeout(function () {
        location.href = 'travel-post.html?id=e-' + entry.id;
      }, 1400);
    } catch (e) {
      saveBtn.disabled = false;
      saveBtn.classList.remove('is-loading');
      var msg = (e && (e.message || e.code)) || '稍后再试';
      if (/只能改自己/.test(msg)) msg = '这不是你投的稿子，改不了。';
      say('保存失败：' + msg, 'err');
    }
  }

  async function boot() {
    var key = id();
    if (!key) { showLock('链接里没带文章编号', '回游记列表点文章，再点「编辑」进来。'); return; }

    /* 云 SDK 与登录态都是异步恢复的，先等它们就位再判断 */
    function ready() {
      return typeof cloud !== 'undefined' && cloud && typeof state !== 'undefined' && state.user;
    }
    for (var i = 0; i < 40 && !ready(); i++) {
      await new Promise(function (ok) { setTimeout(ok, 200); });
    }

    if (!state.user) {
      if (typeof Auth !== 'undefined' && Auth && Auth.open) {
        Auth.open({
          reason: '编辑游记要先登录。',
          onSignedIn: function () { location.reload(); }
        });
      }
      showLock('先登录', '这篇稿子是登录之后才能改的。', 'travel.html', '← 先回列表');
      return;
    }
    if (typeof cloud === 'undefined' || !cloud) { showLock('云服务没加载成功', '刷新一次页面再试。'); return; }

    try {
      var r = await cloud.database
        .from('club_entries')
        .select('id, title, body, images, owner_id, status, created_at')
        .eq('id', rawId())
        .limit(1);
      if (r && r.error) throw r.error;
      var e = r && r.data && r.data[0];
      if (!e) { showLock('找不到这篇稿子', '可能已经被删掉，或者链接不对。'); return; }
      if (String(e.owner_id) !== String(state.user.id)) {
        showLock('这不是你投的稿子', '每篇只能由作者本人修改。想撤掉的话，回文章页点「申请删除」。');
        return;
      }
      fill(e);
    } catch (err) {
      showLock('读取失败', esc((err && (err.message || err.code)) || '稍后再试'));
    }
  }

  form.addEventListener('submit', save);
  titleEl.addEventListener('input', count);
  bodyEl.addEventListener('input', count);

  imgsEl.addEventListener('click', function (ev) {
    var b = ev.target.closest('[data-rm]');
    if (!b) return;
    images.splice(Number(b.dataset.rm), 1);
    renderImgs();
    say('删掉了一张，记得点保存。', 'ok');
  });

  if (pickBtn) pickBtn.addEventListener('click', function () { filesEl.click(); });
  if (filesEl) filesEl.addEventListener('change', function () {
    if (filesEl.files && filesEl.files.length) upload(filesEl.files);
    filesEl.value = '';
  });

  var started = false;
  function start() {
    if (started) return;
    started = true;
    boot();
  }

  document.addEventListener('club:session', start);
  setTimeout(function () { if (!started) start(); }, 900);
})();
