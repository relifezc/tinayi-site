const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'zh-CN' });
  const p = await ctx.newPage();
  const collected = [];
  p.on('response', async (r) => {
    const u = r.url();
    if (!/arc\/search/.test(u)) return;
    try {
      const txt = await r.text();
      collected.push({ status: r.status(), len: txt.length, head: txt.slice(0, 60) });
      if (r.status() === 200 && txt.includes('"vlist"')) {
        const j = JSON.parse(txt);
        const list = (j.data && j.data.list && j.data.list.vlist) || [];
        list.forEach((v) => collected.push({ bvid: v.bvid, title: v.title, pic: v.pic, play: v.play, created: v.created, length: v.length }));
      }
    } catch (e) { collected.push({ err: String(e) }); }
  });
  await p.goto('https://space.bilibili.com/380524259/video', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(12000);
  for (let i = 0; i < 10; i++) { await p.mouse.wheel(0, 1300); await p.waitForTimeout(600); }
  await p.waitForTimeout(2000);
  const vids = collected.filter((x) => x && x.bvid);
  console.log('raw', JSON.stringify(collected.filter((x) => !x.bvid)));
  console.log('VIDS', JSON.stringify(vids));
  await b.close();
})();
