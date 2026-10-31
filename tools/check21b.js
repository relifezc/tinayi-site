const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE='https://tinayi.com';
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  const ctx=await b.newContext({viewport:{width:1440,height:1000}});
  await ctx.addInitScript(()=>{localStorage.setItem('club_intro_seen','1');localStorage.setItem('bgm_asked','1');localStorage.setItem('club_profile_prompted','1');});
  const p=await ctx.newPage();
  p.on('pageerror',e=>console.log('  ERR',String(e).slice(0,120)));
  await p.goto(BASE+'/photos.html?era=21',{waitUntil:'domcontentloaded',timeout:60000});
  await p.waitForTimeout(6000);
  await p.evaluate(()=>window.scrollTo(0,1500));
  await p.waitForTimeout(2500);
  const r=await p.evaluate(()=>({
    url:location.href,
    hosts:[...document.querySelectorAll('[data-entries]')].map(h=>h.dataset.entries+':'+h.dataset.entriesEra),
    cards:document.querySelectorAll('.entry-card').length,
    tiles:document.querySelectorAll('.entry-addimg').length,
    photos:document.querySelectorAll('.silly-grid figure, .photo-grid figure').length,
  }));
  console.log(JSON.stringify(r));
  await p.screenshot({path:'tools/live-21.png'});
  await b.close();
})();
