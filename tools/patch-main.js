const fs = require('fs');
const path = require('path');

const file = path.resolve(__dirname, '../handover/site/main.js');
let s = fs.readFileSync(file, 'utf8');
const before = s.length;

/* 1) 相册数据源：数据库里的 20 届 + 静态的 21 届 */
const oldSort = `  const rows = state.years.slice().sort((a, b) => (a.sort - b.sort) || (a.year - b.year));`;
const newSort = `  const rows = allAlbumRows();`;
if (!s.includes(oldSort)) {
  console.log('✗ 没找到相册排序行');
  process.exit(1);
}
s = s.replace(oldSort, newSort);

/* 2) 插入 allAlbumRows 辅助函数（放在 renderAlbums 之前） */
const anchor = `function renderAlbums() {`;
const helper = `/* 20 届来自数据库（可编辑），21 届是随站点发布的静态素材 */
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

  return rows.sort((a, b) => (a.sort - b.sort) || (a.year - b.year));
}

function renderAlbums() {`;
s = s.replace(anchor, helper);

/* 3) 统计口径跟着走 */
s = s.replace(`function updateStats() {
  const years = state.years;`, `function updateStats() {
  const years = allAlbumRows();`);

fs.writeFileSync(file, s, 'utf8');
console.log(`✓ main.js 已更新，${before} → ${s.length}`);
