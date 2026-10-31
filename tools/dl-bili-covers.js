const fs = require('fs');
const path = require('path');
const https = require('https');
const vids = require('./bili-videos.json');
const outDir = path.join(__dirname, '..', 'handover', 'site', 'assets', 'bili');
fs.mkdirSync(outDir, { recursive: true });
function dl(url, file) {
  return new Promise((res) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0', 'Referer': 'https://www.bilibili.com/' } }, (r) => {
      if (r.statusCode >= 300 && r.headers.location) return dl(r.headers.location, file).then(res);
      const chunks = []; r.on('data', (c) => chunks.push(c)); r.on('end', () => { fs.writeFileSync(file, Buffer.concat(chunks)); res(r.statusCode); });
    }).on('error', () => res(0));
  });
}
(async () => {
  let ok = 0, fail = 0;
  const map = {};
  for (let i = 0; i < vids.length; i++) {
    const v = vids[i];
    const ext = (v.pic.match(/\.(jpg|png)/i) || [])[1] || 'jpg';
    const fn = 'b' + String(i + 1).padStart(2, '0') + '.' + ext;
    const st = await dl(v.pic, path.join(outDir, fn));
    if (st === 200) { ok++; map[v.bvid] = 'assets/bili/' + fn; } else { fail++; map[v.bvid] = v.pic; }
  }
  fs.writeFileSync(path.join(__dirname, 'bili-cover-map.json'), JSON.stringify(map, null, 1));
  console.log('ok', ok, 'fail', fail);
})();
