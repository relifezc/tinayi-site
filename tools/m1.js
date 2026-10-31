const { chromium } = require('playwright');
(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', e => errs.push(String(e).slice(0,200)));
  await page.goto('http://127.0.0.1:8899/index.html', { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'm10-intro.png' });
  // 关掉开场
  await page.click('#introOk', { force: true }).catch(()=>{});
  await page.waitForTimeout(900);
  await page.screenshot({ path: 'm10-ask.png' });
  const askVisible = await page.locator('#bgmAsk').count();
  console.log('ask popup:', askVisible);
  if (askVisible) await page.click('.bgm-ask-no');
  await page.waitForTimeout(600);
  await page.screenshot({ path: 'm10-home.png' });
  console.log('errors:', JSON.stringify(errs));
  await browser.close();
})();
