const https = require('https');
const crypto = require('crypto');

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';

function get(url, referer) {
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    https.get(u, { headers: { 'User-Agent': UA, 'Referer': referer || 'https://www.bilibili.com/' } }, (res) => {
      let d = '';
      res.on('data', (c) => (d += c));
      res.on('end', () => resolve(d));
    }).on('error', reject);
  });
}

const mixinKeyEncTab = [
  46, 47, 18, 2, 53, 8, 23, 32, 15, 50, 10, 31, 58, 3, 45, 35, 27, 43, 5, 49,
  33, 9, 42, 19, 29, 28, 14, 39, 12, 38, 41, 13, 37, 48, 7, 16, 24, 55, 40,
  61, 26, 17, 0, 1, 60, 51, 30, 4, 22, 25, 54, 21, 56, 59, 6, 63, 57, 62, 11,
  36, 20, 34, 44, 52
];

const getMixinKey = (orig) => mixinKeyEncTab.map((n) => orig[n]).join('').slice(0, 32);

function encWbi(params, imgKey, subKey) {
  const mixinKey = getMixinKey(imgKey + subKey);
  const wts = Math.round(Date.now() / 1000);
  const all = Object.assign({}, params, { wts });
  const query = Object.keys(all).sort().map((key) => {
    let v = String(all[key]).replace(/[!'()*]/g, '');
    return encodeURIComponent(key) + '=' + encodeURIComponent(v);
  }).join('&');
  const w_rid = crypto.createHash('md5').update(query + mixinKey).digest('hex');
  return query + '&w_rid=' + w_rid;
}

async function main() {
  const nav = JSON.parse(await get('https://api.bilibili.com/x/web-interface/nav'));
  const wbi = (nav.data && nav.data.wbi_img) || {};
  const imgKey = wbi.img_url.split('/').pop().split('.')[0];
  const subKey = wbi.sub_url.split('/').pop().split('.')[0];

  const all = [];
  for (let pn = 1; pn <= 6; pn++) {
    const params = { mid: '380524259', ps: '30', pn: String(pn), order: 'pubdate', tid: '0', platform: 'web', web_location: '1550101' };
    const q = encWbi(params, imgKey, subKey);
    const url = 'https://api.bilibili.com/x/space/wbi/arc/search?' + q;
    let json;
    try { json = JSON.parse(await get(url, 'https://space.bilibili.com/380524259')); }
    catch (e) { console.error('parse fail pn', pn); break; }
    if (json.code !== 0) { console.error('code', json.code, json.message); break; }
    const list = (json.data && json.data.list && json.data.list.vlist) || [];
    all.push(...list);
    const page = json.data && json.data.page;
    console.error('pn', pn, 'got', list.length, 'count', page && page.count);
    if (!page || pn * page.ps >= page.count) break;
    await new Promise((r) => setTimeout(r, 400));
  }

  const out = all.map((v) => ({
    bvid: v.bvid, title: v.title, pic: v.pic, play: v.play, created: v.created,
    length: v.length, desc: v.description || ''
  }));
  console.log(JSON.stringify(out, null, 0));
}
main().catch((e) => { console.error(e); process.exit(1); });
