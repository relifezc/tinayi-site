const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE='https://tinayi.com';
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  const ctx=await b.newContext({viewport:{width:1440,height:1000}});
  await ctx.addInitScript(()=>{localStorage.setItem('club_intro_seen','1');localStorage.setItem('bgm_asked','1');localStorage.setItem('club_profile_prompted','1');});
  const p=await ctx.newPage();
  p.on('pageerror',e=>console.log('  ERR',String(e).slice(0,140)));
  await p.goto(BASE+'/index.html',{waitUntil:'domcontentloaded'});
  await p.waitForTimeout(2500);
  const em = process.argv[2];
  console.log('login', await p.evaluate(async c=>{ const r = await cloud.auth.signInWithPassword({email:c,password:'Probe123456!'}); return r&&r.error?String(r.error.message):'ok'; }, em));
  await p.goto(BASE+'/photos.html?era=21',{waitUntil:'domcontentloaded'});
  await p.waitForTimeout(7000);
  await p.evaluate(()=>{document.querySelectorAll('.modal-backdrop').forEach(x=>x.remove());document.querySelectorAll('.modal.is-open').forEach(x=>x.remove());});
  const r=await p.evaluate(()=>({
    cards:[...document.querySelectorAll('.entry-card')].map(c=>({
      title:(c.querySelector('h3')||{}).innerText,
      imgs:[...c.querySelectorAll('img')].map(i=>i.getAttribute('src').slice(0,60)),
      loaded:[...c.querySelectorAll('img')].map(i=>i.naturalWidth>0),
      tile:!!c.querySelector('.entry-addimg')
    }))
  }));
  console.log(JSON.stringify(r,null,1).slice(0,1200));
  await b.close();
})();
