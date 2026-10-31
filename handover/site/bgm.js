/* =========================================================
   部活の記憶 · bgm.js
   页面级背景音乐，四件事：
     1. 选曲：<body data-bgm="assets/media/xxx.mp3">，没写就用默认曲
     2. 续播：把播放进度存在 localStorage，下次进同一个页面接着放
     3. 循环：放完自动重播
     4. 开关：右下角浮动按钮 + 左侧导航里的「背景音乐」都能开关；
        开场弹窗之后会问一句「要不要放音乐」，点否就静音记住
   ========================================================= */

(function () {
  'use strict';

  const DEFAULT_SRC = 'assets/media/bgm.mp3';
  /* 页面可以用 <body data-bgm="assets/media/xxx.mp3"> 指定自己的曲子 */
  const pageSrc = (document.body && document.body.dataset && document.body.dataset.bgm) || '';
  const SRC = pageSrc || DEFAULT_SRC;

  const OFF_KEY = 'club_bgm';          /* on / off —— 用户的选择 */
  const POS_KEY = 'club_bgm_pos::' + SRC; /* 这首歌听到哪了（秒） */
  const ASK_KEY = 'club_bgm_asked';    /* 已经问过没有 */
  const VOLUME = 0.42;

  const audio = new Audio();
  audio.src = SRC;
  audio.loop = true;              /* 完整播放后重播 */
  audio.volume = VOLUME;
  /* 手机上先别整首拉下来（5MB 起），点开再边下边播 */
  const lite = !!(window.matchMedia && window.matchMedia('(max-width: 820px)').matches);
  audio.preload = lite ? 'metadata' : 'auto';
  audio.setAttribute('playsinline', '');
  audio.setAttribute('x5-playsinline', '');
  window.__bgmAudio = audio; /* 方便排查「到底放的是哪首」 */

  let btn = null;
  let navBtn = null;
  let muted = false;
  let asked = false;
  let armed = false;
  let restored = false;
  let lastSave = 0;

  try {
    muted = localStorage.getItem(OFF_KEY) === 'off';
    asked = localStorage.getItem(ASK_KEY) === '1';
  } catch (e) { /* 隐私模式：就当没设置过 */ }

  /* ---------------- 进度记录 ---------------- */

  function savedPos() {
    try {
      const v = parseFloat(localStorage.getItem(POS_KEY) || '0');
      return Number.isFinite(v) && v > 0 ? v : 0;
    } catch (e) { return 0; }
  }

  function savePos() {
    if (!audio || !audio.duration || Number.isNaN(audio.duration)) return;
    const pos = audio.currentTime;
    try { localStorage.setItem(POS_KEY, String(Math.max(0, Math.round(pos * 10) / 10))); } catch (e) {}
  }

  function restorePos() {
    if (restored) return;
    restored = true;
    const pos = savedPos();
    const dur = audio.duration || 0;
    /* 上一首正好放完（或快放完）就从头来，别一进来就静音 */
    if (pos > 1 && dur && pos < dur - 4) {
      try { audio.currentTime = pos; } catch (e) {}
    }
  }

  audio.addEventListener('loadedmetadata', restorePos);
  if (audio.readyState >= 1) restorePos();

  audio.addEventListener('timeupdate', () => {
    const now = Date.now();
    if (now - lastSave > 4000) { lastSave = now; savePos(); }
  });
  window.addEventListener('pagehide', savePos);
  window.addEventListener('beforeunload', savePos);
  document.addEventListener('visibilitychange', () => { if (document.hidden) savePos(); });

  /* ---------------- 播放控制 ---------------- */

  function paint() {
    const playing = !audio.paused && !audio.muted;
    [btn, navBtn].forEach((el) => {
      if (!el) return;
      el.classList.toggle('is-playing', playing);
      el.setAttribute('aria-pressed', playing ? 'true' : 'false');
      el.title = playing ? '关掉背景音乐' : '放点背景音乐';
    });
    if (navBtn) {
      const st = navBtn.querySelector('.bgm-nav-state');
      if (st) st.textContent = playing ? '开' : '关';
    }
    if (btn) btn.title = playing ? '关掉背景音乐（进度会记住）' : '放点背景音乐';
  }

  function start() {
    audio.muted = false;
    const p = audio.play();
    if (!p || typeof p.then !== 'function') { paint(); return Promise.resolve(true); }
    return p.then(() => {
      paint();
      try { localStorage.setItem(OFF_KEY, 'on'); } catch (e) {}
      return true;
    }).catch(() => {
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
    EVENTS.forEach((ev) => window.removeEventListener(ev, onGesture, true));
  }

  function onGesture() {
    if (muted) { disarm(); return; }
    if (!audio.paused) { disarm(); return; }
    start().then((ok) => { if (ok) disarm(); });
  }

  function arm() {
    if (armed) return;
    armed = true;
    EVENTS.forEach((ev) => window.addEventListener(ev, onGesture, { capture: true, passive: true }));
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
    btn.innerHTML = `${bars()}<span class="bgm-text">音乐</span>`;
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
    wrap.innerHTML = `
      <p class="bgm-ask-q">要不要放点背景音乐？</p>
      <p class="bgm-ask-sub">之后想开或关，右下角的「音乐」和左侧导航都可以。</p>
      <div class="bgm-ask-btns">
        <button class="bgm-ask-no" type="button">先安静</button>
        <button class="bgm-ask-yes" type="button">放音乐</button>
      </div>`;
    document.body.appendChild(wrap);
    /* 下一帧再加类名，让过渡动画跑起来 */
    requestAnimationFrame(() => wrap.classList.add('is-on'));

    function done(flag) {
      wrap.classList.remove('is-on');
      setTimeout(() => wrap.remove(), 260);
      setMuted(!flag);
    }
    wrap.querySelector('.bgm-ask-yes').addEventListener('click', () => done(true));
    wrap.querySelector('.bgm-ask-no').addEventListener('click', () => done(false));
  }

  function boot() {
    buildFloat();
    bindNav();
    paint();

    /* 这一页有开场弹窗：等它关掉之后再问，别两句话同时冒出来 */
    if (document.getElementById('introModal')) {
      window.__bgmAwaitIntro = true;
      return;
    }
    /* 没问过（老访客 / 直接进子页面）：补问一次，只问一次 */
    if (!asked) {
      setTimeout(promptAsk, 2200);
      return;
    }
    if (muted) return; /* 上次选了安静 */

    start().then((ok) => { if (!ok) arm(); });
  }

  window.BGM = {
    play: () => setMuted(false),
    pause: () => setMuted(true),
    toggle: toggle,
    promptAsk: promptAsk,
    isPlaying: () => !audio.paused && !audio.muted,
    isMuted: () => muted,
    src: SRC,
    audio: audio
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
