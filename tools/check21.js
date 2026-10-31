const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE='https://tinayi.com';
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  const ctx=await b.newContext({viewport:{width:1440,height:1000}});
  await ctx.addInitScript(()=>{localStorage.setItem('club_intro_seen','1');localStorage.setItem('bgm_asked','1');localStorage.setItem('club_profile_prompted','1');});
  const p=await ctx.newPage();
  for(const u of ['photos.html?era=21','era.html?era=21','photos.html?era=21&view=silly']){
    await p.goto(BASE+'/'+u,{waitUntil:'domcontentloaded'});
    await p.waitForTimeout(5000);
    const r=await p.evaluate(()=>({hosts:document.querySelectorAll('[data-entries]').length,cards:document.querySelectorAll('.entry-card').length,tiles:document.querySelectorAll('.entry-addimg').length,head:(document.querySelector('h1,h2')||{}).innerText||''}));
    console.log(u, JSON.stringify(r));
  }
  await b.close();
})();
