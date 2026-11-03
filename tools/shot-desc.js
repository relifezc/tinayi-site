const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE = 'https://tinayi.com';
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(() => {
    localStorage.setItem('club_intro_seen', '1');
    localStorage.setItem('bgm_asked', '1');
  });
  const p = await ctx.newPage();
  await p.goto(BASE + '/travel.html', { waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(3000);
  // A: 原始；B: 去掉阴影并把颜色改红，验证渲染是否被别的图层干扰
  await p.screenshot({ path: 'tools/desc-a.png', clip: { x: 340, y: 230, width: 640, height: 70 } });
  await p.addStyleTag({ content: 'body[data-sakura] .page-desc{color:#e00 !important;text-shadow:none !important;}' });
  await p.waitForTimeout(400);
  await p.screenshot({ path: 'tools/desc-b.png', clip: { x: 340, y: 230, width: 640, height: 70 } });
  await b.close();
})();
