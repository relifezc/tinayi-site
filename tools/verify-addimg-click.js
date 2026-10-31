const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
const BASE='https://tinayi.com';
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  const ctx=await b.newContext({viewport:{width:1440,height:1000}});
  await ctx.addInitScript(()=>{localStorage.setItem('club_intro_seen','1');localStorage.setItem('bgm_asked','1');localStorage.setItem('club_profile_prompted','1');});
  const p=await ctx.newPage();
  p.on('pageerror',e=>console.log('ERR',String(e).slice(0,200)));
  p.on('dialog', async d=>{ console.log('dialog:', d.message().slice(0,100)); await d.accept(); });
  await p.goto(BASE+'/index.html',{waitUntil:'domcontentloaded'});
  await p.waitForTimeout(2500);
  console.log('login', await p.evaluate(async c=>{ const r=await cloud.auth.signInWithPassword({email:c,password:'Probe123456!'}); return r&&r.error?String(r.error.message):'ok'; }, process.argv[2]));
  await p.goto(BASE+'/photos.html?era=21',{waitUntil:'domcontentloaded'});
  await p.waitForTimeout(7000);
  await p.evaluate(()=>{document.querySelectorAll('.modal-backdrop').forEach(x=>x.remove());document.querySelectorAll('.modal.is-open').forEach(x=>x.remove());});

  const before = await p.evaluate(()=>document.querySelectorAll('.entry-card')[2].querySelectorAll('figure').length);
  console.log('before imgs', before);

  const [chooser] = await Promise.all([
    p.waitForEvent('filechooser', {timeout: 15000}),
    p.click('[data-addimg]')
  ]);
  await chooser.setFiles('C:/Users/zhong/WorkBuddy/2026-10-30-18-39-45/tools/test-upload.jpg');
  await p.waitForTimeout(9000);
  const after = await p.evaluate(()=>{
    const cards=document.querySelectorAll('.entry-card');
    return { cards: cards.length, imgs: [...cards].map(c=>c.querySelectorAll('figure').length), body: document.body.innerText.slice(0,0) };
  });
  console.log('after', JSON.stringify(after));
  await b.close();
})();
