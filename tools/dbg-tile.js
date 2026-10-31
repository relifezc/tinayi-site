const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE='https://tinayi.com';
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  const ctx=await b.newContext({viewport:{width:1440,height:1000}});
  await ctx.addInitScript(()=>{localStorage.setItem('club_intro_seen','1');localStorage.setItem('bgm_asked','1');localStorage.setItem('club_profile_prompted','1');});
  const p=await ctx.newPage();
  p.on('pageerror',e=>console.log('ERR',String(e).slice(0,200)));
  p.on('console',m=>{ if(m.type()==='error') console.log('CERR',m.text().slice(0,200)); });
  await p.goto(BASE+'/index.html',{waitUntil:'domcontentloaded'});
  await p.waitForTimeout(2500);
  console.log('login', await p.evaluate(async c=>{ const r=await cloud.auth.signInWithPassword({email:c,password:'Probe123456!'}); return r&&r.error?String(r.error.message):'ok'; }, process.argv[2]));
  await p.goto(BASE+'/photos.html?era=21',{waitUntil:'domcontentloaded'});
  await p.waitForTimeout(8000);
  const r=await p.evaluate(()=>{
    const c=document.querySelector('.entry-card');
    return {
      uid: (typeof state!=='undefined'&&state.user)?state.user.id.slice(0,8):null,
      cards: document.querySelectorAll('.entry-card').length,
      addBtns: document.querySelectorAll('[data-addimg]').length,
      firstHtml: c?c.innerHTML.slice(0,320):'',
      adminType: typeof Admin,
      isOwner: (typeof Admin!=='undefined'&&Admin.isOwner)?Admin.isOwner():'n/a'
    };
  });
  console.log(JSON.stringify(r,null,1));
  await b.close();
})();
