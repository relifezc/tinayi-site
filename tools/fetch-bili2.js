const https = require('https');
const crypto = require('crypto');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36';
function get(url, referer) {
  return new Promise((resolve) => {
    https.get(url, { headers: { 'User-Agent': UA, 'Referer': referer || 'https://www.bilibili.com/', 'Cookie': 'buvid3=whatever;' } }, (res) => {
      let d = ''; res.on('data', (c) => (d += c)); res.on('end', () => resolve({ status: res.statusCode, body: d }));
    }).on('error', (e) => resolve({ status: 0, body: String(e) }));
  });
}
const mixinKeyEncTab = [46,47,18,2,53,8,23,32,15,50,10,31,58,3,45,35,27,43,5,49,33,9,42,19,29,28,14,39,12,38,41,13,37,48,7,16,24,55,40,61,26,17,0,1,60,51,30,4,22,25,54,21,56,59,6,63,57,62,11,36,20,34,44,52];
const getMixinKey = (o) => mixinKeyEncTab.map((n) => o[n]).join('').slice(0, 32);
function encWbi(p, ik, sk) {
  const mk = getMixinKey(ik + sk), wts = Math.round(Date.now() / 1000);
  const all = Object.assign({}, p, { wts });
  const q = Object.keys(all).sort().map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(String(all[k]).replace(/[!'()*]/g, ''))).join('&');
  return q + '&w_rid=' + crypto.createHash('md5').update(q + mk).digest('hex');
}
(async () => {
  const nav = await get('https://api.bilibili.com/x/web-interface/nav');
  console.error('NAV status', nav.status, 'len', nav.body.length);
  const nj = JSON.parse(nav.body);
  const wbi = nj.data.wbi_img;
  const ik = wbi.img_url.split('/').pop().split('.')[0];
  const sk = wbi.sub_url.split('/').pop().split('.')[0];
  const q = encWbi({ mid: '380524259', ps: '30', pn: '1', order: 'pubdate', tid: '0', platform: 'web', web_location: '1550101' }, ik, sk);
  const r = await get('https://api.bilibili.com/x/space/wbi/arc/search?' + q, 'https://space.bilibili.com/380524259');
  console.error('ARC status', r.status, 'len', r.body.length);
  console.log(r.body.slice(0, 2000));
})();
