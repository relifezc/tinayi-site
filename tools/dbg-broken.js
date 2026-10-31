const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  const p=await (await b.newContext()).newPage();
  await p.goto('http://127.0.0.1:8099/notices.html',{waitUntil:'domcontentloaded'});
  await p.waitForTimeout(3000);
  const r=await p.evaluate(()=>Array.from(document.querySelectorAll('img')).map(i=>({src:i.currentSrc||i.src,ok:i.complete&&i.naturalWidth>0,cls:i.className,id:i.id})));
  console.log(JSON.stringify(r,null,1));
  await b.close();
})();
