/* =========================================================
   companion.js —— 右下角的小翼（看板娘）
   ---------------------------------------------------------
   · 上半身立绘贴在右下角，会呼吸、会随鼠标轻轻转动
   · 点一下弹出一个气泡面板：查天气、问时间、闲聊几句
   天气走 open-meteo（免 key、支持 CORS、中文城市名）
   由 shell.js 动态加载，全站页面通用，不用挨个页面改
   ========================================================= */
(function () {
  'use strict';
  if (document.getElementById('companion-root')) return;

  const NAME = '小翼';
  const IMG = 'assets/companion/upper.png';

  const CSS = `
  #companion-root{position:fixed;right:14px;bottom:0;z-index:70;display:flex;flex-direction:column;align-items:flex-end;pointer-events:none}
  .cp-figure{position:relative;pointer-events:auto;cursor:pointer;width:clamp(120px,14vw,190px);height:auto;
    transform-origin:50% 100%;transition:transform .35s ease;
    -webkit-tap-highlight-color:transparent}
  .cp-figure img{display:block;width:100%;height:auto;filter:drop-shadow(0 10px 18px rgba(90,70,90,.28))}
  .cp-figure .cp-body{animation:cp-breathe 4.2s ease-in-out infinite}
  @keyframes cp-breathe{
    0%,100%{transform:translateY(0) scale(1)}
    50%{transform:translateY(-5px) scale(1.012)}
  }
  .cp-figure:hover .cp-body{animation-play-state:paused}
  .cp-figure.is-hop{animation:cp-hop .5s ease}
  @keyframes cp-hop{0%{transform:translateY(0)}35%{transform:translateY(-16px)}100%{transform:translateY(0)}}
  /* 打招呼的小气泡 */
  .cp-tip{position:absolute;right:calc(100% + 10px);top:14px;max-width:200px;padding:8px 12px;
    border-radius:12px 12px 4px 12px;background:rgba(255,255,255,.97);box-shadow:0 8px 24px -12px rgba(0,0,0,.35);
    font-size:12.5px;line-height:1.6;color:var(--ink,#26221f);opacity:0;transform:translateY(6px);
    transition:opacity .25s ease,transform .25s ease;pointer-events:none}
  .cp-tip.is-on{opacity:1;transform:translateY(0)}

  .cp-panel{position:fixed;right:14px;bottom:0;width:min(340px,calc(100vw - 28px));height:min(460px,62vh);
    display:flex;flex-direction:column;overflow:hidden;border-radius:16px 16px 0 0;background:#fffdfb;
    border:1px solid var(--line,#e7e1d7);border-bottom:0;box-shadow:0 -12px 40px -18px rgba(0,0,0,.4);
    pointer-events:auto;transform:translateY(103%);transition:transform .38s cubic-bezier(.2,.8,.2,1);visibility:hidden}
  .cp-panel.is-open{transform:translateY(0);visibility:visible}
  .cp-head{display:flex;align-items:center;gap:10px;padding:12px 14px;border-bottom:1px solid var(--line,#eee8df);
    background:linear-gradient(90deg,#fdf1f5,#fff8fa)}
  .cp-avatar{width:34px;height:34px;border-radius:50%;object-fit:cover;object-position:top;border:1px solid #f0d7e0;background:#fdf1f5}
  .cp-head-name{font-size:13.5px;font-weight:600;letter-spacing:.02em}
  .cp-head-sub{font-size:11px;color:var(--muted,#9a9287)}
  .cp-close{margin-left:auto;border:0;background:none;cursor:pointer;font-size:18px;color:var(--muted,#9a9287);line-height:1}
  .cp-close:hover{color:var(--ink,#26221f)}
  .cp-chat{flex:1;overflow-y:auto;padding:14px 14px 8px;display:flex;flex-direction:column;gap:10px;background:#faf7f2}
  .cp-msg{max-width:82%;padding:9px 12px;border-radius:14px;font-size:13px;line-height:1.7;white-space:pre-wrap;word-break:break-word}
  .cp-msg.bot{align-self:flex-start;background:#fff;border:1px solid #f0e9e0;border-bottom-left-radius:4px;color:var(--ink,#2a2622)}
  .cp-msg.me{align-self:flex-end;background:#2a2622;color:#fff;border-bottom-right-radius:4px}
  .cp-msg.bot .cp-tag{display:block;margin-top:6px;color:var(--muted,#9a9287);font-size:11px}
  .cp-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:2px}
  .cp-chip{border:1px solid #eadfda;background:#fff;border-radius:999px;padding:4px 11px;font-size:12px;color:#7a6f66;cursor:pointer}
  .cp-chip:hover{background:#fdf1f5;border-color:#f0c9d6;color:#b45772}
  .cp-input{display:flex;gap:8px;padding:10px 12px 12px;border-top:1px solid var(--line,#eee8df);background:#fffdfb}
  .cp-input input{flex:1;border:1px solid #e7e1d7;border-radius:999px;padding:8px 14px;font-size:13px;outline:none;font-family:inherit}
  .cp-input input:focus{border-color:#e8b7c6}
  .cp-send{border:0;border-radius:999px;background:#2a2622;color:#fff;padding:0 16px;font-size:13px;cursor:pointer}
  .cp-send:disabled{opacity:.5;cursor:default}
  @media (prefers-reduced-motion:reduce){.cp-figure .cp-body{animation:none}}
  @media (max-width:640px){.cp-figure{width:104px}.cp-panel{right:8px}.cp-tip{display:none}}
  `;

  /* ---------- 天气（WMO 天气码 → 中文） ---------- */
  const WMO = {
    0: ['☀️ 晴', '晴'], 1: ['🌤 基本晴', '晴'], 2: ['⛅ 多云', '多云'], 3: ['☁️ 阴', '阴'],
    45: ['🌫 雾', '雾'], 48: ['🌫 雾凇', '雾凇'],
    51: ['🌦 毛毛雨', '毛毛雨'], 53: ['🌦 毛毛雨', '毛毛雨'], 55: ['🌦 毛毛雨', '毛毛雨'],
    61: ['🌧 小雨', '小雨'], 63: ['🌧 中雨', '中雨'], 65: ['🌧 大雨', '大雨'],
    66: ['🌧 冻雨', '冻雨'], 67: ['🌧 冻雨', '冻雨'],
    71: ['🌨 小雪', '小雪'], 73: ['🌨 中雪', '中雪'], 75: ['❄️ 大雪', '大雪'], 77: ['🌨 米雪', '米雪'],
    80: ['🌦 阵雨', '阵雨'], 81: ['🌧 阵雨', '阵雨'], 82: ['⛈ 强阵雨', '强阵雨'],
    85: ['🌨 阵雪', '阵雪'], 86: ['❄️ 强阵雪', '强阵雪'],
    95: ['⛈ 雷雨', '雷雨'], 96: ['⛈ 雷雨伴冰雹', '雷雨伴冰雹'], 99: ['⛈ 强雷雨伴冰雹', '强雷雨伴冰雹']
  };

  function j(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error('网络'); return r.json(); }); }

  async function weatherByCity(city) {
    const g = await j('https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(city) + '&language=zh&count=1');
    if (!g.results || !g.results.length) throw new Error('没找到这个地方');
    const r = g.results[0];
    let lb = r.name || city; if (r.admin1 && String(r.admin1) !== String(r.name) && !String(r.admin1).includes(r.name) && !String(r.name).includes(r.admin1)) lb += ' · ' + r.admin1;
    return weatherAt(r.latitude, r.longitude, lb);
  }
  async function weatherAt(lat, lon, label) {
    const f = await j('https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon +
      '&current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m' +
      '&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1');
    const c = f.current;
    const d = f.daily;
    const w = WMO[c.weather_code] || ['🌡 未知', '未知'];
    const lines = [];
    lines.push('📍 ' + label + ' · ' + w[0]);
    lines.push('现在 ' + Math.round(c.temperature_2m) + '℃，体感 ' + Math.round(c.apparent_temperature) + '℃');
    lines.push('湿度 ' + c.relative_humidity_2m + '% · 风 ' + Math.round(c.wind_speed_10m) + ' km/h');
    if (d && d.temperature_2m_max && d.temperature_2m_max.length) {
      lines.push('今天 ' + Math.round(d.temperature_2m_min[0]) + ' ~ ' + Math.round(d.temperature_2m_max[0]) + '℃ · ' + (WMO[d.weather_code[0]] || ['', ''])[1]);
    }
    const t = c.temperature_2m;
    lines.push(t <= 8 ? '冷，多穿点。' : t >= 30 ? '挺热的，注意防晒。' : '体感舒适，适合出门。');
    return lines.join('\n');
  }

  function nowText() {
    const n = new Date();
    const wd = ['日', '一', '二', '三', '四', '五', '六'][n.getDay()];
    const p = function (x) { return (x < 10 ? '0' : '') + x; };
    return '现在是 ' + n.getFullYear() + ' 年 ' + (n.getMonth() + 1) + ' 月 ' + n.getDate() + ' 日 星期' + wd +
      ' ' + p(n.getHours()) + ':' + p(n.getMinutes());
  }

  const JOKES = [
    '为什么海水是咸的？因为鱼在海里哭。',
    '小明剪了头发，为什么别人都认不出他？因为他是用「剪映」剪的。',
    '什么东西越洗越脏？水。',
    '什么动物最没有方向感？麋鹿（迷路）。'
  ];

  const GREET = [
    '你好呀，我是' + NAME + '，天翼动漫社的小助手。',
    '可以问我天气：直接输入城市名，或者点下面「查天气」。',
    '也可以问我「几点了」「讲个笑话」什么的。'
  ];

  /* ---------- 对话解析 ---------- */
  function answer(text) {
    const s = text.trim();
    if (!s) return null;
    if (/天气|气温|几度|温度|下雨|冷不冷|热不热/.test(s)) {
      let city = s.replace(/天气|气温|几度|温度|下雨|冷不冷|热不热|怎么样|如何|吗|呢|的|现在|今天/g, '').trim();
      if (/^(帮我|我想)?查?/.test(city)) city = city.replace(/^(帮我|我想)?查?/, '').trim();
      return { kind: 'weather', city: city || '' };
    }
    if (/几点|时间|几号|日期|星期/.test(s)) return { kind: 'text', text: nowText() };
    if (/笑话|逗我|开心/.test(s)) return { kind: 'text', text: JOKES[Math.floor(Math.random() * JOKES.length)] };
    if (/你好|hi|hello|在吗|嗨|哈喽/.test(s)) return { kind: 'text', text: GREET[0] + '\n' + GREET[1] };
    if (/你是谁|名字|介绍|是什么/.test(s)) return { kind: 'text', text: GREET.join('\n') };
    if (/谢谢|感谢|棒|厉害|再见|拜拜/.test(s)) return { kind: 'text', text: /再见|拜拜/.test(s) ? '回头见，随时来找我～' : '不客气，有事再叫我！' };
    /* 纯城市名 / 「上海」这种，也当查天气 */
    if (/^[\u4e00-\u9fa5]{2,8}$/.test(s)) return { kind: 'weather', city: s };
    return { kind: 'text', text: '这个我还不会，可以问我天气、时间，或者让我讲个笑话。' };
  }

  /* ---------- 建 DOM ---------- */
  function build() {
    const style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    const root = document.createElement('div');
    root.id = 'companion-root';
    root.innerHTML =
      '<div class="cp-tip" id="cpTip"></div>' +
      '<button class="cp-figure" id="cpFigure" type="button" aria-label="和小翼聊天">' +
        '<span class="cp-body"><img src="' + IMG + '" alt="小翼" /></span>' +
      '</button>' +
      '<div class="cp-panel" id="cpPanel" aria-hidden="true">' +
        '<div class="cp-head">' +
          '<img class="cp-avatar" src="' + IMG + '" alt="" />' +
          '<div><div class="cp-head-name">' + NAME + '</div><div class="cp-head-sub">部活助手 · 问天气</div></div>' +
          '<button class="cp-close" id="cpClose" type="button" aria-label="关闭">✕</button>' +
        '</div>' +
        '<div class="cp-chat" id="cpChat"></div>' +
        '<div class="cp-input">' +
          '<input id="cpInput" type="text" placeholder="输入城市名查天气，或随便聊聊" maxlength="40" />' +
          '<button class="cp-send" id="cpSend" type="button">发送</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(root);
    return root;
  }

  function bind(root) {
    const fig = root.querySelector('#cpFigure');
    const tip = root.querySelector('#cpTip');
    const panel = root.querySelector('#cpPanel');
    const chat = root.querySelector('#cpChat');
    const input = root.querySelector('#cpInput');
    const send = root.querySelector('#cpSend');
    const close = root.querySelector('#cpClose');

    function open() {
      panel.classList.add('is-open');
      panel.setAttribute('aria-hidden', 'false');
      tip.classList.remove('is-on');
      if (!chat.dataset.init) { chat.dataset.init = '1'; pushBot(GREET.join('\n'), true); }
      input.focus();
    }
    function closePanel() {
      panel.classList.remove('is-open');
      panel.setAttribute('aria-hidden', 'true');
      fig.classList.add('is-hop');
      setTimeout(function () { fig.classList.remove('is-hop'); }, 520);
    }
    fig.addEventListener('click', function () {
      if (panel.classList.contains('is-open')) closePanel(); else open();
    });
    close.addEventListener('click', closePanel);

    function push(html, who) {
      const d = document.createElement('div');
      d.className = 'cp-msg ' + (who === 'me' ? 'me' : 'bot');
      d.innerHTML = html;
      chat.appendChild(d);
      chat.scrollTop = chat.scrollHeight;
      return d;
    }
    function pushBot(text, plain) {
      return push(plain ? text.replace(/\n/g, '<br>') : '<span>' + text.replace(/\n/g, '<br>') + '</span>', 'bot');
    }
    function pushMe(text) { return push(text.replace(/\n/g, '<br>'), 'me'); }

    async function handle(t) {
      const a = answer(t);
      if (!a) return;
      pushMe(t);
      if (a.kind === 'weather') {
        const m = pushBot('让我看看…');
        try {
          if (a.city) {
            m.textContent = await weatherByCity(a.city);
          } else {
            /* 没写城市：用浏览器定位 */
            const pos = await new Promise(function (res, rej) {
              if (!navigator.geolocation) return rej(new Error('no-geo'));
              navigator.geolocation.getCurrentPosition(res, rej, { timeout: 6000 });
            });
            m.textContent = await weatherAt(pos.coords.latitude, pos.coords.longitude, '你这里');
          }
        } catch (e) {
          m.textContent = (a.city ? '查不到「' + a.city + '」，换个写法试试（比如「杭州」）。' : '没拿到定位，直接输入城市名吧，比如「上海」。');
        }
      } else {
        pushBot(a.text, true);
      }
    }

    function submit() {
      const v = input.value.trim();
      if (!v) return;
      input.value = '';
      handle(v);
    }
    send.addEventListener('click', submit);
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });

    /* 快捷 chip：查天气（定位）/ 讲个笑话 */
    const chipWrap = document.createElement('div');
    chipWrap.className = 'cp-chips';
    chipWrap.innerHTML = '<button class="cp-chip" data-c="geo">查天气</button>' +
      '<button class="cp-chip" data-c="joke">讲个笑话</button>' +
      '<button class="cp-chip" data-c="time">几点了</button>';
    chat.appendChild(chipWrap);
    chipWrap.addEventListener('click', function (e) {
      const c = e.target.dataset.c;
      if (!c) return;
      if (c === 'geo') handle('天气');
      else if (c === 'joke') handle('讲个笑话');
      else if (c === 'time') handle('几点了');
    });

    /* 鼠标视差：立绘朝光标轻轻偏一点 */
    if (window.matchMedia('(pointer:fine)').matches) {
      window.addEventListener('mousemove', function (e) {
        const cx = (e.clientX / window.innerWidth - 0.5) * 2;
        const cy = (e.clientY / window.innerHeight - 0.5) * 2;
        fig.style.transform = 'rotate(' + (cx * 4).toFixed(2) + 'deg)';
      });
    }

    /* 第一次见打个招呼 */
    let greeted = false;
    function hello() {
      if (greeted) return;
      greeted = true;
      setTimeout(function () {
        tip.textContent = '嗨，我是' + NAME + '，点我问问天气？';
        tip.classList.add('is-on');
        setTimeout(function () { tip.classList.remove('is-on'); }, 4200);
      }, 1400);
    }
    hello();
  }

  try { bind(build()); } catch (e) { /* 老浏览器忽略 */ }
})();
