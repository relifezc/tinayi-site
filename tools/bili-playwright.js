const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 }, userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36' });
  const vids = [];
  p.on('response', async (r) => {
    try {
      const u = r.url();
      if (u.includes('arc/search') || u.includes('space/wbi')) {
        if (r.status() === 200 && u.includes('json') === false) {
          const txt = await r.text().catch(() => '');
          if (txt && txt.includes('bvid')) {
            const j = JSON.parse(txt);
            const list = (j.data && j.data.list && j.data.list.vlist) || [];
            list.forEach((v) => vids.push({ bvid: v.bvid, title: v.title, pic: v.pic, play: v.play, created: v.created, length: v.length }));
          }
        }
      }
    } catch (e) {}
  });
  await p.goto('https://space.bilibili.com/380524259/video', { waitUntil: 'networkidle', timeout: 60000 });
  await p.waitForTimeout(6000);
  // scroll to load more
  for (let i = 0; i < 8; i++) { await p.mouse.wheel(0, 1200); await p.waitForTimeout(800); }
  await p.waitForTimeout(3000);
  const dedup = Array.from(new Map(vids.map((v) => [v.bvid, v])).values());
  console.log(JSON.stringify(dedup, null, 0));
  await b.close();
})();
