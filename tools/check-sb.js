const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  const p=await b.newPage();
  try{
    const r=await p.goto('https://rslmvoocyvaufddstijy.supabase.co/auth/v1/health',{timeout:20000});
    console.log('status', r.status(), (await p.content()).slice(0,120));
  }catch(e){ console.log('fail', String(e).slice(0,160)); }
  await b.close();
})();
