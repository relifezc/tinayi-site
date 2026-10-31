const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async () => {
  const b = await chromium.launch({ channel: 'chrome' });
  const p = await b.newPage();
  await p.goto('http://127.0.0.1:8790/?mock=1&anon=0', { waitUntil: 'domcontentloaded', timeout: 60000 });
  // 在脚本执行后立刻检查（还没等 networkidle）
  await p.waitForTimeout(500);
  const d = await p.evaluate(() => {
    const styles = Array.from(document.querySelectorAll('style')).map((s) => s.textContent.slice(0, 40));
    const intro = document.getElementById('introModal');
    return {
      wbc: typeof window.WorkBuddyCloud,
      styles: styles,
      introDisplay: intro ? getComputedStyle(intro).display : 'no-intro',
      scripts: Array.from(document.querySelectorAll('script[src]')).map((s) => s.getAttribute('src'))
    };
  });
  console.log(JSON.stringify(d, null, 1));
  await b.close();
})();
