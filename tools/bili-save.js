const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const fs = require('fs');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
  const p = await ctx.newPage();
  const vids = [];
  p.on('response', async (r) => {
    if (!/arc\/search/.test(r.url())) return;
    try {
      const txt = await r.text();
      if (r.status() === 200 && txt.includes('"vlist"')) {
        const j = JSON.parse(txt);
        (j.data && j.data.list && j.data.list.vlist || []).forEach((v) => {
          vids.push({ bvid: v.bvid, title: v.title, pic: (v.pic || '').replace(/^http:/, 'https:'), play: v.play, created: v.created, length: v.length });
        });
      }
    } catch (e) {}
  });
  await p.goto('https://space.bilibili.com/380524259/video', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(12000);
  for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, 1300); await p.waitForTimeout(600); }
  await p.waitForTimeout(2500);
  const seen = new Set();
  const uniq = vids.filter((v) => { if (seen.has(v.bvid)) return false; seen.add(v.bvid); return true; });
  fs.writeFileSync('tools/bili-videos.json', JSON.stringify(uniq, null, 1));
  console.log('saved', uniq.length);
  await b.close();
})();
