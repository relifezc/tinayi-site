/* =========================================================
   部活の記憶 · bgm.js
   页面级背景音乐：
     1. 选曲：<body data-bgm="assets/media/xxx.mp3"> 指定单曲（子页各自有）；
        没写（首页）就从 assets/bgm/manifest.json 的 50 首里随机循环
     2. 续播：记住「哪一首 + 听到哪了」，下次进同一首接着放
     3. 切歌：列表模式一首放完自动随机下一首；单曲模式循环
     4. 开关：右下角浮动按钮 + 左侧导航「背景音乐」；开场弹窗后问一次
   ========================================================= */

(function () {
  'use strict';

  const DEFAULT_SRC = 'assets/media/bgm.mp3';
  const BGM_DIR = 'assets/bgm/';
  const MANIFEST = BGM_DIR + 'manifest.json';
  /* 页面可以用 <body data-bgm="assets/media/xxx.mp3"> 指定自己的曲子 */
  const pageSrc = (document.body && document.body.dataset && document.body.dataset.bgm) || '';
  const SINGLE = Boolean(pageSrc);

  const OFF_KEY = 'club_bgm';          /* on / off —— 用户的选择 */
  const POS_KEY = 'club_bgm_pos_v2';   /* 当前曲 + 进度（秒） */
  const ASK_KEY = 'club_bgm_asked';    /* 已经问过没有 */
  const VOLUME = 0.42;

  const audio = new Audio();
  audio.volume = VOLUME;
  /* 手机上先别整首拉下来（5MB 起），点开再边下边播 */
  const lite = !!(window.matchMedia && window.matchMedia('(max-width: 820px)').matches);
  audio.preload = lite ? 'metadata' : 'auto';
  audio.setAttribute('playsinline', '');
  audio.setAttribute('x5-playsinline', '');
  window.__bgmAudio = audio; /* 方便排查「到底放的是哪首」 */

  let playlist = [];   /* [{src,name}] */
  let current = null;  /* 现在这首 */
  let pendingSeek = null;
  let btn = null;
  let navBtn = null;
  let muted = false;
  let asked = false;
  let armed = false;
  let lastSave = 0;

  try {
    muted = localStorage.getItem(OFF_KEY) === 'off';
    asked = localStorage.getItem(ASK_KEY) === '1';
  } catch (e) { /* 隐私模式：就当没设置过 */ }

  /* ---------------- 曲库 ---------------- */

  function loadPlaylist() {
    if (SINGLE) { playlist = [{ src: pageSrc, name: '' }]; return Promise.resolve(playlist); }
    return fetch(MANIFEST)
      .then(function (r) { if (!r.ok) throw new Error('no bgm'); return r.json(); })
      .then(function (m) {
        playlist = m.map(function (x) { return { src: BGM_DIR + x.file, name: x.name }; });
        return playlist;
      })
      .catch(function () {
        playlist = [{ src: DEFAULT_SRC, name: '' }]; /* 图库没就位就退回默认曲 */
        return playlist;
      });
  }

  function pickNext(excludeSrc) {
    if (!playlist.length) return null;
    if (playlist.length === 1) return playlist[0];
    const others = playlist.filter(function (x) { return x.src !== excludeSrc; });
    const pool = others.length ? others : playlist;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function setTrack(item, seek) {
    current = item;
    audio.src = item.src;
    audio.loop = SINGLE;         /* 单曲循环；列表靠 ended 切下一首 */
    pendingSeek = seek || null;
  }

  /* ---------------- 进度记录 ---------------- */

  function savedPos() {
    try {
      const v = JSON.parse(localStorage.getItem(POS_KEY) || 'null');
      return v && typeof v.src === 'string' && typeof v.t === 'number' ? v : null;
    } catch (e) { return null; }
  }

  function savePos() {
    if (!current || !audio || !audio.duration || Number.isNaN(audio.duration)) return;
    try {
      localStorage.setItem(POS_KEY, JSON.stringify({
        src: current.src,
        t: Math.max(0, Math.round(audio.currentTime * 10) / 10)
      }));
    } catch (e) {}
  }

  audio.addEventListener('loadedmetadata', function () {
    if (pendingSeek == null) return;
    const s = pendingSeek;
    pendingSeek = null;
    const dur = audio.duration || 0;
    if (s > 1 && dur && s < dur - 4) {
      try { audio.currentTime = s; } catch (e) {}
    }
  });

  audio.addEventListener('timeupdate', function () {
    const now = Date.now();
    if (now - lastSave > 4000) { lastSave = now; savePos(); }
  });
  window.addEventListener('pagehide', savePos);
  window.addEventListener('beforeunload', savePos);
  document.addEventListener('visibilitychange', function () { if (document.hidden) savePos(); });

  /* 列表模式：一首放完随机接下一首 */
  audio.addEventListener('ended', function () {
    if (SINGLE) return;
    const next = pickNext(current && current.src);
    if (!next) return;
    setTrack(next, 0);
    if (!muted) { audio.play().catch(function () {}); }
  });

  /* ---------------- 播放控制 ---------------- */

  function paint() {
    const playing = !audio.paused && !audio.muted;
    [btn, navBtn].forEach(function (el) {
      if (!el) return;
      el.classList.toggle('is-playing', playing);
      el.setAttribute('aria-pressed', playing ? 'true' : 'false');
      el.title = playing ? '关掉背景音乐' : '放点背景音乐';
    });
    if (navBtn) {
      const st = navBtn.querySelector('.bgm-nav-state');
      if (st) st.textContent = playing ? '开' : '关';
    }
    if (btn) btn.title = (playing ? '正在放：' : '放点背景音乐：') + (current && current.name ? current.name : '背景音乐');
  }

  function start() {
    audio.muted = false;
    const p = audio.play();
    if (!p || typeof p.then !== 'function') { paint(); return Promise.resolve(true); }
    return p.then(function () {
      paint();
      try { localStorage.setItem(OFF_KEY, 'on'); } catch (e) {}
      return true;
    }).catch(function () {
      paint();
      return false;
    });
  }

  function stop() {
    savePos();
    audio.pause();
    paint();
  }

  function setMuted(flag) {
    muted = Boolean(flag);
    asked = true;
    try {
      localStorage.setItem(OFF_KEY, muted ? 'off' : 'on');
      localStorage.setItem(ASK_KEY, '1');
    } catch (e) {}
    if (muted) stop();
    else start();
  }

  /* 第一次交互就放起来（浏览器不许自动播放时） */
  const EVENTS = ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll'];

  function disarm() {
    if (!armed) return;
    armed = false;
    EVENTS.forEach(function (ev) { window.removeEventListener(ev, onGesture, true); });
  }

  function onGesture() {
    if (muted) { disarm(); return; }
    if (!audio.paused) { disarm(); return; }
    start().then(function (ok) { if (ok) disarm(); });
  }

  function arm() {
    if (armed) return;
    armed = true;
    EVENTS.forEach(function (ev) { window.addEventListener(ev, onGesture, { capture: true, passive: true }); });
  }

  /* ---------------- 界面 ---------------- */

  function bars() {
    return '<span class="bgm-bars" aria-hidden="true"><i></i><i></i><i></i></span>';
  }

  function toggle() {
    if (audio.paused) setMuted(false);
    else setMuted(true);
  }

  function buildFloat() {
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'bgmBtn';
    btn.className = 'bgm-btn';
    btn.setAttribute('aria-label', '背景音乐');
    btn.innerHTML = bars() + '<span class="bgm-text">音乐</span>';
    btn.addEventListener('click', toggle);
    document.body.appendChild(btn);
  }

  function bindNav() {
    navBtn = document.getElementById('bgmNavBtn');
    if (!navBtn) return;
    navBtn.addEventListener('click', toggle);
  }

  /* ---- 开场弹窗之后问一句 ---- */

  function promptAsk() {
    if (asked) { if (!muted) start(); return; }
    if (document.getElementById('bgmAsk')) return;

    const wrap = document.createElement('div');
    wrap.className = 'bgm-ask';
    wrap.id = 'bgmAsk';
    wrap.innerHTML =
      '<p class="bgm-ask-q">要不要放点背景音乐？</p>' +
      '<p class="bgm-ask-sub">从 50 首里随机放，之后想开或关，右下角的「音乐」和左侧导航都可以。</p>' +
      '<div class="bgm-ask-btns">' +
        '<button class="bgm-ask-no" type="button">先安静</button>' +
        '<button class="bgm-ask-yes" type="button">放音乐</button>' +
      '</div>';
    document.body.appendChild(wrap);
    requestAnimationFrame(function () { wrap.classList.add('is-on'); });

    function done(flag) {
      wrap.classList.remove('is-on');
      setTimeout(function () { wrap.remove(); }, 260);
      setMuted(!flag);
    }
    wrap.querySelector('.bgm-ask-yes').addEventListener('click', function () { done(true); });
    wrap.querySelector('.bgm-ask-no').addEventListener('click', function () { done(false); });
  }

  function boot() {
    buildFloat();
    bindNav();
    paint();

    loadPlaylist().then(function () {
      /* 恢复上次那首 + 进度 */
      const saved = savedPos();
      let first = null;
      let seek = 0;
      if (saved && saved.src) {
        first = playlist.filter(function (x) { return x.src === saved.src; })[0] || null;
        if (first) seek = saved.t;
      }
      if (!first) first = pickNext(null);
      if (first) setTrack(first, seek);

      /* 这一页有开场弹窗：等它关掉之后再问，别两句话同时冒出来 */
      if (document.getElementById('introModal')) {
        window.__bgmAwaitIntro = true;
        return;
      }
      if (!asked) {
        setTimeout(promptAsk, 2200);
        return;
      }
      if (muted) return;
      start().then(function (ok) { if (!ok) arm(); });
    });
  }

  window.BGM = {
    play: function () { setMuted(false); },
    pause: function () { setMuted(true); },
    toggle: toggle,
    promptAsk: promptAsk,
    isPlaying: function () { return !audio.paused && !audio.muted; },
    isMuted: function () { return muted; },
    src: function () { return current ? current.src : ''; },
    name: function () { return current ? current.name : ''; },
    audio: audio
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
