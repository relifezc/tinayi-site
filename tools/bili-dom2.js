const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto('https://space.bilibili.com/380524259/video', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForTimeout(9000);
  for (let i = 0; i < 12; i++) { await p.mouse.wheel(0, 1400); await p.waitForTimeout(700); }
  await p.waitForTimeout(2500);
  const vids = await p.evaluate(() => {
    const out = [];
    document.querySelectorAll('a[href*="/video/BV"]').forEach((a) => {
      const m = a.getAttribute('href').match(/BV[0-9A-Za-z]{10}/);
      if (!m) return;
      const card = a.closest('li, .bili-video-card') || a;
      const title = (card.querySelector('.bili-video-card__info--tit, .title, h3') || {}).textContent || '';
      const pic = (card.querySelector('img') || {}).getAttribute('src') || '';
      out.push({ bvid: m[0], title: title.trim(), pic });
    });
    // dedup
    const seen = new Set(); return out.filter((v) => { if (seen.has(v.bvid)) return false; seen.add(v.bvid); return true; });
  });
  console.log(JSON.stringify(vids, null, 0));
  await b.close();
})();
