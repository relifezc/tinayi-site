const fs = require('fs');
const path = require('path');
const file = path.resolve(__dirname, '../handover/site/main.js');
let s = fs.readFileSync(file, 'utf8');
const before = s.length;

/* ---------- 1. 折叠组件 ---------- */
const helper = `/* 届别折叠：点标题展开该届，其余自动收起 */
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
  return \`
    <div class="era-block\${open ? ' is-open' : ''}" data-era="\${escapeHTML(String(era))}">
      <div class="container">
        <button class="era-toggle" type="button" aria-expanded="\${open ? 'true' : 'false'}" aria-controls="\${id}">
          <span class="era-name">\${escapeHTML(eraLabel(era))}</span>
          <span class="era-sub">\${escapeHTML(metaText)}</span>
          <span class="era-chev" aria-hidden="true"></span>
        </button>
      </div>
      <div class="era-body" id="\${id}">
        \${bodyHTML}
      </div>
    </div>\`;
}

function renderAlbums() {`;

s = s.replace('function renderAlbums() {', helper);

/* ---------- 2. 相册：按届折叠 ---------- */
const startA = s.indexOf('function renderAlbums() {');
const endA = s.indexOf('function renderStory() {');
if (startA < 0 || endA < 0) { console.log('✗ 找不到 renderAlbums'); process.exit(1); }

const newAlbums = `function renderAlbums() {
  const host = $('#yearAlbums');
  if (!host) return;
  host.innerHTML = '';

  const rows = allAlbumRows();
  if (!rows.length) {
    host.innerHTML = '<div class="container"><p class="album-empty">还没有年份内容。登录后点右上角「编辑内容」添加。</p></div>';
    return;
  }

  /* 按届收集 */
  const order = [];
  const groups = new Map();
  rows.forEach((y) => {
    const era = y.era || '20';
    if (!groups.has(era)) { groups.set(era, []); order.push(era); }
    groups.get(era).push(y);
  });

  const onlyOne = order.length === 1;

  order.forEach((era) => {
    const items = groups.get(era);
    const totalPhotos = items.reduce((n, y) => n + (Array.isArray(y.photos) ? y.photos.length : 0), 0);
    const metaText = \`\${items.length} 组 · \${totalPhotos} 张\`;

    const body = items.map((y) => {
      const keys = Array.isArray(y.photos) ? y.photos : [];
      const hasTitle = y.title && String(y.title).trim();
      const label = hasTitle ? String(y.title).trim() : \`\${y.year}年\`;
      const gid = 'grid-' + String(y.id || Math.random().toString(36).slice(2));
      return \`
        <div class="container album">
          <div class="album-head">
            <span class="album-year">\${escapeHTML(label)}</span>
            \${hasTitle && !y.isStatic ? \`<span class="album-year">\${escapeHTML(y.year)} 年</span>\` : ''}
            <span class="album-count">\${keys.length} 张</span>
          </div>
          \${y.tags ? \`<p class="album-tag">\${escapeHTML(y.tags)}</p>\` : ''}
          <div class="photo-grid" data-grid="\${gid}"></div>
        </div>\`;
    }).join('');

    host.insertAdjacentHTML('beforeend', eraBlock(era, metaText, body, onlyOne));

    /* 网格要等节点进 DOM 后再渲染 */
    const block = host.querySelector(\`.era-block[data-era="\${era}"]\`);
    items.forEach((y, i) => {
      const grid = block.querySelectorAll('.photo-grid')[i];
      const keys = Array.isArray(y.photos) ? y.photos : [];
      if (grid && keys.length) renderGrid(grid, keys);
      else if (grid) grid.insertAdjacentHTML('afterend', '<p class="album-empty">这一组还没放照片。</p>');
    });
  });

  bindEraAccordion(host);
}

`;

s = s.slice(0, startA) + newAlbums + s.slice(endA);

/* ---------- 3. 文档：按届折叠 ---------- */
const marker = "    list.innerHTML = order.map((era) => {";
const startD = s.indexOf(marker);
const endD = s.indexOf('    observeReveals(list);', startD);
if (startD < 0 || endD < 0) { console.log('✗ 找不到文档分组块'); process.exit(1); }

const newDocs = `    const onlyOne = order.length === 1;

    list.innerHTML = order.map((era) => {
      const items = map.get(era);
      const body = items.map(({ doc, i }) => rowHTML(doc, i)).join('');
      return '<div class="doc-era">' + eraBlock(era, items.length + ' 份', body, onlyOne) + '</div>';
    }).join('');

    bindEraAccordion(list);
`;

s = s.slice(0, startD) + newDocs + s.slice(endD + '    observeReveals(list);\n'.length);

fs.writeFileSync(file, s, 'utf8');
console.log(`✓ main.js ${before} → ${s.length}`);
