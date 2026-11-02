/* =========================================================
   天翼动漫社 · 复盘大会
   ========================================================= */

/* ---------- 云服务配置（平台下发，可安全放在前端） ---------- */
const PUBLIC_CONFIG = {
  endpoint: 'https://tianyi-anime-memorial.app.workbuddy.host',
  oauthRelayBaseUrl: 'https://www.workbuddy.cn/v2/as/genie-baas/oauth',
  publishableKey: 'wbpk_rAag17vsDFGhhCx6hOG30o_OJM9UI0YM5WoeHjIHbM4SzCPBMq2feSa'
};

let cloud = null;
if (window.WorkBuddyCloud && typeof window.WorkBuddyCloud.createWorkBuddyCloud === 'function') {
  try {
    cloud = window.WorkBuddyCloud.createWorkBuddyCloud({
      endpoint: PUBLIC_CONFIG.endpoint,
      oauthRelayBaseUrl: PUBLIC_CONFIG.oauthRelayBaseUrl,
      publishableKey: PUBLIC_CONFIG.publishableKey
    });
  } catch (err) {
    console.warn('云服务初始化失败', err && err.message);
  }
}

/* ---------- 图片压缩：全站用户上传统一走这里 ----------
   1600px 长边 + JPEG 0.75 起步；压完还超过 800KB 就降到 0.66，
   再超 900KB 就退到 1280px / 0.7。原图本来就小的话不放大。 */
const ClubImage = (function () {
  const MAX_EDGE = 1600;

  function load(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => { resolve({ img, url }); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读取失败')); };
      img.src = url;
    });
  }

  function encode(img, edge, q) {
    const scale = Math.min(1, edge / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const c = canvas.getContext('2d');
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, 0, 0, w, h);
    return new Promise((resolve, reject) => {
      canvas.toBlob((b) => { b ? resolve(b) : reject(new Error('图片处理失败')); }, 'image/jpeg', q);
    });
  }

  async function shrink(file) {
    if (!file) throw new Error('没有图片');
    if (/gif/i.test(file.type || '')) return file;      /* 动图不重编码 */
    const { img, url } = await load(file);
    try {
      let blob = await encode(img, MAX_EDGE, 0.75);
      if (blob.size > 800 * 1024) blob = await encode(img, MAX_EDGE, 0.66);
      if (blob.size > 900 * 1024) blob = await encode(img, 1280, 0.7);
      /* 原图已经很小（手机截图之类）就别折腾，直接用原文件 */
      if (file.size && blob.size > file.size && /jpe?g/i.test(file.type || '')) return file;
      return blob;
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  return { shrink, MAX_EDGE };
})();
window.ClubImage = ClubImage;

const PHOTOS = window.SITE_PHOTOS || { group: [], solo: [], art: [], hero: '', logo: '' };
const ERA21 = window.ERA21 || { groups: [], docs: [], skipped: [], meta: {} };
/* 18 / 19 届的静态素材（era1819.js） */
const ERA1819 = window.ERA1819 || { era18: { groups: [] }, era19: { groups: [] }, silly: {}, art: [], design: [] };
PHOTOS.art = (PHOTOS.art || []).concat(ERA1819.art || []);
const META = Object.assign({}, ERA21.meta || {}, window.EXTRA20_META || {}, window.PHOTO_META || {});
const DOCS = (window.SITE_DOCS || []).concat((ERA21.docs || []).map((d) => ({
  title: cleanDocTitle(d.title, d.group),
  date: d.group,
  kind: d.kind,
  size: d.size,
  file: d.file,
  paragraphs: d.paras || [],
  era: '21'
})));
/* 把 21 届文件名洗成可读标题：去掉年份前缀与社名，末尾动作拆出来 */
function cleanDocTitle(raw, group) {
  let t = String(raw || '').replace(/\.(docx?|pdf|pptx?|xlsx?|txt|md)$/i, '').trim();
  t = t.replace(/(docx?|pdf|pptx?|xlsx?)$/i, '').trim();
  t = t.replace(/^(19|20)\d{2}\s*年?\s*/, '');
  t = t.replace(/天翼动漫社|动漫社/g, '');
  t = t.replace(/^[—\-–·、\s]+|[—\-–·、\s]+$/g, '');
  t = t.replace(/(策划书|活动总结|总结|新闻稿|宣传正文|游戏规则|题目)$/g, ' · $1');
  t = t.replace(/^[—\-–·、\s]+|[—\-–·、\s]+$/g, '');
  t = t.replace(/\s+/g, ' ').trim();
  if (t.length < 2) t = group || t || '文档';
  return t;
}

/* 从标题推断文档性质，避免一堆“文档”看不出区别 */
function docKindOf(doc) {
  const t = String((doc && doc.title) || '');
  if (/策划书|策划案|方案/.test(t)) return '策划书';
  if (/总结|小结|回顾/.test(t)) return '总结书';
  if (/报名|名单|签到|统计|表格/.test(t)) return '名单表';
  if (/通知|公告|通告/.test(t)) return '通知';
  if (/回忆录|回忆|手记/.test(t)) return '回忆录';
  if (/新闻稿|宣传稿|宣传正文|推送/.test(t)) return '宣传稿';
  if (/规则|题目|题库/.test(t)) return '规则题';
  return (doc && doc.kind) || '文档';
}

/* 副行：日期 / 归属 + 性质 + 体积，标题里已有的信息不再重复 */
function docSubOf(doc) {
  const t = String((doc && doc.title) || '');
  const g = String((doc && doc.group) || '');
  const d = String((doc && doc.date) || '');
  const k = docKindOf(doc);
  /* 左侧已经显示 group/date，副行只补「类型 · 大小」，不再重复 */
  const parts = [];
  if (g && g !== d && !t.includes(g)) parts.push(g);
  if (k) parts.push(k);
  if (doc && doc.size) parts.push(doc.size);
  return parts.join(' · ');
}

const ALL_KEYS = Array.from(new Set([].concat(PHOTOS.group, PHOTOS.solo, PHOTOS.art)));

const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

function escapeHTML(str) {
  return String(str == null ? '' : str).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

const extOf = (key) => (/^g\d/.test(key) ? 'webp' : 'jpg');
const thumbOf = (key) => `assets/photos/${key}-t.${extOf(key)}`;
const fullOf = (key) => `assets/photos/${key}.${extOf(key)}`;

/* 数据库读不到时的兜底内容 */
const DEFAULT_YEARS = [
  { id: null, year: 2019, title: '', story: '', tags: '招新 · 第一次漫展 · 第一次上台', era: '20',
    photos: ['p01', 'p03', 'p05', 'p07', 'p08', 'p09', 'p12', 'p13', 'p14'] },
  { id: null, year: 2020, title: '', story: '', tags: '线上排练 · 小规模聚会 · 补作业式合宿', era: '20',
    photos: ['p18', 'p19', 'p21', 'p22', 'p23', 'p28', 'p29', 'p32', 'p34'] },
  { id: null, year: 2021, title: '', story: '', tags: '换届 · 复盘大会 · 把照片翻出来', era: '20',
    photos: ['p35', 'p36', 'p37', 'p38', 'p39', 'p40', 'p41', 'p42', 'p43'] }
];

const state = {
  user: null,
  years: DEFAULT_YEARS.slice(),
  profile: { nickname: '', avatar_path: '' },
  avatarUrl: ''
};

/* =========================================================
   1. 瀑布流
   ========================================================= */
function columnCount(el) {
  const w = window.innerWidth;
  const tight = el.classList.contains('photo-grid--tight');
  if (tight) return w <= 560 ? 2 : (w <= 900 ? 3 : 4);
  return w <= 560 ? 2 : (w <= 900 ? 2 : 3);
}

/* 被站长批准下线的图（侵权 / 删除申请通过）在这里统一过滤掉 */
window.CLUB_HIDDEN = window.CLUB_HIDDEN || new Set();

function visibleKeys(keys) {
  return (keys || []).filter((k) => !(window.CLUB_HIDDEN && window.CLUB_HIDDEN.has(k)));
}

function layoutGrid(el) {
  const keys = visibleKeys(el.datasetKeys ? JSON.parse(el.datasetKeys) : []);
  const eager = el.datasetEager === '1';
  const n = columnCount(el);
  el.innerHTML = '';
  const cols = [];
  const heights = [];
  for (let i = 0; i < n; i += 1) {
    const col = document.createElement('div');
    col.className = 'mcol';
    el.appendChild(col);
    cols.push(col);
    heights.push(0);
  }

  keys.forEach((key, index) => {
    let target = 0;
    for (let c = 1; c < n; c += 1) {
      if (heights[c] < heights[target] - 0.0001) target = c;
    }
    const [w, h] = META[key] || [4, 3];
    heights[target] += h / w;

    const fig = document.createElement('figure');
    fig.dataset.key = key;
    fig.dataset.full = fullOf(key);
    fig.dataset.index = String(index);
    fig.tabIndex = 0;
    fig.setAttribute('role', 'button');
    fig.setAttribute('aria-label', `放大查看第 ${index + 1} 张`);

    const img = document.createElement('img');
    img.src = thumbOf(key);
    img.alt = '';
    /* 长列表只给首屏几张预加载，其余交给浏览器懒加载，避免一次拉几 MB 缩略图 */
    img.loading = (eager && index < 12) ? 'eager' : 'lazy';
    img.decoding = 'async';
    img.width = w;
    img.height = h;

    fig.appendChild(img);
    cols[target].appendChild(fig);
  });

  el.dataset.cols = String(n);
}

function renderGrid(el, keys, opts) {
  if (!el) return;
  el.datasetKeys = JSON.stringify(keys);
  el.datasetEager = opts && opts.eager ? '1' : '0';
  layoutGrid(el);
}

function renderStrip(el, keys) {
  if (!el) return;
  /* 用 data-strip-keys 而不是 data-keys：条带是横向布局，不能交给 layoutGrid 重排 */
  el.dataset.stripKeys = JSON.stringify(keys);
  el.innerHTML = visibleKeys(keys).map((k, i) => `<figure data-key="${k}" data-full="${fullOf(k)}" data-index="${i}" tabindex="0" role="button">
      <img src="${thumbOf(k)}" alt="" loading="lazy" decoding="async" />
    </figure>`).join('');
}

/* 下线名单晚到一步时，把所有网格与计数重算一次 */
window.clubApplyHidden = function () {
  $$('[data-keys]').forEach((el) => { try { layoutGrid(el); } catch (e) {} });
  $$('[data-strip-keys]').forEach((el) => {
    try { renderStrip(el, JSON.parse(el.dataset.stripKeys || '[]')); } catch (e) {}
  });
  if (!window.CLUB_HIDDEN || !window.CLUB_HIDDEN.size) return;

  /* 「N 张」这类文案跟着走，不然删了图标题还写着原来的数 */
  try {
    const sMeta = $('#sillyMeta');
    const sEra = qs('era');
    if (sMeta && sEra) sMeta.textContent = sillyMetaText(sEra);
    const eMeta = $('#eraMeta');
    if (eMeta && sEra) eMeta.textContent = eraMetaOf(sEra);
    if ($('#eraIndex')) renderEraIndex();
    if ($('#sillyIndex')) renderSillyIndex();
  } catch (e) { /* 忽略 */ }
};

renderStrip($('#artStrip'), PHOTOS.art);
(function () {
  const brandLogo = $('#brandLogo');
  if (PHOTOS.logo && brandLogo) brandLogo.src = thumbOf(PHOTOS.logo);
  const heroImg = $('#heroImg');
  if (PHOTOS.hero && heroImg) heroImg.src = fullOf(PHOTOS.hero);
})();

let resizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    $$('.photo-grid').forEach((el) => {
      if (el.datasetKeys && columnCount(el) !== Number(el.dataset.cols)) layoutGrid(el);
    });
  }, 180);
});

/* =========================================================
   2. 图片查看器（事件委托，兼容动态插入的照片）
   ========================================================= */
(function lightbox() {
  const box = $('#lightbox');
  const img = $('#lbImg');
  const cap = $('#lbCap');
  if (!box || !img) return;

  let list = [];
  let cursor = 0;

  function resolve(host, fig) {
    const figs = $$('figure', host);
    const hasIndex = figs.every((f) => f.dataset.index !== undefined);
    const ordered = hasIndex
      ? figs.slice().sort((a, b) => Number(a.dataset.index) - Number(b.dataset.index))
      : figs;
    return {
      items: ordered.map((f) => f.dataset.full || fullOf(f.dataset.key)),
      index: Math.max(0, ordered.indexOf(fig))
    };
  }

  function paint() {
    if (!list.length) return;
    img.src = list[cursor];
    img.alt = `第 ${cursor + 1} 张`;
    cap.textContent = `${cursor + 1} / ${list.length}`;
  }

  function open(items, index) {
    if (!items.length) return;
    list = items;
    cursor = Math.min(index, items.length - 1);
    paint();
    box.classList.add('is-open');
    box.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function close() {
    box.classList.remove('is-open');
    box.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    img.removeAttribute('src');
  }

  function step(delta) {
    if (!list.length) return;
    cursor = (cursor + delta + list.length) % list.length;
    paint();
  }

  document.addEventListener('click', (e) => {
    const fig = e.target.closest('figure');
    if (!fig || fig.closest('.picker-grid')) return;
    const host = fig.closest('.photo-grid, .strip, .id-grid, .id-feature, .entry-imgs');
    if (!host) return;
    const r = resolve(host, fig);
    open(r.items, r.index);
  });

  document.addEventListener('keydown', (e) => {
    if (box.classList.contains('is-open')) {
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowLeft') step(-1);
      if (e.key === 'ArrowRight') step(1);
      return;
    }
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const fig = e.target.closest && e.target.closest('figure');
    if (!fig) return;
    const host = fig.closest('.photo-grid, .strip, .id-grid, .id-feature, .entry-imgs');
    if (!host) return;
    e.preventDefault();
    const r = resolve(host, fig);
    open(r.items, r.index);
  });

  $('#lbClose').addEventListener('click', close);
  $('#lbPrev').addEventListener('click', () => step(-1));
  $('#lbNext').addEventListener('click', () => step(1));
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
})();

/* =========================================================
   3. 导航 / 入场动画
   ========================================================= */
(function navBehaviour() {
  const nav = $('#nav');
  const progress = $('#navProgress');
  if (!nav) return;
  const links = $$('[data-nav]');
  const sections = links.map((a) => document.querySelector(a.getAttribute('href'))).filter(Boolean);

  function onScroll() {
    const y = window.scrollY || document.documentElement.scrollTop;
    nav.classList.toggle('is-solid', y > 40);
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = max > 0 ? `${Math.min((y / max) * 100, 100)}%` : '0%';

    let active = null;
    sections.forEach((sec) => {
      if (sec.getBoundingClientRect().top <= window.innerHeight * 0.35) active = `#${sec.id}`;
    });
    links.forEach((a) => a.classList.toggle('is-active', a.getAttribute('href') === active));
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();
})();

function observeReveals(root) {
  const items = $$('.reveal', root || document).filter((el) => !el.classList.contains('is-in'));
  if (!('IntersectionObserver' in window)) {
    items.forEach((el) => el.classList.add('is-in'));
    return;
  }
  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-in');
      io.unobserve(entry.target);
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
  items.forEach((el) => io.observe(el));
}
observeReveals(document);

/* 届别按钮这类列表会被反复重渲染（数据回来一次就刷一次）：
   每次都重建 DOM 的话，已经淡入过的条目会从 opacity:0 重新播一遍淡入，
   滚动条和位置都没动、内容却在闪，看起来就是「抖动」。
   这里做两件事：内容没变就不碰 DOM；已经出现过的条目，重建后直接标成已出现。 */
function mountRevealList(host, html) {
  if (!host) return;
  if (host.dataset.revealHtml === html) return;
  const shown = !!host.querySelector('.reveal.is-in');
  host.dataset.revealHtml = html;
  host.innerHTML = html;
  if (shown) $$('.reveal', host).forEach((el) => el.classList.add('is-in'));
  else observeReveals(host);
}

/* =========================================================
   4. 年份数据：读取 / 渲染
   ========================================================= */
async function loadYears() {
  renderYears();
  if (cloud) {
    try {
      const { data, error } = await cloud.database
        .from('club_years')
        .select('id, year, title, story, tags, photos, sort, era')
        .order('sort', { ascending: true })
        .order('year', { ascending: true });
      if (error) {
        console.warn('读取年份失败', error.code || error.message);
      } else if (data && data.length) {
        state.years = data;
        renderYears();
      }
    } catch (err) {
      /* 后端连不上时用内置默认数据兜底，页面照常渲染 */
      console.warn('读取年份失败（使用内置数据）', err && err.message);
    }
  }
}

function onEraPage() {
  return /era\.html($|[?#])/.test(location.pathname);
}

function pageName() {
  const p = location.pathname.split('/').pop() || 'index.html';
  return p.replace(/\?.*$/, '');
}

function qs(key) {
  return new URLSearchParams(location.search).get(key) || '';
}

/* 每一届都可能没有任何内容，统一给一个「待补充」的说法 */
function renderYears() {
  const page = pageName();
  if (page === 'era.html') { renderEraPage(); return; }
  if (page === 'photos.html') { renderSillyPage(); return; }
  if (page === 'docs.html') { Docs.render(); return; }
  renderEraIndex();
  renderSillyIndex();
  renderDocsIndex();
  updateStats();
  bumpViews();
}

function updateStats() {
  const years = allAlbumRows();
  const photos = years.reduce((sum, y) => sum + (Array.isArray(y.photos) ? y.photos.length : 0), 0);
  const all = photos + PHOTOS.solo.length + PHOTOS.art.length;
  const setText = (id, value) => { const el = $(id); if (el) el.textContent = String(value); };
  setText('#statYears', new Set(years.map((y) => y.era || '20')).size);
  setText('#statGroup', photos);
  setText('#statAll', all);
}

/* 首页浏览量：同一次会话只 +1，之后只读；数字只做展示，不参与权限 */
function bumpViews() {
  const el = document.querySelector('#statViews');
  if (!el || typeof cloud === 'undefined' || !cloud) return;

  let counted = false;
  try { counted = sessionStorage.getItem('club_view_counted') === '1'; } catch (e) {}

  const call = counted
    ? cloud.database.rpc('club_view_get', { p_key: 'home' })
    : cloud.database.rpc('club_view_hit', { p_key: 'home' });

  Promise.resolve(call).then((res) => {
    const n = res && res.data;
    if (typeof n === 'number') {
      el.textContent = n >= 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, '') + ' 万' : String(n);
      el.title = n.toLocaleString('zh-CN') + ' 次浏览';
    }
    if (!counted) { try { sessionStorage.setItem('club_view_counted', '1'); } catch (e) {} }
  }).catch(() => { /* 统计失败不影响页面 */ });
}

function eraLabel(era) {
  if (!era) return '未分组';
  return /^\d+$/.test(era) ? `${era}届动漫社` : String(era);
}

/* 20 届来自数据库（可编辑），21 届是随站点发布的静态素材 */
function allAlbumRows() {
  const rows = state.years.map((y) => Object.assign({}, y, {
    era: y.era || '20',
    year: Number(y.year) || 0,
    sort: Number(y.sort) || 0
  }));

  (ERA21.groups || []).forEach((g, i) => {
    rows.push({
      id: 'static-' + g.id,
      era: '21',
      year: 2021,
      title: g.name,
      tags: g.tag || '',
      photos: g.photos || [],
      sort: 100 + i,
      isStatic: true
    });
  });

  /* 18 / 19 届：随站点发布的静态素材 */
  const staticEras = [
    { era: '18', year: 2018, sort: -20, data: ERA1819.era18 },
    { era: '19', year: 2019, sort: -10, data: ERA1819.era19 }
  ];
  staticEras.forEach((cfg) => {
    ((cfg.data && cfg.data.groups) || []).forEach((g, i) => {
      rows.push({
        id: 's' + cfg.era + '-' + g.id,
        era: cfg.era,
        year: cfg.year,
        title: g.name,
        tags: g.tag || '',
        photos: g.photos || [],
        sort: cfg.sort + i,
        isStatic: true
      });
    });
  });

  /* 20 届的三组并成一个「活动照片」，照片全部合在一起 */
  const twenty = rows.filter((r) => r.era === '20');
  if (twenty.length > 1) {
    const rest = rows.filter((r) => r.era !== '20');
    rest.push({
      id: 'merged-20',
      era: '20',
      year: twenty[0].year,
      title: '活动照片',
      noYear: true,
      tags: '2019 — 2022 · 招新 · 漫展 · 舞台 · 夏日祭',
      photos: twenty.reduce((acc, r) => acc.concat(Array.isArray(r.photos) ? r.photos : []), []).concat(window.EXTRA20 || []),
      sort: twenty[0].sort
    });
    rows.length = 0;
    rows.push(...rest);
  }

  return rows.sort((a, b) => (a.sort - b.sort) || (a.year - b.year));
}

/* 届别折叠：点标题展开该届，其余自动收起 */
function bindEraAccordion(host) {
  if (!host || host.dataset.eraBound === '1') return;
  host.dataset.eraBound = '1';
  host.addEventListener('click', (e) => {
    const btn = e.target.closest('.era-toggle');
    if (!btn) return;
    const block = btn.closest('.era-block');
    if (!block) return;
    const wasOpen = block.classList.contains('is-open');

    host.querySelectorAll('.era-block.is-open').forEach((b) => {
      b.classList.remove('is-open');
      const t = b.querySelector('.era-toggle');
      if (t) t.setAttribute('aria-expanded', 'false');
    });

    if (!wasOpen) {
      block.classList.add('is-open');
      btn.setAttribute('aria-expanded', 'true');
      const top = block.getBoundingClientRect().top + window.scrollY - 84;
      window.scrollTo({ top, behavior: 'smooth' });
    }
  });
}

function eraBlock(era, metaText, bodyHTML, open) {
  const id = 'era-body-' + String(era).replace(/[^a-zA-Z0-9_-]/g, '');
  return `
    <div class="era-block${open ? ' is-open' : ''}" data-era="${escapeHTML(String(era))}">
      <div class="container">
        <button class="era-toggle" type="button" aria-expanded="${open ? 'true' : 'false'}" aria-controls="${id}">
          <span class="era-name">${escapeHTML(eraLabel(era))}</span>
          <span class="era-sub">${escapeHTML(metaText)}</span>
          <span class="era-chev" aria-hidden="true"></span>
        </button>
      </div>
      <div class="era-body" id="${id}">
        ${bodyHTML}
      </div>
    </div>`;
}

/* 01 里 20 届下面挂的回忆录入口 */
function memoirCard() {
  return `
    <div class="container memo-album">
      <a class="memo-card" href="memoir.html">
        <span class="memo-card-kicker">20 届 · 回忆录</span>
        <span class="memo-card-title">四年大学生活回忆</span>
        <span class="memo-card-desc">从 2019 年入社写到 2022 年新学校 · 21 张图 · 社长视角的两年流水账</span>
        <span class="memo-card-cta">读全文 →</span>
      </a>
    </div>`;
}

function renderAlbums() {
  renderEraIndex();
}

/* 01 的届别索引（卡片，点进去是单独页面） */
const ERA_LIST = ['16', '17', '18', '19', '20', '21', '22', '23', '24', '25', '26'];

function eraRowsMap() {
  const map = new Map();
  allAlbumRows().forEach((y) => {
    const era = y.era || '20';
    if (!map.has(era)) map.set(era, []);
    map.get(era).push(y);
  });
  return map;
}

function eraCoverOf(era) {
  const items = eraRowsMap().get(era) || [];
  for (const y of items) {
    const keys = Array.isArray(y.photos) ? y.photos : [];
    if (keys.length) return keys[0];
  }
  return '';
}

function eraMetaOf(era) {
  const items = (eraRowsMap().get(era) || [])
    .map((y) => ({ ...y, photos: visibleKeys(Array.isArray(y.photos) ? y.photos : []) }))
    .filter((y) => y.photos.length);
  const total = items.reduce((n, y) => n + y.photos.length, 0);
  if (!total) return '这部分的照片已经下线';
  return `${items.length} 组 · ${total} 张`;
}

/* 通用届别按钮：entries 是 [{era, meta, href, empty}] */
function eraButtonsHTML(rows) {
  return rows.map((r) => `
      <a class="era-btn reveal${r.empty ? ' is-empty' : ''}" href="${r.href}">
        <span class="era-btn-name">${eraLabel(r.era)}</span>
        <span class="era-btn-meta">${escapeHTML(r.meta || '待补充')}</span>
        <span class="era-btn-arrow" aria-hidden="true">→</span>
      </a>`).join('');
}

function renderEraIndex() {
  const host = $('#eraIndex');
  if (!host) return;
  const map = eraRowsMap();
  mountRevealList(host, eraButtonsHTML(ERA_LIST.map((era) => {
    const items = (map.get(era) || [])
      .map((y) => ({ ...y, photos: visibleKeys(Array.isArray(y.photos) ? y.photos : []) }))
      .filter((y) => y.photos.length);
    const total = items.reduce((n, y) => n + y.photos.length, 0);
    const extra = Entries.countFor('era', era);
    const bits = [];
    if (total) bits.push(`${items.length} 组 · ${total} 张`);
    if (extra) bits.push(`${extra} 条投稿`);
    return { era, href: `era.html?era=${era}`, meta: bits.join(' · '), empty: !bits.length };
  })));
}

/* 02 个人照片：按届统计（20 届来自 photos.js，18/19 届是后补的静态素材） */
function renderSillyIndex() {
  const host = $('#sillyIndex');
  if (!host) return;
  mountRevealList(host, eraButtonsHTML(ERA_LIST.map((era) => {
    const own = visibleKeys(sillyKeys(era)).length;
    const extra = Entries.countFor('silly', era);
    const bits = [];
    if (own) bits.push(`${own} 张`);
    if (extra) bits.push(`${extra} 条投稿`);
    return {
      era,
      href: `photos.html?era=${era}`,
      meta: bits.length ? bits.join(' · ') : '待补充',
      empty: !bits.length
    };
  })));
}

/* 06 历史文档 */
function renderDocsIndex() {
  const host = $('#docsIndex');
  if (!host) return;
  const counts = new Map();
  DOCS.forEach((d) => {
    const era = String(d.era || '20');
    counts.set(era, (counts.get(era) || 0) + 1);
  });
  mountRevealList(host, eraButtonsHTML(ERA_LIST.map((era) => {
    const n = counts.get(era) || 0;
    const extra = Entries.countFor('docs', era);
    const bits = [];
    if (n) bits.push(`${n} 份`);
    if (extra) bits.push(`${extra} 条投稿`);
    return {
      era,
      href: `docs.html?era=${era}`,
      meta: bits.length ? bits.join(' · ') : '待补充',
      empty: !bits.length
    };
  })));
}

/* 分组标题的人工修正：只存已审核通过的，未通过的在 club_entries 里待审 */
const ALBUM_TITLES = Object.create(null);
let CURRENT_ERA = '';

async function loadAlbumTitles(era) {
  if (ALBUM_TITLES[era]) return;
  try {
    const { data } = await cloud.database.from('club_album_titles').select('grp,title').eq('era', era);
    const map = {};
    (data || []).forEach((r) => { map[String(r.grp)] = r.title; });
    ALBUM_TITLES[era] = map;
    if (Object.keys(map).length) renderEraPage();
  } catch (e) {
    /* 读不到就按原始标题显示，不影响浏览 */
    ALBUM_TITLES[era] = {};
  }
}

async function submitAlbumTitle(idx, cur) {
  if (typeof state === 'undefined' || !state.user) {
    alert('请先登录。登录后才能提交标题修改，提交后由站长审核。');
    return;
  }
  const next = window.prompt('这一组的标题改成什么？\n提交后由站长审核，通过才会显示。', cur || '');
  if (next === null) return;
  const t = String(next).trim();
  if (!t || t === cur) return;
  try {
    const res = await cloud.database.rpc('club_album_title_submit', {
      p_era: CURRENT_ERA, p_grp: String(idx), p_title: t
    });
    if (res && res.error) throw res.error;
    alert('已提交「' + t + '」，等站长通过后生效。');
  } catch (e) {
    alert('提交失败：' + ((e && e.message) || e));
  }
}

function groupHTML(y, i) {
  const keys = Array.isArray(y.photos) ? y.photos : [];
  const era = CURRENT_ERA || '';
  const overridden = (ALBUM_TITLES[era] || {})[String(i)];
  const rawTitle = overridden || (y.title && String(y.title).trim());
  const hasTitle = !!rawTitle;
  const label = hasTitle ? String(rawTitle).trim() : `${y.year}年`;
  return `
    <div class="container album">
      <div class="album-head">
        <span class="album-year">${escapeHTML(label)}</span>
        ${hasTitle && !y.isStatic && !y.noYear ? `<span class="album-year">${escapeHTML(y.year)} 年</span>` : ''}
        <span class="album-count">${keys.length} 张</span>
        <button class="album-edit" type="button" data-album-edit="${i}" data-album-cur="${escapeHTML(label)}" title="申请修改这一组的标题（需站长审核）">✎ 改标题</button>
        <button class="album-edit" type="button" data-album-add="${i}" title="给这一届补照片（需站长审核）">＋ 加图</button>
      </div>
      ${y.tags ? `<p class="album-tag">${escapeHTML(y.tags)}</p>` : ''}
      <div class="photo-grid" data-grid="eg-${i}"></div>
    </div>`;
}

function renderEraPage() {
  const host = $('#eraContent');
  if (!host) return;
  const era = qs('era') || '20';
  CURRENT_ERA = era;
  const items = eraRowsMap().get(era) || [];

  const titleEl = $('#eraTitle');
  const metaEl = $('#eraMeta');
  if (titleEl) titleEl.textContent = eraLabel(era);
  if (metaEl) metaEl.textContent = items.length ? eraMetaOf(era) : '这一届还没放照片，可以自己补一段';

  const memo = String(era) === '20' ? memoirCard() : '';
  const album = items.length
    ? items.map(groupHTML).join('')
    : '<div class="container"><p class="album-empty">这一届还没放照片，等老社员把当年的照片翻出来，或者你直接上传几张。</p></div>';

  host.innerHTML = memo + album + `
    <div class="container">
      <div class="sec-head-inline">
        <span class="label">补充内容</span>
        <button class="sec-edit" type="button" data-contrib="era" data-era="${escapeHTML(era)}">＋ 新增一条</button>
      </div>
      <div class="entry-list" data-entries="era" data-entries-era="${escapeHTML(era)}"></div>
    </div>`;

  items.forEach((y, i) => {
    const grid = host.querySelectorAll('.photo-grid')[i];
    const keys = Array.isArray(y.photos) ? y.photos : [];
    if (grid && keys.length) renderGrid(grid, keys);
  });

  const editBtn = $('#eraEditBtn');
  if (editBtn) editBtn.onclick = () => Entries.open({ kind: 'era', era });

  host.querySelectorAll('[data-album-edit]').forEach((btn) => {
    btn.onclick = () => submitAlbumTitle(btn.dataset.albumEdit, btn.dataset.albumCur);
  });
  host.querySelectorAll('[data-album-add]').forEach((btn) => {
    btn.onclick = () => {
      if (typeof state === 'undefined' || !state.user) {
        alert('请先登录，登录后才能补照片（提交后由站长审核）。');
        return;
      }
      Entries.open({ kind: 'era', era: CURRENT_ERA });
    };
  });

  loadAlbumTitles(era);
  observeReveals(host);
  Entries.renderHosts();
}

/* 02 个人照片：每届的照片清单（20 届来自 photos.js，18/19/20 届还有静态补充） */
function sillyKeys(era) {
  const extra = (ERA1819.silly && ERA1819.silly[String(era)]) || [];
  return (String(era) === '20' ? PHOTOS.solo : []).concat(extra);
}

/* 02 的「N 张」文案：下线名单变化时也要跟着变 */
function sillyMetaText(era) {
  const all = sillyKeys(era);
  const shown = visibleKeys(all).length;
  if (shown) return `${shown} 张`;
  return all.length ? '这些照片已经下线' : '这一届还没有照片';
}

/* 02 个人照片：登录门 + 届别 + 照片 */
function renderSillyPage() {
  const host = $('#sillyPage');
  if (!host) return;
  const era = qs('era');
  const titleEl = $('#sillyTitle');
  const metaEl = $('#sillyMeta');
  const editBtn = $('#sillyEditBtn');

  if (!state.user) {
    if (titleEl) titleEl.textContent = '个人照片';
    if (metaEl) metaEl.textContent = '这些照片只对社内开放，登录后就能看。';
    if (editBtn) editBtn.classList.add('is-hidden');
    host.innerHTML = `
      <div class="lock" style="text-align:center;padding:56px 20px;border:1px solid var(--line);border-radius:14px;background:rgba(255,255,255,.92)">
        <span class="label">需要登录</span>
        <h2 style="margin:10px 0 14px">登录后看得到</h2>
        <p class="lock-desc">各人的单人照和双人合影，挂在外面不太合适，所以收在这里。</p>
        <button class="silly-btn" type="button" id="sillyLogin">登录 / 注册 <span class="silly-arrow">→</span></button>
      </div>`;
    const btn = $('#sillyLogin');
    if (btn) btn.addEventListener('click', () => Auth.open({ reason: '登录后就能看这一届的个人照片。', onSignedIn: renderSillyPage }));
    return;
  }

  if (!era) {
    if (titleEl) titleEl.textContent = '个人照片';
    if (metaEl) metaEl.textContent = '按届分开收着，选一届进去看。';
    if (editBtn) editBtn.classList.add('is-hidden');
    mountRevealList(host, `<div class="era-index era-index--two">${eraButtonsHTML(ERA_LIST.map((e) => {
      const own = visibleKeys(sillyKeys(e)).length;
      const extra = Entries.countFor('silly', e);
      const bits = [];
      if (own) bits.push(`${own} 张`);
      if (extra) bits.push(`${extra} 条投稿`);
      return { era: e, href: `photos.html?era=${e}`, meta: bits.length ? bits.join(' · ') : '待补充', empty: !bits.length };
    }))}</div>`);
    return;
  }

  const allKeys = sillyKeys(era);
  const keys = visibleKeys(allKeys);
  if (titleEl) titleEl.textContent = eraLabel(era);
  if (metaEl) metaEl.textContent = sillyMetaText(era);
  if (editBtn) {
    editBtn.classList.remove('is-hidden');
    editBtn.onclick = () => Entries.open({ kind: 'silly', era });
  }

  host.innerHTML = `
    ${keys.length
      ? '<div class="photo-grid photo-grid--tight" id="soloGrid"></div>'
      : `<p class="album-empty">${allKeys.length ? '这一届的照片已经全部下线。' : '这一届还没放照片，你可以上传几张。'}</p>`}
    <div class="entry-list" data-entries="silly" data-entries-era="${escapeHTML(era)}"></div>`;

  if (keys.length) renderGrid($('#soloGrid'), keys, { eager: true });
  Entries.renderHosts();
}

function renderStory() {
  const host = $('#yearStory');
  if (!host) return;
  const years = state.years.slice().sort((a, b) => (a.sort - b.sort) || (a.year - b.year));
  if (!years.length) {
    host.innerHTML = '<li><div class="year-body"><p class="year-empty">还没开始写。登录后点右上角「编辑内容」补上。</p></div></li>';
    return;
  }
  host.innerHTML = years.map((y) => {
    const story = (y.story || '').trim();
    const tags = (y.tags || '').trim();
    return `
    <li>
      <div class="year-mark"><span>${escapeHTML(y.year)}年</span></div>
      <div class="year-body">
        ${story ? `<p>${escapeHTML(story)}</p>` : '<p class="year-empty">这一年还没写，位置先留着。</p>'}
        ${tags ? `<p class="year-tags">${escapeHTML(tags)}</p>` : ''}
      </div>
    </li>`;
  }).join('');
}

/* =========================================================
   5. 历史文档
   ========================================================= */
const Docs = (function () {
  const list = $('#docList');
  const count = $('#docCount');
  const reader = $('#docReader');
  const readerTitle = $('#docReaderTitle');
  const readerMeta = $('#docReaderMeta');
  const readerBody = $('#docReaderBody');
  const readerDl = $('#docReaderDownload');
  const eraIndex = $('#docEraIndex');
  const eraBody = $('#docEraBody');
  const pageTitle = $('#docPageTitle');
  const pageMeta = $('#docPageMeta');
  const eraHint = $('#docEraHint');

  let era = '';
  let bound = false;

  function open(index) {
    const doc = DOCS[index];
    if (!doc || !reader) return;
    if (doc.page) { location.href = doc.page; return; }
    readerTitle.textContent = doc.title;
    readerMeta.textContent = [doc.date, doc.kind, doc.size].filter(Boolean).join(' · ');
    readerBody.innerHTML = (doc.paragraphs && doc.paragraphs.length)
      ? doc.paragraphs.map((p) => `<p>${escapeHTML(p)}</p>`).join('')
      : `<p class="doc-note">这份原件还没有抽出正文，点下面的按钮下载原文件看。</p>`;
    if (readerDl) {
      /* 没有原件（比如那个 1.8G 的 pptx）就不显示下载按钮，只给文字摘录 */
      if (doc.file) {
        readerDl.href = doc.file;
        readerDl.textContent = `下载原件${doc.size ? ` · ${doc.size}` : ''}`;
        readerDl.classList.remove('is-hidden');
      } else {
        readerDl.removeAttribute('href');
        readerDl.classList.add('is-hidden');
      }
    }
    reader.classList.add('is-open');
    reader.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    readerBody.scrollTop = 0;
  }

  function close() {
    if (!reader) return;
    reader.classList.remove('is-open');
    reader.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function rowHTML(doc, i) {
    return `
      <div class="doc-row">
        <div class="doc-card reveal" role="button" tabindex="0" data-doc="${i}" aria-label="阅读 ${escapeHTML(doc.title)}">
          <span class="doc-year">${escapeHTML(doc.date || '')}</span>
          <span class="doc-main">
            <b class="doc-title">${escapeHTML(doc.title)}</b>
            <span class="doc-sub">${escapeHTML(docSubOf(doc))}</span>
            ${doc.summary ? `<span class="doc-excerpt">${escapeHTML(doc.summary)}</span>` : ''}
          </span>
        </div>
        <div class="doc-aside">
          <span class="doc-kind">${escapeHTML(docKindOf(doc))}</span>
          ${doc.page
            ? `<a class="doc-dl" href="${escapeHTML(doc.page)}" title="打开全文">→ 阅读</a>`
            : (doc.file
                ? `<a class="doc-dl" href="${escapeHTML(doc.file)}" download title="下载原始文件">↓ ${escapeHTML(doc.size || '原件')}</a>`
                : '<span class="doc-dl is-plain" title="这份只收了文字摘录">仅摘录</span>')}
        </div>
      </div>`;
  }

  function docEra(doc) { return String(doc.era || '20'); }

  function renderEraIndex() {
    if (!eraIndex) return;
    const counts = new Map();
    DOCS.forEach((d) => counts.set(docEra(d), (counts.get(docEra(d)) || 0) + 1));
    mountRevealList(eraIndex, eraButtonsHTML(ERA_LIST.map((e) => {
      const n = counts.get(e) || 0;
      const extra = Entries.countFor('docs', e);
      const bits = [];
      if (n) bits.push(`${n} 份`);
      if (extra) bits.push(`${extra} 条投稿`);
      return {
        era: e,
        href: `docs.html?era=${e}`,
        meta: bits.length ? bits.join(' · ') : '待补充',
        empty: !bits.length
      };
    })));
    eraIndex.classList.remove('is-hidden');
    if (eraBody) eraBody.classList.add('is-hidden');
  }

  function renderList() {
    if (!list) return;
    const items = DOCS.map((doc, i) => ({ doc, i })).filter((row) => docEra(row.doc) === era);
    if (count) count.textContent = String(items.length);
    if (eraIndex) eraIndex.classList.add('is-hidden');
    if (eraBody) eraBody.classList.remove('is-hidden');
    if (eraHint) eraHint.textContent = items.length ? '' : '这一届还没有归档的文件，可以自己补一份。';
    list.innerHTML = items.length
      ? items.map((row) => rowHTML(row.doc, row.i)).join('')
      : '<p class="album-empty">这一届还没有归档的文件。</p>';
    observeReveals(list);
  }

  function bindEvents() {
    if (bound || !list) return;
    bound = true;
    list.addEventListener('click', (e) => {
      if (e.target.closest('.doc-dl')) return;
      const card = e.target.closest('[data-doc]');
      if (card) open(Number(card.dataset.doc));
    });
    list.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest('[data-doc]');
      if (!card) return;
      e.preventDefault();
      open(Number(card.dataset.doc));
    });
    if (reader) {
      $$('[data-close-reader]', reader).forEach((el) => el.addEventListener('click', close));
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && reader.classList.contains('is-open')) close();
      });
    }
  }

  function render() {
    if (!list && !eraIndex) return;
    era = qs('era');
    if (pageTitle) pageTitle.textContent = era ? `${eraLabel(era)} · 历史文档` : '当年写过的文件';
    if (pageMeta) {
      pageMeta.textContent = era
        ? '点开能读摘录，也能下载原件。'
        : '策划书、总结和材料，按届归档。先选一届。';
    }
    const editBtn = $('#docEditBtn');
    if (editBtn) {
      editBtn.classList.toggle('is-hidden', !era);
      if (era) editBtn.onclick = () => Entries.open({ kind: 'docs', era });
    }
    if (era) renderList();
    else renderEraIndex();

    const host = document.querySelector('[data-entries="docs"]');
    if (host) host.dataset.entriesEra = era;
    Entries.renderHosts();
  }

  function init() {
    bindEvents();
    render();
  }

  return { init, render, renderEraIndex };
})();

/* =========================================================
   6. 登录 / 注册
   ========================================================= */
const Auth = (function () {
  const modal = $('#loginModal');
  const form = $('#loginForm');
  const phoneInput = $('#phone');
  const codeInput = $('#code');
  const sendBtn = $('#sendCodeBtn');
  const submitBtn = $('#loginSubmit');
  const wechatBtn = $('#wechatBtn');
  const statusEl = $('#loginStatus');
  const phoneError = $('#phoneError');
  const authArea = $('#authArea');

  const pwdForm = $('#pwdForm');
  const pwdEmail = $('#pwdEmail');
  const pwdPassword = $('#pwdPassword');
  const pwdCode = $('#pwdCode');
  const pwdSendBtn = $('#pwdSendBtn');
  const pwdSubmit = $('#pwdSubmit');
  const pwdStatusEl = $('#pwdStatus');
  const pwdCodeField = $('#pwdCodeField');
  const pwdModeBtn = $('#pwdModeBtn');
  const pwdEmailError = $('#pwdEmailError');
  const loginSub = $('#loginSub');

  let pwdMode = 'login';
  let pendingEmailOtp = null;
  let pwdTimer = null;

  let pendingOtp = null;
  let timer = null;
  let afterLogin = null;
  let onSignedOut = null;
  let onSignedInHook = null;

  function setStatus(text, type) {
    if (!statusEl) return;
    statusEl.textContent = text || '';
    statusEl.className = 'modal-status' + (type ? ` is-${type}` : '');
  }

  function setPhoneError(text) {
    if (!phoneError) return;
    phoneError.textContent = text || '';
    if (phoneInput) phoneInput.closest('.field').classList.toggle('has-error', Boolean(text));
  }

  function open(opts) {
    if (!modal) return;
    afterLogin = (opts && opts.onSignedIn) || null;
    if (opts && opts.reason) setStatus(opts.reason);
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(() => {
      if (phoneInput) phoneInput.focus();
      else if (pwdEmail) pwdEmail.focus();
    }, 120);
  }

  function close() {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function startCountdown(seconds) {
    let left = seconds;
    sendBtn.disabled = true;
    sendBtn.textContent = `${left}s 后重发`;
    clearInterval(timer);
    timer = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(timer);
        sendBtn.disabled = false;
        sendBtn.textContent = '重新获取';
        return;
      }
      sendBtn.textContent = `${left}s 后重发`;
    }, 1000);
  }

  async function sendCode() {
    const phone = phoneInput.value.trim();
    if (!/^1\d{10}$/.test(phone)) { setPhoneError('请输入正确的 11 位手机号'); return; }
    setPhoneError('');
    if (!cloud) { setStatus('云服务没有加载成功，请检查网络后刷新页面。'); return; }
    sendBtn.disabled = true;
    setStatus('');
    const sent = await cloud.auth.sendOtp({ phone });
    if (sent.error) {
      sendBtn.disabled = false;
      setStatus(sent.error.message || '验证码发送失败，请稍后再试。');
      return;
    }
    pendingOtp = {
      phone,
      verificationId: sent.data.verificationId,
      isExistingUser: sent.data.isExistingUser
    };
    setStatus('验证码已发送，查看手机短信。', 'ok');
    startCountdown(60);
    codeInput.focus();
  }

  async function submit(event) {
    event.preventDefault();
    const phone = phoneInput.value.trim();
    const token = codeInput.value.trim();

    if (!/^1\d{10}$/.test(phone)) { setPhoneError('请输入正确的 11 位手机号'); return; }
    if (!pendingOtp || pendingOtp.phone !== phone) { setStatus('请先获取当前手机号的验证码。'); return; }
    if (!token) { setStatus('请输入收到的验证码。'); return; }

    submitBtn.disabled = true;
    submitBtn.classList.add('is-loading');
    setStatus('');

    const result = await cloud.auth.verifyOtp({
      phone: pendingOtp.phone,
      verificationId: pendingOtp.verificationId,
      isExistingUser: pendingOtp.isExistingUser,
      token
    });

    submitBtn.disabled = false;
    submitBtn.classList.remove('is-loading');

    if (result.error) {
      setStatus(result.error.message || '验证码不正确或已过期。');
      return;
    }

    pendingOtp = null;
    setStatus('登录成功。', 'ok');
    const user = result.data && result.data.user ? result.data.user : null;
    applySession(user, true);
    close();
    if (afterLogin) { const fn = afterLogin; afterLogin = null; fn(); }
  }

  /* ===== 账号 / 密码 ===== */

  function setPwdStatus(text, type) {
    if (!pwdStatusEl) return;
    pwdStatusEl.textContent = text || '';
    pwdStatusEl.className = 'modal-status' + (type ? ` is-${type}` : '');
  }

  function setPwdEmailError(text) {
    if (!pwdEmailError) return;
    pwdEmailError.textContent = text || '';
    if (pwdEmail) pwdEmail.closest('.field').classList.toggle('has-error', Boolean(text));
  }

  function switchAuthTab(tab) {
    $$('.auth-tab').forEach((btn) => {
      const on = btn.dataset.authTab === tab;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.auth-pane').forEach((pane) => {
      pane.classList.toggle('is-hidden', pane.dataset.pane !== tab);
    });
    if (loginSub) {
      loginSub.textContent = tab === 'pwd'
        ? '用邮箱和密码登录；第一次来，直接点「注册」。'
        : '手机验证码暂未开通，请改用「账号密码」登录。';
    }
    if (tab === 'pwd') setTimeout(() => pwdEmail && pwdEmail.focus(), 120);
  }

  function setPwdMode(mode) {
    pwdMode = mode;
    const isSignup = mode === 'signup';
    if (pwdCodeField) pwdCodeField.classList.toggle('is-hidden', !isSignup);
    if (pwdModeBtn) pwdModeBtn.textContent = isSignup ? '已有账号？直接登录' : '还没有账号？用邮箱注册';
    if (pwdSubmit) {
      const t = pwdSubmit.querySelector('.btn-text');
      if (t) t.textContent = isSignup ? '注册' : '登录';
    }
    if (pwdPassword) pwdPassword.setAttribute('autocomplete', isSignup ? 'new-password' : 'current-password');
    setPwdStatus('');
  }

  function startPwdCountdown(seconds) {
    if (!pwdSendBtn) return;
    let left = seconds;
    pwdSendBtn.disabled = true;
    pwdSendBtn.textContent = `${left}s 后重发`;
    clearInterval(pwdTimer);
    pwdTimer = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(pwdTimer);
        pwdSendBtn.disabled = false;
        pwdSendBtn.textContent = '重新获取';
        return;
      }
      pwdSendBtn.textContent = `${left}s 后重发`;
    }, 1000);
  }

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  async function sendPwdCode() {
    const email = (pwdEmail && pwdEmail.value || '').trim();
    if (!EMAIL_RE.test(email)) { setPwdEmailError('请输入正确的邮箱'); return; }
    setPwdEmailError('');
    if (!cloud) { setPwdStatus('云服务没有加载成功，请检查网络后刷新页面。'); return; }
    if (typeof cloud.auth.sendOtp !== 'function') { setPwdStatus('当前 SDK 不支持邮箱验证码。'); return; }

    pwdSendBtn.disabled = true;
    setPwdStatus('');
    const sent = await cloud.auth.sendOtp({ email });
    if (sent.error) {
      pwdSendBtn.disabled = false;
      setPwdStatus(sent.error.message || '验证码发送失败，请稍后再试。');
      return;
    }
    pendingEmailOtp = {
      email,
      verificationId: sent.data && sent.data.verificationId,
      isExistingUser: Boolean(sent.data && sent.data.isExistingUser)
    };
    setPwdStatus('验证码已发到邮箱。', 'ok');
    startPwdCountdown(60);
    if (pwdCode) pwdCode.focus();
  }

  function finishPwdAuth(result, fallback) {
    if (pwdSubmit) {
      pwdSubmit.disabled = false;
      pwdSubmit.classList.remove('is-loading');
    }
    if (result && result.error) {
      setPwdStatus(result.error.message || fallback || '操作失败，请稍后再试。');
      return;
    }
    const data = (result && result.data) || {};
    const user = data.user || (data.session && data.session.user) || null;
    pendingEmailOtp = null;
    setPwdStatus('好了。', 'ok');
    applySession(user, true);
    close();
    if (afterLogin) { const fn = afterLogin; afterLogin = null; fn(); }
  }

  async function submitPwd(event) {
    event.preventDefault();

    const email = (pwdEmail && pwdEmail.value || '').trim();
    const password = (pwdPassword && pwdPassword.value) || '';

    if (!EMAIL_RE.test(email)) { setPwdEmailError('请输入正确的邮箱'); return; }
    if (password.length < 8) { setPwdStatus('密码至少 8 位。'); return; }
    if (!cloud) { setPwdStatus('云服务没有加载成功，请刷新页面。'); return; }

    pwdSubmit.disabled = true;
    pwdSubmit.classList.add('is-loading');
    setPwdStatus('');

    if (pwdMode === 'login') {
      if (typeof cloud.auth.signInWithPassword !== 'function') {
        finishPwdAuth({ error: { message: '当前 SDK 版本不支持密码登录，请改用手机验证码。' } });
        return;
      }
      const res = await cloud.auth.signInWithPassword({ email, password });
      finishPwdAuth(res, '邮箱或密码不对。');
      return;
    }

    /* 注册：邮箱 + 密码 */
    const res = await cloud.auth.signUp({ email, password });
    if (res && res.data && res.data.needsConfirmation) {
      if (pwdSubmit) { pwdSubmit.disabled = false; pwdSubmit.classList.remove('is-loading'); }
      pendingEmailOtp = null;
      setPwdStatus('注册成功！请到邮箱点一下确认链接，再回来登录。', 'ok');
      setPwdMode('login');
      return;
    }
    finishPwdAuth(res, '注册失败，请稍后再试。');
  }

  async function wechatLogin() {
    if (!cloud) { setStatus('云服务没有加载成功，请检查网络后刷新页面。'); return; }
    if (location.protocol === 'file:') {
      setStatus('微信登录需要在已发布的网址上使用，本地预览不支持。');
      return;
    }
    setStatus('正在跳转微信授权…', 'ok');
    const { data, error } = await cloud.auth.signInWithOAuth({
      provider: 'wechat',
      redirectTo: `${location.origin}/`
    });
    if (error) { setStatus(error.message || '微信登录发起失败。'); return; }
    location.assign(data.url);
  }

  async function signOut() {
    if (!cloud) return;
    await cloud.auth.signOut();
    applySession(null);
    if (typeof onSignedOut === 'function') onSignedOut();
  }

  function maskPhone(phone) {
    if (!phone || phone.length < 7) return '';
    return `${phone.slice(0, 3)}****${phone.slice(-4)}`;
  }

  function labelOf(user) {
    const nick = (state.profile && state.profile.nickname)
      || (user && user.name)
      || maskPhone(user && user.phone)
      || '已登录';
    return nick;
  }

  function avatarMarkup() {
    if (state.avatarUrl) {
      return `<img class="avatar" src="${escapeHTML(state.avatarUrl)}" alt="" />`;
    }
    const ch = escapeHTML(labelOf(state.user).slice(0, 1) || '天');
    return `<span class="avatar avatar--text">${ch}</span>`;
  }

  function renderSignedOut() {
    if (!authArea) return;
    authArea.innerHTML = '<button class="auth-btn" id="loginBtn" type="button">登录</button>';
    $('#loginBtn').addEventListener('click', () => open({}));
    const note = $('#sillyNote');
    if (note) note.textContent = '需要登录后查看 · 没账号的话，登录页可以一键注册';
    const editBtn = $('#editBtn');
    if (editBtn) editBtn.classList.add('is-hidden');
  }

  function renderSignedIn() {
    if (!authArea) return;
    authArea.innerHTML = `
      <span class="auth-user">
        ${avatarMarkup()}
        <button class="auth-name" type="button" id="profileBtn" title="编辑我的资料">${escapeHTML(labelOf(state.user))}</button>
        <span class="sep">/</span>
        <button type="button" id="signOutBtn">退出</button>
      </span>`;
    $('#signOutBtn').addEventListener('click', signOut);
    $('#profileBtn').addEventListener('click', () => Profile.open());
    const note = $('#sillyNote');
    if (note) note.textContent = '已登录，可以点开看了';
    const editBtn = $('#editBtn');
    if (editBtn) editBtn.classList.remove('is-hidden');
  }

  function rerender() {
    if (state.user) renderSignedIn();
    else renderSignedOut();
  }

  /* ---- 30 天免登录 ----
     Supabase 的会话本身会持久化 + 自动续期，这里再加一条「上次登录时间」：
     30 天内回来不用再输密码，超过 30 天就清掉会话，请人重新登录。 */
  const LOGIN_AT_KEY = 'club_login_at';
  const REMEMBER_MS = 30 * 24 * 3600 * 1000;

  function readLoginAt() {
    try {
      const v = parseInt(localStorage.getItem(LOGIN_AT_KEY) || '0', 10);
      return Number.isFinite(v) && v > 0 ? v : 0;
    } catch (e) { return 0; }
  }

  function markLogin() {
    try { localStorage.setItem(LOGIN_AT_KEY, String(Date.now())); } catch (e) {}
  }

  function loginTooOld() {
    const at = readLoginAt();
    if (!at) { markLogin(); return false; } /* 老账号没有记录，从现在开始算 */
    return (Date.now() - at) > REMEMBER_MS;
  }

  function applySession(user, fresh) {
    state.user = user || null;
    rerender();
    if (state.user) {
      if (fresh) markLogin(); /* 只有真的输了密码登录才重新计时 */
      Profile.load();
      if (typeof onSignedInHook === 'function') onSignedInHook();
    }
    /* 通知页面上的其他模块（个人中心 / 讨论版 / 在线统计）登录态变了 */
    try {
      document.dispatchEvent(new CustomEvent('club:session', { detail: state.user }));
    } catch (err) { /* 老浏览器忽略 */ }
  }

  async function restore() {
    if (!cloud) { renderSignedOut(); return; }
    const url = new URL(location.href);
    const hasCallback = url.searchParams.has('code') || url.searchParams.has('error');

    if (hasCallback) {
      const provider = url.searchParams.get('provider');
      const handler = provider === 'wechat'
        ? (cloud.auth.handleWechatWebCallback || null)
        : (provider === 'workbuddy' ? (cloud.auth.handleWorkBuddyCallback || null) : null);

      if (!handler) {
        setStatus('授权回调缺少有效的登录方式，请重新登录。');
        open({});
        return;
      }
      const { data, error } = await handler.call(cloud.auth);
      if (error) {
        setStatus(error.message || '登录失败，请重试。');
        open({});
        return;
      }
      if (data) {
        ['code', 'state', 'provider'].forEach((k) => url.searchParams.delete(k));
        history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
        applySession(data.user || null, true);
        return;
      }
    }

    const { data: session } = await cloud.auth.getSession();

    /* 超过 30 天没登录：清掉本地会话，请人重新登录一次 */
    if (session && session.user && loginTooOld()) {
      try { await cloud.auth.signOut(); } catch (err) { /* 忽略 */ }
      try { localStorage.removeItem(LOGIN_AT_KEY); } catch (err) { /* 忽略 */ }
      applySession(null);
      setTimeout(() => {
        if (typeof Tip !== 'undefined' && Tip && Tip.show) {
          Tip.show('距上次登录已经超过 30 天，请重新登录一次。');
        }
      }, 900);
      return;
    }

    applySession(session ? session.user : null);
  }

  function init() {
    if (!modal) return;
    $$('[data-close-modal]').forEach((el) => el.addEventListener('click', close));
    if (sendBtn) sendBtn.addEventListener('click', sendCode);
    if (form) form.addEventListener('submit', submit);
    if (wechatBtn) wechatBtn.addEventListener('click', wechatLogin);

    $$('.auth-tab').forEach((btn) => {
      btn.addEventListener('click', () => switchAuthTab(btn.dataset.authTab));
    });
    if (pwdSendBtn) pwdSendBtn.addEventListener('click', sendPwdCode);
    if (pwdForm) pwdForm.addEventListener('submit', submitPwd);
    if (pwdModeBtn) pwdModeBtn.addEventListener('click', () => setPwdMode(pwdMode === 'login' ? 'signup' : 'login'));
    if (pwdEmail) pwdEmail.addEventListener('input', () => setPwdEmailError(''));
    if (phoneInput) phoneInput.addEventListener('input', () => setPhoneError(''));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('is-open')) close();
    });
    restore();

    if (cloud && cloud.auth.onAuthStateChange) {
      cloud.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') {
          applySession(null);
          if (typeof onSignedOut === 'function') onSignedOut();
        }
      });
    }
  }

  return {
    init, open, close, rerender,
    setOnSignedIn: (fn) => { onSignedInHook = fn; },
    setOnSignedOut: (fn) => { onSignedOut = fn; },
    isSignedIn: () => Boolean(state.user)
  };
})();

/* =========================================================
   7. 个人资料（头像 + 昵称）
   ========================================================= */
const Profile = (function () {
  const modal = $('#profileModal');
  const form = $('#profileForm');
  const nickInput = $('#nickname');
  const fileInput = $('#avatarInput');
  const pickBtn = $('#pickAvatarBtn');
  const preview = $('#avatarPreview');
  const statusEl = $('#profileStatus');
  const saveBtn = $('#profileSave');

  let pickedFile = null;
  let objectUrl = '';
  let prompted = false;

  function setStatus(text, type) {
    if (!statusEl) return;
    statusEl.textContent = text || '';
    statusEl.className = 'modal-status' + (type ? ` is-${type}` : '');
  }

  function paintAvatar(url) {
    if (!preview) return;
    preview.innerHTML = '';
    if (url) {
      const img = document.createElement('img');
      img.src = url;
      img.alt = '';
      preview.appendChild(img);
    } else {
      const span = document.createElement('span');
      span.textContent = (nickInput.value || '天').slice(0, 1);
      preview.appendChild(span);
    }
  }

  function open() {
    if (!state.user) { Auth.open({ reason: '先登录再设置头像和昵称。' }); return; }
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setStatus('');
    paintAvatar(state.avatarUrl);
    setTimeout(() => nickInput.focus(), 120);
  }

  function close() {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    if (objectUrl) { URL.revokeObjectURL(objectUrl); objectUrl = ''; }
    pickedFile = null;
  }

  async function load() {
    if (!cloud || !state.user) return;
    const { data, error } = await cloud.database
      .from('club_profiles')
      .select('nickname, avatar_path')
      .eq('owner_id', state.user.id)
      .maybeSingle();
    if (error) {
      console.warn('读取资料失败', error.code || error.message);
      return;
    }
    state.profile = {
      nickname: (data && data.nickname) || '',
      avatar_path: (data && data.avatar_path) || ''
    };
    if (nickInput) nickInput.value = state.profile.nickname;
    if (state.profile.avatar_path) await refreshAvatarUrl();
    Auth.rerender();
    /* 第一次登录没有资料，提示一下设头像昵称 */
    if (!data && !prompted) {
      prompted = true;
      setTimeout(() => open(), 320);
    }
  }

  async function refreshAvatarUrl() {
    if (!state.profile.avatar_path || !cloud) return;
    try {
      const res = await cloud.storage.createSignedUrl(state.profile.avatar_path, 3600);
      const data = res && res.data;
      const url = typeof data === 'string' ? data : (data && (data.signedUrl || data.url));
      if (url) {
        state.avatarUrl = url;
        Auth.rerender();
        if (modal.classList.contains('is-open')) paintAvatar(url);
      }
    } catch (err) {
      console.warn('头像链接获取失败', err && err.message);
    }
  }

  /* 客户端裁成 256×256，避免大图上传 */
  function toSquare256(file) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        const size = Math.min(img.width, img.height);
        const sx = (img.width - size) / 2;
        const sy = (img.height - size) / 2;
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        canvas.getContext('2d').drawImage(img, sx, sy, size, size, 0, 0, 256, 256);
        canvas.toBlob((blob) => {
          URL.revokeObjectURL(url);
          if (blob) resolve(blob);
          else reject(new Error('图片处理失败'));
        }, 'image/jpeg', 0.86);
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('图片读取失败')); };
      img.src = url;
    });
  }

  function onPick(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) { setStatus('图片太大了，换一张 8MB 以内的。'); return; }
    pickedFile = file;
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    paintAvatar(objectUrl);
    setStatus('');
  }

  async function save(event) {
    event.preventDefault();
    if (!state.user) return;

    const nickname = nickInput.value.trim().slice(0, 20);
    if (!nickname) { setStatus('昵称还没填。'); return; }
    if (!cloud) { setStatus('云服务没有加载成功，请刷新页面重试。'); return; }

    saveBtn.disabled = true;
    saveBtn.classList.add('is-loading');
    setStatus('保存中…');

    let avatarPath = state.profile.avatar_path;

    if (pickedFile) {
      try {
        const blob = await toSquare256(pickedFile);
        const path = cloud.storage.sharedPath(state.user.id, `avatars/${Date.now()}.jpg`);
        const up = await cloud.storage.upload(path, blob, { contentType: 'image/jpeg', upsert: false });
        if (up.error) {
          setStatus(up.error.message || '头像上传失败。');
          saveBtn.disabled = false;
          saveBtn.classList.remove('is-loading');
          return;
        }
        /* 必须存上传接口返回的真实路径（uploads/<uid>/xxx.jpg），
           不能用上面拼出来的 <uid>/avatars/xxx.jpg —— 那个会拼成 Supabase 地址，
           而文件其实在服务器磁盘上，结果就是头像裂图。 */
        avatarPath = (up && up.data && up.data.path) || path;
      } catch (err) {
        console.warn('头像处理失败', err && err.message);
        setStatus('头像处理失败，换一张图片试试。');
        saveBtn.disabled = false;
        saveBtn.classList.remove('is-loading');
        return;
      }
    }

    const payload = { nickname, avatar_path: avatarPath, updated_at: new Date().toISOString() };
    let saved = false;

    /* 先试 update（老用户）；没有行再 upsert（新用户）。
       注意：insert 必须带上 owner_id，否则 RLS 的 with_check 会判失败
       ——「new row violates row-level security policy」就是这么来的。 */
    const upd = await cloud.database
      .from('club_profiles')
      .update(payload)
      .eq('owner_id', state.user.id)
      .select('nickname');

    if (upd && upd.error) {
      setStatus(upd.error.message || '保存失败。');
    } else if (Array.isArray(upd && upd.data) && upd.data.length) {
      saved = true;
    } else {
      const row = Object.assign({ owner_id: state.user.id }, payload);
      const ins = await cloud.database
        .from('club_profiles')
        .upsert(row, { onConflict: 'owner_id' })
        .select('nickname');
      if (ins && ins.error) setStatus(ins.error.message || '保存失败。');
      else saved = true;
    }

    saveBtn.disabled = false;
    saveBtn.classList.remove('is-loading');

    if (!saved) return;

    state.profile = { nickname, avatar_path: avatarPath };
    pickedFile = null;
    if (avatarPath) await refreshAvatarUrl();
    Auth.rerender();
    setStatus('已保存。以后想改，点导航栏头像 →「我的」→「我的信息」。', 'ok');
    setTimeout(close, 1400);
  }

  function init() {
    if (!modal) return;
    $$('[data-close-profile]').forEach((el) => el.addEventListener('click', close));
    pickBtn.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', onPick);
    form.addEventListener('submit', save);
    nickInput.addEventListener('input', () => {
      if (!state.avatarUrl && !objectUrl) paintAvatar('');
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('is-open')) close();
    });
  }

  return { init, open, close, load };
})();

/* =========================================================
   8. 管理员与审核队列
   ========================================================= */
const Admin = (function () {
  const reviewBtn = $('#reviewBtn');
  const adminBtn = $('#adminBtn');
  const countEl = $('#reviewCount');
  const modal = $('#reviewModal');
  const body = $('#reviewBody');
  const statusEl = $('#reviewStatus');
  const refreshBtn = $('#reviewRefresh');

  let isAdmin = false;
  let isOwner = false;

  function setStatus(text, type) {
    if (!statusEl) return;
    statusEl.textContent = text || '';
    statusEl.className = 'editor-status' + (type ? ` is-${type}` : '');
  }

  function leftText(createdAt) {
    const deadline = new Date(createdAt).getTime() + 24 * 3600 * 1000;
    const ms = deadline - Date.now();
    if (ms <= 0) return '已到 24 小时，等下次打开页面自动通过';
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    return h > 0 ? `还剩 ${h} 小时 ${m} 分自动通过` : `还剩 ${m} 分钟自动通过`;
  }

  async function claim() {
    if (!cloud || !state.user) {
      isAdmin = false;
      isOwner = false;
      reviewBtn && reviewBtn.classList.add('is-hidden');
      adminBtn && adminBtn.classList.add('is-hidden');
      return false;
    }
    const { data, error } = await cloud.database.rpc('claim_admin');
    if (error) {
      console.warn('管理员校验失败', error.code || error.message);
      isAdmin = false;
      isOwner = false;
    } else {
      /* claim_admin 返回 { isAdmin, isOwner }（jsonb 对象），也可能是裸布尔 */
      isAdmin = (data === true) || Boolean(data && data.isAdmin === true);
      isOwner = Boolean(data && data.isOwner === true);
    }
    if (reviewBtn) reviewBtn.classList.toggle('is-hidden', !isAdmin);
    /* 后台账号信息只有主号能看，其他管理员只给审核 */
    if (adminBtn) adminBtn.classList.toggle('is-hidden', !isOwner);
    if (isAdmin) refreshBadge();
    return isAdmin;
  }

  async function refreshBadge() {
    if (!isAdmin || !cloud) return;
    let n = 0;
    try {
      const [a, b, c, d] = await Promise.all([
        cloud.database.from('club_entries').select('id').eq('status', 'pending'),
        cloud.database.from('club_posts').select('id').eq('status', 'pending'),
        cloud.database.from('club_replies').select('id').eq('status', 'pending'),
        cloud.database.from('club_posts').select('id').or('request_pin.eq.true,request_feature.eq.true')
      ]);
      n = [a, b, c, d].reduce((sum, r) => sum + (((r || {}).data) || []).length, 0);
    } catch (e) { n = 0; }
    if (countEl) {
      countEl.textContent = String(n);
      countEl.classList.toggle('is-hidden', n === 0);
    }
  }

  const KIND_LABEL = {
    era: '合照', silly: '个人照片', docs: '历史文档',
    visual: '社团视觉', identity: '设计形象', travel: '旅行游记', board: '留言'
  };
  function kindName(k, era) {
    const base = KIND_LABEL[k] || k || '未知版块';
    return era ? `${base} · ${era} 届` : base;
  }

  function whenText(ts) {
    try { return new Date(ts).toLocaleString('zh-CN', { hour12: false }); } catch (e) { return ''; }
  }

  function approveBtns(type, id) {
    return `<button class="mini ok" type="button" data-ok="${type}" data-id="${id}">通过</button>
            <button class="mini no" type="button" data-no="${type}" data-id="${id}">拒绝</button>`;
  }

  function itemHTML(it) {
    const id = it.id;
    if (it.type === 'entry') {
      const imgs = (it.images || []).map((p) => (isDocPath(p)
        ? fileCardHTML(p)
        : `<img src="${escapeHTML(publicUrl(p))}" alt="" loading="lazy" />`)).join('');
      return `
      <div class="rev-item">
        <div class="rev-main">
          <b>${escapeHTML(it.author_name || '有人')} 投稿到「${escapeHTML(kindName(it.kind, it.era))}」</b>
          <div class="rev-meta">${escapeHTML(whenText(it.created_at))}</div>
          <div class="rev-summary">
            <b class="rev-t">${escapeHTML(it.title || '无标题')}</b>
            ${escapeHTML((it.body || '').slice(0, 260))}
            ${imgs ? `<div class="rev-imgs">${imgs}</div>` : ''}
          </div>
        </div>
        <div class="rev-actions">${approveBtns('entry', id)}</div>
      </div>`;
    }

    if (it.type === 'post') {
      return `
      <div class="rev-item">
        <div class="rev-main">
          <b>${escapeHTML(it.author_name || '有人')} 发了一个新帖</b>
          <div class="rev-meta">${escapeHTML(whenText(it.created_at))}</div>
          <div class="rev-summary">
            <b class="rev-t">${escapeHTML(it.title || '无标题')}</b>
            ${escapeHTML((it.body || '').slice(0, 260))}
          </div>
        </div>
        <div class="rev-actions">${approveBtns('post', id)}</div>
      </div>`;
    }

    if (it.type === 'reply') {
      return `
      <div class="rev-item">
        <div class="rev-main">
          <b>${escapeHTML(it.author_name || '有人')} 回了帖</b>
          <div class="rev-meta">${escapeHTML(whenText(it.created_at))}</div>
          <div class="rev-summary">${escapeHTML((it.body || '').slice(0, 300))}</div>
        </div>
        <div class="rev-actions">${approveBtns('reply', id)}</div>
      </div>`;
    }

    /* 置顶 / 精华 申请 */
    const wants = [];
    if (it.request_pin) wants.push('置顶');
    if (it.request_feature) wants.push('精华');
    return `
      <div class="rev-item">
        <div class="rev-main">
          <b>${escapeHTML(it.author_name || '有人')} 申请「${escapeHTML(wants.join(' + '))}」</b>
          <div class="rev-meta">${escapeHTML(whenText(it.created_at))}</div>
          <div class="rev-summary"><b class="rev-t">${escapeHTML(it.title || '')}</b></div>
        </div>
        <div class="rev-actions">
          <button class="mini ok" type="button" data-ok="flag" data-id="${id}"
                  data-pin="${it.request_pin ? '1' : '0'}" data-best="${it.request_feature ? '1' : '0'}">同意</button>
          <button class="mini no" type="button" data-no="flag" data-id="${id}">驳回</button>
        </div>
      </div>`;
  }

  function renderList(items) {
    if (!body) return;
    if (!items.length) {
      body.innerHTML = '<p class="rev-empty">现在没有待审核的内容。别人投稿、发帖之后会出现在这里。</p>';
      return;
    }
    body.innerHTML = items.map(itemHTML).join('');
  }

  async function loadList() {
    if (!cloud) return;
    setStatus('读取中…');
    let rows = [];
    try {
      const [entries, posts, replies, flags] = await Promise.all([
        cloud.database.from('club_entries')
          .select('id, kind, era, title, body, images, author_name, owner_id, created_at')
          .eq('status', 'pending').order('created_at', { ascending: true }),
        cloud.database.from('club_posts')
          .select('id, title, body, author_name, created_at')
          .eq('status', 'pending').order('created_at', { ascending: true }),
        cloud.database.from('club_replies')
          .select('id, post_id, body, author_name, created_at')
          .eq('status', 'pending').order('created_at', { ascending: true }),
        cloud.database.from('club_posts')
          .select('id, title, author_name, created_at, request_pin, request_feature')
          .or('request_pin.eq.true,request_feature.eq.true')
      ]);

      ((entries || {}).data || []).forEach((r) => rows.push(Object.assign({ type: 'entry' }, r)));
      ((posts || {}).data || []).forEach((r) => rows.push(Object.assign({ type: 'post' }, r)));
      ((replies || {}).data || []).forEach((r) => rows.push(Object.assign({ type: 'reply' }, r)));
      ((flags || {}).data || []).forEach((r) => rows.push(Object.assign({ type: 'flag' }, r)));
    } catch (err) {
      setStatus('读取失败，请稍后重试。', 'err');
      console.warn('读取审核队列失败', err && err.message);
      return;
    }

    rows.sort((a, b) => new Date(a.created_at || 0) - new Date(b.created_at || 0));
    renderList(rows);
    setStatus('');
    refreshBadge();
  }

  async function approve(id, btn, type, extra) {
    btn.disabled = true;
    setStatus('正在通过…');

    let error = null;

    if (type === 'entry') {
      const r = await cloud.database.from('club_entries')
        .update({ status: 'approved', reviewed_at: new Date().toISOString(), reviewed_by: state.user.id })
        .eq('id', Number(id));
      error = r.error;
    } else if (type === 'post' || type === 'reply') {
      const table = type === 'post' ? 'club_posts' : 'club_replies';
      const r = await cloud.database.from(table)
        .update({ status: 'approved' })
        .eq('id', Number(id));
      error = r.error;
    } else if (type === 'flag') {
      const patch = { request_pin: false, request_feature: false };
      if (extra && extra.pin) patch.is_pinned = true;
      if (extra && extra.best) patch.is_featured = true;
      const r = await cloud.database.from('club_posts').update(patch).eq('id', Number(id));
      error = r.error;
    }

    if (error) {
      btn.disabled = false;
      setStatus(`操作失败：${error.message || error.code || '请重试'}`, 'err');
      return;
    }

    setStatus('已通过。', 'ok');
    await loadList();
    if (type === 'entry') await Entries.reload();
    if (type === 'post' || type === 'reply' || type === 'flag') {
      document.dispatchEvent(new CustomEvent('club:posts'));
    }
    if (type === 'flag') await loadYears();
  }

  async function reject(id, btn, type) {
    btn.disabled = true;
    setStatus('正在处理…');
    let error = null;

    if (type === 'entry') {
      const r = await cloud.database.from('club_entries')
        .update({ status: 'rejected', reviewed_at: new Date().toISOString(), reviewed_by: state.user.id })
        .eq('id', Number(id));
      error = r.error;
    } else if (type === 'post' || type === 'reply') {
      const table = type === 'post' ? 'club_posts' : 'club_replies';
      const r = await cloud.database.from(table)
        .update({ status: 'rejected' })
        .eq('id', Number(id));
      error = r.error;
    } else if (type === 'flag') {
      const r = await cloud.database.from('club_posts')
        .update({ request_pin: false, request_feature: false })
        .eq('id', Number(id));
      error = r.error;
    }

    if (error) {
      btn.disabled = false;
      setStatus(`操作失败：${error.message || error.code || '请重试'}`, 'err');
      return;
    }
    setStatus('已拒绝。', 'ok');
    await loadList();
  }

  function open() {
    if (!isAdmin) return;
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    loadList();
  }

  function close() {
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
  }

  function init() {
    if (!modal) return;
    if (reviewBtn) reviewBtn.addEventListener('click', open);
    if (refreshBtn) refreshBtn.addEventListener('click', loadList);
    $$('[data-close-review]').forEach((el) => el.addEventListener('click', close));
    body.addEventListener('click', (e) => {
      const ok = e.target.closest('[data-ok]');
      if (ok) {
        approve(ok.dataset.id, ok, ok.dataset.ok, {
          pin: ok.dataset.pin === '1',
          best: ok.dataset.best === '1'
        });
        return;
      }
      const no = e.target.closest('[data-no]');
      if (no) reject(no.dataset.id, no, no.dataset.no);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('is-open')) close();
    });
  }

  function onSignOut() {
    isAdmin = false;
    isOwner = false;
    if (reviewBtn) reviewBtn.classList.add('is-hidden');
    if (adminBtn) adminBtn.classList.add('is-hidden');
    close();
  }

  return { init, claim, refreshBadge, open, close, onSignOut, isAdmin: () => isAdmin, isOwner: () => isOwner };
})();

/* =========================================================
   10. 海报条拖动 + 自绘左右滑条
   （系统滚动条在「叠加式滚动条」的浏览器里平时是隐形的，
     所以这里自己画一条，保证任何浏览器都看得见）
   ========================================================= */
(function stripDrag() {
  const strip = $('#artStrip');
  if (!strip) return;
  let down = false;
  let startX = 0;
  let startLeft = 0;
  let moved = false;

  strip.addEventListener('pointerdown', (e) => {
    down = true;
    moved = false;
    startX = e.clientX;
    startLeft = strip.scrollLeft;
    strip.classList.add('is-dragging');
    strip.setPointerCapture && strip.setPointerCapture(e.pointerId);
  });
  strip.addEventListener('pointermove', (e) => {
    if (!down) return;
    const dx = e.clientX - startX;
    if (Math.abs(dx) > 4) moved = true;
    strip.scrollLeft = startLeft - dx;
  });
  const stop = () => { down = false; strip.classList.remove('is-dragging'); };
  strip.addEventListener('pointerup', stop);
  strip.addEventListener('pointercancel', stop);
  strip.addEventListener('pointerleave', stop);
  strip.addEventListener('click', (e) => {
    if (moved) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  /* ---- 自绘滑条 ---- */
  const bar = document.createElement('div');
  bar.className = 'strip-scroll';
  bar.innerHTML = `
    <button class="strip-nav strip-nav--l" type="button" aria-label="往左看">‹</button>
    <div class="strip-track" role="scrollbar" aria-controls="artStrip" aria-orientation="horizontal">
      <span class="strip-thumb"></span>
    </div>
    <button class="strip-nav strip-nav--r" type="button" aria-label="往右看">›</button>`;
  strip.parentNode.insertBefore(bar, strip.nextSibling);

  const track = bar.querySelector('.strip-track');
  const thumb = bar.querySelector('.strip-thumb');
  const btnL = bar.querySelector('.strip-nav--l');
  const btnR = bar.querySelector('.strip-nav--r');

  function maxScroll() { return Math.max(0, strip.scrollWidth - strip.clientWidth); }

  function sync() {
    const max = maxScroll();
    if (max <= 4) { bar.classList.add('is-hidden'); return; }
    bar.classList.remove('is-hidden');
    const railW = track.clientWidth;
    const ratio = strip.clientWidth / strip.scrollWidth;
    const tw = Math.max(44, Math.round(railW * ratio));
    thumb.style.width = `${tw}px`;
    const free = Math.max(1, railW - tw);
    thumb.style.transform = `translateX(${(strip.scrollLeft / max) * free}px)`;
    btnL.disabled = strip.scrollLeft <= 2;
    btnR.disabled = strip.scrollLeft >= max - 2;
  }

  strip.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  window.addEventListener('load', sync);
  if (window.MutationObserver) {
    new MutationObserver(() => setTimeout(sync, 30)).observe(strip, { childList: true, subtree: true });
  }
  strip.addEventListener('load', sync, true); /* 图load完宽度会变 */
  /* 图是懒加载 / 从缓存来的，宽度会变好几次，前 8 秒隔一会儿对一次 */
  let tick = 0;
  const timer = setInterval(() => {
    sync();
    if (++tick > 32) clearInterval(timer);
  }, 250);
  setTimeout(sync, 60);

  /* 翻到这一屏的时候也重新量一次（图片常常是滚到了才加载） */
  const deckEl = document.getElementById('deck');
  if (deckEl) {
    let raf = 0;
    deckEl.addEventListener('scroll', () => {
      if (raf) return;
      raf = requestAnimationFrame(() => { raf = 0; sync(); });
    }, { passive: true });
  }
  if (window.IntersectionObserver) {
    new IntersectionObserver((rows) => {
      if (rows.some((r) => r.isIntersecting)) sync();
    }, { threshold: 0.05 }).observe(strip);
  }

  /* 拖 thumb */
  let grabX = 0;
  let grabLeft = 0;
  let dragging = false;
  let grabbed = false;
  thumb.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    dragging = true;
    grabbed = true;
    grabX = e.clientX;
    grabLeft = strip.scrollLeft;
    bar.classList.add('is-grab');
    thumb.setPointerCapture && thumb.setPointerCapture(e.pointerId);
  });
  thumb.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const railW = track.clientWidth;
    const free = Math.max(1, railW - thumb.offsetWidth);
    const dx = e.clientX - grabX;
    strip.scrollLeft = grabLeft + (dx / free) * maxScroll();
  });
  const endDrag = () => { dragging = false; bar.classList.remove('is-grab'); setTimeout(() => { grabbed = false; }, 0); };
  thumb.addEventListener('pointerup', endDrag);
  thumb.addEventListener('pointercancel', endDrag);

  /* 点轨道跳转 */
  track.addEventListener('pointerdown', (e) => {
    if (e.target === thumb || grabbed) return;
    const rect = track.getBoundingClientRect();
    const p = (e.clientX - rect.left - thumb.offsetWidth / 2) / Math.max(1, rect.width - thumb.offsetWidth);
    strip.scrollTo({ left: Math.min(1, Math.max(0, p)) * maxScroll(), behavior: 'smooth' });
  });

  /* 左右箭头 */
  const step = () => Math.max(240, strip.clientWidth * 0.8);
  btnL.addEventListener('click', () => strip.scrollBy({ left: -step(), behavior: 'smooth' }));
  btnR.addEventListener('click', () => strip.scrollBy({ left: step(), behavior: 'smooth' }));

  /* 键盘 */
  bar.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    strip.scrollBy({ left: e.key === 'ArrowLeft' ? -step() : step(), behavior: 'smooth' });
  });
})();

/* =========================================================
   11. 留言
   ========================================================= */
(function guestbook() {
  const form = $('#noteForm');
  if (!form) return;
  const btn = $('#noteBtn');
  const status = $('#noteStatus');
  const fields = {
    name: form.elements.name,
    contact: form.elements.contact,
    message: form.elements.message
  };

  function setStatus(text, type) {
    status.textContent = text;
    status.className = 'form-status' + (type ? ` is-${type}` : '');
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (btn.disabled) return;

    const name = state.profile.nickname || fields.name.value.trim();
    const message = fields.message.value.trim();
    Object.values(fields).forEach((f) => f.closest('.field').classList.remove('has-error'));

    if (!name) {
      fields.name.closest('.field').classList.add('has-error');
      setStatus('写个名字吧。', 'err');
      fields.name.focus();
      return;
    }
    if (!message) {
      fields.message.closest('.field').classList.add('has-error');
      setStatus('留言还是空的。', 'err');
      fields.message.focus();
      return;
    }
    if (!cloud) { setStatus('云服务没有加载成功，请检查网络后刷新页面。', 'err'); return; }

    btn.disabled = true;
    btn.classList.add('is-loading');
    btn.querySelector('.btn-text').textContent = '提交中';
    setStatus('');

    const { error } = await cloud.database.from('contact_messages').insert({
      owner_id: (state.user && state.user.id) || null,
      name: name.slice(0, 40),
      contact: fields.contact.value.trim().slice(0, 80) || null,
      message: message.slice(0, 1200)
    });

    btn.disabled = false;
    btn.classList.remove('is-loading');
    btn.querySelector('.btn-text').textContent = '提交留言';

    if (error) {
      console.warn('留言提交失败', error.code);
      setStatus('提交失败，请稍后再试。', 'err');
      return;
    }
    form.reset();
    setStatus('收到了，谢谢。', 'ok');
  });
})();

/* =========================================================
   11. 投稿条目（club_entries）—— 标题 + 文字 + 图片，全部要审核
   ========================================================= */
function publicUrl(path) {
  if (!path) return '';
  if (cloud && cloud.storage && typeof cloud.storage.publicUrl === 'function') return cloud.storage.publicUrl(path);
  return String(path);
}

/* ---------- 文档类附件：pdf / word / excel / ppt / zip / txt ----------
   上传时服务端存成「时间戳-随机_原文件名.ext」，显示时把前缀去掉。 */
const DOC_EXT_RE = /\.(pdf|docx?|xlsx?|pptx?|zip|txt)$/i;
function isDocPath(p) { return DOC_EXT_RE.test(String(p || '')); }
function isDocFile(f) { return DOC_EXT_RE.test(String((f && f.name) || '')); }
function fileNameOf(p) {
  const base = String(p || '').split('/').pop() || '文件';
  const i = base.indexOf('_');
  return i > 0 ? base.slice(i + 1) : base;
}
function fileCardHTML(p) {
  const u = escapeHTML(publicUrl(p));
  const name = fileNameOf(p);
  const ext = (DOC_EXT_RE.exec(name) || ['', '文件'])[1].toUpperCase();
  return `<a class="entry-file" href="${u}" download target="_blank" rel="noopener">
      <span class="entry-file__ext">${escapeHTML(ext)}</span>
      <span class="entry-file__name">${escapeHTML(name)}</span>
      <span class="entry-file__dl">下载</span>
    </a>`;
}

function dateText(ts) {
  try { return new Date(ts).toLocaleDateString('zh-CN'); } catch (e) { return ''; }
}

const Entries = (function () {
  const KIND_LABEL = {
    era: '合照', silly: '个人照片', docs: '历史文档',
    visual: '社团视觉', identity: '设计形象', travel: '旅行游记', board: '留言'
  };
  const MAX = 9;

  const modal = $('#contribModal');
  const form = $('#contribForm');
  const titleInput = $('#c-title');
  const bodyInput = $('#c-body');
  const fileInput = $('#cFiles');
  const pickBtn = $('#cPick');
  const prev = $('#cPrev');
  const statusEl = $('#c-status');
  const submitBtn = $('#cSubmit');
  const subEl = $('#contribSub');
  const titleEl = $('#contribTitle');

  let cache = [];
  let loaded = false;
  let ctx = { kind: 'era', era: '' };
  let picked = [];

  function setStatus(text, type) {
    if (!statusEl) return;
    statusEl.textContent = text || '';
    statusEl.className = 'modal-status' + (type ? ` is-${type}` : '');
  }

  function labelOf(kind) { return KIND_LABEL[kind] || '内容'; }

  function countFor(kind, era) {
    return cache.filter((e) => e.kind === kind && (!era || String(e.era || '') === String(era))).length;
  }

  function cardHTML(e) {
    const imgs = (e.images || []).map((p) => {
      if (isDocPath(p)) return fileCardHTML(p);
      const u = escapeHTML(publicUrl(p));
      return `<figure data-full="${u}"><img src="${u}" alt="" loading="lazy" /></figure>`;
    }).join('');
    const mine = Boolean(state.user && e.owner_id && e.owner_id === state.user.id);
    const boss = (typeof Admin !== 'undefined' && Admin && typeof Admin.isOwner === 'function') && Admin.isOwner();
    const count = (e.images || []).length;
    const docCount = (e.images || []).filter(isDocPath).length;
    /* 作者本人能给自己加图；站长所有板块都能加 */
    const canAdd = (mine || boss) && count < 40;
    const addTile = canAdd
      ? `<button class="entry-addimg" type="button" data-addimg="${e.id}" data-title="${escapeHTML(e.title || '无标题')}">
           <span>＋</span><em>${mine ? '继续加图' : '站长加图'}</em>
         </button>`
      : '';
    return `<article class="entry-card">
        <h3>${escapeHTML(e.title || '无标题')}</h3>
        ${e.body ? `<p>${escapeHTML(e.body)}</p>` : ''}
        ${imgs || addTile ? `<div class="entry-imgs">${imgs}${addTile}</div>` : ''}
        <span class="entry-meta">${escapeHTML(e.author_name || '社内同学')} · ${escapeHTML(dateText(e.created_at))}
          ${count ? `<i class="entry-count">${count} ${docCount ? '个文件' : '张'}</i>` : ''}${
          mine ? ` <button class="entry-del" type="button" data-takedown-entry="${e.id}"
            data-title="${escapeHTML(e.title || '无标题')}">申请删除</button>` : ''
        }</span>
      </article>`;
  }

  /* 自己的投稿 → 申请删除（走站长审核） */
  document.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-takedown-entry]');
    if (!btn) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (!window.Social) return;
    Social.openTakedown({
      kind: 'entry',
      key: btn.dataset.takedownEntry,
      title: btn.dataset.title || '我的投稿',
      thumb: '',
      href: location.pathname.split('/').pop()
    }, 'delete');
  });

  /* ---------- 继续加图：作者给自己加，站长所有板块都能加 ---------- */
  let addInput = null;
  function addInputEl() {
    if (addInput) return addInput;
    addInput = document.createElement('input');
    addInput.type = 'file';
    addInput.accept = 'image/*';
    addInput.multiple = true;
    addInput.style.display = 'none';
    document.body.appendChild(addInput);
    return addInput;
  }

  document.addEventListener('click', (ev) => {
    const btn = ev.target.closest('[data-addimg]');
    if (!btn) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (!state.user) { Auth.open({ reason: '加图要先登录。' }); return; }
    if (!cloud) { alert('云服务没加载好，刷新一次再试。'); return; }
    const input = addInputEl();
    input.value = '';
    input.onchange = () => addImages(Number(btn.dataset.addimg), input.files, btn);
    input.click();
  });

  async function addImages(id, files, btn) {
    const list = Array.prototype.slice.call(files || []).slice(0, 20);
    if (!list.length) return;
    const old = btn.innerHTML;
    const tip = btn.dataset.title || '这条投稿';
    btn.disabled = true;
    const paths = [];
    try {
      for (let i = 0; i < list.length; i += 1) {
        btn.innerHTML = `<span>${i + 1}/${list.length}</span><em>压缩上传</em>`;
        const blob = await window.ClubImage.shrink(list[i]);
        const path = cloud.storage.sharedPath(state.user.id, `entries/${Date.now()}-${i}.jpg`);
        const up = await cloud.storage.upload(path, blob, { contentType: 'image/jpeg' });
        if (up && up.error) throw up.error;
        paths.push((up && up.data && up.data.path) || path);
      }
      const { data, error } = await cloud.database.rpc('club_entry_add_images', { p_id: id, p_images: paths });
      if (error) throw error;
      const st = data && data.status;
      btn.innerHTML = '<span>✓</span><em>已加上</em>';
      setTimeout(() => {
        load(true);
        if (st && st !== 'approved') {
          alert(`《${tip}》加好了，${paths.length} 张图已提交，站长通过后会重新显示。`);
        }
      }, 500);
    } catch (e) {
      btn.disabled = false;
      btn.innerHTML = old;
      const msg = (e && (e.message || e.code)) || '稍后再试';
      alert(/只能给自己/.test(msg) ? '这条不是你投的，加不了图。' : '加图失败：' + msg);
    }
  }

  /* 站长身份是异步确认的，确认完再重画一次，加图入口才会出现 */
  document.addEventListener('club:session', () => {
    setTimeout(() => { if (loaded) renderHosts(); }, 900);
  });

  function renderHosts() {
    $$('[data-entries]').forEach((host) => {
      const kind = host.dataset.entries;
      const era = host.dataset.entriesEra || '';
      const list = cache.filter((e) => e.kind === kind && (!era || String(e.era || '') === era));
      host.classList.add('entry-list');
      if (!list.length) {
        host.innerHTML = `<div class="entry-empty">这里还没有投稿。<button class="link-btn" type="button"
            data-contrib="${escapeHTML(kind)}"${era ? ` data-era="${escapeHTML(era)}"` : ''}>＋ 我来补一条</button></div>`;
        return;
      }
      host.innerHTML = list.map(cardHTML).join('');
    });
  }

  async function load(force) {
    if (loaded && !force) { renderHosts(); return; }
    if (!cloud) { loaded = true; renderHosts(); return; }

    /* 先把空状态 / 已有缓存画出来，别让页面空一块 */
    renderHosts();

    try {
      const { data, error } = await cloud.database
        .from('club_entries')
        .select('id, owner_id, kind, era, title, body, images, author_name, created_at')
        .eq('status', 'approved')
        .order('created_at', { ascending: true });
      if (!error) cache = data || [];
    } catch (e) { /* 表还没建好就当作空 */ }

    loaded = true;
    renderHosts();
  }

  async function reload() {
    loaded = false;
    await load(true);
    renderYears();
  }

  /* ---------- 弹窗 ---------- */

  function renderPrev() {
    if (!prev) return;
    prev.innerHTML = picked.map((p, i) => {
      const doc = isDocFile(p.file);
      const thumb = doc
        ? `<span class="up-thumb__doc">${escapeHTML(((DOC_EXT_RE.exec(p.file.name) || ['', '文件'])[1]).toUpperCase())}</span>`
        : `<img src="${p.url}" alt="" />`;
      return `
      <div class="up-thumb${doc ? ' up-thumb--doc' : ''}" title="${escapeHTML(p.file.name)}">
        ${thumb}
        <button type="button" data-rm="${i}" aria-label="移除这个">✕</button>
      </div>`;
    }).join('');
  }

  function open(opts) {
    if (!modal) return;
    const o = opts || {};
    if (!state.user) {
      Auth.open({ reason: '投稿需要先登录，登录后直接就能写。', onSignedIn: () => open(o) });
      return;
    }
    ctx = { kind: o.kind || 'era', era: o.era || '' };
    if (titleEl) titleEl.textContent = `新增一条 · ${labelOf(ctx.kind)}${ctx.era ? ` · ${ctx.era} 届` : ''}`;
    if (subEl) {
      subEl.textContent = '标题、文字解说、图片都可以填。提交后由站长审核，通过后才会显示在页面上。';
    }
    form.reset();
    picked.forEach((p) => URL.revokeObjectURL(p.url));
    picked = [];
    renderPrev();
    setStatus('');
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(() => titleInput && titleInput.focus(), 140);
  }

  function openFromContext() {
    const page = pageName();
    if (page === 'era.html') open({ kind: 'era', era: qs('era') || '20' });
    else if (page === 'photos.html') open({ kind: 'silly', era: qs('era') || '20' });
    else if (page === 'docs.html') open({ kind: 'docs', era: qs('era') || '20' });
    else if (page === 'travel.html') open({ kind: 'travel', era: '' });
    else open({ kind: 'era', era: '' });
  }

  function close() {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    if (!$$('.modal.is-open').length) document.body.style.overflow = '';
  }

  function onPick(e) {
    const files = Array.from(e.target.files || []);
    files.forEach((f) => {
      if (picked.length >= MAX) return;
      if (f.size > 12 * 1024 * 1024) { setStatus('单个文件不要超过 12MB。'); return; }
      const doc = isDocFile(f);
      if (!doc && !/^image\//.test(f.type || '')) {
        setStatus('只收图片，和 pdf / word / excel / ppt / zip / txt。');
        return;
      }
      picked.push({ file: f, url: doc ? '' : URL.createObjectURL(f) });
    });
    e.target.value = '';
    renderPrev();
    setStatus('');
  }

  /* 压缩统一走 ClubImage：1600px 长边 + 0.75 起步，超 800KB 自动降质 */
  function shrink(file) {
    return window.ClubImage.shrink(file);
  }

  async function submit(event) {
    event.preventDefault();
    const title = titleInput ? titleInput.value.trim() : '';
    const body = bodyInput ? bodyInput.value.trim() : '';

    if (!title) { setStatus('标题还没写。'); if (titleInput) titleInput.focus(); return; }
    if (!state.user) { Auth.open({ reason: '投稿需要先登录。' }); return; }
    if (!cloud) { setStatus('云服务没有加载成功，刷新页面再试。'); return; }

    submitBtn.disabled = true;
    submitBtn.classList.add('is-loading');
    setStatus(picked.length ? `正在上传（0/${picked.length}）…` : '提交中…');

    const paths = [];
    try {
      for (let i = 0; i < picked.length; i += 1) {
        const f = picked[i].file;
        const doc = isDocFile(f);
        setStatus(`正在上传${doc ? '文档' : '图片'}（${i + 1}/${picked.length}）…`);
        const ext = doc ? (DOC_EXT_RE.exec(f.name) || ['.bin'])[0].toLowerCase() : '.jpg';
        const path = cloud.storage.sharedPath(state.user.id, `entries/${Date.now()}-${i}${ext}`);
        /* 文档按原件传，不做压缩；图片走 ClubImage 压到 1600px */
        const payload = doc ? f : await shrink(f);
        const up = await cloud.storage.upload(path, payload, {
          contentType: doc ? (f.type || 'application/octet-stream') : 'image/jpeg'
        });
        if (up && up.error) throw up.error;
        paths.push((up && up.data && up.data.path) || path);
      }
    } catch (err) {
      submitBtn.disabled = false;
      submitBtn.classList.remove('is-loading');
      setStatus(`上传失败：${(err && (err.message || err.code)) || '稍后再试'}`, 'err');
      return;
    }

    const { error } = await cloud.database.from('club_entries').insert({
      kind: ctx.kind,
      era: ctx.era || null,
      title: title.slice(0, 60),
      body: body.slice(0, 1200),
      images: paths,
      owner_id: state.user.id,
      author_name: (state.profile && state.profile.nickname)
        || String(state.user.email || '').split('@')[0]
        || '社内同学',
      status: 'pending'
    });

    submitBtn.disabled = false;
    submitBtn.classList.remove('is-loading');

    if (error) {
      setStatus(`提交失败：${error.message || error.code || '请稍后再试'}`, 'err');
      return;
    }

    setStatus('已提交，站长通过后就会显示在这里。', 'ok');
    picked.forEach((p) => URL.revokeObjectURL(p.url));
    picked = [];
    renderPrev();
    setTimeout(close, 1600);
  }

  function init() {
    if (!modal) return;
    $$('[data-close-contrib]').forEach((el) => el.addEventListener('click', close));
    if (form) form.addEventListener('submit', submit);
    if (pickBtn && fileInput) {
      pickBtn.addEventListener('click', () => fileInput.click());
      fileInput.addEventListener('change', onPick);
    }
    if (prev) {
      prev.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-rm]');
        if (!btn) return;
        const i = Number(btn.dataset.rm);
        if (picked[i]) URL.revokeObjectURL(picked[i].url);
        picked.splice(i, 1);
        renderPrev();
      });
    }
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('is-open')) close();
    });
  }

  return { init, open, openFromContext, close, load, reload, renderHosts, countFor };
})();

/* =========================================================
   11. 建议（不需要登录）
   ========================================================= */
const Suggest = (function () {
  const modal = $('#suggestModal');
  const form = $('#suggestForm');
  const subjectInput = $('#g-subject');
  const nameInput = $('#g-name');
  const contactInput = $('#g-contact');
  const messageInput = $('#g-message');
  const statusEl = $('#suggestStatus');
  const submitBtn = $('#suggestSubmit');
  const fab = $('#suggestFab');

  function setStatus(text, type) {
    if (!statusEl) return;
    statusEl.textContent = text || '';
    statusEl.className = 'modal-status' + (type ? ` is-${type}` : '');
  }

  function open(subject) {
    if (!modal) return;
    subjectInput.value = subject || '';
    if (!nameInput.value) nameInput.value = state.profile.nickname || '';
    setStatus('');
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    setTimeout(() => (subject ? messageInput : subjectInput).focus(), 160);
  }

  function close() {
    if (!modal) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    if (!$$('.modal.is-open').length) document.body.style.overflow = '';
  }

  async function submit(event) {
    event.preventDefault();
    const body = messageInput.value.trim();
    if (!body) { setStatus('建议内容还是空的。'); messageInput.focus(); return; }
    if (!cloud) { setStatus('云服务没有加载成功，请检查网络后刷新页面。'); return; }

    submitBtn.disabled = true;
    submitBtn.classList.add('is-loading');
    setStatus('提交中…');

    const tag = subjectInput.value.trim();
    const who = (state.profile.nickname || nameInput.value.trim() || '匿名').slice(0, 40);
    const text = `${tag ? `【建议·${tag}】` : '【建议】'}${body}`.slice(0, 1200);

    const { error } = await cloud.database.from('contact_messages').insert({
      owner_id: (state.user && state.user.id) || null,
      name: who,
      contact: contactInput.value.trim().slice(0, 80) || null,
      message: text
    });

    submitBtn.disabled = false;
    submitBtn.classList.remove('is-loading');

    if (error) {
      setStatus('提交失败，请稍后再试。');
      return;
    }

    form.reset();
    setStatus('收到了，谢谢。', 'ok');
    setTimeout(close, 1100);
  }

  function init() {
    if (!modal) return;
    $$('[data-close-suggest]').forEach((el) => el.addEventListener('click', close));
    form.addEventListener('submit', submit);
    if (fab) fab.addEventListener('click', () => open(''));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.classList.contains('is-open')) close();
    });
  }

  return { init, open, close };
})();

/* 版块上的「投稿 / 提建议」按钮 */
(function sectionEdits() {
  document.addEventListener('click', (e) => {
    const tip = e.target.closest('[data-tip]');
    if (tip) {
      e.preventDefault();
      Tip.show(tip.dataset.tip);
      return;
    }
    const contrib = e.target.closest('[data-contrib]');
    if (contrib) {
      Entries.open({ kind: contrib.dataset.contrib, era: contrib.dataset.era || '' });
      return;
    }
    const btn = e.target.closest('[data-edit]');
    if (!btn) return;
    Suggest.open(btn.dataset.subject || '');
  });
})();

/* 一句纯文字的提示：不弹表单，只说清楚该去哪儿 */
const Tip = (function () {
  let box = null;
  let textEl = null;
  let hideTimer = 0;

  function build() {
    if (box) return;
    box = document.createElement('div');
    box.className = 'tip-pop';
    box.id = 'tipPop';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-live', 'polite');
    box.innerHTML = `
      <div class="tip-card">
        <p class="tip-text"></p>
        <button class="tip-ok" type="button">知道了</button>
      </div>`;
    document.body.appendChild(box);
    textEl = box.querySelector('.tip-text');
    box.querySelector('.tip-ok').addEventListener('click', hide);
    box.addEventListener('click', (e) => { if (e.target === box) hide(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && box.classList.contains('is-on')) hide();
    });
  }

  function show(text) {
    build();
    textEl.textContent = text || '';
    box.classList.add('is-on');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, 6000);
  }

  function hide() {
    if (!box) return;
    clearTimeout(hideTimer);
    box.classList.remove('is-on');
  }

  return { show, hide };
})();
window.Tip = Tip;

/* =========================================================
   11. 开场介绍：只弹一次；出现后强制停留 5 秒才能关
   ========================================================= */
(function intro() {
  const modal = $('#introModal');
  const okBtn = $('#introOk');
  if (!modal || !okBtn) return;

  const SEEN_KEY = 'club_intro_seen_v1';
  const HOLD = 5;

  let seen = false;
  try { seen = localStorage.getItem(SEEN_KEY) === '1'; } catch (e) { /* 隐私模式先不管 */ }
  if (seen) { modal.remove(); return; }

  function dismiss() {
    if (okBtn.disabled) return;
    modal.classList.remove('is-open');
    modal.setAttribute('aria-hidden', 'true');
    const stillOpen = $$('.modal.is-open').length > 0;
    if (!stillOpen) document.body.style.overflow = '';
    setTimeout(() => modal.remove(), 420);
    /* 开场说完了，再问一句要不要放背景音乐 */
    setTimeout(() => {
      if (window.BGM && typeof window.BGM.promptAsk === 'function') window.BGM.promptAsk();
    }, 360);
  }

  okBtn.disabled = true;
  okBtn.classList.add('is-wait');
  okBtn.textContent = `确定（${HOLD}）`;
  okBtn.addEventListener('click', dismiss);

  setTimeout(() => {
    modal.classList.add('is-open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';

    /* 露过一次就记下来，之后不再打扰 */
    try { localStorage.setItem(SEEN_KEY, '1'); } catch (e) { /* 存不了就每次都弹 */ }

    let left = HOLD;
    const timer = setInterval(() => {
      left -= 1;
      if (left > 0) { okBtn.textContent = `确定（${left}）`; return; }
      clearInterval(timer);
      okBtn.disabled = false;
      okBtn.classList.remove('is-wait');
      okBtn.textContent = '确定';
      okBtn.focus();
    }, 1000);
  }, 120);
})();

/* =========================================================
   启动
   ========================================================= */
Docs.init();
Suggest.init();
Profile.init();
Admin.init();
Entries.init();

/* 左侧导航「＋ 投稿」按当前页面猜一个版块 */
(function bindEditButton() {
  const editBtn = $('#editBtn');
  if (editBtn) editBtn.addEventListener('click', () => Entries.openFromContext());
})();

Auth.setOnSignedIn(async () => {
  await Admin.claim();
});

Auth.setOnSignedOut(() => {
  Admin.onSignOut();
});

Auth.init();

/* 登录态变了，个人照片页要重新判断门禁 */
document.addEventListener('club:session', () => {
  if (pageName() === 'photos.html') renderSillyPage();
});

/* 首页 08 面板：最近几帖 */
async function loadDiscussPreview() {
  const host = $('#discussPreview');
  if (!host) return;
  if (!cloud) {
    host.innerHTML = '<div class="mini-row"><b>进入讨论版看看</b><span></span></div>';
    return;
  }
  try {
    const { data } = await cloud.database
      .from('club_posts')
      .select('id, title, reply_count, is_pinned')
      .eq('status', 'approved')
      .order('is_pinned', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(4);
    const rows = data || [];
    host.innerHTML = rows.length
      ? rows.map((r) => `<a class="mini-row" href="discuss.html"><b>${escapeHTML(r.title)}</b><span>${r.reply_count || 0} 回复</span></a>`).join('')
      : '<div class="mini-row"><b>还没有帖子，去开第一个。</b><span></span></div>';
  } catch (e) {
    host.innerHTML = '<div class="mini-row"><b>进入讨论版看看</b><span></span></div>';
  }
}

/* 给网络请求设一道上限：网差时不至于卡住整页 */
function withTimeout(promise, ms) {
  return Promise.race([
    Promise.resolve(promise).catch(() => null),
    new Promise((resolve) => setTimeout(resolve, ms))
  ]);
}

(async function boot() {
  /* 先同步把能画的画出来，别等网络 */
  try { renderYears(); } catch (e) { console.warn('[boot] renderYears', e); }
  try { Entries.renderHosts(); } catch (e) { console.warn('[boot] renderHosts', e); }

  /* 到期的注销账号，顺手清掉（24 小时后） */
  if (cloud) {
    try { await withTimeout(cloud.database.rpc('purge_deleted_accounts'), 2500); } catch (e) { /* 函数还没建就跳过 */ }
  }
  try { await withTimeout(loadYears(), 7000); } catch (e) { console.warn('[boot] loadYears', e); }
  try { await withTimeout(Entries.load(), 7000); } catch (e) { console.warn('[boot] entries', e); Entries.renderHosts(); }
  try { renderYears(); } catch (e) { console.warn('[boot] renderYears#2', e); }
  try { await withTimeout(loadDiscussPreview(), 5000); } catch (e) { /* 预览拿不到就算了 */ }
})();
