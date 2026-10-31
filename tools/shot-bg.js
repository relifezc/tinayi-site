const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  const p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();
  await p.goto('http://127.0.0.1:8099/index.html',{waitUntil:'networkidle',timeout:60000});
  await p.waitForTimeout(3500);
  await p.screenshot({path:'tools/bg-hero.png'});
  await p.evaluate(()=>document.querySelector('#group')?.scrollIntoView());
  await p.waitForTimeout(2000);
  await p.screenshot({path:'tools/bg-group.png'});
  await p.goto('http://127.0.0.1:8099/discuss.html',{waitUntil:'networkidle',timeout:60000});
  await p.waitForTimeout(2500);
  await p.screenshot({path:'tools/bg-discuss.png'});
  await b.close();
})();
