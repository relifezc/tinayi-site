const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = 'https://tinayi.com';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addInitScript(() => {
    localStorage.setItem('club_intro_seen', '1');
    localStorage.setItem('bgm_asked', '1');
  });
  const p = await ctx.newPage();
  await p.goto(BASE + '/travel.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3000);
  const r = await p.evaluate(() => {
    const d = document.querySelector('.page-desc');
    const out = [];
    let el = d;
    while (el && el !== document.documentElement) {
      const cs = getComputedStyle(el);
      out.push({ cls: el.className || el.tagName, op: cs.opacity, filter: cs.filter, blend: cs.mixBlendMode, anim: cs.animationName });
      el = el.parentElement;
    }
    const rect = d.getBoundingClientRect();
    return { chain: out, rect: { x: rect.x, y: rect.y, w: rect.width, h: rect.height }, txt: d.innerText };
  });
  console.log(JSON.stringify(r, null, 1));
  await b.close();
})();
