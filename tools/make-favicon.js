/* 生成站点图标：favicon.svg + favicon.ico + apple-touch-icon.png */
const fs = require('fs');
const path = require('path');
const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');

const SITE = path.join(__dirname, '..', 'handover', 'site');

/* 墨色底 + 五瓣樱花：在浅色标签栏里最跳，16px 也认得出 */
const PETAL = 'M0 0C-6-5-8-12-4.6-17.2C-3.4-19-1.4-19.6 0-18.2C1.4-19.6 3.4-19 4.6-17.2C8-12 6-5 0 0Z';
const petals = [0, 1, 2, 3, 4].map((i) =>
  `<path d="${PETAL}" transform="rotate(${i * 72 - 90})" fill="url(#g)" stroke="#C9718F" stroke-width="1" stroke-linejoin="round"/>`).join('');

/* round=1：给浏览器标签和书签用的圆角方；round=0：iOS 自己会切圆角，铺满即可 */
function svg({ size = 64, round = 1, scale = 1.26, pad = 0 } = {}) {
  const r = round ? 14 : 0;
  const inner = scale * (1 - pad * 0.01);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 64 64">
<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
<stop offset="0" stop-color="#FFF2F6"/><stop offset="1" stop-color="#EFA6BF"/>
</linearGradient></defs>
<rect width="64" height="64" rx="${r}" fill="#FFFFFF"/>
<rect x="0.7" y="0.7" width="62.6" height="62.6" rx="${r ? r - 0.4 : 0}" fill="none" stroke="#EADCE1" stroke-width="1.4"/>
<g transform="translate(32 33) scale(${inner})">
${petals}
<g fill="#B8758F">
<circle cx="0" cy="-4.2" r="1.4"/><circle cx="4" cy="-1.3" r="1.4"/><circle cx="2.5" cy="3.4" r="1.4"/>
<circle cx="-2.5" cy="3.4" r="1.4"/><circle cx="-4" cy="-1.3" r="1.4"/>
</g>
<circle cx="0" cy="0" r="2.3" fill="#FBE3EB" stroke="#C9718F" stroke-width="0.9"/>
</g>
</svg>`;
}

fs.writeFileSync(path.join(SITE, 'favicon.svg'), svg({ round: 1, scale: 1.26 }));

/* 用浏览器把 SVG 精确渲染成 PNG */
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ deviceScaleFactor: 1 });
  await p.setContent('<style>html,body{margin:0;background:transparent}</style><div id="h"></div>');

  async function png(size, round, scale) {
    await p.evaluate(({ s, r }) => {
      document.getElementById('h').innerHTML = r;
      document.getElementById('h').style.width = s + 'px';
      document.getElementById('h').style.height = s + 'px';
      document.querySelector('#h svg').setAttribute('width', s);
      document.querySelector('#h svg').setAttribute('height', s);
    }, { s: size, r: svg({ round, scale }) });
    await p.waitForTimeout(60);
    return await p.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
  }

  /* 小尺寸把花再放大一点，不然 16px 只剩一个粉点 */
  const p16 = await png(16, 1, 1.42);
  const p32 = await png(32, 1, 1.32);
  const p48 = await png(48, 1, 1.24);
  /* iOS 图标：不要自己切圆角，留一点内边距 */
  const p180 = await png(180, 0, 1.14);

  /* ICO 容器：每帧直接塞 PNG（Vista 以后都认，各浏览器也认） */
  const frames = [p16, p32, p48];
  const head = Buffer.alloc(6 + 16 * frames.length);
  head.writeUInt16LE(0, 0);            // reserved
  head.writeUInt16LE(1, 2);            // type = icon
  head.writeUInt16LE(frames.length, 4);
  let offset = head.length;
  frames.forEach((buf, i) => {
    const s = [16, 32, 48][i];
    const o = 6 + i * 16;
    head.writeUInt8(s === 256 ? 0 : s, o);      // width
    head.writeUInt8(s === 256 ? 0 : s, o + 1);  // height
    head.writeUInt8(0, o + 2);                  // palette
    head.writeUInt8(0, o + 3);                  // reserved
    head.writeUInt16LE(1, o + 4);               // planes
    head.writeUInt16LE(32, o + 6);              // bpp
    head.writeUInt32LE(buf.length, o + 8);
    head.writeUInt32LE(offset, o + 12);
    offset += buf.length;
  });
  fs.writeFileSync(path.join(SITE, 'favicon.ico'), Buffer.concat([head, ...frames]));
  fs.writeFileSync(path.join(SITE, 'apple-touch-icon.png'), p180);
  fs.writeFileSync(path.join(SITE, 'favicon-32.png'), p32);

  await b.close();
  console.log('favicon.svg / favicon.ico / apple-touch-icon.png / favicon-32.png 已生成');
})().catch((e) => { console.error(e); process.exit(1); });
