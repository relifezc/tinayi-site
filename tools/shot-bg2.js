const { chromium } = require('C:/Users/zhong/.workbuddy/binaries/node/versions/22.22.2-6/node_modules/@playwright/cli/node_modules/playwright-core');
(async()=>{
  const b=await chromium.launch({channel:'chrome'});
  const p=await (await b.newContext({viewport:{width:1440,height:900}})).newPage();
  await p.goto('http://127.0.0.1:8099/index.html',{waitUntil:'networkidle',timeout:60000});
  await p.waitForTimeout(3000);
  await p.evaluate(()=>{ document.querySelectorAll('.modal-backdrop').forEach(x=>x.remove()); const m=document.getElementById('introModal'); if(m){m.classList.remove('is-open');m.setAttribute('aria-hidden','true');} localStorage.setItem('club_intro_seen','1'); });
  await p.waitForTimeout(800);
  await p.screenshot({path:'tools/bg2-hero.png'});
  await p.evaluate(()=>document.querySelector('#group')?.scrollIntoView());
  await p.waitForTimeout(2200);
  await p.screenshot({path:'tools/bg2-group.png'});
  await p.goto('http://127.0.0.1:8099/discuss.html',{waitUntil:'networkidle',timeout:60000});
  await p.waitForTimeout(2500);
  await p.screenshot({path:'tools/bg2-discuss.png'});
  await b.close();
})();
