const fs = require('fs');
const path = require('path');
const vids = require('./bili-videos.json');
const map = require('./bili-cover-map.json');

function fmtDate(sec) {
  const d = new Date(sec * 1000);
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}
function fmtPlay(n) {
  n = Number(n) || 0;
  return n >= 10000 ? (n / 10000).toFixed(1).replace(/\.0$/, '') + ' 万' : String(n);
}

const list = vids.map((v) => ({
  bvid: v.bvid,
  title: v.title,
  cover: map[v.bvid] || v.pic,
  play: fmtPlay(v.play),
  length: v.length || '',
  date: fmtDate(v.created || 0)
}));

const acc = {
  mid: '380524259',
  name: '天翼娘_Official',
  avatar: 'assets/bili/avatar.jpg',
  sign: '来自天翼动漫社的天翼娘喵',
  fans: 395,
  videos: 39,
  level: 3,
  url: 'https://space.bilibili.com/380524259'
};

const js = `/* 03 — 官方账号（B站「天翼娘_Official」）静态数据，随站点发布 */
window.BILI_ACCOUNT = ${JSON.stringify(acc, null, 2)};

window.BILI_VIDEOS = ${JSON.stringify(list, null, 2)};
`;
fs.writeFileSync(path.join(__dirname, '..', 'handover', 'site', 'bili.js'), js);
console.log('bili.js written, videos:', list.length);
